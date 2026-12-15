#!/usr/bin/env node
/* Deliverables demo. One deliverable, two sub-tasks: start -> proof -> close -> gate green.
 * Usage: node evals/fixtures/deliverables-demo/run.mjs [--keep]
 * Creates a throwaway project under the OS temp dir, drives the real CLI, then removes it.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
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
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
const png = (width) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.alloc(1 + width * 3))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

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
    '## Tasks', '',
    '### 1. First slice', '',
    '- Done: demo passes with proof and a recorded gate run.', '',
    '- Check: gate plus proof/results.json.', '',
    '## Notes', '',
    '- Demo state.', '',
  ].join('\n'));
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

  const progressFile = path.join(taskDir, 'TASK.md');
  write(progressFile, fs.readFileSync(progressFile, 'utf8').replace(/- \[ \]/g, '- [x]'));

  const shots = [
    { file: 'proof/shots/1440/01_login.png', route: '/login', state: 'login page at 1440', viewport: 1440, strategy: 'playwright', proves: 'login form renders at 1440 without overflow', deliverable: 'D1' },
    { file: 'proof/shots/768/01_login.png', route: '/login', state: 'login page at 768', viewport: 768, strategy: 'playwright', proves: 'login form renders at 768 without overflow', deliverable: 'D1' },
    { file: 'proof/shots/390/01_login.png', route: '/login', state: 'login page at 390', viewport: 390, strategy: 'playwright', proves: 'login form renders at 390 without overflow', deliverable: 'D1' },
    { file: 'proof/shots/1440/02_login-dialog-before.png', route: '/login', state: 'login dialog open, before fix', viewport: 1440, strategy: 'playwright', proves: 'the error message overlaps the submit button before the fix', deliverable: 'D1' },
    { file: 'proof/shots/1440/03_login-dialog-after.png', route: '/login', state: 'login dialog open, after fix', viewport: 1440, strategy: 'playwright', proves: 'the error message clears the submit button after the fix', deliverable: 'D1' },
  ];
  for (const shot of shots) write(path.join(taskDir, shot.file), png(shot.viewport));
  const responsive = (vp) => ({
    document: { scrollWidth: vp, clientWidth: vp },
    dialog: { scrollWidth: Math.min(vp, 420), clientWidth: Math.min(vp, 420) },
    controls: [{
      selector: '.login-submit',
      ancestor: { selector: '.login-form', rect: { left: 16, right: vp - 16, top: 200, bottom: 520 } },
      control: { rect: { left: 16, right: vp - 16, top: 460, bottom: 504 }, scrollWidth: vp - 32, clientWidth: vp - 32, scrollHeight: 44, clientHeight: 44 },
      edge: 'none',
      overflowPx: 0,
    }],
    worstControl: { selector: '.login-submit', overflowPx: 0, edge: 'none' },
  });
  write(path.join(taskDir, 'proof', 'results.json'), JSON.stringify({
    shots,
    journeys: [{ name: 'login', route: '/login', deliverable: 'D1' }],
    asserts: {
      overflow: { 1440: true, 768: true, 390: true },
      responsive: { 1440: responsive(1440), 768: responsive(768), 390: responsive(390) },
      consoleErrors: [],
      netFailures: [],
      checkErrors: [],
    },
    shotCoverage: { routes: ['/login'], orphanShots: [], pass: true },
    visualGate: {
      workingWidth: 1440,
      state: 'login dialog open',
      strategy: 'playwright',
      before: 'proof/shots/1440/02_login-dialog-before.png',
      after: 'proof/shots/1440/03_login-dialog-after.png',
      pass: true,
    },
  }, null, 2));
  write(path.join(taskDir, 'EVIDENCE.md'), [
    '# EVIDENCE', '',
    '## Shots', '',
    ...shots.map((s) => `- ${s.file} | state: ${s.state} | viewport: ${s.viewport} | strategy: ${s.strategy} | proves: ${s.proves}`), '',
    '## Responsive UI proof', '',
    '| viewport | document overflow | dialog overflow | worst inner-control overflow (selector, px, edge) |',
    '| --- | --- | --- | --- |',
    '| 1440 | 0px | 0px | .login-submit, 0px, none |',
    '| 768 | 0px | 0px | .login-submit, 0px, none |',
    '| 390 | 0px | 0px | .login-submit, 0px, none |', '',
    '## Visual gate', '',
    '- Working width: 1440',
    '- State: login dialog open',
    '- Strategy: playwright',
    '- Before: ![before: login dialog open](proof/shots/1440/02_login-dialog-before.png)',
    '- After: ![after: login dialog open](proof/shots/1440/03_login-dialog-after.png)',
    '- Proves: the error message no longer overlaps the submit button',
    '',
  ].join('\n'));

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
