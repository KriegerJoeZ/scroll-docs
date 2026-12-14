/** Glissements verticaux et horizontaux, molette et clavier, ramenés à quatre intentions. */
export interface Intentions {
  suivre?(dy: number): void
  vertical(sens: 1 | -1): void
  lateral?(sens: 1 | -1): void
  relacher?(): void
}

export function ecouterGestes(zone: HTMLElement, f: Intentions): () => void {
  let x = 0, y = 0, t = 0, actif = false, axe: 'x' | 'y' | null = null
  const bas = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return
    actif = true; axe = null; x = e.clientX; y = e.clientY; t = performance.now()
    zone.setPointerCapture(e.pointerId)
  }
  const bouge = (e: PointerEvent) => {
    if (!actif) return
    const dx = e.clientX - x, dy = e.clientY - y
    if (!axe && Math.hypot(dx, dy) > 8) axe = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x'
    if (axe === 'y') f.suivre?.(dy)
  }
  const haut = (e: PointerEvent) => {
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
    const maintenant = Date.now()
    if (maintenant - derniere < 380 || Math.abs(e.deltaY) < 4) return
    derniere = maintenant
    f.vertical(e.deltaY > 0 ? 1 : -1)
  }
  const touche = (e: KeyboardEvent) => {
    const sens = ({ ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 } as Record<string, 1 | -1>)[e.key]
    if (sens) { e.preventDefault(); f.vertical(sens) }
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
