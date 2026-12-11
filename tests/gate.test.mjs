import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { makeGreenProject, run, taskFile, tempDir, writeProof } from './helpers.mjs';

test('gate stays green for a task without a Deliverables section', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: null });
  const out = run(['gate', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.deliverables.present, false);
});

test('gate is red while a deliverable is OPEN and green once it is DONE', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const red = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(red.json), /deliverable OPEN: D1/);

  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Status: OPEN', 'Status: DONE'));
  const green = run(['gate', project, '--task', 'demo']);
  assert.equal(green.code, 0, green.stdout);
  assert.equal(green.json.deliverables.ok, true);
});

test('gate rejects a DONE deliverable that still has an open sub-task', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
    .replace('Status: OPEN', 'Status: DONE')
    .replace('Spec: spec.md', 'Spec: spec.md\n\n#### D1.1: open sub-task\nStatus: OPEN\nSpec: spec.md'));
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /D1 is DONE but sub-tasks are open: D1\.1/);
});

test('gate rejects a DONE deliverable with proof that omits it', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Status: OPEN', 'Status: DONE'));
  writeProof(project, { deliverable: null });
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /D1 is DONE without proof coverage/);
});

test('gate rejects proof that names an unknown deliverable', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Status: OPEN', 'Status: DONE'));
  writeProof(project, { deliverable: 'D9' });
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /proof names unknown deliverable: D9/);
});
