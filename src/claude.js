// Appels à l'API Claude (Anthropic) : rédaction de fiches et recherche web.
import Anthropic from '@anthropic-ai/sdk';
import { cfg } from './config.js';

let client;
const api = () => {
  if (!cfg.anthropicKey) { const e = new Error('ANTHROPIC_API_KEY manquante'); e.code = 'not_configured'; throw e; }
  return (client ??= new Anthropic({ apiKey: cfg.anthropicKey }));
};

const textOf = (msg) => msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');

/** Extrait le premier objet JSON d'un texte (tolère les balises ```json). */
export function parseJson(text) {
  const t = text.replace(/```(?:json)?/g, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw Object.assign(new Error('réponse sans JSON'), { code: 'format' });
  return JSON.parse(t.slice(a, b + 1));
}

/** Remplace `sample` de l'artefact Claude : une question, une réponse (texte + JSON si possible). */
export async function ask(prompt, tier = 'default') {
  const msg = await api().messages.create({
    model: tier === 'complex' ? cfg.modelComplex : cfg.modelDefault,
    max_tokens: 8000,
    messages: [{ role: 'user', content: prompt }],
  });
  const text = textOf(msg);
  let value = null;
  try { value = parseJson(text); } catch { /* réponse non JSON : on renvoie le texte seul */ }
  return { text, value };
}

/**
 * Recherche web + rédaction : Claude effectue lui-même les recherches (outil web_search côté serveur)
 * et renvoie un JSON. Gère la reprise `pause_turn` des tours de recherche longs.
 */
export async function research(prompt) {
  const tools = [{
    type: cfg.webSearchTool,
    name: 'web_search',
    max_uses: cfg.webSearchMaxUses,
    user_location: { type: 'approximate', country: 'CI', city: 'Abidjan', timezone: 'Africa/Abidjan' },
    ...(cfg.webSearchTool !== 'web_search_20250305' ? { allowed_callers: ['direct'] } : {}),
  }];
  const messages = [{ role: 'user', content: prompt }];
  for (let i = 0; i < 8; i++) {
    const msg = await api().messages.create({ model: cfg.modelComplex, max_tokens: 16000, messages, tools });
    if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
    const searches = msg.usage?.server_tool_use?.web_search_requests ?? 0;
    return { value: parseJson(textOf(msg)), searches };
  }
  throw new Error('recherche interrompue (trop de reprises)');
}
