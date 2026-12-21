import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { run, taskFile, tempDir } from './helpers.mjs';

function handoffFile(project, id) {
  return path.join(project, '.jstack', 'tasks', id, 'HANDOFF.md');
}

function validHandoff(id, goal = 'Demo goal') {
  return [
    `# HANDOFF ${id}`, '',
    '## Task', '', id, '',
    '## Goal', '', goal, '',
    '## State', '', '- Current state is recorded.', '',
    '## Stopping point', '', 'Stopped after the last verified step.', '',
    '## Next actions', '', '1. Run the remaining check.', '',
    '## Open questions and blockers', '', '- none', '',
    '## Key files', '', '- src/a.js', '',
    '## Verify', '', '- node --test', '',
    '## Read first', '', '- TASK.md', '- SPEC.md', '- EVIDENCE.md', '',
  ].join('\n');
}

function stampTaskHandoff(file, stamp) {
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text, /^- Handoff: .*$/m);
  fs.writeFileSync(file, text.replace(/^- Handoff: .*$/m, `- Handoff: ${stamp}`));
}

test('task start records the OpenCode session id in TASK.md Sessions metadata', () => {
  const project = tempDir();
  const out = run(['task', 'start', project, '--from-prompt', 'demo task'], { env: { OPENCODE_SESSION_ID: 'ses_start' } });
  assert.equal(out.code, 0, out.stdout);
  const text = fs.readFileSync(taskFile(project, out.json.task.id), 'utf8');
  assert.match(text, /^- Sessions: ses_start$/m);
});

test('handoff write creates the skeleton, stamps TASK.md, and records sessions without overwriting prose', () => {
  const project = tempDir();
  const started = run(['task', 'start', project, '--from-prompt', 'demo task']);
  const id = started.json.task.id;

  const first = run(['handoff', 'write', project, '--task', id], { env: { OPENCODE_SESSION_ID: 'ses_a' } });
  assert.equal(first.code, 0, first.stdout);
  assert.equal(first.json.created, true);
  assert.equal(first.json.handoff, `.jstack/tasks/${id}/HANDOFF.md`);
  assert.equal(first.json.valid, false);
  const skeleton = fs.readFileSync(handoffFile(project, id), 'utf8');
  for (const heading of ['Task', 'Goal', 'State', 'Stopping point', 'Next actions', 'Open questions and blockers', 'Key files', 'Verify', 'Read first']) {
    assert.match(skeleton, new RegExp(`^## ${heading}$`, 'm'));
  }
  const taskAfter = fs.readFileSync(taskFile(project, id), 'utf8');
  assert.match(taskAfter, /^- Handoff: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/m);
  assert.match(taskAfter, /^- Sessions: ses_a$/m);

  fs.writeFileSync(handoffFile(project, id), validHandoff(id));
  const second = run(['handoff', 'write', project, '--task', id], { env: { OPENCODE_SESSION_ID: 'ses_a' } });
  assert.equal(second.code, 0, second.stdout);
  assert.equal(second.json.created, false);
  assert.equal(second.json.valid, true);
  assert.equal(fs.readFileSync(handoffFile(project, id), 'utf8'), validHandoff(id));
  const sessions = fs.readFileSync(taskFile(project, id), 'utf8').match(/^- Sessions: .*$/m)[0];
  assert.equal(sessions, '- Sessions: ses_a');
});

test('handoff resume loads the newest active handoff, validates it, and appends the session id', () => {
  const project = tempDir();
  const a = run(['task', 'start', project, '--from-prompt', 'first task']);
  const b = run(['task', 'start', project, '--from-prompt', 'second task']);
  const idA = a.json.task.id;
  const idB = b.json.task.id;
  run(['handoff', 'write', project, '--task', idA], { env: { OPENCODE_SESSION_ID: 'ses_a' } });
  run(['handoff', 'write', project, '--task', idB], { env: { OPENCODE_SESSION_ID: 'ses_b' } });
  fs.writeFileSync(handoffFile(project, idA), validHandoff(idA, 'First goal'));
  fs.writeFileSync(handoffFile(project, idB), validHandoff(idB, 'Second goal'));
  stampTaskHandoff(taskFile(project, idA), '2026-01-01T00:00:00.000Z');
  stampTaskHandoff(taskFile(project, idB), '2026-01-02T00:00:00.000Z');

  const resumed = run(['handoff', 'resume', project], { env: { OPENCODE_SESSION_ID: 'ses_new' } });
  assert.equal(resumed.code, 0, resumed.stdout);
  assert.equal(resumed.json.task, idB);
  assert.match(resumed.json.content, /Second goal/);
  assert.match(fs.readFileSync(taskFile(project, idB), 'utf8'), /^- Sessions: ses_b, ses_new$/m);
  assert.match(fs.readFileSync(taskFile(project, idA), 'utf8'), /^- Sessions: ses_a$/m);
});

test('handoff resume refuses when there is no active handoff or the last task is closed', () => {
  const project = tempDir();
  const none = run(['handoff', 'resume', project], { expect: 1 });
  assert.match(JSON.stringify(none.json), /no handoff found/);

  const started = run(['task', 'start', project, '--from-prompt', 'closed task']);
  const id = started.json.task.id;
  run(['handoff', 'write', project, '--task', id]);
  fs.writeFileSync(handoffFile(project, id), validHandoff(id));
  const closed = run(['task', 'close', project, '--task', id]);
  assert.equal(closed.code, 0, closed.stdout);
  assert.ok(fs.existsSync(path.join(project, closed.json.closed.archive, 'HANDOFF.md')));

  const refused = run(['handoff', 'resume', project], { expect: 1 });
  assert.match(JSON.stringify(refused.json), new RegExp(`last task is closed: ${id}`));
});

test('handoff resume rejects placeholders and missing sections', () => {
  const project = tempDir();
  const started = run(['task', 'start', project, '--from-prompt', 'invalid handoff']);
  const id = started.json.task.id;
  run(['handoff', 'write', project, '--task', id]);
  const placeholder = run(['handoff', 'resume', project], { expect: 1 });
  assert.match(JSON.stringify(placeholder.json), /placeholder left in section/);

  const missing = validHandoff(id).replace(/## Verify[\s\S]*?## Read first/, '## Read first');
  fs.writeFileSync(handoffFile(project, id), missing);
  const refused = run(['handoff', 'resume', project], { expect: 1 });
  assert.match(JSON.stringify(refused.json), /missing section: ## Verify/);
});
