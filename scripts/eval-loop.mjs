#!/usr/bin/env node
/* Eval loop. Repeats SPEC-BUILD-PROOF-DONE plus self-improvement until count or wall-clock deadline. No deps.
 * Call when: user says "run jstack eval N loops" or "run jstack eval until 5am".
 * Do not call: for single checks, use gate, proof, mine, or curate directly.
 * Usage: node scripts/eval-loop.mjs <projectDir> [--loops N] [--until <time>] [--apply]
 *   <time> accepts: 5am, 5:30pm, 05:00, 2026-12-04T05:00, 2026-12-04 05:00. Bare HH:MM rolls to next day if past.
 *   Lane is automatic: under evals/ the harness may approve fixtures (yes-eval), elsewhere only humans approve.
 *   --apply lets curate write one small file per finding under .jstack/archive/. Without it, dry-run only.
 * Reads gate.mjs (SPEC plus lane plus proof), EVIDENCE.md (DONE), failure-mine, curate. Writes per-loop JSON under the task's eval-runs/.
 * Output: JSON { ok, project, loopsRun, stopReason, loops[] } on stdout. Exit 0 all loops green, 1 any red, 2 bad args.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};
const has = (k) => args.includes(k);

if (has('--help') || has('-h')) {
  console.log(`usage: node scripts/eval-loop.mjs <projectDir> [--loops N] [--until <time>] [--apply]
  examples:
    node scripts/eval-loop.mjs evals/fixtures/billbench --loops 10 --apply
    node scripts/eval-loop.mjs evals/fixtures/billbench --until 5am --apply`);
  process.exit(0);
}

const projArg = firstPositional(args, ['task', 'project', 'loops', 'until', 'finding']);
if (!projArg) { console.error('usage: node eval-loop.mjs <projectDir> [--task <id>] [--loops N] [--until <time>] [--apply]'); process.exit(2); }
const t = resolveTaskOrExit(projArg, args);
const proj = t.project;
const taskArgs = ['--task', t.id];

let loopsReq = parseInt(opt('--loops') || '1', 10);
if (!Number.isFinite(loopsReq) || loopsReq < 1) { console.error('--loops needs a positive integer'); process.exit(2); }
loopsReq = Math.min(loopsReq, 1000);

const untilRaw = opt('--until');
const root = path.resolve(dir, '..');
const evalsRoot = path.join(root, 'evals');
const resolvedProj = path.resolve(proj);
const evalLane = resolvedProj === evalsRoot || resolvedProj.startsWith(evalsRoot + path.sep);
const applyFlag = has('--apply');

function parseUntil(s, now) {
  if (!s) return null;
  const t = s.trim().toLowerCase().replace(/\s+/g, ' ');
  // ISO-ish: 2026-12-04T05:00 or 2026-12-04 05:00
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})[t ](\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/);
  if (iso) {
    const ms = new Date(`${iso[1]}-${iso[2]}-${iso[3]}T${String(iso[4]).padStart(2, '0')}:${iso[5] || '00'}:${iso[6] || '00'}`).getTime();
    if (Number.isNaN(ms)) return NaN;
    return ms;
  }
  // 5am, 5:30pm, 5 pm
  const ampm = t.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m?\.?$/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2] || '0', 10);
    if (h < 1 || h > 12 || m > 59) return NaN;
    if (ampm[3] === 'p' && h !== 12) h += 12;
    if (ampm[3] === 'a' && h === 12) h = 0;
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    let ms = d.getTime();
    if (ms <= now) ms += 86400000;
    return ms;
  }
  // 05:00 or 5:00 (24h, local, rolls to next day if past)
  const hm = t.match(/^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/);
  if (hm) {
    const h = parseInt(hm[1], 10);
    const m = parseInt(hm[2] || '0', 10);
    if (h > 23 || m > 59) return NaN;
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    let ms = d.getTime();
    if (ms <= now) ms += 86400000;
    return ms;
  }
  // Fall back to Date.parse (covers full ISO with timezone).
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? NaN : ms;
}

const startMs = Date.now();
const deadline = untilRaw ? parseUntil(untilRaw, startMs) : null;
if (untilRaw && (deadline === null || Number.isNaN(deadline))) { console.error(`--until unparseable: ${untilRaw} (try 5am, 05:00, or 2026-12-04T05:00)`); process.exit(2); }
if (!untilRaw) {
  // bounded default already via loopsReq
} else if (loopsReq === 1 && args.indexOf('--loops') < 0) {
  loopsReq = 1000000; // until-only: loop cap, deadline stops us first
}

const runNode = (script, a) => {
  try {
    const out = execFileSync('node', [path.join(dir, script), ...a], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    return { json: JSON.parse(out), rawError: null };
  } catch (e) {
    const so = (e.stdout ?? '').toString();
    const se = (e.stderr ?? '').toString();
    const combined = (so + se) || String(e.message || '');
    try {
      const parsed = JSON.parse(so);
      return { json: parsed, rawError: combined.slice(0, 500) };
    } catch {
      return { json: null, raw: combined.slice(0, 2000) };
    }
  }
};

const checkDone = () => {
  const errors = [];
  const evPath = t.evidencePath;
  if (!fs.existsSync(evPath)) errors.push('missing EVIDENCE.md (DONE needs run IDs plus timestamps plus risks)');
  else {
    const ev = fs.readFileSync(evPath, 'utf8');
    if (/placeholder|TODO/i.test(ev)) errors.push('EVIDENCE.md has placeholder or TODO (untrue claim fails DONE)');
    if (!/run/i.test(ev)) errors.push('EVIDENCE.md has no run IDs (record 2 consecutive green proof runs)');
    if (!/\d{4}-\d{2}-\d{2}/.test(ev) && !/timestamp/i.test(ev)) errors.push('EVIDENCE.md has no timestamps');
    if (!/risk/i.test(ev)) errors.push('EVIDENCE.md omits risks');
    if (!/unverified/i.test(ev)) errors.push('EVIDENCE.md omits unverified list');
  }
  return { ok: errors.length === 0, errors };
};

const runsDir = path.join(t.stateDir, 'eval-runs');
fs.mkdirSync(runsDir, { recursive: true });

const loops = [];
let stopReason = 'count';
let ok = true;

for (let i = 1; i <= loopsReq; i++) {
  if (deadline !== null && Date.now() >= deadline) { stopReason = 'deadline'; break; }
  const loopStart = Date.now();
  const gargs = [proj, ...taskArgs, ...(evalLane ? ['--eval'] : [])];
  const gate = runNode('gate.mjs', gargs);
  const gateOk = !!(gate.json && gate.json.ok);
  const done = checkDone();
  const doneOk = gateOk && done.ok;
  const mine = runNode('failure-mine.mjs', [proj, ...taskArgs]);
  const findings = (mine.json && Array.isArray(mine.json.findings)) ? mine.json.findings : [];
  const curated = [];
  for (const f of findings.slice(0, 3)) {
    const cargs = [proj, '--finding', JSON.stringify(f), ...taskArgs, ...(applyFlag ? ['--apply'] : []), ...(evalLane ? ['--eval'] : [])];
    const c = runNode('curate.mjs', cargs);
    curated.push(c.json || { ok: false, raw: (c.raw || '').slice(0, 300) });
  }
  const loopRec = {
    loop: i,
    startedAt: new Date(loopStart).toISOString(),
    ms: Date.now() - loopStart,
    evalLane,
    applied: applyFlag,
    gate: gate.json || { ok: false, raw: (gate.raw || '').slice(0, 500) },
    done,
    done: doneOk,
    findings,
    curated,
  };
  loops.push(loopRec);
  const stamp = new Date(loopStart).toISOString().replace(/[:.]/g, '-');
  fs.writeFileSync(path.join(runsDir, `${stamp}-loop${i}.json`), JSON.stringify(loopRec, null, 2));
  if (!doneOk) ok = false;
  if (deadline !== null && Date.now() >= deadline) { stopReason = 'deadline'; break; }
  if (untilRaw && i >= loopsReq) stopReason = loopsReq >= 1000000 ? 'deadline' : 'count';
}

const archived = loops.flatMap((l) => (l.curated || []).map((c) => c.archived).filter(Boolean));
if (loops.length === 0) ok = false;
const out = {
  ok,
  project: proj,
  loopsRequested: untilRaw && opt('--loops') === null ? 'until-deadline' : Math.min(loopsReq, 1000),
  loopsRun: loops.length,
  stopReason,
  deadline: deadline === null ? null : new Date(deadline).toString(),
  evalLane,
  applied: applyFlag,
  runsDir: path.relative(process.cwd(), runsDir),
  archived,
  loops,
};
console.log(JSON.stringify(out, null, 2));
console.error(`jstack eval: ${ok ? 'ok' : 'FAIL'} ${loops.length} loop(s), stop=${stopReason}`);
process.exit(ok ? 0 : 1);
