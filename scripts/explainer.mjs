#!/usr/bin/env node
/* Explainer promotion for brownfield and manual reorganizations. No deps.
 * Call when: a reorg finds human-facing explainer HTML under a task or root proof/.
 * Do not call: for active side-task staging, which uses `task close --promote-explainer`.
 * Usage: node scripts/explainer.mjs promote <projectDir> [--task <id>] [--explainer <path> ...] [--apply] [--force]
 * Dry run by default. Writes .jstack/explainers/ only with --apply.
 * Output: JSON { ok, applied, auto[], candidates[], selected[], promoted[] } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import path from 'node:path';
import { firstPositional, parseArgs, printError, resolveTask, TaskError } from './lib/task.mjs';
import { dedupeItems, explicitItems, findCandidates, findObvious, promote } from './lib/explainers.mjs';

const VALUE_FLAGS = ['project', 'task', 'explainer'];
try {
  const argv = process.argv.slice(2);
  const sub = argv[0];
  if (sub !== 'promote') throw new TaskError('usage: explainer promote <projectDir> [--task <id>] [--explainer <path> ...] [--apply] [--force]', 'usage');
  const rest = argv.slice(1);
  const { opts, flags } = parseArgs(rest, VALUE_FLAGS);
  const project = path.resolve(typeof opts.project === 'string' ? opts.project : process.env.JSTACK_PROJECT || firstPositional(rest, VALUE_FLAGS) || process.cwd());
  const t = opts.task ? resolveTask(project, rest) : null;

  const explicitPaths = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--explainer' && rest[i + 1]) explicitPaths.push(rest[++i]);
    else if (rest[i].startsWith('--explainer=')) explicitPaths.push(rest[i].slice('--explainer='.length));
  }

  const roots = t
    ? [path.join(t.stateDir, 'proof'), t.stateDir, path.join(project, 'proof')]
    : [path.join(project, 'proof'), project];
  const auto = findObvious(project, roots);
  const candidates = findCandidates(project, roots);
  const selected = dedupeItems([...auto, ...explicitItems(project, explicitPaths)]);
  const q = JSON.stringify(project);
  const taskFlag = t ? ` --task ${t.id}` : '';

  if (!flags.has('apply')) {
    const cmd = selected.length
      ? `jstack explainer promote ${q}${taskFlag} --apply`
      : `jstack explainer promote ${q}${taskFlag} --explainer <path> --apply`;
    console.log(JSON.stringify({
      ok: true, applied: false, task: t ? t.id : null,
      auto: auto.map((x) => x.label), candidates: candidates.map((x) => x.label),
      selected: selected.map((x) => x.label),
      next: { command: cmd, reason: selected.length ? 'apply obvious and explicitly selected explainer moves' : 'pick candidate paths, then apply', safe: false },
    }, null, 2));
    process.exit(0);
  }

  if (selected.length === 0) throw new TaskError('nothing selected: pass --explainer <path> for each candidate', 'empty');
  const promoted = promote(project, selected, flags.has('force'));
  console.log(JSON.stringify({
    ok: true, applied: true, task: t ? t.id : null,
    auto: auto.map((x) => x.label), candidates: candidates.map((x) => x.label),
    selected: selected.map((x) => x.label), promoted,
    next: { command: `jstack gate ${q}${taskFlag}`, reason: 'explainer promoted; verify the gate', safe: true },
  }, null, 2));
  process.exit(0);
} catch (e) {
  printError(e);
  process.exit(1);
}
