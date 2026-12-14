import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { editProof, makeTask, png, run, taskFile, tempDir, write, writeProof } from './helpers.mjs';

test('proof-lint accepts deliverable tags and reports a per-deliverable summary', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.deliverables.D1.shots, 5);
  assert.equal(out.json.deliverables.D1.journeys, 1);
});

test('proof-lint fails an unknown deliverable id', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D9' });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /unknown deliverable in proof: D9/);
});

test('proof-lint fails a DONE deliverable with no proof entry', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Status: OPEN', 'Status: DONE'));
  writeProof(project, { deliverable: null });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /D1 is DONE without any proof entry/);
});

test('proof-lint keeps backward compatibility without a Deliverables section', () => {
  const project = tempDir();
  makeTask(project, { deliverables: null });
  writeProof(project, { deliverable: null });
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.deepEqual(out.json.deliverables, {});
});

test('proof-lint fails a deliverable with journeys but no shot coverage', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1', views: [] });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /no shot coverage/);
});

test('proof-lint fails a shot without state, a real strategy, or a real proves claim', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  editProof(project, (r) => {
    delete r.shots[0].state;
    r.shots[0].strategy = 'mockup';
    r.shots[0].proves = 'screenshot';
  });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  const text = JSON.stringify(out.json);
  assert.match(text, /needs state/);
  assert.match(text, /hand-written mockups/);
  assert.match(text, /proves is too vague/);
});

test('proof-lint fails proof without the before/after visual gate', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  editProof(project, (r) => { delete r.visualGate; });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /missing visualGate/);
});

test('proof-lint fails a visual gate whose before/after are not consecutive', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  editProof(project, (r) => { r.visualGate.after = r.visualGate.before; });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /must be consecutive shots/);
});

test('proof-lint fails a visual gate whose PNG width is not the working width', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  const results = writeProof(project, { deliverable: 'D1' });
  write(path.join(project, '.jstack', 'tasks', 'demo', results.visualGate.after), png(390));
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /PNG width 390 != working width 1440/);
});

test('proof-lint fails a visual gate without embedded before/after images in EVIDENCE', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  const ev = path.join(project, '.jstack', 'tasks', 'demo', 'EVIDENCE.md');
  fs.writeFileSync(ev, fs.readFileSync(ev, 'utf8').split('## Visual gate')[0]);
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /Visual gate.*section with the before\/after shots embedded/);
});

test('proof-lint allows visual-gate: not-applicable only with a reason', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  const spec = path.join(project, '.jstack', 'tasks', 'demo', 'spec.md');
  write(spec, 'visual-gate: not-applicable\n');
  const refused = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(refused.json), /visual-gate-reason/);
  write(spec, 'visual-gate: not-applicable\nvisual-gate-reason: backend-only change, no rendered interface\n');
  const allowed = run(['proof', project, '--task', 'demo']);
  assert.equal(allowed.code, 0, allowed.stdout);
});

test('proof-lint fails a visual gate whose width disagrees with the spec working-width', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  write(path.join(project, '.jstack', 'tasks', 'demo', 'spec.md'), 'working-width: 1280\n');
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /does not match spec working-width 1280/);
});
