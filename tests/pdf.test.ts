import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { composerBlocs, sommaire } from '../src/coeur/composer'
import { lirePdf } from '../src/lecteurs/pdf'

const ouvrir = (nom: string) => getDocument({ data: new Uint8Array(readFileSync(`documents-essai/${nom}`)) }).promise

describe('lecture d’un rapport (plan intégré, sommaire imprimé, en-têtes)', async () => {
  const { blocs } = await lirePdf((await ouvrir('rapport-energie.pdf')) as never)
  const paragraphes = composerBlocs(blocs)
  const texte = paragraphes.map((p) => p.texte).join('\n')

  it('donne le sommaire depuis le plan du PDF, avec les niveaux', () => {
    expect(sommaire(paragraphes).map((p) => `${p.niveau} ${p.titre}`)).toEqual([
      '1 L’énergie solaire en France'.replace('’', "'"),
      '1 1. Introduction',
      "1 2. Le fonctionnement d'un panneau",
      '2 2.1 La cellule photovoltaïque',
      '2 2.2 Le rendement',
      '1 3. Les chiffres clés',
      '1 4. Conclusion',
    ])
  })
  it('retire la page de sommaire imprimé', () => {
    expect(texte).not.toMatch(/^Sommaire$/m)
    expect(texte).not.toMatch(/Introduction 3/)
  })
  it('retire les en-têtes et pieds de page répétés', () => {
    expect(texte).not.toMatch(/file:\/\/|14\/12\/2026|\d\/6/)
  })
  it('garde le texte courant', () => {
    expect(texte).toContain('Le soleil envoie chaque heure sur la Terre')
  })
})
