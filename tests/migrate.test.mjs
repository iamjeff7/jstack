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

test('migrate --deliverables synthesizes the section without touching existing state by default', () => {
  const project = legacyProject();
  const dry = run(['migrate', project, '--name', 'legacy-demo', '--deliverables']);
  assert.equal(dry.code, 0, dry.stdout);
  assert.deepEqual(dry.json.deliverables, ['D1']);

  const out = run(['migrate', project, '--name', 'legacy-demo', '--apply', '--deliverables']);
  assert.equal(out.code, 0, out.stdout);
  assert.ok(out.json.applied);
  const taskFile = path.join(project, '.jstack', 'tasks', out.json.task, 'TASK.md');
  const text = fs.readFileSync(taskFile, 'utf8');
  assert.match(text, /## Deliverables/);
  assert.match(text, /### D1: Legacy demo spec/);
  assert.match(text, /Status: OPEN/);
  assert.equal(fs.existsSync(path.join(project, 'spec.md')), false);
  assert.equal(fs.existsSync(path.join(project, '.jstack', 'tasks', out.json.task, 'SPEC.md')), true);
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

  const out = run(['migrate', project, '--name', 'fold-demo', '--apply', '--deliverables']);
  assert.equal(out.code, 0, out.stdout);
  const dir = path.join(project, '.jstack', 'tasks', out.json.task);
  assert.equal(fs.existsSync(path.join(dir, 'PLAN.md')), false);
  assert.equal(fs.existsSync(path.join(dir, 'PROGRESS.md')), false);
  const text = fs.readFileSync(path.join(dir, 'TASK.md'), 'utf8');
  assert.match(text, /## Tasks/);
  assert.match(text, /### legacy slice/);
  assert.match(text, /## 2026-01-01 legacy cycle/);
  assert.match(text, /## Deliverables/);
});

test('migrate renames lowercase spec.md in a task after files were folded', () => {
  const project = tempDir();
  const dir = path.join(project, '.jstack', 'tasks', '2026-12-11-demo');
  write(path.join(dir, 'TASK.md'), [
    '# TASK 2026-12-11-demo', '',
    '- Id: 2026-12-11-demo',
    '- Proof: proof', '',
    '## Deliverables', '',
    '### D1: Demo outcome',
    'Status: OPEN',
    'Spec: spec.md', '',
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
  assert.match(fs.readFileSync(path.join(dir, 'TASK.md'), 'utf8'), /Spec: SPEC\.md/);
});

test('migrate folds split PLAN and PROGRESS into an existing task TASK.md', () => {
  const project = tempDir();
  const dir = path.join(project, '.jstack', 'tasks', '2026-12-11-demo');
  write(path.join(dir, 'TASK.md'), [
    '# TASK 2026-12-11-demo', '',
    '- Id: 2026-12-11-demo',
    '- Proof: proof',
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
  assert.match(text, /Spec: SPEC\.md/);
  assert.match(text, /## Tasks/);
  assert.match(text, /### 1\. First slice/);
  assert.match(text, /## Progress/);
  assert.match(text, /## 2026-12-11 first cycle/);
  assert.match(text, /## Deliverables/);

  const again = run(['migrate', project, '--apply'], { expect: 1 });
  assert.match(JSON.stringify(again.json), /nothing to migrate/);
});

test('migrate without --deliverables keeps the old output shape', () => {
  const project = legacyProject();
  const out = run(['migrate', project, '--name', 'plain-demo', '--apply']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(fs.existsSync(path.join(project, '.jstack', 'tasks', out.json.task, 'TASK.md')), false);
});
