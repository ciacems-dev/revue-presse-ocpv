// Importe dans le serveur les éditions d'un fichier HTML exporté de l'outil Claude
// (bouton « Exporter pour le serveur ») ou d'un ancien index.html.
// Usage :
//   node scripts/import-artifact.js fichier.html              fusion sans perte (ajoute ce qui manque)
//   node scripts/import-artifact.js fichier.html --remplacer  pour une même date, l'édition exportée remplace
//                                                            celle du serveur (statut, visa de validation et
//                                                            historique compris). À utiliser lors de la bascule.
import fs from 'node:fs';
import { ensureSeed, extractData, save } from '../src/store.js';

const f = process.argv.find((a, i) => i > 1 && !a.startsWith('--'));
const remplacer = process.argv.includes('--remplacer');
if (!f) { console.error('Indiquer le fichier HTML à importer'); process.exit(1); }
const src = extractData(fs.readFileSync(f, 'utf8'));
await ensureSeed();
let eds = 0, rep = 0, arts = 0;
await save({ who: 'import', mutate: (d) => {
  if (remplacer && src.meta) d.meta = { ...d.meta, ...src.meta };
  for (const e of src.editions) {
    const i = d.editions.findIndex((x) => x.date === e.date);
    if (i < 0) { d.editions.push(e); eds++; continue; }
    if (remplacer) { d.editions[i] = e; rep++; continue; }
    const cur = d.editions[i], t = new Set(cur.articles.map((a) => a.titre));
    for (const a of e.articles) if (!t.has(a.titre)) { cur.articles.push(a); arts++; }
  }
}});
console.log(`Import terminé : ${eds} édition(s) ajoutée(s), ${rep} remplacée(s), ${arts} fiche(s) ajoutée(s).`);
