#!/usr/bin/env node
/* Docs sync. Single truth for jstack techniques. No deps.
 * Call when: techniques change, or CI verifies docs match code.
 * Do not call: to edit TECHNIQUES.md by hand, this script owns that table.
 * Usage: node scripts/docs-sync.mjs [--check]
 * Reads script headers plus template files. Writes TECHNIQUES.md, or exits 1 on drift with --check.
 * Scope: jstack framework only. Skips project app dirs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outPath = path.join(root, 'TECHNIQUES.md');

const TECHNIQUES = [
  { concept: 'Context Engineering: own window', source: 'Dex 12-factor #3, ACE', home: 'core/research-template.md', check: 'spec cites >=3 file:line' },
  { concept: 'Frequent intentional compaction 40-60%', source: 'Dex ACE', home: 'core/status-template.md', check: 'per-project .jstack/STATUS.md reset rule + Next task' },
  { concept: 'Subagents: fresh context for search', source: 'Dex ACE', home: 'core/research-template.md', check: 'research cites, parent gets summary' },
  { concept: 'Compact errors into window', source: 'Dex #9', home: 'scripts/gate.mjs', check: 'combined JSON, raw sliced to 2000 chars' },
  { concept: 'RPI: research plan implement', source: 'Dex HumanLayer RPI', home: 'core/research-template.md', check: 'spec research then SPEC.md' },
  { concept: 'Own prompts, version them', source: 'Dex #2', home: 'builders/frontend/base.md', check: 'builder + stack adapter files exist' },
  { concept: 'Own control flow in code', source: 'Dex #8', home: 'scripts/gate.mjs', check: 'scripts exit 0/1, no LLM skip' },
  { concept: 'Unify execution + business state', source: 'Dex #5', home: 'scripts/proof-lint.mjs', check: 'results.json cross-checked with EVIDENCE.md' },
  { concept: 'Launch pause resume', source: 'Dex #6', home: 'core/status-template.md', check: 'per-project .jstack status/next protocol' },
  { concept: 'Contact humans with tools', source: 'Dex #7', home: 'scripts/gate-spec.mjs', check: 'agent lists paths, human affirms, agent writes Approval yes + Date' },
  { concept: 'Small focused agents', source: 'Dex #10', home: 'roles/README.md', check: 'one role one task' },
  { concept: 'Back pressure: review test lint', source: 'Dex factory', home: 'design/ui-proof.md', check: 'proof-lint + contract-diff + targets' },
  { concept: 'Forward pressure: intake to slice', source: 'Dex factory', home: 'playbooks/slice-loop.md', check: 'slice under 200 lines or 5 files' },
  { concept: 'Specs as code', source: 'Sean Grove via Dex', home: 'evals/fixtures/issuebench/SPEC.md', check: 'spec gate: SPEC.md headings + research cite' },
  { concept: 'Decisions apart from progress', source: 'Anthropic + practitioner consensus', home: 'core/decisions-template.md', check: 'spec requires .jstack/DECISIONS.md' },
  { concept: 'Archive closed tasks', source: 'Practitioner consensus', home: 'core/task-template.md', check: 'closed task dirs move under archive/tasks, handoff frozen there' },
  { concept: 'Agent-grade tool surface', source: 'Anthropic tool-use + Dex #4', home: 'scripts/jstack.mjs', check: 'dispatcher envelope + eval across 3 projects' },
  { concept: 'Skill discovery via AGENTS.md', source: 'AGENTS.md standard + Anthropic skills', home: 'AGENTS.md', check: 'docs-sync verifies links resolve' },
  { concept: 'Playbook frontmatter', source: 'Anthropic skills L1 metadata', home: 'playbooks/slice-loop.md', check: 'docs-sync requires Use-when line' },
  { concept: 'Public skill map + pin rule', source: 'Vercel skills.sh + Anthropic trust guidance', home: 'references/skill-map.md', check: 'docs-sync requires install source per row' },
  { concept: 'Hash-bound approval', source: 'VISION out-of-loop path', home: 'scripts/jstack.mjs', check: 'gate recomputes RESEARCH/SPEC/DECISIONS hashes' },
  { concept: 'Approval lanes: human vs eval delegation', source: 'Wayfinder HITL + Dex #7', home: 'playbooks/slice-loop.md', check: 'agent writes only after human yes; gate binds Approval hashes; eval lane requires eval-harness, Delegated-by plus 7-day Window' },
  { concept: 'Fake-proof gate checks', source: 'Espada audit: cites, empty sections, drifting hashes', home: 'scripts/gate-spec.mjs', check: 'cites resolve in range, bodies have meat, spec hash equals file, CITE lines bound' },
  { concept: 'Brownfield restraint: read first, minimal diff', source: 'Eval brief: brownfield gauntlet', home: 'playbooks/brownfield.md', check: 'convention cites plus blast-radius record, investigation-only lane' },
  { concept: 'Long-horizon handoff plus incident drill', source: 'Eval brief: SaaS billing, realtime, incident', home: 'playbooks/long-horizon.md', check: 'mid-flight delta re-grill, idempotency plus IDOR fix, STATUS.md resume' },
  { concept: 'Eval scorecard vs baseline', source: 'Eval brief: scoring method', home: 'metrics/targets.md', check: 'frozen prompts, baseline run, failure log per task' },
  { concept: 'Prompt chaining: SPEC research to DONE evidence', source: 'Anthropic chaining + Dex RPI', home: 'playbooks/slice-loop.md', check: 'gate.mjs runs SPEC then lane then proof, exit 0/1' },
  { concept: 'Task DAG plus parallel lanes', source: 'CS Dojo P2 + ADK parallel + LangGraph fan-out', home: 'scripts/lane-lint.mjs', check: 'gate runs lane-lint on spec ## Task DAG, fails on overlap' },
  { concept: 'Bounded retry loops with escalate', source: 'Anthropic evaluator-optimizer + ADK loop', home: 'scripts/proof-lint.mjs', check: 'loops max 3, 4th needs escalated:true' },
  { concept: 'Routing table: task type to lane', source: 'Anthropic routing + OpenAI triage', home: 'roles/README.md', check: 'slice-loop step 0 route recorded in DECISIONS.md' },
  { concept: 'Orchestrator verbatim handoff', source: 'CS Dojo P6 + Anthropic subagents', home: 'core/research-template.md', check: 'Human said verbatim plus <=10 line summary plus cites' },
  { concept: 'Prototype descriptor selection plus reviewers', source: 'CS Dojo P3 P5 + Anthropic judge', home: 'scripts/prototype.mjs', check: 'prototype select lists generation descriptor IDs, human locks IDs into DESIGN.md, proof-lint checks reviewers' },
  { concept: 'Failure miner: diagnose from traces', source: 'RSI survey Diagnose + ACE Reflector', home: 'scripts/failure-mine.mjs', check: 'mine outputs <=3 findings, no mutation' },
  { concept: 'Bounded RSI archive plus curator', source: 'DGM archive + ACE Curator', home: 'scripts/curate.mjs', check: 'delta <=10 lines, archive only with Approval, morning review promotes' },
  { concept: 'Self-improve loop per repo', source: 'RSI L4 bounded + brownfield restraint', home: 'playbooks/self-improve.md', check: 'overlay first, 2 greens plus human promote' },
  { concept: 'Visual proof: fixed geometry, real structure', source: 'Practice: canvas, diagram, chart proof', home: 'references/visuals.md', check: 'ui-proof section A asserts plus builder self-verify plus orchestrator measure' },
  { concept: 'Visual explainer notebook: scale, KaTeX, QA', source: 'Practice: ADHD-friendly teaching', home: 'playbooks/visual-explainer.md', check: 'topic folder under .jstack/explainers, local KaTeX, subagent visual QA' },
  { concept: 'Task handoff brief plus session ids', source: 'Practice: one task per session, resume without a log', home: 'scripts/handoff.mjs', check: 'write stamps TASK.md Handoff and records Sessions; resume picks newest active and validates fixed sections; closed tasks frozen and skipped' },
  { concept: 'Wrap-up, server question plus approval-gated retro', source: 'Practice: lean session close and self-improvement', home: 'playbooks/wrap-up.md', check: 'gate green, docs, commit, close, project dev server prompt, chat-only retro from core/retro-template.md, max 3 approved edits' },
  { concept: 'Metric contract as state', source: 'Practice: dashboard contract memory', home: 'core/metrics-template.md', check: 'jstack metrics formula plus exactly one owner plus every tab metric displayed' },
  { concept: 'Dependency-ordered hash sync', source: 'Practice: hash-bound approval', home: 'scripts/jstack.mjs', check: 'jstack sha --sync stable, human Approved/Date/By preserved' },
  { concept: 'Cite shorthand before approval', source: 'Practice: pre-gate path lint', home: 'scripts/lib/task.mjs', check: '.../ resolves from project root or spec names the full expected path' },
];

function render() {
  const lines = [];
  lines.push('# TECHNIQUES.md');
  lines.push('');
  lines.push('Aistack framework techniques only. Not app code. Generated by `scripts/docs-sync.mjs`. Do not hand edit table.');
  lines.push('');
  lines.push('| Concept | Source | Home in jstack | Enforced by |');
  lines.push('| --- | --- | --- | --- |');
  for (const t of TECHNIQUES) lines.push(`| ${t.concept} | ${t.source} | \`${t.home}\` | ${t.check} |`);
  lines.push('');
  lines.push('Refresh: `node scripts/docs-sync.mjs`. CI: `node scripts/docs-sync.mjs --check`.');
  lines.push('');
  return lines.join('\n');
}

const missing = TECHNIQUES.filter((t) => !fs.existsSync(path.join(root, t.home))).map((t) => t.home);
if (missing.length) {
  console.error(JSON.stringify({ ok: false, missing }, null, 2));
  process.exit(1);
}
const drift = [];
for (const f of fs.readdirSync(path.join(root, 'playbooks'))) {
  if (!f.endsWith('.md')) continue;
  const head = fs.readFileSync(path.join(root, 'playbooks', f), 'utf8').split('\n').slice(0, 5).join('\n');
  if (!head.includes('> Use when:')) drift.push(`playbooks/${f} omits Use-when frontmatter`);
}
for (const af of ['AGENTS.md', 'evals/fixtures/issuebench/AGENTS.md', 'evals/fixtures/forkbench/AGENTS.md', 'evals/fixtures/billbench/AGENTS.md']) {
  const dir = path.dirname(path.join(root, af));
  const text = fs.readFileSync(path.join(root, af), 'utf8');
  for (const m of text.matchAll(/\]\(([^)#]+?\.md)\)/g)) {
    if (/^https?:/.test(m[1])) continue;
    if (!fs.existsSync(path.join(dir, m[1])) && !fs.existsSync(path.join(root, m[1]))) drift.push(`${af} dead link: ${m[1]}`);
  }
}
if (drift.length) {
  console.error(JSON.stringify({ ok: false, drift }, null, 2));
  process.exit(1);
}
for (const line of fs.readFileSync(path.join(root, 'references', 'skill-map.md'), 'utf8').split('\n')) {
  if (!line.startsWith('|') || line.startsWith('| Phase') || line.startsWith('| Skill') || /^[\s|:-]+$/.test(line)) continue;
  const cols = line.split('|').map((c) => c.trim()).filter(Boolean);
  if (cols.length < 3 || !cols[cols.length - 1]) drift.push(`skill-map row lacks install source: ${line.slice(0, 60)}`);
}
if (drift.length) {
  console.error(JSON.stringify({ ok: false, drift }, null, 2));
  process.exit(1);
}
const text = render();
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
  if (cur !== text) { console.error('drift: run node scripts/docs-sync.mjs'); process.exit(1); }
  console.log(JSON.stringify({ ok: true, rows: TECHNIQUES.length }));
} else {
  fs.writeFileSync(outPath, text);
  console.log(JSON.stringify({ ok: true, rows: TECHNIQUES.length, wrote: 'TECHNIQUES.md' }));
}
