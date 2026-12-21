import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root } from './helpers.mjs';

test('retro template and wrap-up playbook keep the agreed sections and order', () => {
  const retro = fs.readFileSync(path.join(root, 'core', 'retro-template.md'), 'utf8');
  for (const heading of ['Outcome', 'Mistakes and wrong assumptions', 'Speed and accuracy opportunities', 'Proposed changes', 'Jstack repo copy-paste']) {
    assert.match(retro, new RegExp(`^## ${heading}$`, 'm'));
  }
  assert.match(retro, /Do not write RETRO\.md/);
  assert.match(retro, /at most 3 concrete changes/);

  const wrap = fs.readFileSync(path.join(root, 'playbooks', 'wrap-up.md'), 'utf8');
  assert.match(wrap, /^> Use when:/m);
  for (const phrase of ['jstack gate', 'Update docs', 'Commit task changes', 'task close', 'Servers:', 'Retro:', 'core/retro-template.md', 'copy-paste']) {
    assert.ok(wrap.includes(phrase), `wrap-up playbook mentions ${phrase}`);
  }
});
