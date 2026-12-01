// Configuration lue depuis les variables d'environnement (voir .env.example).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = (k, d = '') => (process.env[k] ?? d).toString().trim();

export const cfg = {
  root: ROOT,
  port: Number(env('PORT', '8080')),
  dataDir: path.resolve(ROOT, env('DATA_DIR', 'data')),
  publicDir: path.join(ROOT, 'public'),
  // Comptes : AUTH_USERS="identifiant:motdepasse:Nom affiché;…" (ou AUTH_USER/AUTH_PASS pour un compte unique)
  users: [
    ...env('AUTH_USERS').split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const [u, p, ...n] = x.split(':'); return { user: u, pass: p, name: n.join(':') || u }; }),
    ...(env('AUTH_USER') ? [{ user: env('AUTH_USER'), pass: env('AUTH_PASS'), name: env('AUTH_USER') }] : []),
  ],
  anthropicKey: env('ANTHROPIC_API_KEY'),
  modelDefault: env('CLAUDE_MODEL', 'claude-sonnet-5-5'),
  modelComplex: env('CLAUDE_MODEL_COMPLEX', 'claude-opus-5-5'),
  webSearchTool: env('WEB_SEARCH_TOOL', 'web_search_20250305'),
  webSearchMaxUses: Number(env('WEB_SEARCH_MAX_USES', '20')),
  cron: env('ROUTINE_CRON', '43 6 * * 1-6'),
  tz: env('TZ', 'Africa/Abidjan'),
  routineEnabled: env('ROUTINE_ENABLED', 'true') === 'true',
  chromePath: env('CHROME_PATH', '/usr/bin/chromium'),
  keepEditions: Number(env('KEEP_EDITIONS', '365')),
  smtp: {
    host: env('SMTP_HOST'), port: Number(env('SMTP_PORT', '587')),
    user: env('SMTP_USER'), pass: env('SMTP_PASS'),
    secure: env('SMTP_SECURE', 'false') === 'true',
    from: env('MAIL_FROM'), to: env('MAIL_TO'), validationTo: env('MAIL_VALIDATION_TO'),
  },
  publicUrl: env('PUBLIC_URL'),
};
