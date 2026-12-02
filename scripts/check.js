// Vérifie qu'un index.html est une version valide de l'outil (avant installation).
import fs from 'node:fs';
const f = process.argv[2] || 'public/index.html';
const html = fs.readFileSync(f, 'utf8');
const fail = (m) => { console.error('ÉCHEC :', m); process.exit(1); };
if (!html.startsWith('<!DOCTYPE html>')) fail('pas un document HTML');
if (!html.includes('<meta name="revue-api" content="">')) fail('balise <meta name="revue-api"> absente : version non compatible serveur');
const m = html.match(/<script[^>]*id="data"[^>]*>([\s\S]*?)<\/script>/); if (!m) fail('bloc de données absent');
try { JSON.parse(m[1]); } catch (e) { fail('bloc de données illisible : ' + e.message); }
const js = [...html.matchAll(/<script data-keep>([\s\S]*?)<\/script>/g)].pop();
try { new Function(js[1]); } catch (e) { fail('erreur de syntaxe JavaScript : ' + e.message); }
if (/<\/body>/i.test(js[1])) fail('le code de l\'interface contient « </body> » en clair : à écrire « </'+'body> »');
const v = (html.match(/name="revue-version" content="([^"]+)"/) || [])[1] || '?';
console.log(`OK : ${f} (version ${v})`);
