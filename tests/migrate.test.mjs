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

test('migrate without --deliverables keeps the old output shape', () => {
  const project = legacyProject();
  const out = run(['migrate', project, '--name', 'plain-demo', '--apply']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(fs.existsSync(path.join(project, '.jstack', 'tasks', out.json.task, 'TASK.md')), false);
});
