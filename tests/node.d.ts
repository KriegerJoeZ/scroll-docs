// Le projet n'installe pas les types de Node : seule la lecture de fichier des tests est décrite ici.
declare module 'node:fs' { export function readFileSync(chemin: string): Uint8Array }
