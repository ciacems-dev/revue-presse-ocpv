// Lancement manuel de la routine : `npm run routine` (date du jour) ou `npm run routine -- 2026-12-01`.
import { ensureSeed } from './store.js';
import { runRoutine, todayIso } from './routine.js';

const date = process.argv[2] || todayIso();
await ensureSeed();
try {
  console.log(await runRoutine({ date, who: 'ligne de commande' }));
  process.exit(0);
} catch {
  process.exit(1);
}
