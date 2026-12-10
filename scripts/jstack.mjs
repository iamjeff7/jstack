#!/usr/bin/env node
/* jstack dispatcher. One tool surface for agents calling framework scripts. No deps.
 * Call when: an agent needs any framework check (gates, tasks, proof, contract, docs).
 * Do not call: scripts directly, the envelope here is the stable contract.
 * Usage: node scripts/jstack.mjs [<command>] [args...]
 *   no command: state-aware suggestions (same as `jstack next` plus extras)
 *   help: static command list
 * Reads nothing itself, routes to the script below. Writes only via task, eval, curate, docs.
 * Output: envelope JSON { ok, command, args, ms, result, next? } on stdout, one human line on stderr.
 * Exit 0 pass, 1 fail, 2 bad command.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstPositional, resolveCitePath, resolveTask } from './lib/task.mjs';
import { homeSuggestions, projectFrom, suggestNext } from './next-step.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
const COMMANDS = {
  gate: { script: 'gate.mjs', use: 'jstack gate <projectDir> [--task <id>]', mutates: false },
  gate0: { script: 'gate-g0.mjs', use: 'jstack gate0 <projectDir> [--task <id>]', mutates: false },
  proof: { script: 'proof-lint.mjs', use: 'jstack proof <projectDir> [--task <id>]', mutates: false },
  contract: { script: 'contract-diff.mjs', use: 'jstack contract --contract <f> --src <d> [--out <f>]', mutates: false },
  mine: { script: 'failure-mine.mjs', use: 'jstack mine <projectDir> [--task <id>]', mutates: false },
  eval: { script: 'eval-loop.mjs', use: 'jstack eval <projectDir> [--task <id>] --loops <N> | --until <time> [--apply]', mutates: 'writes task eval-runs/ plus archive/deltas with --apply' },
  curate: { script: 'curate.mjs', use: `jstack curate <projectDir> [--task <id>] --finding '<json>' [--apply] [--eval]`, mutates: 'writes .jstack/archive/deltas/ only with --apply' },
  lane: { script: 'lane-lint.mjs', use: 'jstack lane <projectDir> [--task <id>]', mutates: false },
  best: { script: 'best-of-n.mjs', use: 'jstack best <projectDir> --task <id> --prototype <component>', mutates: false },
  prototype: { script: 'prototype.mjs', use: 'jstack prototype next <projectDir> --task <id> --component <name>', mutates: 'writes task prototypes/<component>/DESIGN.md' },
  explainer: { script: 'explainer.mjs', use: 'jstack explainer promote <projectDir> [--task <id>] [--explainer <path> ...] [--apply] [--force]', mutates: 'writes .jstack/explainers/ only with --apply' },
  task: { script: 'task.mjs', use: 'jstack task <start|list|show|env|rename|template|set|close> [projectDir] [flags]', mutates: 'writes .jstack state plus worktrees' },
  tasklint: { script: 'task-lint.mjs', use: 'jstack tasklint <projectDir>', mutates: false },
  migrate: { script: 'migrate.mjs', use: 'jstack migrate <projectDir> [--name <slug>] [--apply] [--force]', mutates: 'moves legacy state into .jstack/tasks/ with --apply' },
  next: { script: 'next-step.mjs', use: 'jstack next [projectDir] [--run]', mutates: 'nothing; --run executes only read-only commands' },
  sha: { script: null, use: 'jstack sha <projectDir> [--task <id>]', mutates: false },
  models: { script: 'models-resolve.mjs', use: 'jstack models [--host auto] [--list-json <f>] [--write <pin>]', mutates: 'writes pin file only with --write' },
  docs: { script: 'docs-sync.mjs', use: 'jstack docs [--check]', mutates: 'writes TECHNIQUES.md unless --check' },
};

const [cmd, ...rest] = process.argv.slice(2);

if (!cmd) {
  const project = projectFrom(rest);
  const suggestions = homeSuggestions(project);
  console.log(JSON.stringify({ ok: true, command: 'home', project, suggestions }, null, 2));
  console.error(`jstack: next -> ${suggestions[0].command}`);
  process.exit(0);
}

if (cmd === 'help' || !COMMANDS[cmd]) {
  console.error('usage: node scripts/jstack.mjs <gate|gate0|proof|contract|lane|best|prototype|explainer|mine|curate|eval|task|tasklint|migrate|next|sha|models|docs> [args...]');
  for (const v of Object.values(COMMANDS)) console.error(`  ${v.use}  (mutates: ${v.mutates})`);
  process.exit(cmd === 'help' ? 0 : 2);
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
  const stripBinds = (text) => text.split('\n').filter((l) => !/^(RESEARCH|SPEC|DECISIONS):/i.test(l.trim())).join('\n');
  const files = { RESEARCH: t.researchPath, SPEC: t.specPath, DECISIONS: t.decisionsPath };
  const hashes = {};
  const paths = {};
  for (const [k, p] of Object.entries(files)) {
    paths[k] = path.relative(t.project, p).split(path.sep).join('/') || '.';
    if (!fs.existsSync(p)) { hashes[k] = null; continue; }
    const body = k === 'RESEARCH' ? stripBinds(fs.readFileSync(p, 'utf8')) : fs.readFileSync(p);
    hashes[k] = createHash('sha256').update(body).digest('hex').slice(0, 12);
  }
  const okSha = Object.values(hashes).every(Boolean);
  const citesOut = {};
  if (fs.existsSync(t.researchPath)) {
    const seen = [...new Set(fs.readFileSync(t.researchPath, 'utf8').match(/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+:\d+/g) || [])];
    for (const c of seen) {
      const f = c.replace(/:\d+$/, '');
      const cand = resolveCitePath(t.project, t.workDir, root, f);
      if (cand) citesOut[c] = createHash('sha256').update(fs.readFileSync(cand)).digest('hex').slice(0, 12);
    }
  }
  const approval = Object.entries(hashes).filter(([, h]) => h).map(([k, h]) => `${k}: ${h}`).concat(Object.entries(citesOut).map(([c, h]) => `CITE ${c} ${h}`));
  console.log(JSON.stringify({ ok: okSha, command: 'sha', args: rest, ms: Date.now() - t0, result: { task: t.id, files: hashes, paths, cites: citesOut, approval } }, null, 2));
  console.error(`jstack sha: ${okSha ? 'ok' : 'FAIL'} in ${Date.now() - t0}ms`);
  process.exit(okSha ? 0 : 1);
}

let ok = true;
let raw = '';
try {
  raw = execFileSync('node', [path.join(dir, COMMANDS[cmd].script), ...rest], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
} catch (e) {
  ok = false;
  const so = e.stdout ?? '';
  const se = e.stderr ?? '';
  raw = String(so + se) || String(e.message || '');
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
process.exit(ok ? 0 : 1);
