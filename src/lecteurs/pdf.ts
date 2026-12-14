import { getDocument, GlobalWorkerOptions, OPS, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist'
import type { TextItem } from 'pdfjs-dist/types/src/display/api'
import urlTravailleur from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { marquerTitres, mediane, retirerEnTetes, retirerSommaires, type EntreePlan, type LigneLue } from '../coeur/structure'
import type { Bloc, Ligne, Region, Visuel } from '../coeur/types'

GlobalWorkerOptions.workerSrc = urlTravailleur

export type ErreurLecture = 'scanne' | 'protege' | 'illisible'
export class LectureImpossible extends Error {
  constructor(public code: ErreurLecture) { super(code) }
}

/** Zone trouvée sur une page par le modèle de mise en page (couche 2). */
export interface Zone extends Region { nature: 'figure' | 'tableau' | 'formule' | 'entete' | 'legende' | 'titre' | 'texte' }
/** Regarde une page dessinée et rend ses zones. Fourni par l'adaptateur du modèle, s'il est disponible. */
export type AnalyseurDePage = (page: PDFPageProxy) => Promise<Zone[]>

/** Le pdf.js garde le tampon qu'on lui donne : on lui passe toujours une copie. */
export const ouvrirPdf = (octets: Uint8Array): Promise<PDFDocumentProxy> =>
  getDocument({ data: octets.slice() }).promise.catch((e) => {
    throw new LectureImpossible(e?.name === 'PasswordException' ? 'protege' : 'illisible')
  })

/** Les ligatures typographiques (ﬁ, ﬂ…) redeviennent des lettres simples, pour que toute police les affiche. */
const deligaturer = (s: string) => s.replace(/[ﬀ-ﬆ]/g, (c) => c.normalize('NFKC'))

/** Regroupe les fragments de texte d'une page en lignes, de haut en bas. */
function lignesDeLaPage(items: TextItem[], numero: number, hauteur: number): LigneLue[] {
  const frag = items
    .filter((i) => i.str.trim() && Math.abs(i.transform[1]) < 0.01)
    .map((i) => {
      const taille = Math.hypot(i.transform[2], i.transform[3]) || i.height
      return { x0: i.transform[4], x1: i.transform[4] + i.width, base: hauteur - i.transform[5], taille, str: deligaturer(i.str) }
    })
    .sort((a, b) => a.base - b.base || a.x0 - b.x0)
  const lignes: LigneLue[] = []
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
  return lignes
}

/** Une page qui contient des images ou des dessins mérite le regard du modèle de mise en page. */
async function aDesDessins(page: PDFPageProxy): Promise<boolean> {
  const { fnArray } = await page.getOperatorList()
  let chemins = 0
  for (const f of fnArray) {
    if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject) return true
    if (f === OPS.constructPath) chemins++
  }
  return chemins > 10
}

/** Plan intégré au PDF (ses signets), chaque entrée placée sur sa page. */
async function lirePlan(doc: PDFDocumentProxy, hauteurs: number[]): Promise<EntreePlan[]> {
  const sortie: EntreePlan[] = []
  const parcourir = async (items: Awaited<ReturnType<PDFDocumentProxy['getOutline']>> | null, niveau: number) => {
    for (const e of items ?? []) {
      try {
        const dest = typeof e.dest === 'string' ? await doc.getDestination(e.dest) : e.dest
        if (dest?.[0]) {
          const page = (typeof dest[0] === 'number' ? dest[0] : await doc.getPageIndex(dest[0])) + 1
          const haut = dest[1]?.name === 'XYZ' && typeof dest[3] === 'number' ? hauteurs[page - 1] - dest[3] : undefined
          sortie.push({ titre: e.title, niveau, page, y: haut })
        }
      } catch { /* signet sans destination lisible : ignoré */ }
      await parcourir(e.items, niveau + 1)
    }
  }
  await parcourir(await doc.getOutline().catch(() => null), 0)
  return sortie
}

const centreDans = (l: Ligne, z: Region) => {
  const x = (l.x0 + l.x1) / 2, y = (l.y0 + l.y1) / 2
  return l.page === z.page && x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1
}

export interface Lecture { blocs: Bloc[]; pagesAnalysees: number }

/**
 * Lit un PDF numérique et le traduit en blocs, en trois temps :
 * lignes de chaque page ; structure intégrée (plan, sommaire imprimé, en-têtes) ;
 * zones du modèle de mise en page sur les pages dessinées, si un analyseur est fourni.
 */
export async function lirePdf(doc: PDFDocumentProxy, analyser?: AnalyseurDePage, progression?: (fait: number, total: number) => void): Promise<Lecture> {
  const hauteurs: number[] = []
  let lignes: LigneLue[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const { height } = page.getViewport({ scale: 1 })
    hauteurs.push(height)
    const contenu = await page.getTextContent()
    lignes.push(...lignesDeLaPage(contenu.items.filter((i): i is TextItem => 'str' in i), n, height))
    page.cleanup()
  }
  if (!lignes.length) throw new LectureImpossible('scanne')

  lignes = retirerSommaires(retirerEnTetes(lignes, hauteurs))
  const plan = await lirePlan(doc, hauteurs)

  // Couche 2 : le modèle regarde les pages dessinées et désigne figures, tableaux, en-têtes, titres.
  const visuels: Visuel[] = []
  const titresVus = new Set<LigneLue>()
  let pagesAnalysees = 0
  if (analyser) {
    const pagesTexte = new Set(lignes.map((l) => l.page))
    const aRegarder: number[] = []
    for (const n of pagesTexte) if (await aDesDessins(await doc.getPage(n))) aRegarder.push(n)
    for (const [k, n] of aRegarder.entries()) {
      progression?.(k, aRegarder.length)
      const zones = await analyser(await doc.getPage(n))
      pagesAnalysees++
      const aRetirer = zones.filter((z) => z.nature === 'figure' || z.nature === 'tableau' || z.nature === 'formule' || z.nature === 'entete')
      lignes = lignes.filter((l) => !aRetirer.some((z) => centreDans(l, z)))
      for (const z of zones) {
        if (z.nature === 'figure' || z.nature === 'tableau' || z.nature === 'formule') visuels.push({ ...z, nature: z.nature })
        if (z.nature === 'titre') for (const l of lignes) if (centreDans(l, z)) titresVus.add(l)
      }
    }
    progression?.(aRegarder.length, aRegarder.length)
  }

  const marquees = marquerTitres(lignes, plan)
  // Sans plan intégré, un titre vu par le modèle compte aussi.
  if (plan.length < 2) marquees.forEach((l, i) => { if (titresVus.has(lignes[i]) && !l.titre) { l.titre = true; l.niveau = 2 } })

  // Lignes et visuels remis dans l'ordre de lecture de chaque page.
  type Element = { page: number; y: number; ligne?: (typeof marquees)[number]; visuel?: Visuel }
  const elements: Element[] = [
    ...marquees.map((l) => ({ page: l.page, y: l.y0, ligne: l })),
    ...visuels.map((v) => ({ page: v.page, y: v.y0, visuel: v })),
  ].sort((a, b) => a.page - b.page || a.y - b.y)

  const corps = marquees.filter((l) => !l.titre).map((l) => l.taille)
  const tailleCorps = mediane(corps)
  const interligne = mediane(marquees.slice(1).map((l, i) => (l.page === marquees[i].page ? l.y0 - marquees[i].y0 : NaN)).filter((v) => v > 0)) || tailleCorps * 1.4
  const blocs: Bloc[] = []
  let precedente: (typeof marquees)[number] | undefined
  for (const e of elements) {
    if (e.visuel) { blocs.push({ type: 'visuel', lignes: [], visuel: e.visuel }); precedente = undefined; continue }
    const l = e.ligne!
    const p = precedente
    const nouveau = !p || !!l.titre !== !!p.titre || l.niveau !== p.niveau ||
      l.page !== p.page && !l.titre && /[.!?:»"”]$/.test(p.texte) ||
      (l.page === p.page && l.y0 - p.y0 > interligne * 1.35)
    if (nouveau) blocs.push({ type: l.titre ? 'titre' : 'paragraphe', lignes: [] })
    const { taille: _t, ...ligne } = l
    blocs[blocs.length - 1].lignes.push(ligne)
    precedente = l
  }
  return { blocs, pagesAnalysees }
}
