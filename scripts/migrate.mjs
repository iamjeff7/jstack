#!/usr/bin/env node
/* Migrate a legacy flat project into one task directory. No deps.
 * Call when: a project has split task files under .jstack/tasks/<id>/ (PLAN.md,
 * PROGRESS.md) or a lowercase spec.md that needs canonical SPEC.md, or a legacy
 * flat root SPEC.md (or spec.md)/EVIDENCE.md/proof/ plus flat .jstack state.
 * Do not call: when there is nothing split or flat to fold.
 * Usage: node scripts/migrate.mjs <projectDir> [--name <slug>] [--apply] [--force]
 * Reads root SPEC.md, EVIDENCE.md, proof/, .jstack/RESEARCH.md, and folds
 * .jstack/PLAN.md plus .jstack/PROGRESS.md into the merged TASK.md. Cleans old
 * deliverable bookkeeping from active tasks: ## Deliverables section, Authorized
 * deliverables metadata line, and deliverable tags in proof/results.json.
 * Writes only with --apply: moves files under .jstack/tasks/<id>/ and deletes
 * the folded plan and progress sources. Output: JSON { ok, applied, task, moves[], merges[] }.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ensureProjectState, findLegacySpec, normalizeId, opt, parseArgs, printError, relTo, slugify,
  TaskError, uniqueTaskId, upsertStatusRow,
} from './lib/task.mjs';
import { findCandidates as findExplainerCandidates, findObvious as findObviousExplainers, promote as promoteExplainers } from './lib/explainers.mjs';

const VALUE_FLAGS = ['project', 'name'];

function cleanTaskText(text) {
  const lines = text.split(/\r?\n/);
  const kept = [];
  let changed = false;
  let skipping = false;
  for (const line of lines) {
    if (/^\s*-\s*Authorized deliverables:/i.test(line)) { changed = true; continue; }
    if (/^##\s+Deliverables\s*$/.test(line)) { changed = true; skipping = true; continue; }
    if (skipping) {
      if (/^##\s+/.test(line)) { skipping = false; kept.push(line); }
      continue;
    }
    kept.push(line);
  }
  if (!changed) return { text, changed: false };
  const out = `${kept.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '')}\n`;
  return { text: out, changed: true };
}

function eachProofItem(results, fn) {
  for (const key of ['shots', 'journeys']) {
    const value = results[key];
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item === 'object') fn(item);
    } else if (value && typeof value === 'object') {
      for (const item of Object.values(value)) if (item && typeof item === 'object') fn(item);
    }
  }
}

function proofHasDeliverableTags(results) {
  let hit = false;
  eachProofItem(results, (item) => {
    if (Object.prototype.hasOwnProperty.call(item, 'deliverable') || Object.prototype.hasOwnProperty.call(item, 'deliverables')) hit = true;
  });
  return hit;
}

function stripProofDeliverables(results) {
  let changed = false;
  eachProofItem(results, (item) => {
    for (const key of ['deliverable', 'deliverables']) {
      if (Object.prototype.hasOwnProperty.call(item, key)) {
        delete item[key];
        changed = true;
      }
    }
  });
  return changed;
}

function detectTaskCleanups(tasksRoot, taskIds) {
  const out = [];
  for (const id of taskIds) {
    const dir = path.join(tasksRoot, id);
    const taskFile = path.join(dir, 'TASK.md');
    let task = false;
    let proof = false;
    if (fs.existsSync(taskFile)) task = cleanTaskText(fs.readFileSync(taskFile, 'utf8')).changed;
    const resultsFile = path.join(dir, 'proof', 'results.json');
    if (fs.existsSync(resultsFile)) {
      try { proof = proofHasDeliverableTags(JSON.parse(fs.readFileSync(resultsFile, 'utf8'))); } catch { proof = false; }
    }
    if (task || proof) {
      const parts = [];
      if (task) parts.push('TASK.md');
      if (proof) parts.push('proof/results.json');
      out.push({ id, task, proof, label: `${id}: ${parts.join(', ')}` });
    }
  }
  return out;
}
try {
  const argv = process.argv.slice(2);
  const { opts, flags, pos } = parseArgs(argv, VALUE_FLAGS);
  const project = path.resolve(typeof opts.project === 'string' ? opts.project : process.env.JSTACK_PROJECT || pos[0] || process.cwd());
  const apply = flags.has('apply');

  const tasksRoot = path.join(project, '.jstack', 'tasks');
  if (fs.existsSync(tasksRoot)) {
    const taskIds = fs.readdirSync(tasksRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    const taskMerges = taskIds.flatMap((id) => ['PLAN.md', 'PROGRESS.md']
      .filter((name) => fs.existsSync(path.join(tasksRoot, id, name)))
      .map((name) => ({ id, name, from: path.join(tasksRoot, id, name), label: `${id}/${name}` })));
    const taskMoves = taskIds
      .filter((id) => {
        const names = fs.readdirSync(path.join(tasksRoot, id));
        return names.includes('spec.md') && !names.includes('SPEC.md');
      })
      .map((id) => ({
        id,
        from: path.join(tasksRoot, id, 'spec.md'),
        to: path.join(tasksRoot, id, 'SPEC.md'),
        label: `${id}/spec.md`,
      }));
    const taskCleanups = detectTaskCleanups(tasksRoot, taskIds);
    if (taskMerges.length || taskMoves.length || taskCleanups.length) {
      if (!apply) {
        console.log(JSON.stringify({
          ok: true, applied: false, project,
          taskMerges: taskMerges.map((m) => m.label),
          taskMoves: taskMoves.map((m) => m.label),
          taskCleanups: taskCleanups.map((c) => c.label),
          next: { command: `jstack migrate ${project} --apply`, reason: 'dry run; add --apply to clean old deliverables, fold task files and rename specs', safe: false },
        }, null, 2));
        process.exit(0);
      }
      for (const m of taskMerges) {
        const taskFile = path.join(tasksRoot, m.id, 'TASK.md');
        if (!fs.existsSync(taskFile)) throw new TaskError(`task missing TASK.md: ${m.id}`, 'task');
        let body = fs.readFileSync(m.from, 'utf8').replace(/^#\s+[^\r\n]*\r?\n?/, '').trim();
        if (!body) continue;
        const taskText = fs.readFileSync(taskFile, 'utf8');
        if (m.name === 'PLAN.md') {
          if (/^## Tasks\s*$/m.test(taskText)) body = body.replace(/^## Tasks\s*$/m, '## Plan tasks');
        } else if (!/^## Progress\s*$/m.test(taskText)) {
          body = `## Progress\n\n${body}`;
        }
        fs.appendFileSync(taskFile, `\n${body}\n`);
        fs.unlinkSync(m.from);
      }
      for (const m of taskMoves) {
        fs.renameSync(m.from, m.to);
        const taskFile = path.join(tasksRoot, m.id, 'TASK.md');
        if (!fs.existsSync(taskFile)) continue;
        fs.writeFileSync(taskFile, fs.readFileSync(taskFile, 'utf8').replace(/^Spec:[ \t]*spec\.md[ \t]*$/gmi, 'Spec: SPEC.md'));
      }
      for (const c of taskCleanups) {
        const dir = path.join(tasksRoot, c.id);
        if (c.task) {
          const taskFile = path.join(dir, 'TASK.md');
          fs.writeFileSync(taskFile, cleanTaskText(fs.readFileSync(taskFile, 'utf8')).text);
        }
        if (c.proof) {
          const resultsFile = path.join(dir, 'proof', 'results.json');
          const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
          stripProofDeliverables(results);
          fs.writeFileSync(resultsFile, `${JSON.stringify(results, null, 2)}\n`);
        }
      }
      console.log(JSON.stringify({
        ok: true, applied: true, project,
        taskMerges: taskMerges.map((m) => m.label),
        taskMoves: taskMoves.map((m) => m.label),
        taskCleanups: taskCleanups.map((c) => c.label),
        next: { command: `jstack gate ${project}`, reason: 'tasks cleaned, task files folded and specs renamed; verify the gate', safe: true },
      }, null, 2));
      process.exit(0);
    }
  }

  const specPath = findLegacySpec(project);
  const folds = [
    ['.jstack/PLAN.md', path.join(project, '.jstack', 'PLAN.md')],
    ['.jstack/PROGRESS.md', path.join(project, '.jstack', 'PROGRESS.md')],
  ].filter(([, p]) => fs.existsSync(p)).map(([label, from]) => ({ label, from }));
  const candidates = [
    ['.jstack/RESEARCH.md', path.join(project, '.jstack', 'RESEARCH.md')],
    ...(specPath ? [['SPEC.md', specPath]] : []),
    ['EVIDENCE.md', path.join(project, 'EVIDENCE.md')],
    ['proof/', path.join(project, 'proof')],
  ].filter(([, p]) => fs.existsSync(p));

  if (candidates.length === 0 && folds.length === 0) throw new TaskError('nothing to migrate: no legacy spec, evidence, proof or flat .jstack state found', 'empty');

  let base = opts.name ? normalizeId(opts.name) : null;
  const specText = specPath ? fs.readFileSync(specPath, 'utf8') : '';
  const specHeading = (specText.match(/^#\s+(.+)$/m) || [])[1] || 'main';
  if (!base) base = slugify(specHeading.replace(/^spec\b[:\s-]*/i, '').trim() || 'main');
  if (!/^\d{4}-\d{2}-\d{2}-/.test(base)) base = `${new Date().toISOString().slice(0, 10)}-${base}`;
  const id = uniqueTaskId(project, base);
  const stateDir = path.join(project, '.jstack', 'tasks', id);
  const explainerRoots = [path.join(project, 'proof'), project];
  const obviousExplainers = findObviousExplainers(project, explainerRoots);
  const explainerCandidates = findExplainerCandidates(project, explainerRoots);

  const moves = candidates.map(([label, from]) => {
    let name = path.basename(from);
    if (label === 'SPEC.md') name = 'SPEC.md';
    if (label === 'proof/') name = 'proof';
    return { label, from, to: path.join(stateDir, name) };
  });
  for (const m of moves) if (fs.existsSync(m.to)) throw new TaskError(`target exists: ${relTo(project, m.to)}`, 'exists');

  if (!apply) {
    console.log(JSON.stringify({
      ok: true, applied: false, task: id,
      moves: moves.map((m) => ({ from: relTo(project, m.from), to: relTo(project, m.to) })),
      merges: folds.map((f) => f.label),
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
  if (folds.length) {
    const taskFile = path.join(stateDir, 'TASK.md');
    if (!fs.existsSync(taskFile)) {
      fs.writeFileSync(taskFile, [
        `# TASK ${id}`, '',
        `- Id: ${id}`,
        '- Mode: main',
        '- Isolation: main',
        '- Status: active',
        '- Workdir: .',
        '- Proof: proof',
        `- Created: ${new Date().toISOString().slice(0, 10)}`, '',
        '## Intent', '', 'Migrated legacy project.', '',
      ].join('\n'));
    }
    for (const f of folds) {
      const body = fs.readFileSync(f.from, 'utf8').replace(/^#\s+[^\r\n]*\r?\n?/, '');
      fs.appendFileSync(taskFile, `\n${body.replace(/\s*$/, '')}\n`);
      fs.unlinkSync(f.from);
    }
  }
  upsertStatusRow(project, { id, mode: 'main', state: 'active', workdir: '.', next: 'read STATUS.md and continue' });
  console.log(JSON.stringify({
    ok: true, applied: true, task: id,
    moves: moves.map((m) => ({ from: relTo(project, m.from), to: relTo(project, m.to) })),
    merges: folds.map((f) => f.label),
    explainer: { promoted: promotedExplainers, candidates: explainerCandidates.map((x) => x.label) },
    next: { command: `jstack gate ${project} --task ${id}`, reason: 'migrated; verify the gate', safe: true },
  }, null, 2));
  process.exit(0);
} catch (e) {
  printError(e);
  process.exit(1);
}
