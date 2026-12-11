import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolveCitePath } from '../scripts/lib/task.mjs';
import { makeGreenProject, root, run, tempDir } from './helpers.mjs';

test('.../ cite shorthand resolves from the project root', () => {
  const project = tempDir();
  fs.mkdirSync(path.join(project, 'src'), { recursive: true });
  fs.writeFileSync(path.join(project, 'src', 'file.sql'), 'select 1;\n');
  const resolved = resolveCitePath(project, project, root, '.../src/file.sql');
  assert.equal(resolved, fs.realpathSync(path.join(project, 'src', 'file.sql')));
});

test('an unresolved shorthand cite fails before approval with the full expected path', () => {
  const project = tempDir();
  const dir = makeGreenProject(project, { deliverables: null });
  const researchFile = path.join(dir, 'RESEARCH.md');
  const text = fs.readFileSync(researchFile, 'utf8').replace('## Approval', '- .../missing/file.sql:3\n\n## Approval');
  fs.writeFileSync(researchFile, text);
  run(['sha', project, '--task', 'demo', '--sync'], { expect: 0 });
  const out = run(['gate0', project, '--task', 'demo'], { expect: 1 });
  const errors = out.json.errors.join('\n');
  assert.match(errors, /cite resolves nowhere: \.\.\.\/missing\/file\.sql:3/);
  assert.match(errors, /expected .*missing[\\/]file\.sql/);
});
