import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Region } from '../coeur/types'

const MARGE = 6 // points autour de la région

/** Dessine une région de page (figure, tableau, formule) à la largeur voulue, en gardant les pages récentes en cache. */
export class PeintrePdf {
  private cache = new Map<string, Promise<HTMLCanvasElement>>()
  constructor(private doc: PDFDocumentProxy) {}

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
      if (this.cache.size > 4) this.cache.delete(this.cache.keys().next().value!)
    }
    return p
  }

  /** Rend une image de la région, large de `largeurPx` pixels réels. */
  async peindre(r: Region, largeurPx: number): Promise<HTMLCanvasElement> {
    const page = await this.doc.getPage(r.page)
    const { width, height } = page.getViewport({ scale: 1 })
    const x0 = Math.max(0, r.x0 - MARGE), x1 = Math.min(width, r.x1 + MARGE)
    const y0 = Math.max(0, r.y0 - MARGE), y1 = Math.min(height, r.y1 + MARGE)
    const echelle = largeurPx / (x1 - x0)
    const source = await this.pageDessinee(r.page, echelle)
    const sortie = document.createElement('canvas')
    sortie.width = largeurPx
    sortie.height = Math.ceil((y1 - y0) * echelle)
    sortie.getContext('2d')!.drawImage(source, x0 * echelle, y0 * echelle, largeurPx, sortie.height, 0, 0, largeurPx, sortie.height)
    return sortie
  }
}
