import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeTask, run, tempDir, write } from './helpers.mjs';

const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
const stripBinds = (text) => text.split('\n').filter((l) => !/^(RESEARCH|SPEC|DECISIONS):/i.test(l.trim())).join('\n');

function projectWithHashes() {
  const project = tempDir();
  const dir = makeTask(project, { deliverables: null });
  write(path.join(dir, 'RESEARCH.md'), [
    '# RESEARCH.md', '',
    '## Approval', '',
    'Approved: yes',
    'Date: 2026-01-01',
    'By: Human Name',
    'RESEARCH: 111111111111',
    'SPEC: 222222222222',
    'DECISIONS: 333333333333',
    '',
  ].join('\n'));
  write(path.join(dir, 'SPEC.md'), [
    '# Spec', '',
    '## Problem', '', 'Demo problem.', '',
    '## Users', '', '- Developer.', '',
    '## Scope', '', '- Demo.', '',
    '## Non-goals', '', '- Production.', '',
    'Based on RESEARCH.md 000000000000',
    '',
  ].join('\n'));
  write(path.join(project, '.jstack', 'DECISIONS.md'), '# DECISIONS\n\n## Decisions\n\n- 2026-01-01: demo.\n');
  return { project, dir };
}

test('sha --sync rewrites bind lines and the spec research hash until stable, preserving human lines', () => {
  const { project, dir } = projectWithHashes();
  const first = run(['sha', project, '--task', 'demo', '--sync']);
  assert.equal(first.code, 0, first.stdout);

  const research = fs.readFileSync(path.join(dir, 'RESEARCH.md'), 'utf8');
  assert.match(research, /^Approved: yes$/m);
  assert.match(research, /^Date: 2026-01-01$/m);
  assert.match(research, /^By: Human Name$/m);
  const researchHash = hash(stripBinds(research));
  const spec = fs.readFileSync(path.join(dir, 'SPEC.md'), 'utf8');
  const specHash = hash(spec);
  const decisionsHash = hash(fs.readFileSync(path.join(project, '.jstack', 'DECISIONS.md')));
  assert.match(research, new RegExp(`^RESEARCH: ${researchHash}$`, 'm'));
  assert.match(research, new RegExp(`^SPEC: ${specHash}$`, 'm'));
  assert.match(research, new RegExp(`^DECISIONS: ${decisionsHash}$`, 'm'));
  assert.match(spec, new RegExp(`Based on RESEARCH\\.md ${researchHash}`));

  const second = run(['sha', project, '--task', 'demo', '--sync']);
  assert.equal(second.code, 0, second.stdout);
  assert.equal(fs.readFileSync(path.join(dir, 'RESEARCH.md'), 'utf8'), research);
  assert.equal(fs.readFileSync(path.join(dir, 'SPEC.md'), 'utf8'), spec);
});

test('sha without --sync keeps today behavior and rewrites nothing', () => {
  const { project, dir } = projectWithHashes();
  const before = fs.readFileSync(path.join(dir, 'RESEARCH.md'), 'utf8');
  run(['sha', project, '--task', 'demo']);
  assert.equal(fs.readFileSync(path.join(dir, 'RESEARCH.md'), 'utf8'), before);
});

test('sha warns when SPEC changed after approval, without recording an amendment', () => {
  const { project, dir } = projectWithHashes();
  const out = run(['sha', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.ok(Array.isArray(out.json.warnings));
  assert.match(out.json.warnings.join('\n'), /SPEC.md or its research bind changed since approval/);
  const specBefore = fs.readFileSync(path.join(dir, 'SPEC.md'), 'utf8');
  assert.equal(fs.readFileSync(path.join(dir, 'SPEC.md'), 'utf8'), specBefore);
});
