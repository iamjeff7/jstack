import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeGreenProject, run, taskFile, tempDir, writeProof } from './helpers.mjs';

function writeEvidenceLane(project, evidence) {
  const dir = path.dirname(taskFile(project));
  const specFile = path.join(dir, 'SPEC.md');
  const spec = fs.readFileSync(specFile, 'utf8')
    .replace('no-ui-proof: true\nno-ui-proof-reason: demo project has no UI', 'ui-proof: evidence-only\nui-proof-reason: login wall blocks the script');
  fs.writeFileSync(specFile, spec);
  run(['sha', project, '--task', 'demo', '--sync']);
  fs.appendFileSync(path.join(dir, 'EVIDENCE.md'), `\n## Evidence-only UI proof\n\n${evidence.join('\n')}\n`);
}

const EVIDENCE_LANE = [
  '- Viewport: 1440x900, 768x1024, 390x844',
  '- Measured asserts: overflow true at all 3, h1 32px, button box 44px',
  '- Console status: clean (0 errors)',
  '- Commit under test: 0123456789abcdef',
  '',
  '## Visual gate',
  '',
  '- Working width: 1440',
  '- State: settings dialog open',
  '- Strategy: chrome-devtools',
  '- Before: ![before](proof/shots/1440/01_dialog-before.png)',
  '- After: ![after](proof/shots/1440/02_dialog-after.png)',
  '- Proves: the footer no longer overlaps the save button',
];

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

test('gate is red and names the actual status of an IN_PROGRESS deliverable', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Status: OPEN', 'Status: IN_PROGRESS'));
  const red = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(red.json), /deliverable IN_PROGRESS: D1/);
});

test('gate accepts proof tagged with a third-level unit', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
    .replace('Status: OPEN', 'Status: DONE')
    .replace('## Notes', [
      '#### D1.1: cycle',
      'Status: DONE',
      'Spec: SPEC.md', '',
      '##### D1.1.1: unit',
      'Status: DONE',
      'Spec: SPEC.md', '',
      '## Notes',
    ].join('\n')));
  writeProof(project, { deliverable: 'D1.1.1' });
  const out = run(['gate', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.deliverables.ok, true);
});

test('gate rejects a DONE deliverable that still has an open sub-task', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
    .replace('Status: OPEN', 'Status: DONE')
    .replace('Spec: SPEC.md', 'Spec: SPEC.md\n\n#### D1.1: open sub-task\nStatus: OPEN\nSpec: SPEC.md'));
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

test('gate rejects template field drift in the Deliverables section', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
    .replace('Status: OPEN', 'Status: DONE')
    .replace('Spec: SPEC.md', 'Spec: SPEC.md\nWhy DONE: extra field'));
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /unexpected field in Deliverables/);
});

test('gate rejects a deliverable added without explicit authorization', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: 'D1' });
  const file = taskFile(project);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8')
    .replace('Status: OPEN', 'Status: DONE')
    .replace('## Notes', '### D2a: extra outcome\nStatus: DONE\nSpec: SPEC.md\n\n## Notes'));
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /deliverable D2A is not authorized/);
});

test('gate accepts an evidence-only UI lane with measured fields', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: null });
  writeEvidenceLane(project, EVIDENCE_LANE);
  const out = run(['gate', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.proof.mode, 'evidence-only');
});

test('gate rejects an evidence-only UI lane without a commit under test', () => {
  const project = tempDir();
  makeGreenProject(project, { deliverables: null });
  writeEvidenceLane(project, EVIDENCE_LANE.filter((l) => !l.startsWith('- Commit under test:')));
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /Commit under test/);
});
