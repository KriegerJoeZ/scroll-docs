import type { Bloc, Ligne, Morceau, Reglages } from './types'

/** Change à chaque évolution des règles : les découpages en cache sont alors refaits. */
export const VERSION_DECOUPEUR = 2

const compterMots = (lignes: Ligne[]) =>
  lignes.reduce((n, l) => n + (l.texte.match(/\S+/g)?.length ?? 0), 0)

const finDePhrase = (l: Ligne) => /[.!?:;»"”)]\s*$/.test(l.texte)

/** Coupe un paragraphe trop long en tranches équilibrées, de préférence après une fin de phrase. */
function trancher(lignes: Ligne[], { lignesMin, lignesMax }: Reglages): Ligne[][] {
  const tranches: Ligne[][] = []
  let reste = lignes
  while (reste.length > lignesMax) {
    const cible = Math.ceil(reste.length / Math.ceil(reste.length / lignesMax))
    let coupe = cible
    for (let i = cible; i >= lignesMin; i--) if (finDePhrase(reste[i - 1])) { coupe = i; break }
    tranches.push(reste.slice(0, coupe))
    reste = reste.slice(coupe)
  }
  if (reste.length) tranches.push(reste)
  return tranches
}

/**
 * Transforme les blocs en morceaux de quelques lignes.
 * Règles : jamais de coupe au milieu d'une ligne ; un titre ouvre un morceau ;
 * les paragraphes courts se regroupent tant qu'ils tiennent.
 */
export function decouper(blocs: Bloc[], reglages: Reglages): Morceau[] {
  const groupes: { lignes: Ligne[]; partie?: string }[] = []
  let courant: Ligne[] = []
  let partie: string | undefined
  const fermer = () => {
    if (courant.length) groupes.push({ lignes: courant, partie })
    courant = []
  }
  for (const brut of blocs) {
    const titre = brut.type === 'titre'
    const bloc = { ...brut, lignes: brut.lignes.map((l, k) => ({ ...l, debut: k === 0, titre })) }
    if (titre) {
      fermer()
      partie = bloc.lignes.map((l) => l.texte).join(' ').trim()
      courant = [...bloc.lignes]
      continue
    }
    if (courant.length + bloc.lignes.length <= reglages.lignesMax) {
      courant.push(...bloc.lignes)
      continue
    }
    if (courant.length >= reglages.lignesMin || bloc.lignes.length > reglages.lignesMax) fermer()
    const tranches = trancher([...courant, ...bloc.lignes], reglages)
    courant = tranches.pop() ?? []
    for (const t of tranches) groupes.push({ lignes: t, partie })
  }
  fermer()
  return groupes.map((g, id) => ({ id, lignes: g.lignes, mots: compterMots(g.lignes), partie: g.partie }))
}
