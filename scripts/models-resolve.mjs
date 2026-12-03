#!/usr/bin/env node
/* Model resolver. Picks builder plus messy models without hardcoding. No deps.
 * Call when: starting an overnight eval, before spawning agents.
 * Do not call: inside gates, this is eval setup only.
 * Usage: node scripts/models-resolve.mjs [--host opencode|claude-code|codex|auto] [--list-json <file>] [--write <pinFile>]
 * Reads env EVAL_BUILDER_MODEL, EVAL_MESSY_MODEL plus evals/pricing-cache.json. Writes nothing unless --write.
 * Output: JSON { host, builder, messy, sources, reason } on stdout. Exit 0 pin, 1 no model, 2 bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};
let host = opt('--host') || 'auto';
const listFile = opt('--list-json');
const writeFile = opt('--write');

const detect = () => {
  if (host !== 'auto') return host;
  const e = process.env;
  if (e.OPENCODE === '1' || e.OPENCODE_SESSION_ID) return 'opencode';
  if (e.CLAUDECODE === '1' || e.CLAUDE_CODE === '1') return 'claude-code';
  if (e.CODEX_HOME) return 'codex';
  return 'unknown';
};

const fail = (msg) => {
  console.error(JSON.stringify({ ok: false, error: msg }, null, 2));
  console.error('hint: set EVAL_BUILDER_MODEL plus EVAL_MESSY_MODEL, or pass --list-json <models-dump>');
  process.exit(1);
};

const h = detect();
if (h === 'unknown') fail('unknown host, set explicit models via env');

const envBuilder = process.env.EVAL_BUILDER_MODEL || null;
const envMessy = process.env.EVAL_MESSY_MODEL || null;

let live = null;
if (listFile) {
  try {
    live = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  } catch (e) {
    fail(`cannot read --list-json ${listFile}: ${e.message}`);
  }
}

let cache = null;
try {
  cache = JSON.parse(fs.readFileSync(path.join(root, 'evals', 'pricing-cache.json'), 'utf8'));
} catch { cache = null; }

const norm = (m) => {
  if (!m || typeof m !== 'object') return null;
  const id = m.id || m.model || null;
  if (!id) return null;
  const c = Array.isArray(m.cost) ? m.cost[0] : m.cost;
  const input = typeof c === 'object' ? (c.input ?? 0) : (m.input ?? 0);
  const output = typeof c === 'object' ? (c.output ?? 0) : (m.output ?? 0);
  const status = (m.status || 'active').toLowerCase();
  if (status !== 'active') return null;
  const aa = m.aa_index ?? m.aaIndex ?? null;
  return { id, name: m.name || id, input: Number(input) || 0, output: Number(output) || 0, aa_index: typeof aa === 'number' ? aa : null };
};

const flatten = (dump) => {
  if (!dump) return [];
  if (Array.isArray(dump.models)) return dump.models.map(norm).filter(Boolean);
  if (Array.isArray(dump)) return dump.map(norm).filter(Boolean);
  if (Array.isArray(dump.providers)) {
    const out = [];
    for (const p of dump.providers) for (const m of (p.models || [])) {
      const n = norm(m);
      if (n) out.push(n);
    }
    return out;
  }
  return [];
};

const rankBuilder = (models) => {
  const cands = models.filter((m) => (m.input + m.output) > 0);
  const scored = cands.filter((m) => typeof m.aa_index === 'number' && m.aa_index > 0);
  if (scored.length) {
    scored.sort((a, b) => (b.aa_index / (b.input + b.output)) - (a.aa_index / (a.input + a.output)));
    return scored[0] || null;
  }
  cands.sort((a, b) => (a.input + a.output) - (b.input + b.output));
  return cands[0] || null;
};

const rankMessy = (models) => {
  const cands = [...models];
  cands.sort((a, b) => (a.input + a.output) - (b.input + b.output));
  return cands[0] || null;
};

const pool = live ? flatten(live) : flatten(cache);
let builder = envBuilder ? { id: envBuilder, name: envBuilder, input: null, output: null } : rankBuilder(pool);
let messy = envMessy ? { id: envMessy, name: envMessy, input: null, output: null } : rankMessy(pool);

if (!builder && cache && cache.fallback && cache.fallback[h] && cache.fallback[h].builder) {
  builder = { id: cache.fallback[h].builder, name: cache.fallback[h].builder, input: null, output: null };
}
if (!messy && cache && cache.fallback && cache.fallback[h] && cache.fallback[h].messy) {
  messy = { id: cache.fallback[h].messy, name: cache.fallback[h].messy, input: null, output: null };
}

if (!builder) fail(`no builder candidate for host ${h}`);
if (!messy) fail(`no messy candidate for host ${h}`);

const sources = {
  builder: envBuilder ? 'env' : (live ? 'live' : (pool.length ? 'cache' : 'fallback')),
  messy: envMessy ? 'env' : (live ? 'live' : (pool.length ? 'cache' : 'fallback')),
};

const pin = {
  ok: true,
  host: h,
  builder: builder.id,
  messy: messy.id,
  builderCost: builder.input !== null ? { input: builder.input, output: builder.output } : null,
  messyCost: messy.input !== null ? { input: messy.input, output: messy.output } : null,
  builderAA: builder.aa_index ?? null,
  sources,
  reason: 'builder max AA index per OpenCode dollar, messy cheapest free; env override wins',
  at: new Date().toISOString().slice(0, 10),
};

if (writeFile) fs.writeFileSync(writeFile, JSON.stringify(pin, null, 2));
console.log(JSON.stringify(pin, null, 2));
