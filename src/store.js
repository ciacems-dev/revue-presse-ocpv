// Stockage des éditions dans data/revue.json (écriture atomique + sauvegardes datées).
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { cfg } from './config.js';

const FILE = () => path.join(cfg.dataDir, 'revue.json');
const BACKUPS = () => path.join(cfg.dataDir, 'backups');
let queue = Promise.resolve();

export const etagOf = (txt) => '"' + crypto.createHash('sha1').update(txt).digest('hex').slice(0, 16) + '"';

/** Crée data/revue.json au premier démarrage à partir des données intégrées dans public/index.html. */
export async function ensureSeed() {
  await fs.mkdir(BACKUPS(), { recursive: true });
  if (fss.existsSync(FILE())) return;
  const html = await fs.readFile(path.join(cfg.publicDir, 'index.html'), 'utf8');
  const data = extractData(html);
  await fs.writeFile(FILE(), JSON.stringify(data, null, 1));
  console.log(`[store] revue.json initialisé (${data.editions.length} édition(s))`);
}

/** Extrait le JSON du <script id="data"> d'un fichier HTML de l'outil (serveur ou artefact Claude). */
export function extractData(html) {
  const m = html.match(/<script[^>]*id="data"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('bloc <script id="data"> introuvable');
  return JSON.parse(m[1]);
}

export async function read() {
  const txt = await fs.readFile(FILE(), 'utf8');
  return { data: JSON.parse(txt), etag: etagOf(txt) };
}

export function validate(d) {
  if (!d || typeof d !== 'object' || !d.meta || !Array.isArray(d.editions)) throw new Error('structure invalide');
  for (const e of d.editions) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) throw new Error('date d\'édition invalide : ' + e.date);
    if (!Array.isArray(e.articles)) throw new Error('articles manquants pour ' + e.date);
  }
}

/**
 * Écrit les données. `ifMatch` (ETag) protège contre l'écrasement d'une version plus récente.
 * `mutate` (facultatif) reçoit une copie des données courantes et la modifie : utilisé par la routine.
 */
export function save({ data, ifMatch, mutate, who = 'web' }) {
  const job = queue.then(async () => {
    const cur = await read();
    if (ifMatch && ifMatch !== cur.etag) { const e = new Error('conflit'); e.status = 409; throw e; }
    let next = data;
    if (mutate) { next = structuredClone(cur.data); await mutate(next); }
    validate(next);
    next.editions.sort((a, b) => b.date.localeCompare(a.date));
    if (next.editions.length > cfg.keepEditions) next.editions.length = cfg.keepEditions;
    const txt = JSON.stringify(next, null, 1);
    // sauvegarde de la version précédente (une par heure au plus)
    const stamp = new Date().toISOString().slice(0, 13).replace(/[:T]/g, '-');
    const bk = path.join(BACKUPS(), `revue-${stamp}.json`);
    if (!fss.existsSync(bk)) await fs.writeFile(bk, JSON.stringify(cur.data));
    const tmp = FILE() + '.tmp';
    await fs.writeFile(tmp, txt);
    await fs.rename(tmp, FILE());
    console.log(`[store] enregistré par ${who}`);
    return { data: next, etag: etagOf(txt) };
  });
  queue = job.catch(() => {});
  return job;
}
