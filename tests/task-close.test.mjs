import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeTask, run, tempDir } from './helpers.mjs';

test('task close works without deliverable bookkeeping and records partial reason', () => {
  const project = tempDir();
  makeTask(project);
  const noReason = run(['task', 'close', project, '--task', 'demo', '--partial'], { expect: 1 });
  assert.match(JSON.stringify(noReason.json), /--partial needs --reason/);

  const partial = run(['task', 'close', project, '--task', 'demo', '--partial', '--reason', 'stopped early']);
  assert.equal(partial.code, 0, partial.stdout);
  const decisions = fs.readFileSync(path.join(project, '.jstack', 'DECISIONS.md'), 'utf8');
  assert.match(decisions, /Partial close\. Reason: stopped early\./);
  assert.doesNotMatch(decisions, /deliverable/i);
  assert.ok(fs.existsSync(path.join(project, '.jstack', 'archive', 'tasks', 'demo')));
});

test('task close archives the task even when it never had a HANDOFF', () => {
  const project = tempDir();
  makeTask(project);
  const out = run(['task', 'close', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.closed.id, 'demo');
});
