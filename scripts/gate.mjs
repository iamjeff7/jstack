#!/usr/bin/env node
/* Unified gate. Runs G0 plus lane plus proof lint in one call. No deps.
 * Call when: verifying a project end to end, or after research/spec changes.
 * Do not call: for single checks, use gate0, lane, or proof directly.
 * Usage: node scripts/gate.mjs <projectDir> [--eval]
 * Reads gate-g0 plus lane-lint when spec has ## Task DAG plus proof/results.json when present. Writes nothing.
 * Output: JSON { project, g0, lane, proof, ok } on stdout. Exit 0 pass, 1 fail.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const evalMode = process.argv.includes('--eval');
const proj = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!proj) { console.error('usage: node gate.mjs <projectDir> [--eval]'); process.exit(2); }
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = { project: proj, g0: null, lane: null, proof: null, ok: false };
let fail = false;
try {
  const g0 = execFileSync('node', [path.join(dir, 'gate-g0.mjs'), proj, ...(evalMode ? ['--eval'] : [])], { encoding: 'utf8' });
  out.g0 = JSON.parse(g0);
  if (!out.g0.ok) fail = true;
} catch (e) {
  out.g0 = { ok: false, raw: (e.stdout || e.message || '').slice(0, 2000) };
  fail = true;
}
try {
  const specText = fs.existsSync(path.join(proj, 'spec.md')) ? fs.readFileSync(path.join(proj, 'spec.md'), 'utf8') : '';
  if (/^## Task DAG\s*$/m.test(specText)) {
    const l = execFileSync('node', [path.join(dir, 'lane-lint.mjs'), proj], { encoding: 'utf8' });
    out.lane = JSON.parse(l);
    if (!out.lane.ok) fail = true;
  } else out.lane = { ok: true, skipped: 'no ## Task DAG section' };
} catch (e) {
  out.lane = { ok: false, raw: (e.stdout || e.message || '').slice(0, 2000) };
  fail = true;
}
if (fs.existsSync(path.join(proj, 'proof', 'results.json'))) {
  try {
    const p = execFileSync('node', [path.join(dir, 'proof-lint.mjs'), proj], { encoding: 'utf8' });
    out.proof = JSON.parse(p);
    if (!out.proof.ok) fail = true;
  } catch (e) {
    out.proof = { ok: false, raw: (e.stdout || e.message || '').slice(0, 2000) };
    fail = true;
  }
} else {
  const specNoUi = fs.existsSync(path.join(proj, 'spec.md')) ? fs.readFileSync(path.join(proj, 'spec.md'), 'utf8') : '';
  const noUi = /^no-ui-proof:\s*true\s*$/m.test(specNoUi);
  const noUiReason = (specNoUi.match(/^no-ui-proof-reason:\s*(.+?)\s*$/m) || [])[1];
  if (noUi && noUiReason) out.proof = { ok: true, skipped: 'no-ui-proof opt-out: ' + noUiReason.slice(0, 120) };
  else {
    out.proof = { ok: false, errors: ['missing proof/results.json: run the proof script first, UI proof at 1440/768/390 is mandatory (see design/ui-proof.md), or record no-ui-proof: true plus no-ui-proof-reason in spec.md'] };
    fail = true;
  }
}
out.ok = !fail;
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
