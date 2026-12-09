#!/usr/bin/env node
/* G0 gate. Blocks spec lock until research exists and is approved. No deps.
 * Call when: starting or resuming project work, before any build step.
 * Do not call: for proofs or contracts, use gate or proof instead.
 * Usage: node scripts/gate-g0.mjs <projectDir> [--eval]
 * Eval lane: --eval allows Approval yes-eval by eval-harness, only under evals/. No flag means human lane only.
 * Reads .jstack/RESEARCH.md, spec.md, .jstack/DECISIONS.md. Writes nothing.
 * Output: JSON { ok, errors[] } on stdout. Exit 0 pass, 1 fail.
 */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const evalMode = process.argv.includes('--eval');
const proj = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!proj) { console.error('usage: node gate-g0.mjs <projectDir> [--eval]'); process.exit(2); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const stepZeroWant = [
  ['.jstack/STATUS.md', path.join(proj, '.jstack', 'STATUS.md')],
  ['.jstack/DECISIONS.md', path.join(proj, '.jstack', 'DECISIONS.md')],
  ['.jstack/RESEARCH.md', path.join(proj, '.jstack', 'RESEARCH.md')],
  ['.jstack/PLAN.md', path.join(proj, '.jstack', 'PLAN.md')],
  ['EVIDENCE.md', path.join(proj, 'EVIDENCE.md')],
];
const stepZeroMissing = [];
if (!fs.existsSync(path.join(proj, '.jstack'))) stepZeroMissing.push('.jstack/ dir');
for (const [label, full] of stepZeroWant) if (!fs.existsSync(full)) stepZeroMissing.push(label);
if (stepZeroMissing.length) {
  const errors0 = stepZeroMissing.map((m) => `step-zero-state-missing: ${m} absent (SKILL.md Step 0: create .jstack/ state files from core/ templates on attach, before grilling)`);
  console.log(JSON.stringify({ ok: false, errors: errors0 }, null, 2));
  process.exit(1);
}
if (evalMode) {
  const real = fs.existsSync(proj) ? fs.realpathSync(proj) : path.resolve(proj);
  const evalRoot = fs.realpathSync(path.join(root, 'evals'));
  if (real !== evalRoot && !real.startsWith(evalRoot + path.sep)) errors.push('--eval only under evals/, prod fixtures stay human-approved');
}
const read = (p) => fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
const stripBinds = (t) => t.split('\n').filter((l) => !/^(RESEARCH|SPEC|DECISIONS):/i.test(l.trim())).join('\n');
const stripMarkup = (t) => t.replace(/<!--[\s\S]*?-->/g, '').replace(/^```[\s\S]*?^```/gm, '').replace(/^~~~[\s\S]*?^~~~/gm, '');
const short = (p) => createHash('sha256').update(p.endsWith('RESEARCH.md') ? stripBinds(fs.readFileSync(p, 'utf8')) : fs.readFileSync(p)).digest('hex').slice(0, 12);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sectionBody = (text, h) => {
  const m = text.match(new RegExp('^' + esc(h) + '\\s*$', 'm'));
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const next = rest.search(/^## /m);
  return stripMarkup(next < 0 ? rest : rest.slice(0, next)).trim();
};
const hasMeat = (body) => {
  if (body === null) return false;
  if ((body.match(/[A-Za-z0-9]/g) || []).length >= 20) return true;
  return body.split('\n').some((l) => /^\s*[-*]\s+\S/.test(l) && (l.match(/[A-Za-z0-9]/g) || []).length >= 10);
};
const resolveCite = (f) => {
  const inProj = path.join(proj, f);
  if (fs.existsSync(inProj)) {
    const real = fs.realpathSync(inProj);
    if (real === fs.realpathSync(proj) || real.startsWith(fs.realpathSync(proj) + path.sep)) return real;
    return null;
  }
  const inRoot = path.join(root, f);
  if (!fs.existsSync(inRoot)) return null;
  const rel = path.relative(root, fs.realpathSync(inRoot));
  if (/^(core|scripts|playbooks|design|builders|stacks|metrics|guides|references)[\\/]/.test(rel)) return path.join(root, f);
  return null;
};

const researchPath = path.join(proj, '.jstack', 'RESEARCH.md');
const specPath = path.join(proj, 'spec.md');
const decisionsPath = path.join(proj, '.jstack', 'DECISIONS.md');
const planPath = path.join(proj, '.jstack', 'PLAN.md');
const research = read(researchPath);
const spec = read(specPath);
const decisions = read(decisionsPath);
const plan = read(planPath);

if (!research) errors.push('missing .jstack/RESEARCH.md (copy core/research-template.md)');
if (!spec) errors.push('missing spec.md');
if (!decisions) errors.push('missing .jstack/DECISIONS.md (copy core/decisions-template.md)');

const needResearch = ['## Destination', '## Goal', '## Codebase map', '## Source versions', '## Flow', '## Files touched', '## Terms', '## Alternatives rejected', '## Risks', '## Test plan', '## Not yet specified (fog)', '## Out of scope', '## Approval'];
let cites = [];
if (research) {
  const clean = stripMarkup(research);
  for (const h of needResearch) {
    const body = sectionBody(clean, h);
    if (body === null) errors.push(`.jstack/RESEARCH.md omits: ${h}`);
    else if (!hasMeat(body)) errors.push(`.jstack/RESEARCH.md section empty: ${h}`);
  }
  cites = [...new Set(clean.match(/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+:\d+/g) || [])];
  if (cites.length < 3) errors.push(`.jstack/RESEARCH.md needs >=3 distinct file:line cites, found ${cites.length}`);
  for (const c of cites.slice(0, 8)) {
    const f = c.replace(/:\d+$/, '');
    const n = parseInt(c.replace(/^.*:/, ''), 10);
    const real = resolveCite(f);
    if (!real) { errors.push(`.jstack/RESEARCH.md cite resolves nowhere: ${c}`); continue; }
    const lines = fs.readFileSync(real, 'utf8').split('\n').length;
    if (!(n >= 1 && n <= lines)) errors.push(`.jstack/RESEARCH.md cite line out of range: ${c} (file has ${lines})`);
  }
  const approval = sectionBody(clean, '## Approval') || '';
  if (!evalMode) {
    if (!/^Approved:\s*yes\s*$/m.test(approval)) errors.push('.jstack/RESEARCH.md needs Approval: yes inside ## Approval');
    if (/^Approved:\s*yes-eval/m.test(approval)) errors.push('yes-eval needs --eval flag, rerun gate0 with --eval under evals/');
  } else {
    if (!/^Approved:\s*yes-eval\s*$/m.test(approval)) errors.push('.jstack/RESEARCH.md needs Approval: yes-eval inside ## Approval for --eval runs');
    if (/^Approved:\s*yes\s*$/m.test(approval)) errors.push('human Approval: yes cannot pass with --eval, use yes-eval signed by eval-harness');
  }
  const dm = approval.match(/^Date:\s*(\d{4})-(\d{2})-(\d{2})\.?\s*$/m);
  if (!dm) errors.push('.jstack/RESEARCH.md needs Date: YYYY-MM-DD line inside ## Approval');
  else {
    const t = Date.UTC(+dm[1], +dm[2] - 1, +dm[3]);
    const now = Date.now();
    if (Number.isNaN(t) || t < Date.UTC(2020, 0, 1) || t > now + 86400000) errors.push('.jstack/RESEARCH.md Date is not a real past date');
  }
  const by = approval.match(/^By:\s*(.+?)\s*$/m);
  const deny = /^(agent|ai|bot|Muse|robot|assistant|tester|test|none|tbd|todo|human|john|jane)$/i;
  if (!evalMode) {
    if (!by || !by[1].trim()) errors.push('.jstack/RESEARCH.md needs By: human name inside ## Approval');
    else {
      const words = by[1].replace(/[.]+$/, '').trim().split(/\s+/);
      if (words.length < 2) errors.push('By: must name a real human with first plus last name');
      else if (words.some((w) => deny.test(w))) errors.push('By: must name a real human, agents cannot self-approve');
    }
  } else {
    if (!by || by[1].trim().toLowerCase() !== 'eval-harness') errors.push('By: must be eval-harness in --eval lane, never a human name');
    const del = approval.match(/^Delegated-by:\s*(.+?)\s*$/m);
    if (!del || !del[1].trim()) errors.push('.jstack/RESEARCH.md needs Delegated-by: human name inside ## Approval for --eval runs');
    else {
      const words = del[1].replace(/[.]+$/, '').trim().split(/\s+/);
      if (words.length < 2) errors.push('Delegated-by: must name a real human with first plus last name');
      else if (words.some((w) => deny.test(w))) errors.push('Delegated-by: must name a real human, harness cannot invent one');
    }
    const wm = approval.match(/^Window:\s*(\d{4})-(\d{2})-(\d{2})\.?\s*$/m);
    if (!wm) errors.push('.jstack/RESEARCH.md needs Window: YYYY-MM-DD line inside ## Approval for --eval runs');
    else {
      const t = Date.UTC(+wm[1], +wm[2] - 1, +wm[3]);
      const now = Date.now();
      if (Number.isNaN(t) || t < Date.UTC(2020, 0, 1) || t > now + 86400000) errors.push('.jstack/RESEARCH.md Window is not a real past date');
      else if (now - t > 7 * 86400000) errors.push('.jstack/RESEARCH.md Window expired, re-delegate within 7 days');
    }
  }
}

if (spec) {
  const cleanSpec = stripMarkup(spec);
  for (const h of ['## Problem', '## Users', '## Scope']) {
    const ok = h === '## Scope'
      ? sectionBody(cleanSpec, '## Scope') !== null || sectionBody(cleanSpec, '## Scope (in)') !== null
      : sectionBody(cleanSpec, h) !== null;
    if (!ok) errors.push(`spec.md omits: ${h}`);
    else {
      const body = sectionBody(cleanSpec, h === '## Scope' && sectionBody(cleanSpec, h) === null ? '## Scope (in)' : h);
      if (!hasMeat(body)) errors.push(`spec.md section empty: ${h}`);
  const bareBounded = (spec.match(/^.*\bbounded\b.*$/gim) || []).filter((l) => !/\d/.test(l));
  if (bareBounded.length > 0) errors.push('spec.md bound needs units plus min/max (bare bounded: ' + bareBounded[0].trim().slice(0, 60) + ')');
    }
  }
  const ng = sectionBody(cleanSpec, '## Non-goals');
  if (ng === null) errors.push('spec.md needs a literal ## Non-goals section');
  else if (!hasMeat(ng)) errors.push('spec.md ## Non-goals needs at least one bullet');
  const m = cleanSpec.match(/(?:RESEARCH:\s*|RESEARCH\.md\s+)([0-9a-f]{12})/i);
  if (!m) errors.push('spec.md must cite research hash (add line: Based on .jstack/RESEARCH.md <12hex>)');
  else if (research && fs.existsSync(researchPath) && m[1].toLowerCase() !== short(researchPath).toLowerCase()) errors.push(`spec research hash differs from RESEARCH.md file hash ${short(researchPath)}`);
}

if (decisions) {
  const body = sectionBody(stripMarkup(decisions), '## Decisions');
  if (body === null) errors.push('.jstack/DECISIONS.md omits: ## Decisions');
  else if (!hasMeat(body) && !/None recorded yet/.test(body)) errors.push('.jstack/DECISIONS.md ## Decisions is empty');
  const exp = body && body.match(/expires (\d{4}-\d{2}-\d{2})/);
  if (exp && Date.UTC(+exp[1].slice(0, 4), +exp[1].slice(5, 7) - 1, +exp[1].slice(8, 10)) < Date.now()) errors.push('.jstack/DECISIONS.md seed expired, record the first real decision');
  const mentionsChaos = body && /chaos|contradict|superseded|delta|re-grill|revised|changed mind|going with|instead|override|first said|later said|flip/i.test(body);
  if (mentionsChaos) {
    if (!/winner/i.test(body)) errors.push('.jstack/DECISIONS.md chaos entry needs winner (which answer wins)');
    if (!/superseded|loser/i.test(body)) errors.push('.jstack/DECISIONS.md chaos entry needs superseded loser');
    if (!/assumption|safer default/i.test(body)) errors.push('.jstack/DECISIONS.md chaos entry needs assumption plus safer default');
    const mentionsScopeFlip = /non-goal|out of scope|not in scope|override|auto-merge|multi-product/i.test(body);
    if (mentionsScopeFlip && !/tradeoff/i.test(body)) errors.push('.jstack/DECISIONS.md non-goal flip needs tradeoff recorded');
    if (mentionsScopeFlip && !/budget|re-estimate/i.test(body)) errors.push('.jstack/DECISIONS.md non-goal flip needs budget re-estimate');
  }
}

if (research && (evalMode ? /^Approved:\s*yes-eval\s*$/m : /^Approved:\s*yes\s*$/m).test(sectionBody(stripMarkup(research), '## Approval') || '')) {
  const approval = sectionBody(stripMarkup(research), '## Approval');
  const binds = { RESEARCH: researchPath, SPEC: specPath, DECISIONS: decisionsPath };
  for (const [k, p] of Object.entries(binds)) {
    if (!fs.existsSync(p)) continue;
    const mm = approval.match(new RegExp('^' + k + ':\\s*([0-9a-f]{6,})\\.?\\s*$', 'im'));
    if (!mm) errors.push(`Approval omits ${k} hash (run: node scripts/jstack.mjs sha ${proj})`);
    else if (mm[1].toLowerCase() !== short(p).toLowerCase()) errors.push(`Approval ${k} hash stale: approval ${mm[1]}, file ${short(p)}`);
  }
  for (const c of cites) {
    const f = c.replace(/:\d+$/, '');
    const real = resolveCite(f);
    if (!real) continue;
    const mm = approval.match(new RegExp('^CITE ' + esc(c) + '\\s+([0-9a-f]{12})\\.?\\s*$', 'im'));
    if (!mm) errors.push(`Approval omits CITE line: run jstack sha, paste "CITE ${f} <hash>"`);
    else if (mm[1].toLowerCase() !== short(real).toLowerCase()) errors.push(`research stale: ${f} changed since approval (CITE ${mm[1]}, file ${short(real)})`);
  }
}

if (plan) {
  const planTasks = sectionBody(stripMarkup(plan), '## Tasks');
  if (planTasks === null) errors.push('PLAN.md omits: ## Tasks');
  else {
    const tasks = planTasks.split(/^### /m).slice(1);
    if (!tasks.length) errors.push('PLAN.md has no tasks (decompose the spec into ordered tasks at G0 lock)');
    for (const t of tasks) {
      const title = t.split('\n')[0].trim().slice(0, 60);
      const done = t.match(/^-\s*Done:\s*(.+)$/m);
      if (!done || !hasMeat(done[1])) errors.push(`plan-task-missing-done: "${title}" has no Done criteria (each PLAN.md task needs done criteria plus proof method)`);
    }
  }
}

console.log(JSON.stringify({ ok: errors.length === 0, errors }, null, 2));
process.exit(errors.length ? 1 : 0);
