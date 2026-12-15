import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { parseTaskFile } from '../scripts/lib/task.mjs';
import { run, tempDir, write } from './helpers.mjs';

test('task start writes the Deliverables section from the template', () => {
  const project = tempDir();
  const out = run(['task', 'start', project, '--from-prompt', 'demo task']);
  assert.equal(out.code, 0, out.stdout);
  const taskFile = path.join(project, '.jstack', 'tasks', out.json.task.id, 'TASK.md');
  const dir = path.dirname(taskFile);
  assert.equal(fs.existsSync(path.join(dir, 'PLAN.md')), false);
  assert.equal(fs.existsSync(path.join(dir, 'PROGRESS.md')), false);
  const text = fs.readFileSync(taskFile, 'utf8');
  assert.match(text, /## Deliverables/);
  assert.match(text, /- Authorized deliverables: D1/);
  assert.match(text, /### D1: demo task/);
  assert.match(text, /Status: OPEN/);
  assert.match(text, /## Tasks/);
  assert.match(text, /- Done:/);
  assert.match(text, /## Progress/);
  const show = run(['subtask', 'show', project, '--task', out.json.task.id]);
  assert.deepEqual(show.json.deliverables[0].subtasks, []);
  const first = run(['subtask', 'start', project, '--task', out.json.task.id, '--deliverable', 'D1', '--from-prompt', 'first real cycle']);
  assert.equal(first.json.subtask, 'D1.1');

  const tpl = run(['task', 'template', project, '--task', out.json.task.id, '--template', 'metrics']);
  assert.equal(tpl.code, 0, tpl.stdout);
  assert.ok(fs.existsSync(path.join(project, 'METRICS.md')));
});

test('task metadata ignores keys inside merged sections and cycles', () => {
  const file = write(path.join(tempDir(), 'TASK.md'), [
    '# TASK demo',
    '- Id: demo',
    '- Proof: proof',
    '- Status: active',
    '',
    '## Deliverables', '',
    '### D1: outcome',
    'Status: OPEN',
    '',
    '## 2026-01-01 D1.1 cycle', '',
    '- Status: OPEN',
    '- Proof: wrong',
    '- Deliverable: D1',
    '',
  ].join('\n'));
  const parsed = parseTaskFile(file);
  assert.equal(parsed.proof, 'proof');
  assert.equal(parsed.status, 'active');
});

test('task template no longer writes separate plan or progress files', () => {
  const project = tempDir();
  const out = run(['task', 'start', project, '--from-prompt', 'demo task']);
  assert.equal(out.code, 0, out.stdout);
  const id = out.json.task.id;
  for (const name of ['plan', 'progress']) {
    const refused = run(['task', 'template', project, '--task', id, '--template', name], { expect: 1 });
    assert.match(JSON.stringify(refused.json), /template needs one of/);
  }
});

test('docs are in sync with the framework sources', () => {
  const out = run(['docs', '--check']);
  assert.equal(out.code, 0, out.stdout);
});
