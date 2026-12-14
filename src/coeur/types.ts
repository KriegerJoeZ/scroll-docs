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
}

export interface Bloc {
  type: 'titre' | 'paragraphe'
  lignes: Ligne[]
}

/** Un paragraphe du texte composé du document. */
export interface Paragraphe {
  titre: boolean
  texte: string
}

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
