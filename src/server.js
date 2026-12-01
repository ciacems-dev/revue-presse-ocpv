// Serveur de la Revue de presse OCPV : interface, API de données, IA, routine programmée, PDF.
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import cron from 'node-cron';
import { cfg } from './config.js';
import { ensureSeed, read, save } from './store.js';
import { ask } from './claude.js';
import { editionPdf } from './pdf.js';
import { runRoutine, state } from './routine.js';
import { archivePdf } from './pdf.js';
import { sendRevue, mailEnabled } from './mail.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// --- Santé (sans authentification, pour la supervision) ---
const VERSION = (await fs.readFile(path.join(cfg.root, 'VERSION'), 'utf8').catch(() => '?')).trim();
app.get('/healthz', (_q, r) => r.json({ ok: true, version: VERSION }));

// --- Authentification simple (HTTP Basic) si AUTH_USER/AUTH_PASS sont définis ---
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
app.use((req, res, next) => {
  if (!cfg.users.length) { req.user = { user: '', name: '' }; return next(); }
  const [u, p] = Buffer.from((req.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString().split(/:(.*)/s);
  const acc = u && cfg.users.find((x) => same(u, x.user) && same(p || '', x.pass || ''));
  if (acc) { req.user = acc; return next(); }
  res.set('WWW-Authenticate', 'Basic realm="Revue de presse OCPV", charset="UTF-8"').status(401).send('Authentification requise');
});

app.use(express.json({ limit: '15mb' }));

// --- Interface : index.html servi avec l'adresse de l'API injectée ---
app.get(['/', '/index.html'], async (_q, res) => {
  const html = await fs.readFile(path.join(cfg.publicDir, 'index.html'), 'utf8');
  res.type('html').set('Cache-Control', 'no-store').send(html.replace('<meta name="revue-api" content="">', '<meta name="revue-api" content="api">'));
});
app.use(express.static(cfg.publicDir, { index: false }));

// --- Données ---
app.get('/api/data', async (_q, res, next) => {
  try { const { data, etag } = await read(); res.set('ETag', etag).set('Cache-Control', 'no-store').json(data); } catch (e) { next(e); }
});
app.put('/api/data', async (req, res, next) => {
  try {
    const { etag } = await save({ data: req.body, ifMatch: req.get('If-Match'), who: req.user.user || 'interface' });
    res.set('ETag', etag).json({ ok: true });
  } catch (e) { e.status ??= 400; next(e); }
});

// --- Identité de l'utilisateur connecté (visa de validation) ---
app.get('/api/me', (req, res) => res.json({ user: req.user.user, name: req.user.name, mail: mailEnabled() }));

// --- Envoi à la DG : uniquement pour une édition validée ---
app.post('/api/send/:date', async (req, res, next) => {
  try {
    const date = req.params.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).end();
    if (!mailEnabled()) return res.status(503).json({ error: 'envoi par e-mail non configuré (SMTP_HOST / MAIL_TO)' });
    const { data } = await read();
    const ed = data.editions.find((e) => e.date === date);
    if (!ed) return res.status(404).json({ error: 'édition introuvable' });
    if (ed.statut !== 'validee') return res.status(409).json({ error: 'l\'édition doit d\'abord être validée par la communication' });
    const file = await archivePdf(date);
    const summary = `Madame la Directrice Générale,\n\nVeuillez trouver ci-joint la revue de presse du jour, validée par ${ed.validation?.visa || 'le service communication'}.\n\nL'essentiel :\n- ${(ed.essentiel || []).join('\n- ')}`;
    await sendRevue({ date, file, summary });
    await save({ who: req.user.user || 'envoi', mutate: (d) => {
      const e = d.editions.find((x) => x.date === date);
      e.statut = 'transmise'; e.transmission = { par: req.user.user, le: new Date().toISOString(), to: cfg.smtp.to };
      (e.journal ||= []).push({ action: 'transmission par e-mail', par: req.user.user, le: e.transmission.le });
    } });
    res.json({ ok: true, to: cfg.smtp.to });
  } catch (e) { next(e); }
});

// --- IA (remplace la capacité « sample » de l'artefact Claude) ---
const hits = new Map();
app.post('/api/ai', async (req, res, next) => {
  try {
    const k = req.ip, now = Date.now(), list = (hits.get(k) || []).filter((t) => now - t < 60000);
    if (list.length >= 10) return res.status(429).json({ code: 'rate_limited', error: 'Trop de demandes' });
    hits.set(k, [...list, now]);
    const prompt = String(req.body?.prompt || '');
    if (prompt.length < 10 || prompt.length > 200000) return res.status(400).json({ code: 'bad_request' });
    res.json(await ask(prompt, req.body?.tier === 'complex' ? 'complex' : 'default'));
  } catch (e) { if (e.code === 'not_configured') e.status = 503; next(e); }
});

// --- Routine de recherche ---
app.get('/api/run', (_q, res) => res.json(state));
app.post('/api/run', (req, res) => {
  if (state.running) return res.status(409).json(state);
  runRoutine({ who: 'bouton' }).catch(() => {});
  res.status(202).json({ running: true });
});

// --- PDF d'une édition ---
app.get('/api/pdf/:date', async (req, res, next) => {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.params.date)) return res.status(400).end();
    const buf = await editionPdf(req.params.date);
    res.type('pdf').set('Content-Disposition', `attachment; filename="Revue_presse_OCPV_${req.params.date}.pdf"`).send(buf);
  } catch (e) { next(e); }
});

// --- Erreurs ---
app.use((err, _q, res, _n) => {
  const status = err.status || 500;
  if (status >= 500) console.error('[erreur]', err);
  res.status(status).json({ code: err.code || (status === 409 ? 'conflict' : 'error'), error: err.message });
});

await ensureSeed();
app.listen(cfg.port, () => console.log(`[serveur] Revue de presse OCPV sur le port ${cfg.port}`));

if (cfg.routineEnabled) {
  cron.schedule(cfg.cron, () => runRoutine({ who: 'planification' }).catch(() => {}), { timezone: cfg.tz });
  console.log(`[routine] planifiée : « ${cfg.cron} » (${cfg.tz})`);
}
