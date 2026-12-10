#!/usr/bin/env node
/* Migrate a legacy flat project into one task directory. No deps.
 * Call when: a project still has root spec.md/EVIDENCE.md/proof/ plus flat .jstack state.
 * Do not call: on an already task-based project, nothing to move.
 * Usage: node scripts/migrate.mjs <projectDir> [--name <slug>] [--apply] [--force]
 * Reads root spec.md, EVIDENCE.md, proof/, .jstack/{RESEARCH,PLAN,PROGRESS}.md.
 * Writes only with --apply: moves them under .jstack/tasks/<id>/.
 * Output: JSON { ok, applied, task, moves[] } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ensureProjectState, normalizeId, opt, parseArgs, printError, relTo, slugify,
  TaskError, uniqueTaskId, upsertStatusRow,
} from './lib/task.mjs';
import { findCandidates as findExplainerCandidates, findObvious as findObviousExplainers, promote as promoteExplainers } from './lib/explainers.mjs';

const VALUE_FLAGS = ['project', 'name'];
try {
  const argv = process.argv.slice(2);
  const { opts, flags, pos } = parseArgs(argv, VALUE_FLAGS);
  const project = path.resolve(typeof opts.project === 'string' ? opts.project : process.env.JSTACK_PROJECT || pos[0] || process.cwd());
  const apply = flags.has('apply');

  const candidates = [
    ['.jstack/RESEARCH.md', path.join(project, '.jstack', 'RESEARCH.md')],
    ['.jstack/PLAN.md', path.join(project, '.jstack', 'PLAN.md')],
    ['.jstack/PROGRESS.md', path.join(project, '.jstack', 'PROGRESS.md')],
    ['spec.md', path.join(project, 'spec.md')],
    ['EVIDENCE.md', path.join(project, 'EVIDENCE.md')],
    ['proof/', path.join(project, 'proof')],
  ].filter(([, p]) => fs.existsSync(p));

  if (candidates.length === 0) throw new TaskError('nothing to migrate: no legacy spec, evidence, proof or flat .jstack state found', 'empty');

  let base = opts.name ? normalizeId(opts.name) : null;
  if (!base) {
    const spec = fs.existsSync(path.join(project, 'spec.md')) ? fs.readFileSync(path.join(project, 'spec.md'), 'utf8') : '';
    const heading = (spec.match(/^#\s+(.+)$/m) || [])[1] || 'main';
    base = slugify(heading.replace(/^spec\b[:\s-]*/i, '').trim() || 'main');
  }
  if (!/^\d{4}-\d{2}-\d{2}-/.test(base)) base = `${new Date().toISOString().slice(0, 10)}-${base}`;
  const id = uniqueTaskId(project, base);
  const stateDir = path.join(project, '.jstack', 'tasks', id);
  const explainerRoots = [path.join(project, 'proof'), project];
  const obviousExplainers = findObviousExplainers(project, explainerRoots);
  const explainerCandidates = findExplainerCandidates(project, explainerRoots);

  const moves = candidates.map(([label, from]) => {
    let name = path.basename(from);
    if (label === 'spec.md') name = 'spec.md';
    if (label === 'proof/') name = 'proof';
    return { label, from, to: path.join(stateDir, name) };
  });
  for (const m of moves) if (fs.existsSync(m.to)) throw new TaskError(`target exists: ${relTo(project, m.to)}`, 'exists');

  if (!apply) {
    console.log(JSON.stringify({
      ok: true, applied: false, task: id,
      moves: moves.map((m) => ({ from: relTo(project, m.from), to: relTo(project, m.to) })),
      explainer: { auto: obviousExplainers.map((x) => x.label), candidates: explainerCandidates.map((x) => x.label) },
      next: { command: `jstack migrate ${project} --name ${id} --apply`, reason: 'dry run; add --apply to move files', safe: false },
    }, null, 2));
    process.exit(0);
  }

  const promotedExplainers = promoteExplainers(project, obviousExplainers, flags.has('force'));
  ensureProjectState(project);
  fs.mkdirSync(stateDir, { recursive: true });
  fs.mkdirSync(path.join(stateDir, 'prototypes'), { recursive: true });
  for (const m of moves) fs.renameSync(m.from, m.to);
  upsertStatusRow(project, { id, mode: 'main', state: 'active', workdir: '.', next: 'read STATUS.md and continue' });
  console.log(JSON.stringify({
    ok: true, applied: true, task: id,
    moves: moves.map((m) => ({ from: relTo(project, m.from), to: relTo(project, m.to) })),
    explainer: { promoted: promotedExplainers, candidates: explainerCandidates.map((x) => x.label) },
    next: { command: `jstack gate ${project} --task ${id}`, reason: 'migrated; verify the gate', safe: true },
  }, null, 2));
  process.exit(0);
} catch (e) {
  printError(e);
  process.exit(1);
}
