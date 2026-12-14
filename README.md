# Scroll Docs

Lire n'importe quel document quelques lignes à la fois, d'un glissement vertical.

Tout se passe dans le navigateur : aucun compte, aucun serveur, les documents ne quittent jamais l'appareil.

- `npm run dev` : aperçu local
- `npm test` : tests du cœur
- `npm run build` : version publiée sur GitHub Pages

Architecture : voir la note « ARCHITECTURE - SCROLL DOCS » du coffre du créateur. Le code suit les modules `coeur` (règles pures), `lecteurs`, `adaptateurs` et `ecrans`.
