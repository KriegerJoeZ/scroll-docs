// Vocabulaire du métier (voir ARCHITECTURE - SCROLL DOCS, 2.1).
export type Famille = 'flux' | 'page'

/** Une ligne de texte. Coordonnées en points PDF, y compté depuis le haut de la page. */
export interface Ligne {
  page: number
  x0: number
  x1: number
  y0: number
  y1: number
  texte: string
  /** Première ligne d'un bloc (ouvre un paragraphe à l'affichage). */
  debut?: boolean
  /** Ligne d'un titre. */
  titre?: boolean
}

export interface Bloc {
  type: 'titre' | 'paragraphe'
  lignes: Ligne[]
}

/** Ce qui occupe un écran dans le fil texte. */
export interface Morceau {
  id: number
  lignes: Ligne[]
  mots: number
  partie?: string
}

export interface Reglages {
  lignesMin: number
  lignesMax: number
}

export const REGLAGES_DEFAUT: Reglages = { lignesMin: 3, lignesMax: 6 }

/** Un paragraphe prêt à afficher en texte. */
export interface Paragraphe {
  titre: boolean
  texte: string
}

/** Position dans les deux fils. */
export interface EtatDeLecture {
  position: number
  positionVisuels: number
}
