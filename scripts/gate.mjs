#!/usr/bin/env node
/* Unified gate. Runs task lint, G0, lane and proof lint in one call. No deps.
 * Call when: verifying a project end to end, or after research/spec changes.
 * Do not call: for single checks, use gate0, lane, or proof directly.
 * Usage: node scripts/gate.mjs <projectDir> [--task <id>] [--eval]
 * Reads the active task's spec/research/decisions/plan plus proof/results.json when present. Writes nothing.
 * Output: JSON { project, task, tasks, g0, lane, proof, ok } on stdout. Exit 0 pass, 1 fail.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';
import { collectProofDeliverables, readDeliverables, summary, validateDeliverables } from './lib/deliverables.mjs';

const argv = process.argv.slice(2);
const evalMode = argv.includes('--eval');
const projArg = firstPositional(argv, ['task', 'project', 'eval']);
if (!projArg) { console.error('usage: node gate.mjs <projectDir> [--task <id>] [--eval]'); process.exit(2); }
const t = resolveTaskOrExit(projArg, argv);
const proj = t.project;
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = { project: proj, task: t.id, tasks: null, deliverables: null, g0: null, lane: null, proof: null, ok: false };
let fail = false;
const run = (script, args) => {
  try {
    return JSON.parse(execFileSync('node', [path.join(dir, script), ...args], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }));
  } catch (e) {
    let parsed = null;
    try { parsed = JSON.parse(e.stdout || ''); } catch { /* raw below */ }
    return parsed || { ok: false, raw: String((e.stdout || '') + (e.stderr || '') || e.message || '').slice(0, 2000) };
  }
};
const taskArgs = [proj, '--task', t.id];

out.tasks = run('task-lint.mjs', [proj]);
if (!out.tasks.ok) fail = true;

// Deliverables: an explicit section makes every acceptance unit a gate input.
// No section keeps today's behavior (one implicit deliverable that closes with the task).
const del = readDeliverables(t.taskFile);
const delErrors = del.present ? validateDeliverables(del) : [];
if (del.present) {
  const resultsPath = path.join(t.proofDir, 'results.json');
  let proofTags = null;
  if (fs.existsSync(resultsPath)) {
    try { proofTags = collectProofDeliverables(JSON.parse(fs.readFileSync(resultsPath, 'utf8'))); } catch { proofTags = null; }
  }
  const known = new Set(del.deliverables.map((d) => d.id));
  for (const id of Object.keys(proofTags || {})) {
    if (!known.has(id)) delErrors.push(`proof names unknown deliverable: ${id}`);
  }
  for (const d of del.deliverables) {
    if (d.status !== 'DONE') delErrors.push(`deliverable OPEN: ${d.id} ${d.outcome || ''}`.trim());
    else if (proofTags && !proofTags[d.id]) delErrors.push(`deliverable ${d.id} is DONE without proof coverage (tag a shot or journey with deliverable: ${d.id})`);
  }
}
out.deliverables = { present: del.present, implicit: del.implicit, ok: delErrors.length === 0, state: summary(del), errors: delErrors };
if (delErrors.length) fail = true;

out.g0 = run('gate-g0.mjs', [...taskArgs, ...(evalMode ? ['--eval'] : [])]);
if (!out.g0.ok) fail = true;

const specText = fs.existsSync(t.specPath) ? fs.readFileSync(t.specPath, 'utf8') : '';
if (/^## Task DAG\s*$/m.test(specText)) {
  out.lane = run('lane-lint.mjs', taskArgs);
  if (!out.lane.ok) fail = true;
} else out.lane = { ok: true, skipped: 'no ## Task DAG section' };

if (fs.existsSync(path.join(t.proofDir, 'results.json'))) {
  out.proof = run('proof-lint.mjs', taskArgs);
  if (!out.proof.ok) fail = true;
} else {
  const noUi = /^no-ui-proof:\s*true\s*$/m.test(specText);
  const noUiReason = (specText.match(/^no-ui-proof-reason:\s*(.+?)\s*$/m) || [])[1];
  if (noUi && noUiReason) out.proof = { ok: true, skipped: 'no-ui-proof opt-out: ' + noUiReason.slice(0, 120) };
  else {
    out.proof = { ok: false, errors: ['missing proof/results.json: run the proof script first, UI proof at 1440/768/390 is mandatory (see design/ui-proof.md), or record no-ui-proof: true plus no-ui-proof-reason in spec.md'] };
    fail = true;
  }
}
out.ok = !fail;
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
