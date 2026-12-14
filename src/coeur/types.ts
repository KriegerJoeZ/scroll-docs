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
  /** Première ligne d'un bloc (ouvre un paragraphe). */
  debut?: boolean
  /** Ligne d'un titre. */
  titre?: boolean
  /** Niveau du titre : 1 pour une grande partie, 2 pour une sous-partie… */
  niveau?: number
}

/** Rectangle d'une page, en points, y compté depuis le haut. */
export interface Region { page: number; x0: number; y0: number; x1: number; y1: number }

/** Figure, schéma, tableau ou formule : montré en image, hors du fil texte. */
export interface Visuel extends Region { nature: 'figure' | 'tableau' | 'formule' }

export interface Bloc {
  type: 'titre' | 'paragraphe' | 'visuel'
  lignes: Ligne[]
  visuel?: Visuel
}

/** Un paragraphe du texte composé du document (ou un visuel, à sa place dans le fil). */
export interface Paragraphe {
  titre: boolean
  texte: string
  niveau?: number
  visuel?: Visuel
}

/** Une entrée de l'écran Sommaire. */
export interface Partie { titre: string; niveau: number; repere: number }

/** Un bout de paragraphe placé dans un morceau. */
export interface Segment extends Paragraphe {
  /** Repère du premier caractère dans le texte du document. */
  debut: number
  /** Suite d'un paragraphe commencé dans le morceau précédent. */
  suite: boolean
}

/** Ce qui occupe un écran dans le fil texte ; recalculé selon la taille du texte et de l'écran. */
export interface Morceau {
  id: number
  debut: number
  paragraphes: Segment[]
  mots: number
  partie?: string
}

/** Position dans les deux fils. Le repère (rang d'un caractère du texte) survit au zoom. */
export interface EtatDeLecture {
  repere: number
  positionVisuels: number
}
