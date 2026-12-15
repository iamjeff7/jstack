import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { editProof, makeTask, run, taskFile, tempDir, write, writeProof } from './helpers.mjs';

function checkCycle(project, id) {
  const file = taskFile(project);
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.startsWith('## ') && l.includes(id));
  assert.ok(at >= 0, `cycle ${id} exists`);
  for (let i = at; i < lines.length && (i === at || !lines[i].startsWith('## ')); i++) {
    lines[i] = lines[i].replace('- [ ]', '- [x]');
  }
  fs.writeFileSync(file, lines.join('\n'));
}

test('subtask start derives IDs and opens progress, and a DONE deliverable accepts new work', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project);

  const a = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'build the endpoint']);
  assert.equal(a.code, 0, a.stdout);
  assert.equal(a.json.subtask, 'D1.1');

  const b = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'render the form']);
  assert.equal(b.code, 0, b.stdout);
  assert.equal(b.json.subtask, 'D1.2');

  const task = fs.readFileSync(taskFile(project), 'utf8');
  assert.match(task, /#### D1\.1: build the endpoint/);
  assert.match(task, /#### D1\.2: render the form/);
  const progress = fs.readFileSync(taskFile(project), 'utf8');
  assert.match(progress, /## \d{4}-\d{2}-\d{2} D1\.1 build-endpoint/);
  const evidence = fs.readFileSync(path.join(project, '.jstack', 'tasks', 'demo', 'EVIDENCE.md'), 'utf8');
  assert.match(evidence, /### D1\.1/);

  const show = run(['subtask', 'show', project, '--task', 'demo', '--deliverable', 'D1']);
  assert.equal(show.code, 0);
  assert.equal(show.json.deliverables[0].subtasks.length, 2);

  // Close both, then a new started child downgrades the DONE deliverable.
  checkCycle(project, 'D1.1');
  checkCycle(project, 'D1.2');
  assert.equal(run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--subtask', 'D1.1']).code, 0);
  assert.equal(run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--subtask', 'D1.2']).code, 0);
  const restarted = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'more work']);
  assert.equal(restarted.code, 0, restarted.stdout);
  assert.equal(restarted.json.subtask, 'D1.3');
  assert.equal(restarted.json.state[0].status, 'IN_PROGRESS');
});

test('subtask close refuses open required steps and missing proof', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  const started = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'one step; another step']);
  assert.equal(started.code, 0, started.stdout);
  assert.equal(started.json.steps.length, 2);

  const noProof = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1'], { expect: 1 });
  assert.match(JSON.stringify(noProof.json), /proof/i);

  writeProof(project);
  const openSteps = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1'], { expect: 1 });
  assert.match(JSON.stringify(openSteps.json), /open required steps/);

  checkCycle(project, 'D1.1');
  const closed = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1']);
  assert.equal(closed.code, 0, closed.stdout);
  assert.equal(closed.json.deliverableStatus, 'DONE');
  assert.ok(fs.existsSync(path.join(project, '.jstack', 'tasks', 'demo', 'subtasks', 'D1.1', 'PROGRESS.md')));
  assert.ok(fs.existsSync(path.join(project, '.jstack', 'tasks', 'demo', 'subtasks', 'D1.1', 'EVIDENCE.md')));
  const evidence = fs.readFileSync(path.join(project, '.jstack', 'tasks', 'demo', 'EVIDENCE.md'), 'utf8');
  assert.match(evidence, /## Deliverable index/);
  assert.match(evidence, /D1\.1: archived/);
});

test('subtask add-deliverable needs an explicit request and extends the allowlist', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  const missing = run(['subtask', 'add-deliverable', project, '--task', 'demo', '--deliverable', 'D2a'], { expect: 1 });
  assert.match(JSON.stringify(missing.json), /explicit human request/);

  const added = run(['subtask', 'add-deliverable', project, '--task', 'demo', '--deliverable', 'D2a', '--from-prompt', 'add deliverable D2a for metrics']);
  assert.equal(added.code, 0, added.stdout);
  assert.deepEqual(added.json.authorized, ['D1', 'D2A']);
  const task = fs.readFileSync(taskFile(project), 'utf8');
  assert.match(task, /- Authorized deliverables: D1, D2A/);
  assert.match(task, /### D2A: add deliverable D2a for metrics/);

  const adopt = run(['subtask', 'add-deliverable', project, '--task', 'demo', '--deliverable', 'D2a', '--from-prompt', 'keep the D2a work you already added']);
  assert.equal(adopt.code, 0, adopt.stdout);
  assert.equal(adopt.json.adopted, true);
  assert.equal(adopt.json.state.filter((d) => d.id === 'D2A').length, 1);
});

test('subtask start creates D1 for a task with no Deliverables section', () => {
  const project = tempDir();
  makeTask(project, { deliverables: null });
  writeProof(project);
  const started = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'first cycle']);
  assert.equal(started.code, 0, started.stdout);
  const task = fs.readFileSync(taskFile(project), 'utf8');
  assert.match(task, /## Deliverables/);
  assert.match(task, /### D1: first cycle/);
  assert.match(task, /#### D1\.1: first cycle/);
});

test('subtask close accepts a valid evidence-only UI lane and rejects missing fields', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  const started = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'one step']);
  assert.equal(started.code, 0, started.stdout);
  write(path.join(project, '.jstack', 'tasks', 'demo', 'SPEC.md'), 'ui-proof: evidence-only\nui-proof-reason: login wall blocks the script\n');
  const evFile = path.join(project, '.jstack', 'tasks', 'demo', 'EVIDENCE.md');
  fs.appendFileSync(evFile, '\n- Viewport: 1440, 768, 390\n- Measured asserts: overflow true at all 3\n- Console status: clean\n');
  checkCycle(project, 'D1.1');
  const refused = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1'], { expect: 1 });
  assert.match(JSON.stringify(refused.json), /Commit under test/);
  fs.appendFileSync(evFile, [
    '- Commit under test: 0123456789abcdef', '',
    '## Visual gate', '',
    '- Working width: 1440',
    '- State: settings dialog open',
    '- Strategy: chrome-devtools',
    '- Before: ![before](proof/shots/1440/01_dialog-before.png)',
    '- After: ![after](proof/shots/1440/02_dialog-after.png)',
    '- Proves: the footer no longer overlaps the save button',
    '',
  ].join('\n'));
  const closed = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1']);
  assert.equal(closed.code, 0, closed.stdout);
  assert.equal(closed.json.deliverableStatus, 'DONE');
});

test('subtask start --unit adds a third-level unit under an existing sub-task', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project);
  const s = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'build the endpoint']);
  assert.equal(s.json.subtask, 'D1.1');
  const u1 = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--unit', 'D1.1', '--from-prompt', 'unit one']);
  assert.equal(u1.code, 0, u1.stdout);
  assert.equal(u1.json.unit, 'D1.1.1');
  const u2 = run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--unit', 'D1.1', '--from-prompt', 'unit two']);
  assert.equal(u2.json.unit, 'D1.1.2');

  const task = fs.readFileSync(taskFile(project), 'utf8');
  assert.match(task, /##### D1\.1\.1: unit one/);
  assert.match(task, /##### D1\.1\.2: unit two/);
  assert.match(task, /## \d{4}-\d{2}-\d{2} D1\.1\.1 unit-one/);
  const show = run(['subtask', 'show', project, '--task', 'demo', '--deliverable', 'D1']);
  assert.deepEqual(show.json.deliverables[0].subtasks[0].units.map((u) => u.id), ['D1.1.1', 'D1.1.2']);
});

test('subtask close requires --unit while several units are open, then closes parent', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project);
  run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'build the endpoint']);
  run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--unit', 'D1.1', '--from-prompt', 'unit one']);
  run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--unit', 'D1.1', '--from-prompt', 'unit two']);

  const ambiguous = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--subtask', 'D1.1'], { expect: 1 });
  assert.match(JSON.stringify(ambiguous.json), /--unit/);

  checkCycle(project, 'D1.1.1');
  checkCycle(project, 'D1.1.2');
  checkCycle(project, 'D1.1');
  assert.equal(run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--unit', 'D1.1.1']).code, 0);
  const mid = run(['subtask', 'show', project, '--task', 'demo', '--deliverable', 'D1']);
  assert.equal(mid.json.deliverables[0].status, 'IN_PROGRESS');
  assert.equal(mid.json.deliverables[0].subtasks[0].status, 'IN_PROGRESS');
  assert.deepEqual(mid.json.deliverables[0].subtasks[0].units.map((u) => u.status), ['DONE', 'IN_PROGRESS']);
  const parent = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1', '--subtask', 'D1.1']);
  assert.equal(parent.code, 0, parent.stdout);
  assert.equal(parent.json.deliverableStatus, 'DONE');
  assert.ok(fs.existsSync(path.join(project, '.jstack', 'tasks', 'demo', 'subtasks', 'D1.1.1', 'PROGRESS.md')));
});

test('subtask close needs an explicit sub-task when several are open', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project);
  run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'one']);
  run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'two']);
  const ambiguous = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1'], { expect: 1 });
  assert.match(JSON.stringify(ambiguous.json), /--subtask/);
});

test('subtask close refuses a proof without the before/after visual gate', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  run(['subtask', 'start', project, '--task', 'demo', '--deliverable', 'D1', '--from-prompt', 'fix the dialog']);
  writeProof(project);
  editProof(project, (r) => { delete r.visualGate; });
  checkCycle(project, 'D1.1');
  const refused = run(['subtask', 'close', project, '--task', 'demo', '--deliverable', 'D1'], { expect: 1 });
  assert.match(JSON.stringify(refused.json), /missing visualGate/);
});
