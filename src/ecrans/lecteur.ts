import { decouper, VERSION_DECOUPEUR } from '../coeur/decoupeur'
import { deplacer, ETAT_INITIAL } from '../coeur/lecture'
import { REGLAGES_DEFAUT, type Morceau } from '../coeur/types'
import { depot } from '../adaptateurs/depot-indexeddb'
import { PeintrePdf } from '../adaptateurs/peintre-pdf'
import { LectureImpossible, lirePdf, ouvrirPdf } from '../lecteurs/pdf'
import { ecouterGestes } from './gestes'
import { el } from './outils'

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
  const piste = el('div', 'piste', undefined, el('p', 'attente', 'Découpage du document…'))
  piste.tabIndex = 0
  racine.replaceChildren(el('main', 'lecteur', undefined,
    el('header', 'barre-haut', undefined, fermer, titre, compteur), progression, piste))

  let morceaux: Morceau[]
  let peintre: PeintrePdf
  try {
    const doc = await ouvrirPdf(octets)
    let dec = await depot.decoupage(id)
    if (dec?.version !== VERSION_DECOUPEUR) {
      const { blocs, pages } = await lirePdf(doc)
      dec = { version: VERSION_DECOUPEUR, morceaux: decouper(blocs, REGLAGES_DEFAUT), pages }
      await depot.enregistrerDecoupage(id, dec)
      await depot.majFiche({ ...fiche, morceaux: dec.morceaux.length })
    }
    morceaux = dec.morceaux
    peintre = new PeintrePdf(doc, dec.pages)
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
    if (m.partie && m.lignes[0].texte !== m.partie) c.append(el('span', 'partie', m.partie))
    const largeur = Math.min(piste.clientWidth - 24, 720)
    peintre.peindre(m, Math.round(largeur * devicePixelRatio)).then((canvas) => {
      canvas.className = 'tranche'
      canvas.style.width = `${largeur}px`
      canvas.setAttribute('aria-label', m.lignes.map((l) => l.texte).join(' '))
      c!.append(canvas)
    })
    cartes.set(i, c)
    piste.append(c)
    return c
  }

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
