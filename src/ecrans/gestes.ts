/** Glissements, pincement, molette et clavier, ramenés à quelques intentions. */
export interface Intentions {
  suivre?(dy: number): void
  vertical(sens: 1 | -1): void
  lateral?(sens: 1 | -1): void
  relacher?(): void
  /** Pincement à deux doigts (ou Ctrl + molette, + et −) : rapport de taille, et `fini` au lâcher. */
  pincer?(rapport: number, fini: boolean): void
}

export function ecouterGestes(zone: HTMLElement, f: Intentions): () => void {
  let x = 0, y = 0, t = 0, actif = false, axe: 'x' | 'y' | null = null
  const doigts = new Map<number, { x: number; y: number }>()
  let ecart0 = 0, rapport = 1
  const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const bas = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return
    zone.setPointerCapture(e.pointerId)
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (doigts.size === 2 && f.pincer) {
      if (actif) { actif = false; f.relacher?.() }
      ecart0 = ecart(); rapport = 1
      return
    }
    if (doigts.size > 1) return
    actif = true; axe = null; x = e.clientX; y = e.clientY; t = performance.now()
  }
  const bouge = (e: PointerEvent) => {
    if (doigts.has(e.pointerId)) doigts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (ecart0 && doigts.size === 2) { rapport = ecart() / ecart0; f.pincer?.(rapport, false); return }
    if (!actif) return
    const dx = e.clientX - x, dy = e.clientY - y
    if (!axe && Math.hypot(dx, dy) > 8) axe = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x'
    if (axe === 'y') f.suivre?.(dy)
  }
  const haut = (e: PointerEvent) => {
    doigts.delete(e.pointerId)
    if (ecart0) {
      if (doigts.size < 2) { f.pincer?.(rapport, true); ecart0 = 0 }
      return
    }
    if (!actif) return
    actif = false
    const dx = e.clientX - x, dy = e.clientY - y
    const rapide = Math.abs(axe === 'x' ? dx : dy) / Math.max(1, performance.now() - t) > 0.45
    if (axe === 'y' && (Math.abs(dy) > zone.clientHeight * 0.18 || (rapide && Math.abs(dy) > 24))) f.vertical(dy < 0 ? 1 : -1)
    else if (axe === 'x' && (Math.abs(dx) > 60 || (rapide && Math.abs(dx) > 24))) f.lateral?.(dx < 0 ? 1 : -1)
    else f.relacher?.()
  }
  let derniere = 0
  const molette = (e: WheelEvent) => {
    e.preventDefault()
    if (e.ctrlKey) { f.pincer?.(e.deltaY < 0 ? 1.08 : 1 / 1.08, true); return }
    const maintenant = Date.now()
    if (maintenant - derniere < 380 || Math.abs(e.deltaY) < 4) return
    derniere = maintenant
    f.vertical(e.deltaY > 0 ? 1 : -1)
  }
  const touche = (e: KeyboardEvent) => {
    const sens = ({ ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 } as Record<string, 1 | -1>)[e.key]
    if (sens) { e.preventDefault(); f.vertical(sens) }
    else if (e.key === '+' || e.key === '=') f.pincer?.(1.1, true)
    else if (e.key === '-') f.pincer?.(1 / 1.1, true)
  }
  zone.addEventListener('pointerdown', bas)
  zone.addEventListener('pointermove', bouge)
  zone.addEventListener('pointerup', haut)
  zone.addEventListener('pointercancel', haut)
  zone.addEventListener('wheel', molette, { passive: false })
  window.addEventListener('keydown', touche)
  return () => {
    zone.removeEventListener('wheel', molette)
    window.removeEventListener('keydown', touche)
  }
}
