import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { run, tempDir } from './helpers.mjs';

test('task start writes the Deliverables section from the template', () => {
  const project = tempDir();
  const out = run(['task', 'start', project, '--from-prompt', 'demo task']);
  assert.equal(out.code, 0, out.stdout);
  const taskFile = path.join(project, '.jstack', 'tasks', out.json.task.id, 'TASK.md');
  const text = fs.readFileSync(taskFile, 'utf8');
  assert.match(text, /## Deliverables/);
  assert.match(text, /### D1: demo task/);
  assert.match(text, /Status: OPEN/);
  const show = run(['subtask', 'show', project, '--task', out.json.task.id]);
  assert.deepEqual(show.json.deliverables[0].subtasks, []);
  const first = run(['subtask', 'start', project, '--task', out.json.task.id, '--deliverable', 'D1', '--from-prompt', 'first real cycle']);
  assert.equal(first.json.subtask, 'D1.1');

  const tpl = run(['task', 'template', project, '--task', out.json.task.id, '--template', 'metrics']);
  assert.equal(tpl.code, 0, tpl.stdout);
  assert.ok(fs.existsSync(path.join(project, 'METRICS.md')));
});

test('docs are in sync with the framework sources', () => {
  const out = run(['docs', '--check']);
  assert.equal(out.code, 0, out.stdout);
});
