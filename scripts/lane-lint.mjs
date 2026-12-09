#!/usr/bin/env node
/* Lane lint. Enforces Task DAG plus parallel-lane ownership. No deps.
 * Call when: spec.md contains ## Task DAG, or gate demands it.
 * Do not call: for single-slice work with no DAG section, skips clean.
 * Usage: node scripts/lane-lint.mjs <projectDir> [--task <id>]
 * Reads spec.md. Writes nothing. Exit 0 clean, 1 drift.
 * Output: JSON { ok, lanes, errors[] } on stdout.
 */
import fs from 'node:fs';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';

const argv = process.argv.slice(2);
const projArg = firstPositional(argv, ['task', 'project']);
if (!projArg) { console.error('usage: node lane-lint.mjs <projectDir> [--task <id>]'); process.exit(2); }
const t = resolveTaskOrExit(projArg, argv);
const errors = [];
const specPath = t.specPath;
if (!fs.existsSync(specPath)) { console.log(JSON.stringify({ ok: false, errors: ['missing spec.md'] })); process.exit(1); }
const spec = fs.readFileSync(specPath, 'utf8');
const m = spec.match(/^## Task DAG\s*$/m);
if (!m) { console.log(JSON.stringify({ ok: true, lanes: [], skipped: 'no ## Task DAG section' })); process.exit(0); }
const rest = spec.slice(m.index + m[0].length);
const next = rest.search(/^## /m);
const body = (next < 0 ? rest : rest.slice(0, next)).trim();
const laneLines = body.split('\n').filter((l) => /^\s*[-*]\s*lane\s*:/i.test(l));
if (laneLines.length < 2) errors.push('## Task DAG needs >=2 lanes as "- lane: <name> [paths]"');
if (laneLines.length > 3) errors.push('## Task DAG max 3 lanes, split further or narrow scope');
const lanes = [];
for (const line of laneLines) {
  const mm = line.match(/lane\s*:\s*([A-Za-z0-9_-]+)\s*(.*)/i);
  if (!mm) { errors.push('bad lane line (want "- lane: <name> [paths]"): ' + line.trim().slice(0, 80)); continue; }
  const name = mm[1];
  const paths = [...mm[2].matchAll(/([A-Za-z0-9_./-]+)/g)].map((x) => x[1]).filter((p) => p.includes('/'));
  if (paths.length === 0) errors.push(`lane ${name} needs at least one owned path with slash (e.g. web/, api/)`);
  lanes.push({ name, paths });
}
const seen = new Map();
for (const l of lanes) for (const p of l.paths) {
  const key = p.replace(/\/+$/, '') + '/';
  for (const [other, owner] of seen) {
    if (key.startsWith(other) || other.startsWith(key)) errors.push(`lane overlap: ${l.name} owns ${p}, clashes with ${owner} (${other})`);
  }
  if (!seen.has(key)) seen.set(key, l.name);
}
if (!/merge/i.test(body)) errors.push('## Task DAG needs a merge line (how lanes combine plus who checks)');
console.log(JSON.stringify({ ok: errors.length === 0, lanes, errors }, null, 2));
process.exit(errors.length ? 1 : 0);
