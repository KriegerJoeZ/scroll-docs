import { describe, expect, it } from 'vitest'
import { composer } from '../src/coeur/composer'
import type { Ligne } from '../src/coeur/types'

const l = (texte: string, plus: Partial<Ligne> = {}): Ligne => ({ page: 1, x0: 0, x1: 1, y0: 0, y1: 1, texte, ...plus })

describe('composer', () => {
  it('recolle les lignes d’un même paragraphe avec une espace', () => {
    expect(composer([l('Le cycle de', { debut: true }), l('l’eau.')])).toEqual([{ titre: false, texte: 'Le cycle de l’eau.' }])
  })
  it('recolle un mot coupé par un tiret en fin de ligne', () => {
    expect(composer([l('une évapo-', { debut: true }), l('ration lente')])[0].texte).toBe('une évaporation lente')
  })
  it('garde le tiret d’un mot composé suivi d’une majuscule', () => {
    expect(composer([l('Jean-', { debut: true }), l('Pierre')])[0].texte).toBe('Jean-Pierre')
  })
  it('sépare les titres et les paragraphes', () => {
    const p = composer([l('Titre', { debut: true, titre: true }), l('Texte', { debut: true }), l('suite'), l('Autre', { debut: true })])
    expect(p).toEqual([{ titre: true, texte: 'Titre', niveau: 1 }, { titre: false, texte: 'Texte suite' }, { titre: false, texte: 'Autre' }])
  })
  it('un morceau qui commence au milieu d’un paragraphe forme quand même un paragraphe', () => {
    expect(composer([l('milieu'), l('fin')])).toEqual([{ titre: false, texte: 'milieu fin' }])
  })
})
