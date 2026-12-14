import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist'
import type { TextItem } from 'pdfjs-dist/types/src/display/api'
import urlTravailleur from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { Bloc, Ligne } from '../coeur/types'

GlobalWorkerOptions.workerSrc = urlTravailleur

/** Dimensions d'une page et bornes horizontales de sa colonne de texte. */
export interface Page { largeur: number; hauteur: number; xMin: number; xMax: number }

export type ErreurLecture = 'scanne' | 'protege' | 'illisible'
export class LectureImpossible extends Error {
  constructor(public code: ErreurLecture) { super(code) }
}

/** Le pdf.js garde le tampon qu'on lui donne : on lui passe toujours une copie. */
export const ouvrirPdf = (octets: Uint8Array): Promise<PDFDocumentProxy> =>
  getDocument({ data: octets.slice() }).promise.catch((e) => {
    throw new LectureImpossible(e?.name === 'PasswordException' ? 'protege' : 'illisible')
  })

const mediane = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0

interface LigneBrute extends Ligne { taille: number }

/** Regroupe les fragments de texte d'une page en lignes, de haut en bas. */
function lignesDeLaPage(items: TextItem[], numero: number, hauteur: number): LigneBrute[] {
  const frag = items
    .filter((i) => i.str.trim() && Math.abs(i.transform[1]) < 0.01)
    .map((i) => {
      const taille = Math.hypot(i.transform[2], i.transform[3]) || i.height
      const base = hauteur - i.transform[5]
      return { x0: i.transform[4], x1: i.transform[4] + i.width, base, taille, str: i.str.replace(/[\uFB00-\uFB06]/g, (c) => c.normalize('NFKC')) }
    })
    .sort((a, b) => a.base - b.base || a.x0 - b.x0)
  const lignes: LigneBrute[] = []
  let cur: typeof frag = []
  const pousser = () => {
    if (!cur.length) return
    cur.sort((a, b) => a.x0 - b.x0)
    const taille = Math.max(...cur.map((f) => f.taille))
    const base = Math.max(...cur.map((f) => f.base))
    let texte = ''
    cur.forEach((f, k) => { texte += (k && f.x0 - cur[k - 1].x1 > taille * 0.15 && !texte.endsWith(' ') ? ' ' : '') + f.str })
    lignes.push({
      page: numero, taille, texte: texte.replace(/\s+/g, ' ').trim(),
      x0: Math.min(...cur.map((f) => f.x0)), x1: Math.max(...cur.map((f) => f.x1)),
      y0: base - taille * 0.9, y1: base + taille * 0.28,
    })
    cur = []
  }
  for (const f of frag) {
    if (cur.length && Math.abs(f.base - cur[0].base) > cur[0].taille * 0.5) pousser()
    cur.push(f)
  }
  pousser()
  // Numéros de page seuls en haut ou en bas : retirés du fil de lecture.
  return lignes.filter((l) => !(/^\d{1,4}$/.test(l.texte) && (l.y0 < hauteur * 0.1 || l.y1 > hauteur * 0.9)))
}

/** Lit un PDF numérique à une colonne et le traduit en blocs. */
export async function lirePdf(doc: PDFDocumentProxy): Promise<{ blocs: Bloc[]; pages: Page[] }> {
  const pages: Page[] = []
  const toutes: LigneBrute[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const { width, height } = page.getViewport({ scale: 1 })
    const contenu = await page.getTextContent()
    const lignes = lignesDeLaPage(contenu.items.filter((i): i is TextItem => 'str' in i), n, height)
    pages.push({
      largeur: width, hauteur: height,
      xMin: lignes.length ? Math.min(...lignes.map((l) => l.x0)) : 0,
      xMax: lignes.length ? Math.max(...lignes.map((l) => l.x1)) : width,
    })
    toutes.push(...lignes)
    page.cleanup()
  }
  if (!toutes.length) throw new LectureImpossible('scanne')

  const corps = mediane(toutes.map((l) => l.taille))
  const interligne = mediane(toutes.slice(1).map((l, i) => l.page === toutes[i].page ? l.y0 - toutes[i].y0 : NaN).filter((v) => v > 0))
  const blocs: Bloc[] = []
  toutes.forEach((l, i) => {
    const p = toutes[i - 1]
    const titre = l.taille > corps * 1.2
    const nouveau = !p || titre !== (p.taille > corps * 1.2) ||
      (l.page === p.page && l.y0 - p.y0 > interligne * 1.35)
    if (nouveau) blocs.push({ type: titre ? 'titre' : 'paragraphe', lignes: [] })
    const { taille: _t, ...ligne } = l
    blocs[blocs.length - 1].lignes.push(ligne)
  })
  return { blocs, pages }
}
