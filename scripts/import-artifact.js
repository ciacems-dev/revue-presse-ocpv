// Importe dans le serveur les éditions d'un fichier HTML de l'artefact Claude (ou d'un ancien index.html).
// Usage : npm run import-artifact -- chemin/vers/artefact.html
// Fusion sans perte : éditions absentes ajoutées ; pour une même date, seules les fiches nouvelles sont ajoutées.
import fs from 'node:fs';
import { ensureSeed, extractData, save } from '../src/store.js';

const f = process.argv[2]; if (!f) { console.error('Indiquer le fichier HTML à importer'); process.exit(1); }
const src = extractData(fs.readFileSync(f, 'utf8'));
await ensureSeed();
let eds = 0, arts = 0;
await save({ who: 'import', mutate: (d) => {
  for (const e of src.editions) {
    const cur = d.editions.find((x) => x.date === e.date);
    if (!cur) { d.editions.push(e); eds++; continue; }
    const t = new Set(cur.articles.map((a) => a.titre));
    for (const a of e.articles) if (!t.has(a.titre)) { cur.articles.push(a); arts++; }
  }
}});
console.log(`Import terminé : ${eds} édition(s) et ${arts} fiche(s) ajoutée(s).`);
