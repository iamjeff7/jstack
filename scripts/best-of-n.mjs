#!/usr/bin/env node
/* Best-of-N. Picks winner across parallel worktree attempts by eval score. No deps.
 * Call when: spec.md has ## Task DAG with best-of-N, or manual N attempts needed.
 * Do not call: for single-slice work, or when no automatic eval exists (use council instead).
 * Usage: node scripts/best-of-n.mjs <projectDir> [--task <id>] --eval "<cmd>" --n <N>
 * Reads proof/results.json per attempt dir <projectDir>.best/<task>/<i>/, plus EVIDENCE.md winner block.
 * Writes nothing except stdout JSON. Exit 0 winner found, 1 no winner.
 * Output: JSON { ok, n, winner, scores[] } on stdout.
 */
import fs from 'node:fs';
import path from 'node:path';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';

const args = process.argv.slice(2);
const projArg = firstPositional(args, ['task', 'project', 'eval', 'n']);
const t = resolveTaskOrExit(projArg || process.cwd(), args);
const proj = t.project;
const opt = (k) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : null; };
if (!proj) { console.error('usage: node best-of-n.mjs <projectDir> --eval "<cmd>" --n <N>'); process.exit(2); }
const evalCmd = opt('--eval') || 'eval cmd recorded in EVIDENCE.md';
const n = Math.max(2, Math.min(5, parseInt(opt('--n') || '3', 10)));
const base = t.legacy ? path.join(proj + '.best') : path.join(proj + '.best', t.id);
const scores = [];
const errors = [];
if (!fs.existsSync(base)) errors.push(`missing attempts dir: ${base} (run N attempts in <projectDir>.best/1..N with proof/results.json each)`);
else {
  for (let i = 1; i <= n; i++) {
    const rp = path.join(base, String(i), 'proof', 'results.json');
    if (!fs.existsSync(rp)) { scores.push({ attempt: i, ok: false, reason: 'missing proof/results.json' }); continue; }
    try {
      const r = JSON.parse(fs.readFileSync(rp, 'utf8'));
      const asserts = r.asserts || {};
      const ov = asserts.overflow || {};
      const clean = ov['1440'] === true && ov['768'] === true && ov['390'] === true && (asserts.consoleErrors || []).length === 0 && (asserts.netFailures || []).length === 0;
      const score = typeof r.score === 'number' ? r.score : (clean ? 1 : 0);
      scores.push({ attempt: i, ok: clean, score });
    } catch (e) { scores.push({ attempt: i, ok: false, reason: 'unparseable results.json' }); }
  }
}
const ranked = [...scores].filter((s) => typeof s.score === 'number').sort((a, b) => b.score - a.score);
const winner = ranked.length && ranked[0].score > 0 ? ranked[0] : null;
const evPath = t.evidencePath;
if (fs.existsSync(evPath)) {
  const ev = fs.readFileSync(evPath, 'utf8');
  if (winner && !ev.includes(`winner: attempt ${winner.attempt}`)) errors.push(`EVIDENCE.md must record "winner: attempt ${winner.attempt}" plus eval cmd`);
} else if (winner) errors.push('missing EVIDENCE.md winner block');
const out = { ok: !!winner && errors.length === 0, n, eval: evalCmd, winner, scores, errors };
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
