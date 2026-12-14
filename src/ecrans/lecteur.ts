import { composerBlocs, sommaire } from '../coeur/composer'
import { decouper, VERSION_DECOUPEUR, type Tient } from '../coeur/decoupeur'
import { deplacer, ETAT_INITIAL, indexDe } from '../coeur/lecture'
import type { Morceau, Paragraphe, Partie, Segment } from '../coeur/types'
import { depot } from '../adaptateurs/depot-indexeddb'
import { LectureImpossible, lirePdf, ouvrirPdf } from '../lecteurs/pdf'
import { ecouterGestes } from './gestes'
import { el } from './outils'
import { appliquerPreferences, bornerTaille, lirePreferences, POLICES, TAILLE_MAX, TAILLE_MIN } from './preferences'

const MESSAGES = {
  scanne: 'Ce PDF ne contient que des images de pages (document scanné). Les scans viendront dans une prochaine version.',
  protege: 'Ce PDF est protégé par un mot de passe.',
  illisible: 'Ce fichier n’a pas pu être lu.',
}

/** Vitesse de lecture moyenne, pour le temps affiché sous chaque morceau. */
const MOTS_PAR_MINUTE = 230
const duree = (mots: number) => {
  const s = Math.max(5, Math.round((mots / MOTS_PAR_MINUTE) * 60 / 5) * 5)
  return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`
}

async function texteDuDocument(id: string, octets: Uint8Array): Promise<Paragraphe[]> {
  const cache = await depot.decoupage(id)
  if (cache?.version === VERSION_DECOUPEUR && cache.paragraphes) return cache.paragraphes
  const doc = await ouvrirPdf(octets)
  const { blocs } = await lirePdf(doc)
  doc.cleanup()
  const paragraphes = composerBlocs(blocs)
  await depot.enregistrerDecoupage(id, { version: VERSION_DECOUPEUR, paragraphes })
  return paragraphes
}

/** Remplit une carte du fil : partie en tête, texte, temps de lecture. Sert aussi à la mesure. */
function remplir(c: HTMLElement, segs: Segment[], partie: string | undefined, mots: number) {
  const tete = partie && !segs[0]?.titre ? el('span', 'partie', partie) : el('span', 'partie vide')
  const texte = el('div', 'texte', undefined,
    ...segs.map((s) => el(s.titre ? 'h2' : 'p', s.suite ? 'suite' : '', s.texte)))
  c.replaceChildren(tete, texte, el('span', 'meta', duree(mots)))
  return texte
}

export async function lecteur(racine: HTMLElement, id: string, retour: () => void) {
  const fiche = await depot.fiche(id)
  const octets = await depot.fichier(id)
  if (!fiche || !octets) return retour()

  const fermer = el('button', 'retour', '‹')
  fermer.setAttribute('aria-label', 'Retour aux documents')
  fermer.onclick = retour
  const plan = el('button', 'plan', '☰')
  plan.setAttribute('aria-label', 'Sommaire')
  const aa = el('button', 'aa', 'Aa')
  aa.setAttribute('aria-label', 'Police et taille du texte')
  const progression = el('div', 'progression')
  const piste = el('div', 'piste', undefined, el('p', 'attente', 'Préparation du texte…'))
  piste.tabIndex = 0
  const panneau = el('div', 'reglages')
  panneau.hidden = true
  const volet = el('nav', 'sommaire')
  volet.hidden = true
  const bulle = el('div', 'bulle')
  const indice = el('div', 'indice', 'Glisse vers le haut')
  racine.replaceChildren(el('main', 'lecteur', undefined,
    progression, el('header', 'barre-haut', undefined, fermer, el('span', 'titre', fiche.nom), plan, aa),
    piste, indice, bulle, panneau, volet))

  let paragraphes: Paragraphe[]
  try {
    paragraphes = await texteDuDocument(id, octets)
  } catch (e) {
    piste.replaceChildren(el('p', 'attente', MESSAGES[e instanceof LectureImpossible ? e.code : 'illisible']))
    return
  }
  const longueur = paragraphes.reduce((n, p) => n + p.texte.length + 1, 0)
  const parties: Partie[] = sommaire(paragraphes)
  plan.hidden = parties.length < 2

  const lu = await depot.etat(id)
  let etat = typeof lu?.repere === 'number' ? lu : ETAT_INITIAL
  let prefs = lirePreferences()
  let morceaux: Morceau[] = []
  let index = 0
  const cartes = new Map<number, HTMLElement>()

  // Mesure : une carte invisible, identique aux autres, dit si un morceau tient à l'écran.
  const mesure = el('section', 'carte mesure')
  piste.replaceChildren(mesure)
  let capacite = 0
  const tient: Tient = (segs, partie) => {
    const caracteres = segs.reduce((n, s) => n + s.texte.length, 0)
    if (caracteres < capacite * 0.5) return true
    remplir(mesure, segs, partie, 0)
    return mesure.scrollHeight <= mesure.clientHeight + 1
  }

  /** Recalcule les morceaux pour la taille actuelle, en restant au même endroit du texte. */
  const paginer = () => {
    const texte = remplir(mesure, [], undefined, 0)
    const taille = parseFloat(getComputedStyle(texte).fontSize)
    capacite = (texte.clientWidth / (taille * 0.5)) * ((mesure.clientHeight - 90) / (taille * 1.55))
    morceaux = decouper(paragraphes, tient)
    index = etat.repere >= longueur ? morceaux.length : indexDe(morceaux.map((m) => m.debut), etat.repere)
    for (const c of cartes.values()) c.remove()
    cartes.clear()
    placer(0, false)
  }

  const carte = (i: number) => {
    let c = cartes.get(i)
    if (c) return c
    c = el('section', 'carte')
    if (i < morceaux.length) remplir(c, morceaux[i].paragraphes, morceaux[i].partie, morceaux[i].mots)
    else {
      const revenir = el('button', 'bouton-principal', 'Retour à mes documents')
      revenir.onclick = retour
      c.classList.add('fin')
      c.append(el('p', 'fin-titre', 'Fin du document'), el('p', 'fin-nom', fiche.nom), revenir)
    }
    cartes.set(i, c)
    piste.append(c)
    return c
  }

  /** Les cartes voisines attendent hors champ ; la carte courante suit le doigt. */
  const placer = (decalage = 0, animer = true) => {
    for (const [i, c] of cartes) if (Math.abs(i - index) > 2) { c.remove(); cartes.delete(i) }
    const h = piste.clientHeight || 1
    const part = Math.min(1, Math.abs(decalage) / h)
    for (let i = Math.max(0, index - 1); i <= Math.min(morceaux.length, index + 1); i++) {
      const c = carte(i)
      const d = i - index
      c.style.transition = animer ? '' : 'none'
      c.style.transform = `translateY(${d * h + decalage}px) scale(${d === 0 ? 1 - part * 0.06 : 0.94 + part * 0.06})`
      c.style.opacity = String(d === 0 ? 1 - part * 0.5 : 0.5 + part * 0.5)
    }
    progression.style.setProperty('--avance', `${Math.min(1, (index + 1) / Math.max(1, morceaux.length)) * 100}%`)
    indice.classList.toggle('visible', index === 0 && morceaux.length > 1)
  }

  let sauvegarde = 0
  const sauver = () => {
    etat = { ...etat, repere: index < morceaux.length ? morceaux[index].debut : longueur }
    clearTimeout(sauvegarde)
    sauvegarde = window.setTimeout(() => {
      depot.enregistrerEtat(id, etat)
      depot.majFiche({ ...fiche, avance: index >= morceaux.length - 1 ? 1 : etat.repere / longueur })
    }, 400)
  }

  // Zoom façon liseuse : la carte courante grossit sous les doigts, puis tout se remet en page.
  let tailleVisee = prefs.taille
  let pincementEnCours = false
  let application = 0
  const apercu = (taille: number) => {
    tailleVisee = taille
    const texte = cartes.get(index)?.querySelector<HTMLElement>('.texte')
    if (texte) texte.style.fontSize = `${taille}px`
    bulle.textContent = `${taille}`
    bulle.classList.add('visible')
  }
  const changerTaille = (taille: number) => {
    prefs = { ...prefs, taille }
    tailleVisee = taille
    appliquerPreferences(prefs)
    paginer()
    if (!panneau.hidden) remplirPanneau()
    bulle.classList.remove('visible')
  }
  const pincer = (rapport: number, fini: boolean) => {
    if (!fini) { pincementEnCours = true; apercu(bornerTaille(prefs.taille * rapport)); return }
    apercu(bornerTaille((pincementEnCours ? prefs.taille : tailleVisee) * rapport))
    pincementEnCours = false
    clearTimeout(application)
    application = window.setTimeout(() => changerTaille(tailleVisee), 160)
  }

  const remplirPanneau = () => {
    const polices = el('div', 'polices', undefined, ...POLICES.map((p) => {
      const b = el('button', p.id === prefs.police ? 'police choisie' : 'police', p.nom)
      b.style.fontFamily = p.pile
      b.onclick = () => { prefs = { ...prefs, police: p.id }; appliquerPreferences(prefs); paginer(); remplirPanneau() }
      return b
    }))
    const moins = el('button', 'pas', 'A−')
    moins.disabled = prefs.taille <= TAILLE_MIN
    moins.onclick = () => changerTaille(bornerTaille(prefs.taille - 2))
    const plus = el('button', 'pas', 'A+')
    plus.disabled = prefs.taille >= TAILLE_MAX
    plus.onclick = () => changerTaille(bornerTaille(prefs.taille + 2))
    panneau.replaceChildren(el('p', 'reglages-titre', 'Police'), polices,
      el('p', 'reglages-titre', 'Taille (ou pince l’écran)'),
      el('div', 'tailles', undefined, moins, el('span', 'taille', `${prefs.taille}`), plus))
  }
  aa.onclick = () => { volet.hidden = true; panneau.hidden = !panneau.hidden; if (!panneau.hidden) remplirPanneau() }
  piste.addEventListener('pointerdown', () => { panneau.hidden = true; volet.hidden = true })

  // Sommaire : toutes les parties d'un coup d'œil ; un toucher y mène.
  const ouvrirSommaire = () => {
    const ici = index < morceaux.length ? morceaux[index].debut : longueur
    const courante = parties.reduce((k, p, i) => (p.repere <= ici ? i : k), -1)
    const liste = el('ol', 'parties', undefined, ...parties.map((p, i) => {
      const b = el('button', `niveau-${Math.min(p.niveau, 3)}${i === courante ? ' courante' : ''}`, p.titre)
      b.onclick = () => {
        etat = { ...etat, repere: p.repere }
        index = indexDe(morceaux.map((m) => m.debut), p.repere)
        volet.hidden = true
        placer(0, false)
        sauver()
      }
      return el('li', '', undefined, b)
    }))
    const fermerVolet = el('button', 'fermer-volet', '×')
    fermerVolet.setAttribute('aria-label', 'Fermer le sommaire')
    fermerVolet.onclick = () => { volet.hidden = true }
    volet.replaceChildren(el('div', 'sommaire-tete', undefined, el('p', 'reglages-titre', 'Sommaire'), fermerVolet), liste)
    volet.hidden = false
    liste.querySelector('.courante')?.scrollIntoView({ block: 'center' })
  }
  plan.onclick = () => { panneau.hidden = true; if (volet.hidden) ouvrirSommaire(); else volet.hidden = true }

  let redimension = 0
  const surRedimension = () => { clearTimeout(redimension); redimension = window.setTimeout(paginer, 200) }
  addEventListener('resize', surRedimension)

  paginer()
  piste.focus()
  const arreter = ecouterGestes(piste, {
    suivre: (dy) => placer(index === 0 && dy > 0 ? dy / 3 : dy, false),
    vertical: (sens) => { index = deplacer(index, sens, morceaux.length); placer(); sauver() },
    relacher: () => placer(),
    pincer,
  })
  addEventListener('hashchange', () => { arreter(); removeEventListener('resize', surRedimension) }, { once: true })
}
