import { describe, expect, it } from 'vitest'
import { decouper } from '../src/coeur/decoupeur'
import type { Bloc, Ligne } from '../src/coeur/types'

let n = 0
const ligne = (texte = 'un mot de plus') => ({ page: 1, x0: 0, x1: 100, y0: n, y1: ++n, texte }) as Ligne
const para = (k: number, fin = 'fin.'): Bloc => ({
  type: 'paragraphe',
  lignes: Array.from({ length: k }, (_, i) => ligne(i === k - 1 ? fin : 'suite du texte')),
})
const R = { lignesMin: 3, lignesMax: 6 }
const toutes = (m: { lignes: Ligne[] }[]) => m.flatMap((x) => x.lignes)

describe('decouper', () => {
  it('garde toutes les lignes, dans l’ordre, sans doublon', () => {
    const blocs = [para(2), para(9), para(1), para(4)]
    expect(toutes(decouper(blocs, R))).toMatchObject(blocs.flatMap((b) => b.lignes))
  })

  it('ne dépasse jamais la taille maximale', () => {
    const m = decouper([para(20), para(7), para(13)], R)
    expect(Math.max(...m.map((x) => x.lignes.length))).toBeLessThanOrEqual(6)
  })

  it('regroupe les paragraphes courts', () => {
    expect(decouper([para(2), para(2), para(2)], R)).toHaveLength(1)
  })

  it('ouvre un morceau sur chaque titre et note la partie', () => {
    const titre: Bloc = { type: 'titre', lignes: [ligne('Chapitre 1')] }
    const m = decouper([para(2), titre, para(2)], R)
    expect(m).toHaveLength(2)
    expect(m[1].lignes[0].texte).toBe('Chapitre 1')
    expect(m[1].partie).toBe('Chapitre 1')
  })

  it('coupe de préférence après une fin de phrase', () => {
    const lignes = ['a', 'b', 'c', 'phrase finie.', 'e', 'f', 'g', 'h'].map((t) => ligne(t))
    const m = decouper([{ type: 'paragraphe', lignes }], R)
    expect(m[0].lignes.at(-1)!.texte).toBe('phrase finie.')
  })

  it('compte les mots', () => {
    expect(decouper([{ type: 'paragraphe', lignes: [ligne('trois mots ici')] }], R)[0].mots).toBe(3)
  })

  it('rend un document vide sans morceau', () => {
    expect(decouper([], R)).toEqual([])
  })
})
