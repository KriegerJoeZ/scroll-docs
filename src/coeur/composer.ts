import type { Bloc, Ligne, Paragraphe } from './types'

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
      paragraphes.push({ titre, texte: l.texte })
      return
    }
    if (!COUPURE.test(dernier.texte)) dernier.texte += ` ${l.texte}`
    else if (SUITE_MINUSCULE.test(l.texte)) dernier.texte = dernier.texte.slice(0, -1) + l.texte
    else dernier.texte += l.texte
  })
  return paragraphes
}

/** Texte composé d'un document entier, à partir des blocs de son lecteur. */
export const composerBlocs = (blocs: Bloc[]): Paragraphe[] =>
  composer(blocs.flatMap((b) => b.lignes.map((l, k) => ({ ...l, debut: k === 0, titre: b.type === 'titre' }))))
