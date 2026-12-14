import type { Morceau, Paragraphe, Segment } from './types'

/** Change à chaque évolution du texte composé : le cache est alors refait. */
export const VERSION_DECOUPEUR = 4
/** Plafond d'un morceau, pour garder le rythme d'un fil même en petite police. */
export const MOTS_MAX = 60

/** Mesure fournie par l'écran : ces paragraphes tiennent-ils dans un écran ? */
export type Tient = (paragraphes: Segment[], partie?: string) => boolean

const compter = (t: string) => t.match(/\S+/g)?.length ?? 0
const motsDe = (s: Segment[]) => s.reduce((n, x) => n + compter(x.texte), 0)

/** Coupe un paragraphe en phrases ; mises bout à bout, elles redonnent le paragraphe exact. */
export const phrases = (texte: string): string[] => texte.split(/(?<=[.!?…](?:[\s\u00a0\u202f]*[»"”’)\]])*\s+)(?![\s»"”’)\]])/).filter(Boolean)

/** Repère du premier caractère de chaque paragraphe (un séparateur compte entre deux paragraphes). */
export function reperes(paragraphes: Paragraphe[]): number[] {
  let o = 0
  return paragraphes.map((p) => { const d = o; o += p.texte.length + 1; return d })
}

/**
 * Découpe le texte en morceaux qui tiennent à l'écran.
 * Règles : un titre ouvre un morceau ; jamais de coupe au milieu d'une phrase, sauf phrase plus grande
 * que l'écran ; un morceau ne dépasse pas `motsMax` ; on préfère finir un morceau en fin de paragraphe.
 */
export function decouper(paragraphes: Paragraphe[], tient: Tient, motsMax = MOTS_MAX): Morceau[] {
  const sortie: Morceau[] = []
  const debuts = reperes(paragraphes)
  let cur: Segment[] = []
  let partie: string | undefined
  let partieDuMorceau: string | undefined

  const fermer = () => {
    if (!cur.length) return
    const segs = cur.map((s) => ({ ...s, texte: s.texte.trim() }))
    sortie.push({ id: sortie.length, debut: segs[0].debut, paragraphes: segs, mots: motsDe(segs), partie: partieDuMorceau })
    cur = []
  }
  const avec = (seg: Segment, colle: boolean): Segment[] => {
    if (!colle) return [...cur, seg]
    const der = cur[cur.length - 1]
    return [...cur.slice(0, -1), { ...der, texte: der.texte + seg.texte }]
  }
  const poser = (seg: Segment, colle: boolean) => {
    let essai = avec(seg, colle)
    if (cur.length && (motsDe(essai) > motsMax || !tient(essai, partieDuMorceau))) {
      fermer()
      essai = [seg]
    }
    if (!cur.length) partieDuMorceau = partie
    if (essai.length === 1 && !tient(essai, partieDuMorceau)) return poserParMots(essai[0])
    cur = essai
  }
  /** Phrase plus grande que l'écran : coupée entre deux mots. */
  const poserParMots = (seg: Segment) => {
    let bout = '', debut = seg.debut
    for (const mot of seg.texte.split(/(?<=\s)/)) {
      const essai = { ...seg, texte: bout + mot, debut, suite: seg.suite || debut > seg.debut }
      if (bout && !tient([essai], partieDuMorceau)) {
        cur = [{ ...essai, texte: bout }]
        fermer()
        partieDuMorceau = partie
        debut += bout.length
        bout = mot
      } else bout += mot
    }
    cur = [{ ...seg, texte: bout, debut, suite: seg.suite || debut > seg.debut }]
  }

  paragraphes.forEach((p, i) => {
    if (p.visuel) {
      // Un visuel occupe toujours un écran à lui seul.
      fermer()
      partieDuMorceau = partie
      cur = [{ titre: false, texte: '', debut: debuts[i], suite: false, visuel: p.visuel }]
      fermer()
      return
    }
    if (p.titre) {
      fermer()
      partie = p.texte
      partieDuMorceau = partie
      cur = [{ titre: true, texte: p.texte, niveau: p.niveau, debut: debuts[i], suite: false }]
      return
    }
    const der = cur[cur.length - 1]
    if (der && !der.titre && motsDe(cur) >= motsMax * 0.6) fermer()
    let o = debuts[i]
    phrases(p.texte).forEach((ph, k) => {
      poser({ titre: false, texte: ph, debut: o, suite: false }, k > 0 && cur.length > 0)
      // Un morceau qui commence au milieu d'un paragraphe en est la suite.
      if (cur.length === 1 && cur[0].debut > debuts[i]) cur[0] = { ...cur[0], suite: true }
      o += ph.length
    })
  })
  fermer()
  return sortie
}
