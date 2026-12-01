// Routine quotidienne : recherche web par Claude, fusion dans l'édition du jour, PDF, e-mail.
// Règle d'or : les fiches ajoutées par le Conseiller (origine "manuel" ou sans origine) ne sont jamais modifiées.
import { cfg } from './config.js';
import { read, save } from './store.js';
import { research } from './claude.js';
import { archivePdf } from './pdf.js';
import { sendRevue, validationMailEnabled } from './mail.js';
import { cfg as _cfg } from './config.js';

export const RUBRIQUES = ['ocpv', 'tutelle', 'veille'];
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');

export function todayIso(tz = cfg.tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function buildPrompt(date, edition, previousDate) {
  const known = (edition?.articles || []).map((a) => ({ origine: a.origine || 'manuel', media: a.media, date: a.date, titre: a.titre, lien: a.lien || '', resume: a.resume }));
  const [y, m, d] = date.split('-');
  return `Tu es le Conseiller Technique de Madame la Directrice Générale de l'OCPV (Office d'aide à la Commercialisation des Produits Vivriers, Côte d'Ivoire ; tutelle : Ministère du Commerce, de l'Industrie et de l'Artisanat ; DG : Aissetou KONÉ, orthographe officielle). Tu prépares la revue de presse du ${d}/${m}/${y} à partir de tes propres recherches sur la presse ivoirienne en ligne.

1. RECHERCHE. Fenêtre : articles publiés ${previousDate ? 'depuis le ' + previousDate.split('-').reverse().join('/') : 'au cours des dernières 24 heures (le lundi : depuis le samedi)'}. Effectue de nombreuses recherches web ciblées, notamment : OCPV ; "Office d'aide à la commercialisation des produits vivriers" ; Aissetou / Aïssatou / Aïchatou Koné OCPV ; marchés de proximité vivrier ; marché de gros vivrier ; circuit de commercialisation des produits vivriers ; arrêté interministériel vivrier ; agrément commerçants vivriers ; autorisation préalable d'exportation (APE) vivriers ; certificat de provenance ; E-Grenier ; prix des produits vivriers à Abidjan (Conseil national de lutte contre la vie chère) ; vie chère ; Kalil Konaté commerce ; riz local, manioc, attiéké, igname, banane plantain, maraîchers ; pertes post-récolte ; sécurité et souveraineté alimentaire ; SAFAF / LADYAGRI ; ministère délégué aux Productions vivrières. Sites à privilégier : aip.ci, fratmat.info, news.abidjan.net, koaci.com, linfodrome.com, lebanco.net, connectionivoirienne.net, afriksoir.net, gouv.ci, commerce.gouv.ci, agriculture.gouv.ci. Ne retiens QUE des articles dont la date de publication est dans la fenêtre (ignore les articles anciens).

2. TRI. Rubriques : "ocpv" (l'OCPV, sa DG ou ses activités sont cités) ; "tutelle" (Ministre, ministère ou Gouvernement sur marchés, vie chère, filières vivrières, infrastructures marchandes) ; "veille" (contexte utile : informel, consommateurs, prix, hygiène des lieux de vente, production vivrière). Regroupe les articles traitant du même événement (le plus complet en fiche, les autres cités dans "reprises").

3. FICHES DÉJÀ PRÉSENTES dans l'édition (dont celles saisies par le Conseiller, origine "manuel") : ne les répète pas, ne les modifie pas ; ne propose pas de nouvelle fiche sur un événement qu'elles couvrent déjà.
${JSON.stringify(known)}

4. RÉDACTION. Français soutenu, ton administratif, sans opinion politique. Résumés de 3 à 5 phrases dans tes propres mots : ne recopie jamais de paragraphe, au plus une citation de moins de 15 mots par article. "essentiel" et "recommandations" doivent tenir compte de TOUTES les fiches (déjà présentes + nouvelles). S'il n'y a aucun article sur l'OCPV, dis-le clairement dans l'essentiel.

Réponds UNIQUEMENT par un objet JSON, sans texte autour :
{"periode":"…","essentiel":["3 à 4 phrases-clés"],"articles":[{"rub":"ocpv|tutelle|veille","media":"","date":"JJ/MM/AAAA","pages":"En ligne","periodicite":"Site d'information|Agence de presse|Quotidien – édition en ligne","surface":"—","nature":"","auteur":"","tonalite":"positive|neutre|negative","pertinence":"Directe|Indirecte|Veille","surtitre":"","titre":"titre exact","resume":"","cles":["2-3 faits ou chiffres"],"remarque":"commentaire du Conseiller Technique : enjeu pour l'OCPV, erreurs de nom ou chiffres divergents","reprises":"","lien":"https://…"}],"recommandations":["3 à 6 actions concrètes"],"ecartes":["sujets vus mais hors périmètre"]}`;
}

/** Fusionne le résultat de Claude dans les données, sans jamais toucher aux fiches existantes. */
export function merge(data, date, result) {
  let ed = data.editions.find((e) => e.date === date);
  if (!ed) {
    ed = { date, statut: 'brouillon', periode: '', source: 'Recherche en ligne – presse ivoirienne (sites et agences)', essentiel: [], articles: [], recommandations: [], ecartes: [] };
    data.editions.push(ed);
  }
  const seenT = new Set(ed.articles.map((a) => norm(a.titre)));
  const seenL = new Set(ed.articles.map((a) => a.lien).filter(Boolean));
  let added = 0;
  for (const a of result.articles || []) {
    if (!a || !a.titre || seenT.has(norm(a.titre)) || (a.lien && seenL.has(a.lien))) continue;
    const lien = /^https:\/\//.test(a.lien || '') ? a.lien : '';
    ed.articles.push({
      id: `auto-${date}-${Date.now().toString(36)}-${added}`, origine: 'auto',
      rub: RUBRIQUES.includes(a.rub) ? a.rub : 'veille',
      media: '', date: '', pages: 'En ligne', periodicite: '', surface: '—', nature: '', auteur: '',
      tonalite: 'neutre', pertinence: 'Veille', surtitre: '', titre: '', resume: '', remarque: '', reprises: '',
      ...a, lien, cles: Array.isArray(a.cles) ? a.cles.map(String) : [],
    });
    seenT.add(norm(a.titre)); if (lien) seenL.add(lien); added++;
  }
  if (Array.isArray(result.essentiel) && result.essentiel.length) ed.essentiel = result.essentiel.map(String);
  if (Array.isArray(result.recommandations) && result.recommandations.length) ed.recommandations = result.recommandations.map(String);
  ed.ecartes = [...new Set([...(ed.ecartes || []), ...(result.ecartes || []).map(String)])];
  if (!ed.periode && result.periode) ed.periode = String(result.periode);
  if (!/Recherche en ligne/.test(ed.source || '')) ed.source = (ed.source ? ed.source + ' + ' : '') + 'recherche en ligne (sites et agences)';
  return added;
}

export const state = { running: false, last: null };

export async function runRoutine({ date = todayIso(), who = 'routine' } = {}) {
  if (state.running) throw Object.assign(new Error('une recherche est déjà en cours'), { status: 409 });
  state.running = true;
  const t0 = Date.now();
  try {
    const { data } = await read();
    const ed = data.editions.find((e) => e.date === date);
    if (ed && ['validee', 'transmise'].includes(ed.statut)) {
      console.log(`[routine] ${date} : édition déjà ${ed.statut} par la communication, aucune modification.`);
      state.last = { ok: true, date, added: 0, skipped: ed.statut, at: new Date().toISOString() };
      return state.last;
    }
    const prev = data.editions.map((e) => e.date).filter((d) => d < date).sort().pop();
    console.log(`[routine] ${date} : recherche en cours (${who})…`);
    const { value, searches } = await research(buildPrompt(date, ed, prev));
    let added = 0;
    await save({ who: 'routine', mutate: (d) => { added = merge(d, date, value); } });
    console.log(`[routine] ${added} article(s) ajouté(s), ${searches} recherche(s) web`);
    let pdf = null, mailed = false;
    try { pdf = await archivePdf(date); } catch (e) { console.error('[routine] PDF :', e.message); }
    if (pdf && validationMailEnabled()) {
      const { data: d2 } = await read();
      const e2 = d2.editions.find((e) => e.date === date);
      const summary = 'Projet de revue de presse à relire, compléter et valider avant transmission à Madame la Directrice Générale.\n\nL\'essentiel du jour :\n- ' + (e2.essentiel || []).join('\n- ');
      try { mailed = await sendRevue({ date, file: pdf, summary, to: _cfg.smtp.validationTo, prefix: '[À valider]' }); } catch (e) { console.error('[routine] e-mail :', e.message); }
    }
    state.last = { ok: true, date, added, searches, pdf: Boolean(pdf), mailed, at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000) };
    return state.last;
  } catch (e) {
    console.error('[routine] échec :', e.message);
    state.last = { ok: false, date, error: e.message, at: new Date().toISOString() };
    throw e;
  } finally {
    state.running = false;
  }
}
