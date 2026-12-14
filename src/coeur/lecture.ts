import type { EtatDeLecture } from './types'

export const ETAT_INITIAL: EtatDeLecture = { position: 0, positionVisuels: 0 }

/** Avance (delta > 0) ou recule dans le fil texte, sans sortir du document. */
export function deplacer(etat: EtatDeLecture, delta: number, total: number): EtatDeLecture {
  const position = Math.max(0, Math.min(total - 1, etat.position + delta))
  return position === etat.position ? etat : { ...etat, position }
}
