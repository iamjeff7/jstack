import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  addSubtask, addUnit, deriveStatus, findUnit, knownIds, nextUnitId, parseDeliverables,
  recomputeStatuses, setAuthorizedDeliverables, setDeliverableStatus, summary, validateDeliverables,
} from '../scripts/lib/deliverables.mjs';
import { tempDir, write } from './helpers.mjs';

const TREE = [
  '# TASK demo', '',
  '## Deliverables', '',
  '### D1: top outcome',
  'Status: OPEN',
  'Spec: SPEC.md#problem',
  '',
  '#### D1.1: first cycle',
  'Status: OPEN',
  'Spec: SPEC.md#problem',
  '',
  '##### D1.1.1: first finer unit',
  'Status: OPEN',
  'Spec: SPEC.md#problem',
  '',
  '#### D1.2: second cycle',
  'Status: OPEN',
  'Spec: SPEC.md#problem',
  '',
  '## Tasks', '',
  '### 1. First slice',
  '- Done: testable criteria',
  '- Check: command',
  '',
].join('\n');

function taskFile() {
  return write(path.join(tempDir(), 'TASK.md'), TREE);
}

test('parseDeliverables reads a third-level unit under its sub-task', () => {
  const parsed = parseDeliverables(TREE);
  assert.equal(parsed.deliverables.length, 1);
  const sub = parsed.deliverables[0].subtasks[0];
  assert.equal(sub.id, 'D1.1');
  assert.equal(sub.units.length, 1);
  assert.deepEqual(sub.units[0], {
    id: 'D1.1.1', outcome: 'first finer unit', status: 'OPEN',
    spec: 'SPEC.md#problem', subtask: 'D1.1', deliverable: 'D1',
  });
  assert.equal(parsed.deliverables[0].subtasks[1].units.length, 0);
});

test('parseDeliverables reads the authorized allowlist from TASK metadata', () => {
  const text = '# TASK demo\n- Authorized deliverables: D1, D2a\n\n' + TREE;
  const parsed = parseDeliverables(text);
  assert.deepEqual(parsed.authorized, ['D1', 'D2A']);
  assert.deepEqual(parseDeliverables(TREE).authorized, ['D1']);
});

test('validateDeliverables refuses template field drift in the Deliverables section', () => {
  const parsed = parseDeliverables(TREE.replace('Spec: SPEC.md#problem\n\n#### D1.1', 'Spec: SPEC.md#problem\nWhy DONE: it is done\n\n#### D1.1'));
  const errors = validateDeliverables(parsed);
  assert.ok(errors.some((e) => /unexpected field in Deliverables: "Why DONE:"/.test(e)), errors.join('; '));
});

test('validateDeliverables refuses a deliverable outside the authorized allowlist', () => {
  const text = '# TASK demo\n- Authorized deliverables: D1\n\n' + TREE.replace('### D1: top outcome', '### D2a: extra outcome\nStatus: OPEN\nSpec: SPEC.md\n\n### D1: top outcome');
  const parsed = parseDeliverables(text);
  const errors = validateDeliverables(parsed);
  assert.ok(errors.some((e) => /deliverable D2A is not authorized/.test(e)), errors.join('; '));
});

test('setAuthorizedDeliverables writes the metadata allowlist', () => {
  const file = taskFile();
  assert.equal(setAuthorizedDeliverables(file, ['D1', 'D2a']), undefined);
  assert.match(readFile(file), /- Authorized deliverables: D1, D2A/);
  assert.deepEqual(parseDeliverables(readFile(file)).authorized, ['D1', 'D2A']);
});

test('knownIds includes deliverables, sub-tasks and units', () => {
  const ids = knownIds(parseDeliverables(TREE));
  for (const id of ['D1', 'D1.1', 'D1.1.1', 'D1.2']) assert.ok(ids.has(id), id);
});

test('validateDeliverables refuses a DONE sub-task with an OPEN unit', () => {
  const parsed = parseDeliverables(TREE.replace('#### D1.1: first cycle\nStatus: OPEN', '#### D1.1: first cycle\nStatus: DONE'));
  const errors = validateDeliverables(parsed);
  assert.ok(errors.some((e) => /D1\.1 is DONE but units are open: D1\.1\.1/.test(e)), errors.join('; '));
});

test('validateDeliverables accepts a DONE sub-task when its unit is DONE', () => {
  const parsed = parseDeliverables(TREE
    .replace('#### D1.1: first cycle\nStatus: OPEN', '#### D1.1: first cycle\nStatus: DONE')
    .replace('##### D1.1.1: first finer unit\nStatus: OPEN', '##### D1.1.1: first finer unit\nStatus: DONE'));
  assert.deepEqual(validateDeliverables(parsed), []);
});

test('validateDeliverables refuses a unit whose id is not under its sub-task', () => {
  const parsed = parseDeliverables(TREE.replace('##### D1.1.1:', '##### D2.1.1:'));
  assert.ok(validateDeliverables(parsed).some((e) => /D2\.1\.1 does not belong to sub-task D1\.1/.test(e)));
});

test('setDeliverableStatus marks a unit without moving parent statuses', () => {
  const file = taskFile();
  assert.equal(setDeliverableStatus(file, 'D1.1.1', 'DONE'), true);
  const parsed = parseDeliverables(readFile(file));
  assert.equal(parsed.deliverables[0].status, 'OPEN');
  assert.equal(parsed.deliverables[0].subtasks[0].status, 'OPEN');
  assert.equal(findUnit(parsed, 'D1.1.1').unit.status, 'DONE');
});

test('nextUnitId derives the next third-level id under one sub-task', () => {
  const parsed = parseDeliverables(TREE);
  assert.equal(nextUnitId(parsed, 'D1.1'), 'D1.1.2');
  assert.equal(nextUnitId(parsed, 'D1.2'), 'D1.2.1');
  assert.equal(nextUnitId(parsed, 'D9.1'), null);
});

test('addUnit inserts a unit under the named sub-task only', () => {
  const file = taskFile();
  assert.equal(addUnit(file, 'D1.2', { id: 'D1.2.1', outcome: 'second finer unit' }), true);
  const parsed = parseDeliverables(readFile(file));
  assert.equal(parsed.deliverables[0].subtasks[0].units.length, 1);
  assert.equal(parsed.deliverables[0].subtasks[1].units[0].id, 'D1.2.1');
  assert.equal(parsed.deliverables[0].subtasks[1].units[0].spec, 'SPEC.md');
});

test('summary nests units inside their sub-task', () => {
  const s = summary(parseDeliverables(TREE));
  assert.deepEqual(s[0].subtasks[0].units.map((u) => u.id), ['D1.1.1']);
});

test('deriveStatus applies DONE, IN_PROGRESS, PARTIAL then OPEN in order', () => {
  assert.equal(deriveStatus([]), 'OPEN');
  assert.equal(deriveStatus([{ status: 'DONE' }, { status: 'DONE' }]), 'DONE');
  assert.equal(deriveStatus([{ status: 'DONE' }, { status: 'IN_PROGRESS' }]), 'IN_PROGRESS');
  assert.equal(deriveStatus([{ status: 'DONE' }, { status: 'IN_PROGRESS' }, { status: 'OPEN' }]), 'IN_PROGRESS');
  assert.equal(deriveStatus([{ status: 'DONE' }, { status: 'OPEN' }]), 'PARTIAL');
  assert.equal(deriveStatus([{ status: 'DONE' }, { status: 'PARTIAL' }]), 'PARTIAL');
  assert.equal(deriveStatus([{ status: 'OPEN' }, { status: 'OPEN' }]), 'OPEN');
});

test('recomputeStatuses derives parent statuses and downgrades on a new child', () => {
  const file = taskFile();
  setDeliverableStatus(file, 'D1.1.1', 'DONE');
  const partial = recomputeStatuses(file);
  assert.equal(partial.deliverables[0].subtasks[0].status, 'DONE');
  assert.equal(partial.deliverables[0].status, 'PARTIAL');

  setDeliverableStatus(file, 'D1.2', 'DONE');
  assert.equal(recomputeStatuses(file).deliverables[0].status, 'DONE');

  assert.equal(addSubtask(file, 'D1', { id: 'D1.3', outcome: 'new cycle' }), true);
  setDeliverableStatus(file, 'D1.3', 'IN_PROGRESS');
  const downgraded = recomputeStatuses(file);
  assert.equal(downgraded.deliverables[0].status, 'IN_PROGRESS');
  assert.deepEqual(validateDeliverables(downgraded), []);
});

test('validateDeliverables checks IN_PROGRESS and PARTIAL consistency', () => {
  const good = parseDeliverables(TREE
    .replace('### D1: top outcome\nStatus: OPEN', '### D1: top outcome\nStatus: PARTIAL')
    .replace('#### D1.1: first cycle\nStatus: OPEN', '#### D1.1: first cycle\nStatus: DONE')
    .replace('##### D1.1.1: first finer unit\nStatus: OPEN', '##### D1.1.1: first finer unit\nStatus: DONE'));
  assert.deepEqual(validateDeliverables(good), []);

  const badProgress = parseDeliverables(TREE
    .replace('#### D1.1: first cycle\nStatus: OPEN', '#### D1.1: first cycle\nStatus: IN_PROGRESS'));
  assert.ok(validateDeliverables(badProgress).some((e) => /D1\.1 is IN_PROGRESS but has no started units/.test(e)));

  const badPartial = parseDeliverables(TREE
    .replace('### D1: top outcome\nStatus: OPEN', '### D1: top outcome\nStatus: PARTIAL'));
  assert.ok(validateDeliverables(badPartial).some((e) => /D1 is PARTIAL but needs at least one DONE and one OPEN\/PARTIAL sub-task/.test(e)));
});

test('setDeliverableStatus rejects an unknown status', () => {
  const file = taskFile();
  assert.throws(() => setDeliverableStatus(file, 'D1', 'MAYBE'), /invalid status MAYBE/);
});

function readFile(file) {
  return fs.readFileSync(file, 'utf8');
}
