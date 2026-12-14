import { describe, expect, it } from 'vitest'
import { decouper, phrases, reperes, type Tient } from '../src/coeur/decoupeur'
import type { Paragraphe } from '../src/coeur/types'

const p = (texte: string): Paragraphe => ({ titre: false, texte })
const t = (texte: string): Paragraphe => ({ titre: true, texte })
/** Écran factice : tient tant que le texte fait au plus `n` caractères. */
const ecran = (n: number): Tient => (segs) => segs.reduce((s, x) => s + x.texte.length, 0) <= n
const phrase = (k: number) => `Phrase numéro ${k} assez courte.`
const texteDe = (m: ReturnType<typeof decouper>) => m.flatMap((x) => x.paragraphes.map((s) => s.texte)).join(' ')

describe('phrases', () => {
  it('coupe après la ponctuation et redonne le texte exact', () => {
    const texte = 'Une phrase. Une autre ! Et « une troisième ? » Fin'
    expect(phrases(texte)).toEqual(['Une phrase. ', 'Une autre ! ', 'Et « une troisième ? » ', 'Fin'])
    expect(phrases(texte).join('')).toBe(texte)
  })
})

describe('decouper', () => {
  const doc = [t('Titre'), p([1, 2, 3, 4, 5, 6].map(phrase).join(' ')), p(phrase(7)), t('Deux'), p(phrase(8))]

  it('garde tout le texte, dans l’ordre', () => {
    const tout = doc.map((x) => x.texte).join(' ')
    expect(texteDe(decouper(doc, ecran(10_000)))).toBe(tout)
    expect(texteDe(decouper(doc, ecran(70)))).toBe(tout)
  })

  it('chaque morceau tient à l’écran et ne coupe pas de phrase', () => {
    for (const m of decouper(doc, ecran(70))) {
      expect(ecran(70)(m.paragraphes)).toBe(true)
      for (const s of m.paragraphes) if (!s.titre) expect(s.texte).toMatch(/[.!?]$/)
    }
  })

  it('une plus grande police donne plus de morceaux', () => {
    expect(decouper(doc, ecran(70)).length).toBeGreaterThan(decouper(doc, ecran(400)).length)
  })

  it('un titre ouvre un morceau et donne la partie', () => {
    const m = decouper(doc, ecran(10_000))
    expect(m.map((x) => x.paragraphes[0].texte)).toEqual(['Titre', 'Deux'])
    expect(m[1].partie).toBe('Deux')
  })

  it('plafonne le nombre de mots', () => {
    const long = [p(Array.from({ length: 40 }, (_, k) => phrase(k)).join(' '))]
    for (const m of decouper(long, ecran(100_000), 30)) expect(m.mots).toBeLessThanOrEqual(30)
  })

  it('marque la suite d’un paragraphe coupé et donne le bon repère', () => {
    const m = decouper([p('Un. Deux. Trois.')], ecran(10))
    expect(m.map((x) => [x.paragraphes[0].texte, x.paragraphes[0].suite, x.debut])).toEqual([['Un. Deux.', false, 0], ['Trois.', true, 10]])
  })

  it('coupe entre deux mots une phrase plus grande que l’écran', () => {
    const m = decouper([p('aaaa bbbb cccc dddd eeee')], ecran(10))
    expect(m.length).toBeGreaterThan(1)
    expect(texteDe(m)).toBe('aaaa bbbb cccc dddd eeee')
  })

  it('rend un document vide sans morceau', () => {
    expect(decouper([], ecran(100))).toEqual([])
  })

  it('les repères comptent un séparateur entre paragraphes', () => {
    expect(reperes([p('abc'), p('de'), p('f')])).toEqual([0, 4, 7])
  })
})

describe('decouper, visuels', () => {
  it('un visuel occupe un écran à lui seul, à sa place', () => {
    const visuel = { page: 1, x0: 0, y0: 0, x1: 10, y1: 10, nature: 'figure' as const }
    const m = decouper([p('Avant.'), { titre: false, texte: '', visuel }, p('Après.')], ecran(1000))
    expect(m.map((x) => (x.paragraphes[0].visuel ? 'visuel' : x.paragraphes[0].texte))).toEqual(['Avant.', 'visuel', 'Après.'])
  })
})
