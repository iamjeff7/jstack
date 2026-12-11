import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { makeTask, run, taskFile, tempDir, writeProof } from './helpers.mjs';

test('proof-lint accepts deliverable tags and reports a per-deliverable summary', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  writeProof(project, { deliverable: 'D1' });
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.deliverables.D1.shots, 3);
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
