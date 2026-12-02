// Génération du PDF d'une édition avec Chromium (même rendu que l'impression du navigateur).
import fs from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { cfg } from './config.js';
import { read } from './store.js';

/** Construit une page autonome ne contenant que l'édition demandée, puis l'imprime en A4. */
export async function editionPdf(date) {
  const { data } = await read();
  const ed = data.editions.find((e) => e.date === date);
  if (!ed) throw Object.assign(new Error('édition introuvable'), { status: 404 });
  const tpl = await fs.readFile(path.join(cfg.publicDir, 'index.html'), 'utf8');
  const json = JSON.stringify({ meta: data.meta, editions: [ed] }).replace(/</g, '\\u003c');
  const html = tpl.replace(/(<script[^>]*id="data"[^>]*>)[\s\S]*?(<\/script>)/, (_, a, b) => a + json + b);
  // fichier temporaire placé à côté d'index.html pour que logo.jpg (chemin relatif) soit trouvé
  const tmp = path.join(cfg.publicDir, `.tmp-revue-${date}-${Date.now()}.html`);
  await fs.writeFile(tmp, html);
  const browser = await puppeteer.launch({
    executablePath: cfg.chromePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
  try {
    const page = await browser.newPage();
    await page.goto('file://' + tmp, { waitUntil: 'networkidle0', timeout: 60000 }).catch(() => {});
    await page.emulateMediaType('print');
    return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally {
    await browser.close();
    fs.unlink(tmp).catch(() => {});
  }
}

/** Archive le PDF dans data/pdf/ et renvoie son chemin. */
export async function archivePdf(date) {
  const buf = await editionPdf(date);
  const dir = path.join(cfg.dataDir, 'pdf');
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `Revue_presse_OCPV_${date}.pdf`);
  await fs.writeFile(file, buf);
  return file;
}
