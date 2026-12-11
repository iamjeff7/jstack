#!/usr/bin/env node
/* Deliverables demo. One deliverable, two sub-tasks: start -> proof -> close -> gate green.
 * Usage: node evals/fixtures/deliverables-demo/run.mjs [--keep]
 * Creates a throwaway project under the OS temp dir, drives the real CLI, then removes it.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..', '..');
const cli = path.join(root, 'scripts', 'jstack.mjs');
const keep = process.argv.includes('--keep');
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'jstack-deliverables-demo-'));
const taskDir = path.join(project, '.jstack', 'tasks', 'demo');
const env = { ...process.env };
delete env.JSTACK_PROJECT;
delete env.JSTACK_TASK;

const write = (file, body) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, body); };
const run = (args) => {
  const raw = execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] });
  const parsed = JSON.parse(raw);
  return parsed && parsed.result && typeof parsed.result === 'object' ? parsed.result : parsed;
};
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082', 'hex');

try {
  write(path.join(taskDir, 'TASK.md'), [
    '# TASK demo', '',
    '- Id: demo',
    '- Mode: main',
    '- Isolation: main',
    '- Status: active',
    '- Workdir: .',
    '- Proof: proof',
    '- Created: 2026-01-01', '',
    '## Intent', '',
    'Show one deliverable with two sub-tasks.', '',
    '## Deliverables', '',
    '### D1: Login flow accepts valid credentials',
    'Status: OPEN',
    'Spec: spec.md', '',
    '## Notes', '',
    '- Demo state.', '',
  ].join('\n'));
  write(path.join(taskDir, 'PROGRESS.md'), '# PROGRESS\n');
  write(path.join(taskDir, 'EVIDENCE.md'), '# EVIDENCE\n');
  write(path.join(project, '.jstack', 'STATUS.md'), '# STATUS\n');
  write(path.join(project, '.jstack', 'DECISIONS.md'), '# DECISIONS\n\n## Decisions\n\n- 2026-01-01: demo uses the login flow.\n');
  for (const f of ['a', 'b', 'c']) write(path.join(project, 'src', `${f}.js`), `export const ${f} = 1;\nexport const ${f}${f} = 2;\n`);

  write(path.join(taskDir, 'RESEARCH.md'), [
    '# RESEARCH.md', '',
    '## Destination', '', 'Reach a locked demo spec for the login deliverable.', '',
    '## Goal', '', 'Prove the deliverable and sub-task lifecycle end to end.', '',
    '## Codebase map', '', '- src/a.js:1 entry', '- src/b.js:1 helper', '- src/c.js:1 util', '',
    '## Source versions', '', '- demo v1, committed 2026-01-01', '',
    '## Flow', '', '1. read a', '2. call b', '3. return c', '',
    '## Files touched', '', '- src/a.js:1 edit', '',
    '## Terms', '', '- deliverable: an acceptance unit', '',
    '## Alternatives rejected', '', '- Skip the demo: rejected because coverage matters.', '',
    '## Risks', '', '- Flaky demo: rerun twice.', '',
    '## Test plan', '', '- Run node --test and the demo gate.', '',
    '## Not yet specified (fog)', '', '- none right now', '',
    '## Out of scope', '', '- production', '',
    '## Approval', '',
    'Approved: yes',
    'Date: 2026-01-01',
    'By: Demo Human',
    'RESEARCH: 000000000000',
    'SPEC: 000000000000',
    'DECISIONS: 000000000000',
    '',
  ].join('\n'));
  write(path.join(taskDir, 'spec.md'), [
    '# Demo spec', '',
    '## Problem', '', 'Demo problem with enough detail to pass the gate.', '',
    '## Users', '', '- Developer uses the demo.', '',
    '## Scope', '', '- Login flow with credentials.', '',
    '## Non-goals', '', '- No production.', '',
    'Based on RESEARCH.md 000000000000',
    '',
  ].join('\n'));
  write(path.join(taskDir, 'PLAN.md'), [
    '# PLAN', '',
    '## Tasks', '',
    '### demo task', '',
    '- Done: demo passes with proof and a recorded gate run.', '',
  ].join('\n'));

  run(['sha', project, '--task', 'demo', '--sync']);
  const sha = run(['sha', project, '--task', 'demo']);
  const cites = Object.entries(sha.cites).map(([c, h]) => `CITE ${c} ${h}`);
  if (cites.length) {
    const researchFile = path.join(taskDir, 'RESEARCH.md');
    write(researchFile, `${fs.readFileSync(researchFile, 'utf8').replace(/\s*$/, '')}\n${cites.join('\n')}\n`);
    run(['sha', project, '--task', 'demo', '--sync']);
  }

  const first = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'wire the login endpoint; return a token']);
  const second = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'render the login form']);
  if (first.subtask !== 'D1.1' || second.subtask !== 'D1.2') throw new Error(`unexpected sub-task ids: ${first.subtask}, ${second.subtask}`);

  const progressFile = path.join(taskDir, 'PROGRESS.md');
  write(progressFile, fs.readFileSync(progressFile, 'utf8').replace(/- \[ \]/g, '- [x]'));

  const shots = ['1440', '768', '390'].map((vp) => `proof/shots/${vp}/01_login.png`);
  for (const shot of shots) write(path.join(taskDir, shot), png);
  write(path.join(taskDir, 'proof', 'results.json'), JSON.stringify({
    shots: shots.map((file) => ({ file, route: '/login', deliverable: 'D1' })),
    journeys: [{ name: 'login', route: '/login', deliverable: 'D1' }],
    asserts: { overflow: { 1440: true, 768: true, 390: true }, consoleErrors: [], netFailures: [], checkErrors: [] },
    shotCoverage: { routes: ['/login'], orphanShots: [], pass: true },
  }, null, 2));
  write(path.join(taskDir, 'EVIDENCE.md'), ['# EVIDENCE', '', '## Shots', '', ...shots.map((s) => `- ${s}`), ''].join('\n'));

  const proof = run(['proof', project, '--task', 'demo']);
  const closeFirst = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--subtask', 'D1.1']);
  const closeSecond = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--subtask', 'D1.2']);
  const show = run(['subtask', 'show', project, '--task', 'demo', '--deliverable', 'D1']);
  const gate = run(['gate', project, '--task', 'demo']);
  const deliverable = show.deliverables[0];
  if (!proof.ok || !closeFirst.ok || !closeSecond.ok || deliverable.status !== 'DONE' || !gate.ok) throw new Error('demo did not finish green');

  console.log(JSON.stringify({
    ok: true,
    project,
    deliverable: deliverable.id,
    subtasks: deliverable.subtasks.map((s) => s.id),
    proof: 'green',
    gate: 'green',
    archives: ['subtasks/D1.1', 'subtasks/D1.2'],
    next: 'jstack task close <project> --task demo',
  }, null, 2));
} finally {
  if (!keep) fs.rmSync(project, { recursive: true, force: true });
}
