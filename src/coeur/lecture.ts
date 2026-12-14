import type { EtatDeLecture } from './types'

export const ETAT_INITIAL: EtatDeLecture = { repere: 0, positionVisuels: 0 }

/** Rang du morceau qui contient le repère (les débuts sont croissants). */
export function indexDe(debuts: number[], repere: number): number {
  let bas = 0, haut = debuts.length - 1, trouve = 0
  while (bas <= haut) {
    const m = (bas + haut) >> 1
    if (debuts[m] <= repere) { trouve = m; bas = m + 1 } else haut = m - 1
  }
  return trouve
}

/** Avance ou recule, sans sortir des bornes [0, dernier]. */
export const deplacer = (index: number, delta: number, dernier: number) => Math.max(0, Math.min(dernier, index + delta))
