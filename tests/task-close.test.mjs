import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeTask, run, tempDir } from './helpers.mjs';

test('task close refuses an open deliverable unless --partial records why', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1' });
  const refused = run(['task', 'close', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(refused.json), /deliverable\(s\) not DONE: D1 \(OPEN\)/);

  const noReason = run(['task', 'close', project, '--task', 'demo', '--partial'], { expect: 1 });
  assert.match(JSON.stringify(noReason.json), /--partial needs --reason/);

  const partial = run(['task', 'close', project, '--task', 'demo', '--partial', '--reason', 'second goal is deferred']);
  assert.equal(partial.code, 0, partial.stdout);
  const decisions = fs.readFileSync(path.join(project, '.jstack', 'DECISIONS.md'), 'utf8');
  assert.match(decisions, /Partial close, not-DONE deliverables: D1 \(OPEN\)/);
  assert.match(decisions, /second goal is deferred/);
  assert.ok(fs.existsSync(path.join(project, '.jstack', 'archive', 'tasks', 'demo')));
});

test('task close passes when every deliverable is DONE', () => {
  const project = tempDir();
  makeTask(project, { deliverables: 'D1', status: 'DONE' });
  const out = run(['task', 'close', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.closed.id, 'demo');
});

test('task close without a Deliverables section keeps today behavior', () => {
  const project = tempDir();
  makeTask(project, { deliverables: null });
  const out = run(['task', 'close', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
});
