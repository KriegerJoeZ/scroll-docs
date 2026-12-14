import { expect, it } from 'vitest'
import { deplacer, ETAT_INITIAL } from '../src/coeur/lecture'

it('avance, recule et reste dans les bornes', () => {
  const e = deplacer(ETAT_INITIAL, 1, 3)
  expect(e.position).toBe(1)
  expect(deplacer(e, 5, 3).position).toBe(2)
  expect(deplacer(e, -5, 3).position).toBe(0)
  expect(ETAT_INITIAL.position).toBe(0)
})
