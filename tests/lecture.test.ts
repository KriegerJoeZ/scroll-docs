import { expect, it } from 'vitest'
import { deplacer, indexDe } from '../src/coeur/lecture'

it('avance, recule et reste dans les bornes', () => {
  expect(deplacer(0, 1, 2)).toBe(1)
  expect(deplacer(1, 5, 2)).toBe(2)
  expect(deplacer(1, -5, 2)).toBe(0)
})

it('retrouve le morceau qui contient un repère', () => {
  const debuts = [0, 40, 95, 160]
  expect([0, 39, 40, 100, 999].map((r) => indexDe(debuts, r))).toEqual([0, 0, 1, 2, 3])
})
