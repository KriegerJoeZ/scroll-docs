import type { Ligne } from './types'

/** Ligne lue sur la page, avec la taille de ses caractères (en points). */
export interface LigneLue extends Ligne { taille: number }

/** Entrée du plan intégré au PDF (ses signets), déjà placée sur sa page. */
export interface EntreePlan { titre: string; niveau: number; page: number; y?: number }

const normaliser = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const gabarit = (t: string) => normaliser(t).replace(/\d+/g, '#')

/**
 * Retire les en-têtes et pieds de page : lignes du haut ou du bas de la page (10 %)
 * dont le texte, chiffres mis à part, revient sur au moins la moitié des pages.
 */
export function retirerEnTetes(lignes: LigneLue[], hauteurs: number[]): LigneLue[] {
  const bord = (l: LigneLue) => { const h = hauteurs[l.page - 1]; return l.y1 < h * 0.1 || l.y0 > h * 0.9 }
  const pages = new Map<string, Set<number>>()
  for (const l of lignes) if (bord(l)) {
    const g = gabarit(l.texte)
    if (!pages.has(g)) pages.set(g, new Set())
    pages.get(g)!.add(l.page)
  }
  const seuil = Math.max(2, hauteurs.length / 2)
  return lignes.filter((l) => !(bord(l) && ((pages.get(gabarit(l.texte))?.size ?? 0) >= seuil || /^\d{1,4}$/.test(l.texte.trim()))))
}

const TITRE_SOMMAIRE = /^(sommaire|table des matieres|contents|table of contents|plan)$/
/** Ligne de sommaire imprimé : un intitulé suivi d'un numéro de page (souvent après des points de conduite). */
const ENTREE_SOMMAIRE = /\D.*?[\s.…·_-]{1,}\d{1,4}$/

/** Retire les pages de sommaire imprimé : le sommaire est donné par l'appli, d'un seul coup d'œil. */
export function retirerSommaires(lignes: LigneLue[]): LigneLue[] {
  const parPage = new Map<number, LigneLue[]>()
  for (const l of lignes) parPage.set(l.page, [...(parPage.get(l.page) ?? []), l])
  const exclues = new Set<number>()
  for (const [page, ls] of parPage) {
    const entrees = ls.filter((l) => ENTREE_SOMMAIRE.test(l.texte.trim())).length
    const titre = ls.slice(0, 3).some((l) => TITRE_SOMMAIRE.test(normaliser(l.texte)))
    if (entrees >= 4 && entrees >= ls.length * (titre ? 0.4 : 0.7)) exclues.add(page)
  }
  return lignes.filter((l) => !exclues.has(l.page))
}

/**
 * Désigne les titres. Avec un plan intégré au PDF, chaque entrée du plan marque la ligne qui lui
 * correspond sur sa page, avec son niveau ; sans plan, une ligne nettement plus grande que le texte
 * courant est un titre.
 */
export function marquerTitres(lignes: LigneLue[], plan: EntreePlan[]): (LigneLue & { niveau?: number })[] {
  const sortie: (LigneLue & { niveau?: number })[] = lignes.map((l) => ({ ...l }))
  const corps = mediane(lignes.map((l) => l.taille))
  if (plan.length < 2) {
    for (const l of sortie) if (l.taille > corps * 1.2) { l.titre = true; l.niveau = l.taille > corps * 1.6 ? 1 : 2 }
    return sortie
  }
  for (const e of plan) {
    const cible = normaliser(e.titre)
    if (!cible) continue
    const candidates = sortie
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => l.page === e.page && !l.titre && cible.startsWith(normaliser(l.texte).slice(0, 12)) && normaliser(l.texte).length > 0)
      .sort((a, b) => (e.y === undefined ? 0 : Math.abs(a.l.y0 - e.y) - Math.abs(b.l.y0 - e.y)))
    const trouve = candidates[0]
    if (!trouve) continue
    // Un titre long peut tenir sur plusieurs lignes de même taille.
    let lu = ''
    for (let i = trouve.i; i < sortie.length && sortie[i].page === e.page; i++) {
      const l = sortie[i]
      if (i > trouve.i && (Math.abs(l.taille - trouve.l.taille) > 0.5 || lu.length >= cible.length)) break
      l.titre = true
      l.niveau = e.niveau + 1
      lu = normaliser(`${lu} ${l.texte}`)
    }
  }
  return sortie
}

export const mediane = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0
