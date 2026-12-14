import type { Bloc, Ligne, Paragraphe, Partie } from './types'
import { reperes } from './decoupeur'

/** Mot coupé en fin de ligne : « infor- » suivi de « mation ». */
const COUPURE = /\p{L}-$/u
const SUITE_MINUSCULE = /^\p{Ll}/u

/** Recolle des lignes en paragraphes de texte, prêts à afficher dans n'importe quelle police. */
export function composer(lignes: Ligne[]): Paragraphe[] {
  const paragraphes: Paragraphe[] = []
  lignes.forEach((l, i) => {
    const titre = !!l.titre
    const dernier = paragraphes[paragraphes.length - 1]
    if (!dernier || (i > 0 && l.debut) || dernier.titre !== titre) {
      paragraphes.push(titre ? { titre, texte: l.texte, niveau: l.niveau ?? 1 } : { titre, texte: l.texte })
      return
    }
    if (!COUPURE.test(dernier.texte)) dernier.texte += ` ${l.texte}`
    else if (SUITE_MINUSCULE.test(l.texte)) dernier.texte = dernier.texte.slice(0, -1) + l.texte
    else dernier.texte += l.texte
  })
  return paragraphes
}

/** Texte composé d'un document entier, à partir des blocs de son lecteur ; les visuels gardent leur place. */
export function composerBlocs(blocs: Bloc[]): Paragraphe[] {
  const sortie: Paragraphe[] = []
  let lignes: Ligne[] = []
  const vider = () => { sortie.push(...composer(lignes)); lignes = [] }
  for (const b of blocs) {
    if (b.visuel) { vider(); sortie.push({ titre: false, texte: '', visuel: b.visuel }); continue }
    lignes.push(...b.lignes.map((l, k) => ({ ...l, debut: k === 0, titre: b.type === 'titre' || l.titre })))
  }
  vider()
  return sortie
}

/** Le sommaire du document : ses titres, leur niveau et l'endroit du texte où ils mènent. */
export function sommaire(paragraphes: Paragraphe[]): Partie[] {
  const r = reperes(paragraphes)
  return paragraphes.flatMap((p, i) => (p.titre ? [{ titre: p.texte, niveau: p.niveau ?? 1, repere: r[i] }] : []))
}
