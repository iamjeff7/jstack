#!/usr/bin/env node
/* jstack dispatcher. One tool surface for agents calling framework scripts. No deps.
 * Call when: an agent needs any framework check (gates, tasks, proof, contract, docs).
 * Do not call: scripts directly, the envelope here is the stable contract.
 * Usage: node scripts/jstack.mjs [<command>] [args...]
 *   no command: state-aware suggestions (same as `jstack next` plus extras)
 *   help: static command list
 * Reads nothing itself, routes to the script below. Writes only via task, handoff, eval, curate, docs.
 * Output: envelope JSON { ok, command, args, ms, result, next? } on stdout, one human line on stderr.
 * Exit 0 pass, 1 fail, 2 bad command.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstPositional, headerUsage, resolveCitePath, resolveTask } from './lib/task.mjs';
import { homeSuggestions, projectFrom, suggestNext } from './next-step.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
const COMMANDS = {
  gate: { script: 'gate.mjs', use: 'jstack gate <projectDir> [--task <id>]', mutates: false },
  spec: { script: 'gate-spec.mjs', use: 'jstack spec <projectDir> [--task <id>]', mutates: false },
  proof: { script: 'proof-lint.mjs', use: 'jstack proof <projectDir> [--task <id>]', mutates: false },
  contract: { script: 'contract-diff.mjs', use: 'jstack contract --contract <f> --src <d> [--out <f>]', mutates: false },
  mine: { script: 'failure-mine.mjs', use: 'jstack mine <projectDir> [--task <id>]', mutates: false },
  eval: { script: 'eval-loop.mjs', use: 'jstack eval <projectDir> [--task <id>] --loops <N> | --until <time> [--apply]', mutates: 'writes task eval-runs/ plus archive/deltas with --apply' },
  curate: { script: 'curate.mjs', use: `jstack curate <projectDir> [--task <id>] --finding '<json>' [--apply] [--eval]`, mutates: 'writes .jstack/archive/deltas/ only with --apply' },
  lane: { script: 'lane-lint.mjs', use: 'jstack lane <projectDir> [--task <id>]', mutates: false },
  prototype: { script: 'prototype.mjs', use: 'jstack prototype <next|select> <projectDir> --task <id> [--component|--prototype <name>]', mutates: 'next writes task prototypes/<component>/DESIGN.md; select writes nothing' },
  explainer: { script: 'explainer.mjs', use: 'jstack explainer promote <projectDir> [--task <id>] [--explainer <path> ...] [--apply] [--force]', mutates: 'writes .jstack/explainers/ only with --apply' },
  task: { script: 'task.mjs', use: 'jstack task <start|list|show|env|rename|template|set|close> [projectDir] [flags]', mutates: 'writes .jstack state plus worktrees' },
  handoff: { script: 'handoff.mjs', use: 'jstack handoff <write|resume> <projectDir> [--task <id>]', mutates: 'write creates HANDOFF.md skeleton and stamps TASK.md Handoff; resume records the session id' },
  metrics: { script: 'metrics-lint.mjs', use: 'jstack metrics <projectDir>', mutates: false },
  tasklint: { script: 'task-lint.mjs', use: 'jstack tasklint <projectDir>', mutates: false },
  migrate: { script: 'migrate.mjs', use: 'jstack migrate <projectDir> [--name <slug>] [--apply] [--force]', mutates: 'moves legacy state into .jstack/tasks/ with --apply' },
  next: { script: 'next-step.mjs', use: 'jstack next [projectDir] [--run]', mutates: 'nothing; --run executes only read-only commands' },
  sha: { script: null, use: 'jstack sha <projectDir> [--task <id>] [--sync]', mutates: 'rewrites hash bind lines only with --sync' },
  models: { script: 'models-resolve.mjs', use: 'jstack models [--host auto] [--list-json <f>] [--write <pin>]', mutates: 'writes pin file only with --write' },
  docs: { script: 'docs-sync.mjs', use: 'jstack docs [--check]', mutates: 'writes TECHNIQUES.md unless --check' },
};

const [rawCmd, ...rest] = process.argv.slice(2);
const ALIASES = { gate0: 'spec' };
const cmd = ALIASES[rawCmd] || rawCmd;

if (!cmd) {
  const project = projectFrom(rest);
  const suggestions = homeSuggestions(project);
  console.log(JSON.stringify({ ok: true, command: 'home', project, suggestions }, null, 2));
  console.error(`jstack: next -> ${suggestions[0].command}`);
  process.exit(0);
}

function printUsage() {
  console.error(headerUsage(fileURLToPath(import.meta.url)));
  for (const v of Object.values(COMMANDS)) console.error(`  ${v.use}  (mutates: ${v.mutates})`);
}

if (cmd === 'help' || !COMMANDS[cmd]) {
  printUsage();
  process.exit(cmd === 'help' ? 0 : 2);
}

if (rest.includes('-h') || rest.includes('--help')) {
  if (cmd === 'task') console.error(headerUsage(path.join(dir, COMMANDS.task.script)));
  printUsage();
  process.exit(2);
}

const t0 = Date.now();

if (cmd === 'sha') {
  const projArg = firstPositional(rest, ['task', 'project']);
  let t;
  try {
    t = resolveTask(projArg || process.cwd(), rest);
  } catch (e) {
    console.log(JSON.stringify({ ok: false, command: 'sha', errors: [e.message] }, null, 2));
    process.exit(1);
  }
  const sync = rest.includes('--sync');
  const stripBinds = (text) => text.split('\n').filter((l) => !/^(RESEARCH|SPEC|DECISIONS):/i.test(l.trim())).join('\n');
  const hashText = (body) => createHash('sha256').update(body).digest('hex').slice(0, 12);
  const files = { RESEARCH: t.researchPath, SPEC: t.specPath, DECISIONS: t.decisionsPath };
  const paths = {};
  for (const [k, p] of Object.entries(files)) paths[k] = path.relative(t.project, p).split(path.sep).join('/') || '.';
  const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
  const fileHash = (k, p) => (fs.existsSync(p) ? hashText(k === 'RESEARCH' ? stripBinds(fs.readFileSync(p, 'utf8')) : fs.readFileSync(p)) : null);
  const researchBefore = fs.existsSync(t.researchPath) ? fs.readFileSync(t.researchPath, 'utf8') : '';
  const approvedNow = /^Approved:\s*yes(-eval)?\s*$/m.test(researchBefore);
  const approvedSpecBefore = (researchBefore.match(/^SPEC:\s*([0-9a-f]{6,})\.?\s*$/im) || [])[1] || null;
  let syncInfo = null;
  if (sync) {
    if (!fs.existsSync(t.researchPath) || !fs.existsSync(t.specPath)) {
      console.log(JSON.stringify({ ok: false, command: 'sha', errors: [`sha --sync needs ${paths.RESEARCH} and ${paths.SPEC}`] }, null, 2));
      process.exit(1);
    }
    let previous = null;
    let iterations = 0;
    let changed = false;
    for (let i = 0; i < 10; i++) {
      iterations = i + 1;
      const researchText = read(t.researchPath);
      const researchHash = hashText(stripBinds(researchText));
      const oldSpec = read(t.specPath);
      let specText = oldSpec
        .replace(/(Based on RESEARCH\.md\s+)([0-9a-f]{12})/gi, `$1${researchHash}`)
        .replace(/^(RESEARCH:\s*)([0-9a-f]{12})\s*$/gim, `$1${researchHash}`);
      if (!/(?:Based on RESEARCH\.md\s+|^RESEARCH:\s*)[0-9a-f]{12}/im.test(specText)) {
        specText = `${specText.replace(/\s*$/, '')}\n\nBased on RESEARCH.md ${researchHash}\n`;
      }
      if (specText !== oldSpec) { fs.writeFileSync(t.specPath, specText); changed = true; }
      const specHash = hashText(specText);
      const decisionsHash = fs.existsSync(t.decisionsPath) ? hashText(read(t.decisionsPath)) : null;
      const binds = { RESEARCH: researchHash, SPEC: specHash, ...(decisionsHash ? { DECISIONS: decisionsHash } : {}) };
      const putBind = (text, k, h) => {
        const re = new RegExp(`^${k}:\\s*.*$`, 'im');
        if (re.test(text)) return text.replace(re, `${k}: ${h}`);
        const lines = text.split('\n');
        const at = lines.findIndex((l) => /^##\s+Approval\s*$/.test(l));
        if (at < 0) return `${text.replace(/\s*$/, '')}\n${k}: ${h}\n`;
        let end = lines.findIndex((l, i) => i > at && /^##\s+/.test(l));
        if (end < 0) end = lines.length;
        let insert = end;
        while (insert > at + 1 && lines[insert - 1].trim() === '') insert--;
        const cite = lines.findIndex((l, i) => i > at && i < end && /^CITE\s+/i.test(l));
        if (cite >= 0) insert = cite;
        lines.splice(insert, 0, `${k}: ${h}`);
        return lines.join('\n');
      };
      let nextResearch = researchText;
      for (const [k, h] of Object.entries(binds)) nextResearch = putBind(nextResearch, k, h);
      if (nextResearch !== researchText) { fs.writeFileSync(t.researchPath, nextResearch); changed = true; }
      const stamp = `${researchHash}:${specHash}:${decisionsHash || ''}`;
      if (stamp === previous) break;
      previous = stamp;
    }
    syncInfo = { iterations, changed };
  }
  const hashes = {};
  for (const [k, p] of Object.entries(files)) hashes[k] = fileHash(k, p);
  const warnings = [];
  if (approvedNow && approvedSpecBefore && !/^0+$/.test(approvedSpecBefore) && hashes.SPEC && approvedSpecBefore.toLowerCase() !== hashes.SPEC.toLowerCase()) {
    warnings.push('SPEC.md or its research bind changed since approval; get explicit human yes in chat before amending, then re-run sha --sync');
  }
  const okSha = Object.values(hashes).every(Boolean);
  const citesOut = {};
  const unresolvedCites = [];
  if (fs.existsSync(t.researchPath)) {
    const seen = [...new Set(fs.readFileSync(t.researchPath, 'utf8').match(/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+:\d+/g) || [])];
    for (const c of seen) {
      const f = c.replace(/:\d+$/, '');
      const cand = resolveCitePath(t.project, t.workDir, root, f);
      if (cand) citesOut[c] = hashText(fs.readFileSync(cand));
      else unresolvedCites.push(c);
    }
  }
  const approval = Object.entries(hashes).filter(([, h]) => h).map(([k, h]) => `${k}: ${h}`).concat(Object.entries(citesOut).map(([c, h]) => `CITE ${c} ${h}`));
  console.log(JSON.stringify({ ok: okSha, command: 'sha', args: rest, ms: Date.now() - t0, result: { task: t.id, files: hashes, paths, cites: citesOut, unresolvedCites, approval, warnings, ...(syncInfo ? { sync: syncInfo } : {}) } }, null, 2));
  if (warnings.length) for (const w of warnings) console.error(`warning: ${w}`);
  console.error(`jstack sha: ${okSha ? 'ok' : 'FAIL'} in ${Date.now() - t0}ms`);
  process.exit(okSha ? 0 : 1);
}

let ok = true;
let raw = '';
let exitCode = 1;
try {
  raw = execFileSync('node', [path.join(dir, COMMANDS[cmd].script), ...rest], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
} catch (e) {
  ok = false;
  const so = e.stdout ?? '';
  const se = e.stderr ?? '';
  raw = String(so + se) || String(e.message || '');
  if (e.status === 2) exitCode = 2;
}
let result = null;
try { result = JSON.parse(raw); } catch { result = null; }
if (result && typeof result.ok === 'boolean') ok = result.ok;
const envelope = { ok, command: cmd, args: rest, ms: Date.now() - t0, result: result || raw.slice(0, 2000) };

if (cmd !== 'next') {
  let next = null;
  try {
    const project = projectFrom(rest);
    next = suggestNext({ project, argv: rest, command: cmd, result });
  } catch { /* suggestion is advisory */ }
  if (next) {
    envelope.next = next;
    console.error(`next: ${next.command}  (${next.reason})`);
  }
}

console.log(JSON.stringify(envelope, null, 2));
console.error(`jstack ${cmd}: ${ok ? 'ok' : 'FAIL'} in ${envelope.ms}ms`);
process.exit(ok ? 0 : exitCode);
