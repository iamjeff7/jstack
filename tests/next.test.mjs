import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { homeSuggestions } from '../scripts/next-step.mjs';
import { makeTask, tempDir, write } from './helpers.mjs';

test('next surfaces the prototype lane when generations exist', () => {
  const project = tempDir();
  makeTask(project);
  write(path.join(project, '.jstack', 'tasks', 'demo', 'prototypes', 'chart', '01', 'DESIGN.md'), [
    '# DESIGN chart', '', '## Descriptors', '', '- [A1] axis labels', '',
  ].join('\n'));
  const suggestions = homeSuggestions(project);
  const hit = suggestions.find((s) => s.command.includes('prototype select') && s.command.includes('--prototype chart'));
  assert.ok(hit, JSON.stringify(suggestions));
  assert.equal(hit.safe, true);
});
