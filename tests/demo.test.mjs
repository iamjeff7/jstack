import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { root } from './helpers.mjs';

test('deliverables demo runs start -> proof -> close green', () => {
  const out = execFileSync(process.execPath, [path.join(root, 'evals', 'fixtures', 'deliverables-demo', 'run.mjs')], { encoding: 'utf8' });
  const json = JSON.parse(out);
  assert.equal(json.ok, true);
  assert.equal(json.deliverable, 'D1');
  assert.deepEqual(json.subtasks, ['D1.1', 'D1.2']);
  assert.equal(json.proof, 'green');
  assert.equal(json.gate, 'green');
});
