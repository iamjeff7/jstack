#!/usr/bin/env node
/* jstack dispatcher. One tool surface for agents calling framework scripts. No deps.
 * Call when: an agent needs any framework check (gates, proof, contract, docs).
 * Do not call: scripts directly, the envelope here is the stable contract.
 * Usage: node scripts/jstack.mjs <gate|gate0|proof|contract|sha|docs> [args...]
 * Reads nothing itself, routes to the script below. Writes nothing except via docs.
 * Output: envelope JSON { ok, command, args, ms, result } on stdout, one human line on stderr.
 * Exit 0 pass, 1 fail, 2 bad command.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
const COMMANDS = {
  gate: { script: 'gate.mjs', use: 'jstack gate <projectDir>', mutates: false },
  gate0: { script: 'gate-g0.mjs', use: 'jstack gate0 <projectDir>', mutates: false },
  proof: { script: 'proof-lint.mjs', use: 'jstack proof <projectDir>', mutates: false },
  contract: { script: 'contract-diff.mjs', use: 'jstack contract --contract <f> --src <d> [--out <f>]', mutates: false },
  mine: { script: 'failure-mine.mjs', use: 'jstack mine <projectDir>', mutates: false },
  eval: { script: 'eval-loop.mjs', use: 'jstack eval <projectDir> --loops <N> | --until <time> [--apply]', mutates: 'writes .jstack/eval-runs/ plus archive with --apply' },
  curate: { script: 'curate.mjs', use: `jstack curate <projectDir> --finding '<json>' [--apply] [--eval]`, mutates: 'writes .jstack/archive/ only with --apply' },
  lane: { script: 'lane-lint.mjs', use: 'jstack lane <projectDir>', mutates: false },
  best: { script: 'best-of-n.mjs', use: 'jstack best <projectDir> --eval "<cmd>" --n <N>', mutates: false },
  sha: { script: null, use: 'jstack sha <projectDir>', mutates: false },
  models: { script: 'models-resolve.mjs', use: 'jstack models [--host auto] [--list-json <f>] [--write <pin>]', mutates: 'writes pin file only with --write' },
  docs: { script: 'docs-sync.mjs', use: 'jstack docs [--check]', mutates: 'writes TECHNIQUES.md unless --check' },
};

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === 'help' || !COMMANDS[cmd]) {
  console.error('usage: node scripts/jstack.mjs <gate|gate0|proof|contract|lane|best|mine|curate|eval|sha|models|docs> [args...]');
  for (const v of Object.values(COMMANDS)) console.error(`  ${v.use}  (mutates: ${v.mutates})`);
  process.exit(2);
}
const t0 = Date.now();
if (cmd === 'sha') {
  const proj = rest[0];
  if (!proj) { console.error('usage: node scripts/jstack.mjs sha <projectDir>'); process.exit(2); }
  const files = ['.jstack/RESEARCH.md', 'spec.md', '.jstack/DECISIONS.md'];
  const hashes = {};
  for (const f of files) {
    const p = path.join(proj, f);
    const raw = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    const body = raw === null ? null : (f === '.jstack/RESEARCH.md' ? raw.split('\n').filter((l) => !/^(RESEARCH|SPEC|DECISIONS):/i.test(l.trim())).join('\n') : raw);
    hashes[f] = body === null ? null : createHash('sha256').update(body).digest('hex').slice(0, 12);
  }
  const okSha = Object.values(hashes).every(Boolean);
  const citesOut = {};
  const rp = path.join(proj, '.jstack', 'RESEARCH.md');
  if (fs.existsSync(rp)) {
    const seen = [...new Set(fs.readFileSync(rp, 'utf8').match(/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+:\d+/g) || [])];
    for (const c of seen) {
      const f = c.replace(/:\d+$/, '');
      const cand = [path.join(proj, f), path.join(root, f)].find((p) => fs.existsSync(p));
      if (cand) citesOut[c] = createHash('sha256').update(fs.readFileSync(cand)).digest('hex').slice(0, 12);
    }
  }
  console.log(JSON.stringify({ ok: okSha, command: 'sha', args: rest, ms: Date.now() - t0, result: { files: hashes, cites: citesOut } }, null, 2));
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
console.log(JSON.stringify(envelope, null, 2));
console.error(`jstack ${cmd}: ${ok ? 'ok' : 'FAIL'} in ${envelope.ms}ms`);
process.exit(ok ? 0 : 1);
