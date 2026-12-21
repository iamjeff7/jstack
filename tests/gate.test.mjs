import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeGreenProject, run, taskFile, tempDir } from './helpers.mjs';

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

test('gate stays green for a normal task with no deliverable section', () => {
  const project = tempDir();
  makeGreenProject(project);
  const out = run(['gate', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.deliverables, undefined);
  assert.equal(out.json.ok, true);
});

test('gate accepts an evidence-only UI lane with measured fields', () => {
  const project = tempDir();
  makeGreenProject(project);
  writeEvidenceLane(project, EVIDENCE_LANE);
  const out = run(['gate', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.proof.mode, 'evidence-only');
});

test('gate rejects an evidence-only UI lane without a commit under test', () => {
  const project = tempDir();
  makeGreenProject(project);
  writeEvidenceLane(project, EVIDENCE_LANE.filter((l) => !l.startsWith('- Commit under test:')));
  const out = run(['gate', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /Commit under test/);
});
