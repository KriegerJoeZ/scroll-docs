import { decouper, VERSION_DECOUPEUR } from '../coeur/decoupeur'
import { deplacer, ETAT_INITIAL } from '../coeur/lecture'
import { composer } from '../coeur/composer'
import { REGLAGES_DEFAUT, type Morceau } from '../coeur/types'
import { depot } from '../adaptateurs/depot-indexeddb'
import { LectureImpossible, lirePdf, ouvrirPdf } from '../lecteurs/pdf'
import { ecouterGestes } from './gestes'
import { el } from './outils'
import { appliquerPreferences, lirePreferences, POLICES, TAILLE_MAX, TAILLE_MIN } from './preferences'

const MESSAGES = {
  scanne: 'Ce PDF ne contient que des images de pages (document scanné). Les scans viendront dans une prochaine version.',
  protege: 'Ce PDF est protégé par un mot de passe.',
  illisible: 'Ce fichier n’a pas pu être lu.',
}

export async function lecteur(racine: HTMLElement, id: string, retour: () => void) {
  const fiche = await depot.fiche(id)
  const octets = await depot.fichier(id)
  if (!fiche || !octets) return retour()

  const titre = el('span', 'titre', fiche.nom)
  const compteur = el('span', 'compteur')
  const progression = el('div', 'progression')
  const fermer = el('button', 'retour', '‹')
  fermer.setAttribute('aria-label', 'Retour aux documents')
  fermer.onclick = retour
  const aa = el('button', 'aa', 'Aa')
  aa.setAttribute('aria-label', 'Police et taille du texte')
  const piste = el('div', 'piste', undefined, el('p', 'attente', 'Découpage du document…'))
  piste.tabIndex = 0
  const panneau = el('div', 'reglages')
  panneau.hidden = true
  racine.replaceChildren(el('main', 'lecteur', undefined,
    el('header', 'barre-haut', undefined, fermer, titre, compteur, aa), progression, piste, panneau))

  let morceaux: Morceau[]
  try {
    let dec = await depot.decoupage(id)
    if (dec?.version !== VERSION_DECOUPEUR) {
      const doc = await ouvrirPdf(octets)
      const { blocs, pages } = await lirePdf(doc)
      doc.cleanup()
      dec = { version: VERSION_DECOUPEUR, morceaux: decouper(blocs, REGLAGES_DEFAUT), pages }
      await depot.enregistrerDecoupage(id, dec)
      await depot.majFiche({ ...fiche, morceaux: dec.morceaux.length })
    }
    morceaux = dec.morceaux
  } catch (e) {
    const code = e instanceof LectureImpossible ? e.code : 'illisible'
    piste.replaceChildren(el('p', 'attente', MESSAGES[code]))
    return
  }

  let etat = (await depot.etat(id)) ?? ETAT_INITIAL
  const cartes = new Map<number, HTMLElement>()
  const carte = (i: number) => {
    let c = cartes.get(i)
    if (c) return c
    c = el('section', 'carte')
    const m = morceaux[i]
    const paragraphes = composer(m.lignes)
    if (m.partie && !paragraphes[0]?.titre) c.append(el('span', 'partie', m.partie))
    const texte = el('div', 'texte', undefined,
      ...paragraphes.map((p) => el(p.titre ? 'h2' : 'p', '', p.texte)))
    c.append(texte)
    cartes.set(i, c)
    piste.append(c)
    ajuster(c, texte)
    return c
  }

  /** Si un morceau dépasse l'écran avec la taille choisie, on réduit ce seul morceau jusqu'à ce qu'il tienne. */
  const ajuster = (c: HTMLElement, texte: HTMLElement) => {
    let taille = parseFloat(getComputedStyle(texte).fontSize)
    while (c.scrollHeight > c.clientHeight + 1 && taille > 12) {
      taille -= 1
      texte.style.fontSize = `${taille}px`
    }
  }

  const redessiner = () => {
    for (const c of cartes.values()) c.remove()
    cartes.clear()
    placer(0, false)
  }

  let prefs = lirePreferences()
  const remplirPanneau = () => {
    const polices = el('div', 'polices', undefined, ...POLICES.map((p) => {
      const b = el('button', p.id === prefs.police ? 'police choisie' : 'police', p.nom)
      b.style.fontFamily = p.pile
      b.onclick = () => { prefs = { ...prefs, police: p.id }; changer() }
      return b
    }))
    const moins = el('button', 'pas', 'A−')
    moins.disabled = prefs.taille <= TAILLE_MIN
    moins.onclick = () => { prefs = { ...prefs, taille: prefs.taille - 2 }; changer() }
    const plus = el('button', 'pas', 'A+')
    plus.disabled = prefs.taille >= TAILLE_MAX
    plus.onclick = () => { prefs = { ...prefs, taille: prefs.taille + 2 }; changer() }
    panneau.replaceChildren(el('p', 'reglages-titre', 'Police'), polices,
      el('p', 'reglages-titre', 'Taille'), el('div', 'tailles', undefined, moins, el('span', 'taille', `${prefs.taille}`), plus))
  }
  const changer = () => { appliquerPreferences(prefs); remplirPanneau(); redessiner() }
  aa.onclick = () => { panneau.hidden = !panneau.hidden; if (!panneau.hidden) remplirPanneau() }
  piste.addEventListener('pointerdown', () => { panneau.hidden = true })

  const placer = (decalage = 0, animer = true) => {
    for (const [i, c] of cartes) if (Math.abs(i - etat.position) > 3) { c.remove(); cartes.delete(i) }
    for (let i = Math.max(0, etat.position - 2); i <= Math.min(morceaux.length - 1, etat.position + 2); i++) {
      const c = carte(i)
      c.style.transition = animer ? '' : 'none'
      c.style.transform = `translateY(calc(${(i - etat.position) * 100}% + ${decalage}px))`
    }
    compteur.textContent = `${etat.position + 1} / ${morceaux.length}`
    progression.style.setProperty('--avance', `${((etat.position + 1) / morceaux.length) * 100}%`)
  }

  let sauvegarde = 0
  const sauver = () => {
    clearTimeout(sauvegarde)
    sauvegarde = window.setTimeout(() => {
      depot.enregistrerEtat(id, etat)
      depot.majFiche({ ...fiche, morceaux: morceaux.length, position: etat.position })
    }, 400)
  }

  piste.replaceChildren()
  placer(0, false)
  piste.focus()
  ecouterGestes(piste, {
    suivre: (dy) => placer(dy, false),
    vertical: (sens) => { etat = deplacer(etat, sens, morceaux.length); placer(); sauver() },
    relacher: () => placer(),
  })
}
