#!/usr/bin/env node
/* Failure miner. Diagnoses repeat signals from one project run. No deps.
 * Call when: gate or proof fails, or PROGRESS shows BLOCKED, or nightly review needs deltas.
 * Do not call: to fix code, this only diagnoses; use curate to archive a delta.
 * Usage: node scripts/failure-mine.mjs <projectDir> [--task <id>]
 * Reads task proof/results.json plus EVIDENCE.md plus PROGRESS.md when present. Writes nothing.
 * Output: JSON { ok, findings[<=3] } on stdout. Exit 0 always unless bad args.
 */
import fs from 'node:fs';
import path from 'node:path';

import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';
const argv = process.argv.slice(2);
const projArg = firstPositional(argv, ['task', 'project']);
if (!projArg) { console.error('usage: node failure-mine.mjs <projectDir> [--task <id>]'); process.exit(2); }
const t = resolveTaskOrExit(projArg, argv);
const proj = t.project;

const read = (p) => fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
const findings = [];
const push = (signal, cause, playbook, delta) => {
  if (findings.length >= 3) return;
  findings.push({ signal, cause, playbook, delta });
};

const resultsPath = path.join(t.proofDir, 'results.json');
const resultsRaw = read(resultsPath);
if (resultsRaw) {
  try {
    const r = JSON.parse(resultsRaw);
    const asserts = r.asserts;
    if (!asserts) push('missing asserts block', 'proof run omitted asserts', 'design/ui-proof.md', 'Require asserts block before reviewer pass.');
    else {
      const ov = asserts.overflow || {};
      if (!(ov['1440'] === true && ov['768'] === true && ov['390'] === true)) push('overflow assert false', 'layout overflow in shots', 'design/ui-proof.md', 'Fix overflow at 1440/768/390, rerun asserts before review.');
      if ((asserts.consoleErrors || []).length > 0) push('console errors present', String(asserts.consoleErrors.slice(0, 2).join('; ')).slice(0, 120), 'playbooks/slice-loop.md', 'Clear console errors, rerun journey.');
      if ((asserts.netFailures || []).length > 0) push('network failures present', String(asserts.netFailures.slice(0, 2).join('; ')).slice(0, 120), 'playbooks/slice-loop.md', 'Fix net failures, rerun journey.');
    }
    if ((r.loops ?? 0) > 3 && r.escalated !== true) push('loops >3 no escalate', 'review loop unbounded', 'playbooks/slice-loop.md', 'Escalate to human with failure log on 4th loop.');
    if (r.reviewers !== undefined && (!Array.isArray(r.reviewers) || r.reviewers.length < 2)) push('reviewer count <2', 'single voice review', 'playbooks/slice-loop.md', 'Add reviewer plus critic, both fresh approve:true.');
    if (r.winner !== undefined && typeof r.winner.score !== 'number') push('winner score missing', 'best-of-n ran without score', 'scripts/best-of-n.mjs', 'Record numeric score plus attempt in EVIDENCE.md.');
  } catch { push('unparseable results.json', 'proof output corrupt', 'playbooks/slice-loop.md', 'Rewrite results.json via proof run.'); }
}

const ev = read(t.evidencePath);
if (!ev) push('missing EVIDENCE.md', 'proof closed without evidence', 'core/README.md', 'Write EVIDENCE.md with run IDs plus SHAs.');
else {
  if (/placeholder|TODO/i.test(ev)) push('placeholder in EVIDENCE', 'unverified claim risk', 'core/README.md', 'Replace placeholder with command plus output.');
  if (!/run/i.test(ev)) push('no run IDs in EVIDENCE', 'green run untraceable', 'core/README.md', 'Record 2 consecutive green run IDs plus timestamps.');
}

const prog = read(t.progressPath);
if (prog) {
  const blocked = [...prog.matchAll(/^.*BLOCKED:\s*(.+)$/gm)].map((m) => m[1].trim()).filter((b) => b && !/^<.*>$/.test(b));
  for (const b of blocked.slice(0, 3)) push('PROGRESS BLOCKED', b.slice(0, 120), 'core/progress-template.md', 'Convert BLOCKED to delta or escalate with owner.');
}

console.log(JSON.stringify({ ok: true, project: proj, findings }, null, 2));
