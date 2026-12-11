import assert from 'node:assert/strict';
import test from 'node:test';
import { run, tempDir, write } from './helpers.mjs';

const HEADER = ['# METRICS.md', '', '## Tabs', '', '- Overview: Active projects, Revenue', '', '## Metrics', '', '| Tab | Label | Tooltip | Formula | Unit | Owner |', '| --- | --- | --- | --- | --- | --- |'];

function metrics(project, rows, tabs = ['- Overview: Active projects, Revenue']) {
  write(`${project}/METRICS.md`, [...HEADER.slice(0, 4), ...tabs, '', ...HEADER.slice(7), ...rows].join('\n'));
}

const GOOD = [
  "| Overview | Active projects | Projects in progress | count(*) where status = 'active' | projects | BE |",
  "| Overview | Revenue | Booked revenue | sum(amount) | USD | SQL |",
];

test('metrics passes a complete contract', () => {
  const project = tempDir();
  metrics(project, GOOD);
  const out = run(['metrics', project]);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.metrics, 2);
});

test('metrics accepts a table-only contract (tabs derived from rows)', () => {
  const project = tempDir();
  write(`${project}/METRICS.md`, ['# METRICS.md', '', '| Tab | Label | Tooltip | Formula | Unit | Owner |', '| --- | --- | --- | --- | --- | --- |', ...GOOD].join('\n'));
  const out = run(['metrics', project]);
  assert.equal(out.code, 0, out.stdout);
});

test('metrics fails a missing formula', () => {
  const project = tempDir();
  metrics(project, [GOOD[0].replace("count(*) where status = 'active'", ''), GOOD[1]]);
  const out = run(['metrics', project], { expect: 1 });
  assert.match(JSON.stringify(out.json), /missing formula/);
});

test('metrics fails more than one owner', () => {
  const project = tempDir();
  metrics(project, [GOOD[0].replace('| BE |', '| SQL, BE |'), GOOD[1]]);
  const out = run(['metrics', project], { expect: 1 });
  assert.match(JSON.stringify(out.json), /exactly one owner/);
});

test('metrics fails a tab metric with no table row', () => {
  const project = tempDir();
  metrics(project, [GOOD[0]], ['- Overview: Active projects, Revenue']);
  const out = run(['metrics', project], { expect: 1 });
  assert.match(JSON.stringify(out.json), /listed metric .*Revenue.* has no metrics row/);
});

test('metrics fails a table metric not displayed on its tab', () => {
  const project = tempDir();
  metrics(project, GOOD, ['- Overview: Active projects']);
  const out = run(['metrics', project], { expect: 1 });
  assert.match(JSON.stringify(out.json), /not displayed in tab list/);
});

test('metrics fails an undeclared tab and a missing file', () => {
  const project = tempDir();
  metrics(project, [GOOD[0].replace('| Overview |', '| Detail |'), GOOD[1]]);
  const out = run(['metrics', project], { expect: 1 });
  assert.match(JSON.stringify(out.json), /tab not declared/);

  const empty = tempDir();
  const missing = run(['metrics', empty], { expect: 1 });
  assert.match(JSON.stringify(missing.json), /missing METRICS\.md/);
});
