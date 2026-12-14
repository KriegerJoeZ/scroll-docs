import { openDB, type DBSchema } from 'idb'
import type { EtatDeLecture, Paragraphe } from '../coeur/types'

/** `avance` : part du texte déjà parcourue, de 0 à 1. */
export interface FicheDocument { id: string; nom: string; importe: number; avance?: number }
/** Texte composé du document, gardé en cache ; les morceaux se recalculent à l'affichage. */
export interface Decoupage { version: number; paragraphes: Paragraphe[] }

interface Schema extends DBSchema {
  documents: { key: string; value: FicheDocument }
  fichiers: { key: string; value: Uint8Array }
  decoupages: { key: string; value: Decoupage }
  etats: { key: string; value: EtatDeLecture }
}

const base = openDB<Schema>('scroll-docs', 1, {
  upgrade(db) {
    for (const nom of ['documents', 'fichiers', 'decoupages', 'etats'] as const) db.createObjectStore(nom)
  },
})

/** Seul module qui touche au stockage du navigateur. Rien ne quitte le téléphone. */
export const depot = {
  async enregistrerDocument(nom: string, octets: Uint8Array): Promise<string> {
    const id = crypto.randomUUID()
    const db = await base
    const tx = db.transaction(['documents', 'fichiers'], 'readwrite')
    await Promise.all([tx.objectStore('documents').put({ id, nom, importe: Date.now() }, id), tx.objectStore('fichiers').put(octets, id), tx.done])
    return id
  },
  async listerDocuments(): Promise<FicheDocument[]> {
    return (await (await base).getAll('documents')).sort((a, b) => b.importe - a.importe)
  },
  async fiche(id: string) { return (await base).get('documents', id) },
  async majFiche(fiche: FicheDocument) { await (await base).put('documents', fiche, fiche.id) },
  async fichier(id: string) { return (await base).get('fichiers', id) },
  async decoupage(id: string) { return (await base).get('decoupages', id) },
  async enregistrerDecoupage(id: string, d: Decoupage) { await (await base).put('decoupages', d, id) },
  async etat(id: string) { return (await base).get('etats', id) },
  async enregistrerEtat(id: string, e: EtatDeLecture) { await (await base).put('etats', e, id) },
  async supprimer(id: string) {
    const db = await base
    const tx = db.transaction(['documents', 'fichiers', 'decoupages', 'etats'], 'readwrite')
    await Promise.all([...(['documents', 'fichiers', 'decoupages', 'etats'] as const).map((s) => tx.objectStore(s).delete(id)), tx.done])
  },
}
