// Page de connexion et sessions par cookie (remplace la fenêtre d'authentification du navigateur).
// Les comptes restent ceux de AUTH_USERS. L'en-tête HTTP Basic reste accepté pour les scripts.
import crypto from 'node:crypto';
import { cfg } from './config.js';

const COOKIE = 'revue_session';
const DUREE_COURTE = 12 * 3600;        // 12 h
const DUREE_LONGUE = 30 * 24 * 3600;   // 30 jours (« rester connecté »)

// Secret de signature : SESSION_SECRET, sinon dérivé des comptes (changer un mot de passe déconnecte tout le monde).
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('revue-ocpv|' + (process.env.AUTH_USERS || '') + '|' + (process.env.AUTH_PASS || '')).digest('hex');

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const signe = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const trouverCompte = (u, p) => (u && cfg.users.find((x) => same(u, x.user) && same(p || '', x.pass || ''))) || null;

function lireCookie(req) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!m) return null;
  const [corps, sig] = decodeURIComponent(m.slice(COOKIE.length + 1)).split('.');
  if (!corps || !sig || !same(sig, signe(corps))) return null;
  try {
    const s = JSON.parse(Buffer.from(corps, 'base64url').toString());
    if (!s.exp || s.exp < Date.now() / 1000) return null;
    return cfg.users.find((x) => x.user === s.u) || null;
  } catch { return null; }
}

function poserCookie(res, user, longue) {
  const duree = longue ? DUREE_LONGUE : DUREE_COURTE;
  const corps = Buffer.from(JSON.stringify({ u: user, exp: Math.floor(Date.now() / 1000) + duree })).toString('base64url');
  res.append('Set-Cookie', `${COOKIE}=${corps}.${signe(corps)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${duree}`);
}

// Limite : 8 échecs par adresse IP sur 15 minutes.
const echecs = new Map();
const bloque = (ip) => (echecs.get(ip) || []).filter((t) => Date.now() - t < 15 * 60000).length >= 8;
const noterEchec = (ip) => echecs.set(ip, [...(echecs.get(ip) || []).filter((t) => Date.now() - t < 15 * 60000), Date.now()]);

function page({ erreur = '', identifiant = '', suite = '/' } = {}) {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connexion — Revue de presse OCPV</title><meta name="robots" content="noindex,nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@700;800&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--g:#0e5a3a;--o:#e07a1f;--ink:#14201a;--mute:#5b6b63;--line:#d5dfda}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);font:16px/1.5 "Source Sans 3",Arial,sans-serif;color:var(--ink);background:#e9efec}
.cote{background:var(--g);color:#fff;padding:clamp(28px,6vw,72px);display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}
.cote::after{content:"";position:absolute;right:-90px;bottom:-90px;width:320px;height:320px;border-radius:50%;border:46px solid var(--o);opacity:.22}
.cote h1{font:800 clamp(30px,4vw,46px)/1.05 "Libre Franklin",sans-serif;margin:0 0 14px;letter-spacing:-.01em}
.cote p{margin:0;max-width:30em;color:#d9ebe2;font-size:17px}
.feuille{background:#fff;color:var(--ink);border-radius:6px;padding:18px 20px;max-width:360px;box-shadow:0 10px 30px #0003;margin-top:34px}
.feuille .t{font:800 15px "Libre Franklin",sans-serif;color:var(--g);border-bottom:3px solid var(--g);padding-bottom:6px;margin-bottom:10px}
.feuille .l{height:8px;border-radius:4px;background:#e4ece8;margin:8px 0}.feuille .l.c{width:70%}.feuille .l.o{background:#fde9d6;width:45%}
.mention{font-size:13px;color:#bcd6c9}
.form{display:flex;align-items:center;justify-content:center;padding:32px 20px}
form{width:min(400px,100%);background:#fff;border:1px solid var(--line);border-radius:10px;padding:32px 30px;box-shadow:0 8px 28px #0e5a3a14}
.logo{display:block;width:150px;height:auto;margin:0 0 22px}
h2{font:800 24px "Libre Franklin",sans-serif;margin:0 0 4px;color:#0b2d1e}
.sous{color:var(--mute);margin:0 0 22px;font-size:15px}
label{display:block;font-weight:600;font-size:14px;margin:14px 0 5px}
input[type=text],input[type=password]{width:100%;min-height:46px;font:inherit;font-size:16px;border:1px solid #c5d1cb;border-radius:7px;padding:10px 12px;background:#fff;color:var(--ink)}
input:focus{outline:3px solid #e07a1f55;border-color:var(--g)}
.rester{display:flex;gap:8px;align-items:center;margin:16px 0 4px;font-size:15px;font-weight:400}
.rester input{width:18px;height:18px;accent-color:var(--g)}
button{width:100%;min-height:48px;margin-top:18px;border:0;border-radius:7px;background:var(--g);color:#fff;font:700 16px "Source Sans 3",sans-serif;cursor:pointer}
button:hover{background:#0a4a2f}button:focus-visible{outline:3px solid var(--o);outline-offset:2px}
.err{background:#fbe0dc;color:#8d1d10;border-radius:7px;padding:10px 12px;font-size:15px;margin:0 0 6px}
.aide{margin:18px 0 0;font-size:13.5px;color:var(--mute)}
@media(max-width:820px){body{grid-template-columns:1fr}.cote{padding:28px 20px 30px}.feuille{display:none}.cote::after{width:200px;height:200px;border-width:30px;right:-70px;bottom:-70px}.mention{margin-top:14px}}
</style></head>
<body>
<section class="cote">
  <div>
    <h1>Revue de presse quotidienne</h1>
    <p>Office d'aide à la Commercialisation des Produits Vivriers — articles de presse relatifs à l'OCPV, à sa tutelle et au secteur vivrier.</p>
    <div class="feuille" aria-hidden="true"><div class="t">L'essentiel du jour</div><div class="l"></div><div class="l c"></div><div class="l o"></div><div class="l"></div><div class="l c"></div></div>
  </div>
  <p class="mention">Diffusion restreinte — usage interne à la Direction Générale</p>
</section>
<main class="form">
  <form method="post" action="/connexion" autocomplete="on">
    <img class="logo" src="/logo.jpg" alt="OCPV">
    <h2>Connexion</h2>
    <p class="sous">Accès réservé aux personnes habilitées.</p>
    ${erreur ? `<p class="err" role="alert">${esc(erreur)}</p>` : ''}
    <input type="hidden" name="suite" value="${esc(suite)}">
    <label for="identifiant">Identifiant</label>
    <input type="text" id="identifiant" name="identifiant" value="${esc(identifiant)}" autocomplete="username" autocapitalize="none" spellcheck="false" required ${identifiant ? '' : 'autofocus'}>
    <label for="motdepasse">Mot de passe</label>
    <input type="password" id="motdepasse" name="motdepasse" autocomplete="current-password" required ${identifiant ? 'autofocus' : ''}>
    <label class="rester"><input type="checkbox" name="rester" value="1"> Rester connecté 30 jours sur cet appareil</label>
    <button type="submit">Se connecter</button>
    <p class="aide">Identifiant ou mot de passe oublié : contactez l'administrateur de l'outil.</p>
  </form>
</main>
</body></html>`;
}

const suiteSure = (s) => (typeof s === 'string' && /^\/(?!\/)[^\s]*$/.test(s) && !s.startsWith('/connexion') ? s : '/');

/** Routes publiques (page de connexion, logo, déconnexion) et contrôle d'accès. */
export function installer(app, express) {
  // Logo fourni avec l'interface (public/logo.jpg), accessible avant la connexion.
  app.get('/logo.jpg', (_q, res) => res.sendFile('logo.jpg', { root: cfg.publicDir, maxAge: '7d' }));

  app.get('/connexion', (req, res) => {
    if (lireCookie(req)) return res.redirect(suiteSure(req.query.suite));
    res.type('html').set('Cache-Control', 'no-store').send(page({ suite: suiteSure(req.query.suite) }));
  });

  app.post('/connexion', express.urlencoded({ extended: false, limit: '10kb' }), (req, res) => {
    const ip = req.ip, b = req.body || {}, suite = suiteSure(b.suite);
    if (bloque(ip)) return res.status(429).type('html').send(page({ erreur: 'Trop de tentatives. Réessayez dans quelques minutes.', identifiant: b.identifiant, suite }));
    const compte = trouverCompte(String(b.identifiant || '').trim(), String(b.motdepasse || ''));
    if (!compte) { noterEchec(ip); return res.status(401).type('html').send(page({ erreur: 'Identifiant ou mot de passe incorrect.', identifiant: b.identifiant, suite })); }
    echecs.delete(ip);
    poserCookie(res, compte.user, b.rester === '1');
    res.redirect(303, suite);
  });

  app.get('/deconnexion', (_q, res) => {
    res.append('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
    res.redirect(303, '/connexion');
  });

  // Contrôle d'accès : session (cookie) ou, pour les scripts, en-tête HTTP Basic.
  app.use((req, res, next) => {
    if (!cfg.users.length) { req.user = { user: '', name: '' }; return next(); }
    let compte = lireCookie(req);
    if (!compte && /^Basic /.test(req.headers.authorization || '')) {
      const [u, p] = Buffer.from(req.headers.authorization.slice(6), 'base64').toString().split(/:(.*)/s);
      compte = trouverCompte(u, p);
    }
    if (compte) { req.user = compte; return next(); }
    if (req.method === 'GET' && !req.path.startsWith('/api/')) return res.redirect(302, '/connexion' + (req.originalUrl !== '/' ? '?suite=' + encodeURIComponent(req.originalUrl) : ''));
    res.status(401).json({ code: 'non_connecte', error: 'Session expirée : rechargez la page pour vous reconnecter.' });
  });
}

/** Bouton « Se déconnecter » ajouté dans la barre de l'interface (sans modifier index.html). */
export const boutonDeconnexion = (user) => `<script>(function(){var b=document.getElementById('bar');if(!b)return;var a=document.createElement('a');a.href='/deconnexion';a.textContent='Se déconnecter';a.title=${JSON.stringify('Connecté : ' + (user?.name || user?.user || ''))};a.style.cssText='min-height:44px;display:inline-flex;align-items:center;padding:0 12px;border-radius:8px;border:1px solid #ffffff55;color:#fff;text-decoration:none;font-size:15px';b.appendChild(a);})();</script>`;
