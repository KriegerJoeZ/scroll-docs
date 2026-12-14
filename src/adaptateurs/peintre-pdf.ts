import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Ligne } from '../coeur/types'
import type { Page } from '../lecteurs/pdf'

const MARGE = 6 // points autour de la colonne et des lignes

/** Dessine une région de page (figure, tableau, pour la zone visuels) à la largeur voulue, en gardant les pages récentes en cache. */
export class PeintrePdf {
  private cache = new Map<string, Promise<HTMLCanvasElement>>()
  constructor(private doc: PDFDocumentProxy, private pages: Page[]) {}

  private pageDessinee(numero: number, echelle: number) {
    const cle = `${numero}@${echelle.toFixed(3)}`
    let p = this.cache.get(cle)
    if (!p) {
      p = (async () => {
        const page = await this.doc.getPage(numero)
        const viewport = page.getViewport({ scale: echelle })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        await page.render({ canvas, viewport }).promise
        return canvas
      })()
      this.cache.set(cle, p)
      if (this.cache.size > 6) this.cache.delete(this.cache.keys().next().value!)
    }
    return p
  }

  /** Rend une image de la région, large de `largeurPx` pixels réels. */
  async peindre(region: Ligne[], largeurPx: number): Promise<HTMLCanvasElement> {
    const segments = [...new Set(region.map((l) => l.page))].map((numero) => {
      const lignes = region.filter((l) => l.page === numero)
      const page = this.pages[numero - 1]
      const x0 = Math.max(0, page.xMin - MARGE)
      const x1 = Math.min(page.largeur, page.xMax + MARGE)
      const y0 = Math.max(0, Math.min(...lignes.map((l) => l.y0)) - MARGE)
      const y1 = Math.min(page.hauteur, Math.max(...lignes.map((l) => l.y1)) + MARGE)
      return { numero, x0, x1, y0, y1, echelle: largeurPx / (x1 - x0) }
    })
    const sortie = document.createElement('canvas')
    sortie.width = largeurPx
    sortie.height = Math.ceil(segments.reduce((h, s) => h + (s.y1 - s.y0) * s.echelle, 0))
    const ctx = sortie.getContext('2d')!
    let y = 0
    for (const s of segments) {
      const source = await this.pageDessinee(s.numero, s.echelle)
      const h = (s.y1 - s.y0) * s.echelle
      ctx.drawImage(source, s.x0 * s.echelle, s.y0 * s.echelle, largeurPx, h, 0, y, largeurPx, h)
      y += h
    }
    return sortie
  }
}
