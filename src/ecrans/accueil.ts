import { depot } from '../adaptateurs/depot-indexeddb'
import { el } from './outils'

export async function accueil(racine: HTMLElement, ouvrir: (id: string) => void) {
  const entree = el('input') as HTMLInputElement
  entree.type = 'file'
  entree.accept = 'application/pdf,.pdf'
  entree.hidden = true
  const importer = el('button', 'bouton-principal', 'Importer un PDF')
  importer.onclick = () => entree.click()
  entree.onchange = async () => {
    const f = entree.files?.[0]
    if (!f) return
    importer.textContent = 'Import…'
    ouvrir(await depot.enregistrerDocument(f.name.replace(/\.pdf$/i, ''), new Uint8Array(await f.arrayBuffer())))
  }

  const liste = el('ul', 'liste')
  for (const d of await depot.listerDocuments()) {
    const avance = d.morceaux ? Math.round((((d.position ?? 0) + 1) / d.morceaux) * 100) : 0
    const barre = el('div', 'barre', undefined, el('div', 'barre-pleine'))
    ;(barre.firstChild as HTMLElement).style.width = `${avance}%`
    const suppr = el('button', 'discret', 'Retirer')
    suppr.onclick = async (e) => {
      e.stopPropagation()
      if (!confirm(`Retirer « ${d.nom} » de Scroll Docs ?`)) return
      await depot.supprimer(d.id)
      accueil(racine, ouvrir)
    }
    const info = d.morceaux ? `Morceau ${(d.position ?? 0) + 1} sur ${d.morceaux}` : 'Pas encore ouvert'
    const item = el('li', 'doc', undefined,
      el('div', 'doc-tete', undefined, el('strong', '', d.nom), suppr),
      el('span', 'doc-info', info), barre)
    item.onclick = () => ouvrir(d.id)
    liste.append(item)
  }
  const vide = el('p', 'vide', 'Importe un PDF pour le lire quelques lignes à la fois, d’un glissement du doigt.')
  racine.replaceChildren(el('main', 'accueil', undefined,
    el('h1', '', 'Scroll Docs'), importer, entree, liste.childElementCount ? liste : vide))
}
