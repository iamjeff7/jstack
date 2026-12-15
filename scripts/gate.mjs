#!/usr/bin/env node
/* Unified gate. Runs task lint, SPEC, lane and proof lint in one call. No deps.
 * Call when: verifying a project end to end, or after research/spec changes.
 * Do not call: for single checks, use spec, lane, or proof directly.
 * Usage: node scripts/gate.mjs <projectDir> [--task <id>] [--eval]
 * Reads the active task's spec/research/decisions/plan plus proof/results.json when present. Writes nothing.
 * Output: JSON { project, task, tasks, spec, lane, proof, ok } on stdout. Exit 0 pass, 1 fail.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';
import { collectProofDeliverables, knownIds, readDeliverables, summary, validateDeliverables } from './lib/deliverables.mjs';
import { lintEvidenceUiProof, readUiProofEscape } from './lib/ui-proof.mjs';

const argv = process.argv.slice(2);
const evalMode = argv.includes('--eval');
const projArg = firstPositional(argv, ['task', 'project', 'eval']);
if (!projArg) { console.error('usage: node gate.mjs <projectDir> [--task <id>] [--eval]'); process.exit(2); }
const t = resolveTaskOrExit(projArg, argv);
const proj = t.project;
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = { project: proj, task: t.id, tasks: null, deliverables: null, spec: null, lane: null, proof: null, ok: false };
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
  const known = knownIds(del);
  const parent = new Map();
  for (const d of del.deliverables) {
    parent.set(d.id, d.id);
    for (const s of d.subtasks) {
      parent.set(s.id, d.id);
      for (const u of s.units || []) parent.set(u.id, d.id);
    }
  }
  if (!del.present) parent.set('D1', 'D1');
  const covered = new Set();
  for (const id of Object.keys(proofTags || {})) {
    if (!known.has(id)) delErrors.push(`proof names unknown deliverable: ${id}`);
    else covered.add(parent.get(id));
  }
  for (const d of del.deliverables) {
    if (d.status !== 'DONE') delErrors.push(`deliverable ${d.status}: ${d.id} ${d.outcome || ''}`.trim());
    else if (proofTags && !covered.has(d.id)) delErrors.push(`deliverable ${d.id} is DONE without proof coverage (tag a shot or journey with deliverable: ${d.id})`);
  }
}
out.deliverables = { present: del.present, implicit: del.implicit, ok: delErrors.length === 0, state: summary(del), errors: delErrors };
if (delErrors.length) fail = true;

out.spec = run('gate-spec.mjs', [...taskArgs, ...(evalMode ? ['--eval'] : [])]);
if (!out.spec.ok) fail = true;

const specText = fs.existsSync(t.specPath) ? fs.readFileSync(t.specPath, 'utf8') : '';
if (/^## Task DAG\s*$/m.test(specText)) {
  out.lane = run('lane-lint.mjs', taskArgs);
  if (!out.lane.ok) fail = true;
} else out.lane = { ok: true, skipped: 'no ## Task DAG section' };

if (fs.existsSync(path.join(t.proofDir, 'results.json'))) {
  out.proof = run('proof-lint.mjs', taskArgs);
  if (!out.proof.ok) fail = true;
} else {
  const lane = readUiProofEscape(specText);
  const evidenceText = fs.existsSync(t.evidencePath) ? fs.readFileSync(t.evidencePath, 'utf8') : '';
  if (lane.evidenceOnly && lane.noUi) {
    out.proof = { ok: false, errors: ['spec records both no-ui-proof: true and ui-proof: evidence-only; pick one lane'] };
    fail = true;
  } else if (lane.noUi && lane.reason) {
    out.proof = { ok: true, skipped: 'no-ui-proof opt-out: ' + lane.reason.slice(0, 120) };
  } else if (lane.noUi) {
    out.proof = { ok: false, errors: ['no-ui-proof: true needs no-ui-proof-reason in SPEC.md'] };
    fail = true;
  } else if (lane.evidenceOnly) {
    const laneErrors = [];
    if (!lane.reason) laneErrors.push('ui-proof: evidence-only needs ui-proof-reason in SPEC.md');
    if (!evidenceText) laneErrors.push('missing EVIDENCE.md: the evidence-only UI lane needs Viewport, Measured asserts, Console status, Commit under test');
    else laneErrors.push(...lintEvidenceUiProof(evidenceText));
    if (laneErrors.length) {
      out.proof = { ok: false, errors: laneErrors };
      fail = true;
    } else out.proof = { ok: true, mode: 'evidence-only', note: 'EVIDENCE-only UI lane: ' + lane.reason.slice(0, 120) };
  } else {
    out.proof = { ok: false, errors: ['missing proof/results.json: run the proof script first, UI proof at 1440/768/390 is mandatory (see design/ui-proof.md), or record ui-proof: evidence-only plus ui-proof-reason and the EVIDENCE fields for a login wall, or no-ui-proof: true plus no-ui-proof-reason when there is no UI'] };
    fail = true;
  }
}
out.ok = !fail;
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
