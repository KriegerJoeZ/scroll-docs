/** Préférences d'affichage du texte, gardées sur le téléphone. */
export interface Police { id: string; nom: string; pile: string }

export const POLICES: Police[] = [
  { id: 'classique', nom: 'Classique', pile: "Georgia, 'Noto Serif', 'Times New Roman', serif" },
  { id: 'moderne', nom: 'Moderne', pile: "system-ui, Roboto, 'Segoe UI', 'Helvetica Neue', sans-serif" },
  { id: 'lisible', nom: 'Lisible', pile: "Verdana, Tahoma, 'Noto Sans', 'DejaVu Sans', sans-serif" },
  { id: 'machine', nom: 'Machine', pile: "ui-monospace, 'Roboto Mono', Consolas, 'Courier New', monospace" },
]

export const TAILLE_MIN = 14
export const TAILLE_MAX = 40
export const bornerTaille = (t: number) => Math.round(Math.min(TAILLE_MAX, Math.max(TAILLE_MIN, t)))

export interface Preferences { police: string; taille: number }

const CLE = 'scroll-docs:preferences'
const DEFAUT: Preferences = { police: 'classique', taille: 20 }

export function lirePreferences(): Preferences {
  try {
    const p = { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') } as Preferences
    if (!POLICES.some((x) => x.id === p.police)) p.police = DEFAUT.police
    p.taille = bornerTaille(Number(p.taille) || DEFAUT.taille)
    return p
  } catch {
    return { ...DEFAUT }
  }
}

export function appliquerPreferences(p: Preferences) {
  localStorage.setItem(CLE, JSON.stringify(p))
  const s = document.documentElement.style
  s.setProperty('--police', (POLICES.find((x) => x.id === p.police) ?? POLICES[0]).pile)
  s.setProperty('--taille', `${p.taille}px`)
}
