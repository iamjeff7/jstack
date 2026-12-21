import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { run, tempDir, write } from './helpers.mjs';

function legacyProject() {
  const project = tempDir();
  write(path.join(project, 'spec.md'), '# Legacy demo spec\n\n## Problem\n\nOld flat project.\n');
  write(path.join(project, '.jstack', 'STATUS.md'), '# STATUS\n');
  write(path.join(project, '.jstack', 'DECISIONS.md'), '# DECISIONS\n\n## Decisions\n\n- 2026-01-01: legacy.\n');
  return project;
}

test('migrate cleans old deliverable bookkeeping from active tasks', () => {
  const project = tempDir();
  const dir = path.join(project, '.jstack', 'tasks', '2026-12-11-demo');
  write(path.join(dir, 'TASK.md'), [
    '# TASK 2026-12-11-demo', '',
    '- Id: 2026-12-11-demo',
    '- Proof: proof',
    '- Authorized deliverables: D1', '',
    '## Intent', '', 'Demo intent.', '',
    '## Deliverables', '',
    '### D1: Demo outcome',
    'Status: OPEN',
    'Spec: SPEC.md', '',
    '#### D1.1: cycle',
    'Status: OPEN',
    'Spec: SPEC.md', '',
    '## Notes', '', '- Keep this note.', '',
    '## Tasks', '', '### 1. First slice', '', '- Done: works.', '',
  ].join('\n'));
  write(path.join(dir, 'proof', 'results.json'), JSON.stringify({
    shots: [{ file: 'proof/shots/1440/01_home.png', deliverable: 'D1' }],
    journeys: [{ name: 'home', route: '/', deliverable: 'D1' }],
    asserts: { overflow: { 1440: true } },
  }, null, 2));
  write(path.join(dir, 'subtasks', 'D1.1', 'PROGRESS.md'), 'old archive stays untouched\n');

  const dry = run(['migrate', project]);
  assert.equal(dry.code, 0, dry.stdout);
  assert.match(dry.json.taskCleanups[0], /TASK\.md.*proof\/results\.json/);
  assert.match(fs.readFileSync(path.join(dir, 'TASK.md'), 'utf8'), /## Deliverables/);

  const out = run(['migrate', project, '--apply']);
  assert.equal(out.code, 0, out.stdout);
  assert.ok(out.json.applied);
  const task = fs.readFileSync(path.join(dir, 'TASK.md'), 'utf8');
  assert.doesNotMatch(task, /Authorized deliverables/);
  assert.doesNotMatch(task, /## Deliverables/);
  assert.doesNotMatch(task, /### D1/);
  assert.match(task, /## Notes/);
  assert.match(task, /- Keep this note\./);
  assert.match(task, /## Tasks/);
  const results = JSON.parse(fs.readFileSync(path.join(dir, 'proof', 'results.json'), 'utf8'));
  assert.equal(results.shots[0].deliverable, undefined);
  assert.equal(results.journeys[0].deliverable, undefined);
  assert.equal(results.shots[0].file, 'proof/shots/1440/01_home.png');
  assert.deepEqual(results.asserts, { overflow: { 1440: true } });
  assert.equal(fs.readFileSync(path.join(dir, 'subtasks', 'D1.1', 'PROGRESS.md'), 'utf8'), 'old archive stays untouched\n');

  const again = run(['migrate', project, '--apply'], { expect: 1 });
  assert.match(JSON.stringify(again.json), /nothing to migrate/);
});

test('migrate folds legacy PLAN and PROGRESS into TASK.md', () => {
  const project = legacyProject();
  write(path.join(project, '.jstack', 'PLAN.md'), [
    '# PLAN', '', '## Tasks', '', '### legacy slice', '',
    '- Done: legacy passes.', '',
  ].join('\n'));
  write(path.join(project, '.jstack', 'PROGRESS.md'), [
    '# PROGRESS', '', '## 2026-01-01 legacy cycle', '',
    '- DONE: legacy work.', '',
  ].join('\n'));

  const dry = run(['migrate', project, '--name', 'fold-demo']);
  assert.equal(dry.code, 0, dry.stdout);
  assert.deepEqual(dry.json.merges, ['.jstack/PLAN.md', '.jstack/PROGRESS.md']);

  const out = run(['migrate', project, '--name', 'fold-demo', '--apply']);
  assert.equal(out.code, 0, out.stdout);
  const dir = path.join(project, '.jstack', 'tasks', out.json.task);
  assert.equal(fs.existsSync(path.join(dir, 'PLAN.md')), false);
  assert.equal(fs.existsSync(path.join(dir, 'PROGRESS.md')), false);
  const text = fs.readFileSync(path.join(dir, 'TASK.md'), 'utf8');
  assert.match(text, /## Tasks/);
  assert.match(text, /### legacy slice/);
  assert.match(text, /## 2026-01-01 legacy cycle/);
  assert.doesNotMatch(text, /## Deliverables/);
});

test('migrate renames lowercase spec.md in a task after files were folded', () => {
  const project = tempDir();
  const dir = path.join(project, '.jstack', 'tasks', '2026-12-11-demo');
  write(path.join(dir, 'TASK.md'), [
    '# TASK 2026-12-11-demo', '',
    '- Id: 2026-12-11-demo',
    '- Proof: proof', '',
    '## Intent', '', 'Demo intent.', '',
  ].join('\n'));
  write(path.join(dir, 'spec.md'), '# SPEC 2026-12-11-demo\n\n## Problem\n\nDemo.\n');

  const dry = run(['migrate', project]);
  assert.equal(dry.code, 0, dry.stdout);
  assert.deepEqual(dry.json.taskMerges, []);
  assert.deepEqual(dry.json.taskMoves, ['2026-12-11-demo/spec.md']);

  const out = run(['migrate', project, '--apply']);
  assert.equal(out.code, 0, out.stdout);
  const renamedNames = fs.readdirSync(dir);
  assert.equal(renamedNames.includes('spec.md'), false);
  assert.equal(renamedNames.includes('SPEC.md'), true);
});

test('migrate folds split PLAN and PROGRESS into an existing task TASK.md and cleans deliverables', () => {
  const project = tempDir();
  const dir = path.join(project, '.jstack', 'tasks', '2026-12-11-demo');
  write(path.join(dir, 'TASK.md'), [
    '# TASK 2026-12-11-demo', '',
    '- Id: 2026-12-11-demo',
    '- Proof: proof',
    '- Authorized deliverables: D1',
    '- Created: 2026-12-11', '',
    '## Intent', '', 'Demo intent.', '',
    '## Deliverables', '',
    '### D1: Demo outcome',
    'Status: OPEN',
    'Spec: spec.md', '',
    '## Notes', '', '- Demo note.', '',
  ].join('\n'));
  write(path.join(dir, 'PLAN.md'), [
    '# PLAN.md - demo', '', 'Draft.', '',
    '## Tasks', '', '### 1. First slice', '',
    '- Done: works.',
    '- Proof: gate.', '',
  ].join('\n'));
  write(path.join(dir, 'PROGRESS.md'), [
    '# PROGRESS.md - demo', '', '## 2026-12-11 first cycle', '', '- DONE: built.', '',
  ].join('\n'));
  write(path.join(dir, 'spec.md'), '# SPEC 2026-12-11-demo\n\n## Problem\n\nDemo.\n');

  const dry = run(['migrate', project]);
  assert.equal(dry.code, 0, dry.stdout);
  assert.deepEqual(dry.json.taskMerges, ['2026-12-11-demo/PLAN.md', '2026-12-11-demo/PROGRESS.md']);
  assert.deepEqual(dry.json.taskMoves, ['2026-12-11-demo/spec.md']);
  assert.equal(dry.json.taskCleanups.length, 1);
  assert.equal(fs.existsSync(path.join(dir, 'PLAN.md')), true);
  assert.equal(fs.existsSync(path.join(dir, 'spec.md')), true);

  const out = run(['migrate', project, '--apply']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(fs.existsSync(path.join(dir, 'PLAN.md')), false);
  assert.equal(fs.existsSync(path.join(dir, 'PROGRESS.md')), false);
  const renamedNames = fs.readdirSync(dir);
  assert.equal(renamedNames.includes('spec.md'), false);
  assert.equal(renamedNames.includes('SPEC.md'), true);
  const text = fs.readFileSync(path.join(dir, 'TASK.md'), 'utf8');
  assert.doesNotMatch(text, /Authorized deliverables/);
  assert.doesNotMatch(text, /## Deliverables/);
  assert.match(text, /## Notes/);
  assert.match(text, /## Tasks/);
  assert.match(text, /### 1\. First slice/);
  assert.match(text, /## Progress/);
  assert.match(text, /## 2026-12-11 first cycle/);

  const again = run(['migrate', project, '--apply'], { expect: 1 });
  assert.match(JSON.stringify(again.json), /nothing to migrate/);
});

test('migrate without folds keeps TASK.md unwritten', () => {
  const project = legacyProject();
  const out = run(['migrate', project, '--name', 'plain-demo', '--apply']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(fs.existsSync(path.join(project, '.jstack', 'tasks', out.json.task, 'TASK.md')), false);
});
