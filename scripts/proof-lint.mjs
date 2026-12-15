#!/usr/bin/env node
/* Proof lint. Mechanical checks on a finished proof, no servers needed.
 * Call when: proof/results.json exists and screenshots need cross-checking.
 * Do not call: before a proof run exists, or to judge visual taste, that is reviewer work.
 * Usage: node scripts/proof-lint.mjs <projectDir> [--task <id>]
 * Reads task proof/results.json plus EVIDENCE.md. Writes nothing. Exit 0 clean.
 * Output: JSON { ok, shots, errors[] } on stdout.
 * Also checks optional evaluator blocks when present: loops/escalated, reviewers[].
 */
import fs from 'node:fs';
import path from 'node:path';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';
import { collectProofDeliverables, readDeliverables } from './lib/deliverables.mjs';
import { lintHumanCorrections, lintProofVisuals, lintResponsiveProof } from './lib/ui-proof.mjs';

const argv = process.argv.slice(2);
const projArg = firstPositional(argv, ['task', 'project']);
if (!projArg) { console.error('usage: node proof-lint.mjs <projectDir> [--task <id>]'); process.exit(2); }
const t = resolveTaskOrExit(projArg, argv);
const proj = t.project;
const errors = [];
const proofDir = t.proofDir;
const resultsPath = path.join(proofDir, 'results.json');
const artifact = (f) => [t.stateDir, proj].map((base) => path.resolve(base, f)).find((p) => fs.existsSync(p)) || null;
if (!fs.existsSync(resultsPath)) { console.log(JSON.stringify({ ok: false, errors: ['missing results.json'] })); process.exit(1); }
const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
// Deliverable mapping: every tagged shot or journey must name a known acceptance unit,
// and every deliverable with a proof needs shot coverage.
const del = readDeliverables(t.taskFile);
const proofTags = collectProofDeliverables(results);
const delSummary = {};
const map = new Map();
for (const d of del.deliverables) {
  map.set(d.id, d.id);
  for (const s of d.subtasks) {
    map.set(s.id, d.id);
    for (const u of s.units || []) map.set(u.id, d.id);
  }
}
if (!del.present) map.set('D1', 'D1');
for (const [raw, counts] of Object.entries(proofTags)) {
  const target = map.get(raw);
  if (!target) { errors.push(`unknown deliverable in proof: ${raw}`); continue; }
  const cur = (delSummary[target] = delSummary[target] || { shots: 0, journeys: 0 });
  cur.shots += counts.shots;
  cur.journeys += counts.journeys;
}
for (const [id, counts] of Object.entries(delSummary)) {
  if (counts.shots === 0) errors.push(`deliverable ${id} has a proof but no shot coverage (tag at least one shot with deliverable: ${id})`);
}
for (const d of del.deliverables) {
  if (d.status === 'DONE' && !delSummary[d.id]) errors.push(`deliverable ${d.id} is DONE without any proof entry (tag a shot or journey with deliverable: ${d.id})`);
}
const shots = results.shots || {};
const files = Array.isArray(shots) ? shots.map((s) => s.file) : Object.keys(shots);
for (const f of files) {
  if (!artifact(f)) errors.push(`missing file: ${f}`);
}
// sequential NN per viewport folder
const byVp = {};
for (const f of files) {
  const m = f.match(/(\d{3,4})\/(\d\d)_/);
  if (!m) { errors.push(`bad name (want <viewport>/NN_name.png): ${f}`); continue; }
  (byVp[m[1]] = byVp[m[1]] || []).push(parseInt(m[2], 10));
}
for (const [vp, nums] of Object.entries(byVp)) {
  nums.sort((a, b) => a - b);
  nums.forEach((n, i) => { if (n !== i + 1) errors.push(`gap in ${vp}: got ${n}, want ${i + 1}`); });
}
for (const vp of ['1440', '768', '390']) {
  if (!(byVp[vp] && byVp[vp].length > 0)) errors.push(`missing viewport ${vp}: proof needs shots/1440/, shots/768/, shots/390/ with at least 1 shot each (see design/ui-proof.md section A)`);
}
// EVIDENCE cross-check
const evPath = t.evidencePath;
let ev = '';
if (fs.existsSync(evPath)) {
  ev = fs.readFileSync(evPath, 'utf8');
  for (const f of files) {
    const short = f.split('/').slice(-2).join('/');
    if (!ev.includes(f) && !ev.includes(short)) errors.push(`EVIDENCE.md omits: ${f}`);
  }
  const evShots = [...ev.matchAll(/`?(proof\/shots\/)?(\d{3,4})\/(\d\d_[A-Za-z0-9_]+\.png)`?/g)]
    .map((m) => `proof/shots/${m[2]}/${m[3]}`);
  for (const f of new Set(evShots)) {
    if (!files.includes(f)) errors.push(`EVIDENCE lists shot missing from results: ${f}`);
  }
} else errors.push('missing EVIDENCE.md');

// Visual proof honesty plus the DONE before/after gate at the working width.
const specText = fs.existsSync(t.specPath) ? fs.readFileSync(t.specPath, 'utf8') : '';
errors.push(...lintProofVisuals({ results, evidenceText: ev, specText, artifact }).errors);
const cov = results.shotCoverage;
if (files.length === 0) errors.push('no shots in results.json: vacuous proof');
// Verification honesty: asserts block must exist and be clean, not just shots.
const asserts = results.asserts;
if (!asserts) errors.push('missing asserts block in results.json (see design/ui-proof.md section A)');
else {
  const ov = asserts.overflow;
  if (!ov || typeof ov !== 'object' || Array.isArray(ov)) errors.push('asserts.overflow must be an object with 1440/768/390 all true (see design/ui-proof.md section A)');
  else for (const vp of ['1440', '768', '390']) {
    if (ov[vp] !== true) errors.push(`asserts.overflow[${vp}] must be true`);
  }
  if (Array.isArray(asserts.consoleErrors) && asserts.consoleErrors.length > 0) errors.push('asserts.consoleErrors must be empty: ' + asserts.consoleErrors.slice(0, 3).join('; '));
  if (Array.isArray(asserts.netFailures) && asserts.netFailures.length > 0) errors.push('asserts.netFailures must be empty: ' + asserts.netFailures.slice(0, 3).join('; '));
  if (Array.isArray(asserts.checkErrors) && asserts.checkErrors.length > 0) errors.push('asserts.checkErrors must be empty: ' + asserts.checkErrors.slice(0, 3).join('; '));
  errors.push(...lintResponsiveProof({ results, specText }).errors);
}
// Two-strike rule: a repeated human correction of one defect class needs a new assertion.
errors.push(...lintHumanCorrections(results));
if (true) {
  if (!cov) errors.push('missing shotCoverage {routes, orphanShots, pass} in results.json');
  else {
    if (cov.pass !== true) errors.push('shotCoverage.pass must be true');
    const routes = cov.routes || [];
    const shotsArr = Array.isArray(results.shots) ? results.shots : Object.entries(results.shots).map(([file, meta]) => ({ file, ...(meta || {}) }));
    for (const s of shotsArr) {
      const r = typeof s === 'object' ? s.route : undefined;
      if (!r) errors.push('shot missing route (each shot needs {file, route}): ' + (s && s.file ? s.file : s));
      else if (!routes.includes(r)) errors.push('shot route not in shotCoverage.routes: ' + r);
    }
    for (const r of routes) {
      if (!shotsArr.some((s) => s && s.route === r)) errors.push('route has no shot: ' + r);
    }
    if (!Array.isArray(routes) || routes.length === 0) errors.push('shotCoverage needs non-empty routes array (route-vs-shot manifest)');
    const orphans = cov.orphanShots || [];
    if (orphans.length > 0) errors.push('orphanShots map to no route or state: ' + orphans.slice(0, 5).join(', '));
  }
}
// Evaluator-optimizer: bounded retry loops with escalate (slice-loop max 3 loops).
if (results.loops !== undefined || results.escalated !== undefined) {
  const loops = results.loops ?? 0;
  if (!Number.isInteger(loops) || loops < 0) errors.push('results.loops must be a non-negative integer');
  else if (loops > 3 && results.escalated !== true) errors.push('loops >3 needs escalated:true plus failure log in EVIDENCE.md');
}
// Reviewer manifest: fresh read-only voices, 2 minimum when present.
if (results.reviewers !== undefined) {
  if (!Array.isArray(results.reviewers) || results.reviewers.length < 2) errors.push('results.reviewers needs >=2 voices when present (reviewer + critic)');
  else for (const rv of results.reviewers) {
    if (!rv.area) errors.push('reviewer entry needs area');
    if (rv.fresh !== true) errors.push('reviewer must be fresh read-only (fresh:true): ' + (rv.area || '?'));
    if (rv.approve !== true) errors.push('reviewer must approve:true to close: ' + (rv.area || '?'));
  }
}
const deliverableSummary = {};
if (del.present) for (const d of del.deliverables) deliverableSummary[d.id] = delSummary[d.id] || { shots: 0, journeys: 0 };
Object.assign(deliverableSummary, delSummary);
console.log(JSON.stringify({ ok: errors.length === 0, shots: files.length, deliverables: deliverableSummary, errors }, null, 2));
process.exit(errors.length ? 1 : 0);
