/** Crée un élément ; le texte passe toujours par textContent (noms de fichiers non fiables). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texte?: string, ...enfants: Node[]) {
  const e = document.createElement(tag)
  if (classe) e.className = classe
  if (texte !== undefined) e.textContent = texte
  e.append(...enfants)
  return e
}

