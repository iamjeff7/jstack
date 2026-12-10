#!/usr/bin/env node
/* Task lint. Enforces file ownership when parallel tasks share a workdir. No deps.
 * Call when: two or more tasks are active, or gate runs (it calls this).
 * Do not call: for lane ownership inside one task, lane-lint owns that.
 * Usage: node scripts/task-lint.mjs <projectDir>
 * Reads TASK.md files under .jstack/tasks/. Writes nothing.
 * Output: JSON { ok, tasks[], errors[] } on stdout. Exit 0 clean, 1 drift.
 */
import fs from 'node:fs';
import path from 'node:path';
import { activeTaskIds, firstPositional, printError, relTo, resolveTask, TaskError } from './lib/task.mjs';

try {
  const argv = process.argv.slice(2);
  const projectArg = firstPositional(argv, ['task', 'project']);
  if (!projectArg) { console.error('usage: node task-lint.mjs <projectDir>'); process.exit(2); }
  const project = path.resolve(projectArg);
  const errors = [];
  const tasks = activeTaskIds(project).map((id) => {
    const t = resolveTask(project, ['--task', id]);
    const mode = t.task.mode || 'main';
    const isolation = t.task.isolation || (mode === 'side' ? 'worktree' : 'main');
    const owns = String(t.task.owns || '').split(/[,\s]+/).filter((p) => p && p !== '-');
    if (isolation === 'worktree' && !fs.existsSync(t.workDir)) errors.push(`task ${id}: workdir missing: ${t.workDir}`);
    return { id, mode, isolation, workDir: path.resolve(t.workDir), owns };
  });

  // State-isolated tasks write only inside their own task dir; promotion at close guards shared files.
  const owned = tasks.filter((t) => t.isolation !== 'state');
  const byWork = new Map();
  for (const t of owned) {
    const k = t.workDir.toLowerCase();
    if (!byWork.has(k)) byWork.set(k, []);
    byWork.get(k).push(t);
  }
  for (const group of byWork.values()) {
    if (group.length < 2) continue;
    for (const t of group) if (t.owns.length === 0) errors.push(`task ${t.id}: shares workdir with ${group.filter((o) => o.id !== t.id).map((o) => o.id).join(', ')} but declares no Owns: paths in TASK.md`);
    const norm = (p) => p.replace(/\\/g, '/').replace(/\/\*+$/, '').replace(/\/+$/, '') + '/';
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        for (const a of group[i].owns) for (const b of group[j].owns) {
          const na = norm(a); const nb = norm(b);
          if (na.startsWith(nb) || nb.startsWith(na)) errors.push(`owns overlap: ${group[i].id} ${a} clashes with ${group[j].id} ${b} (same workdir ${relTo(project, group[i].workDir) || '.'})`);
        }
      }
    }
  }
  const branches = new Map();
  for (const t of tasks) {
    const raw = resolveTask(project, ['--task', t.id]).task.branch;
    if (!raw || raw === '-') continue;
    if (branches.has(raw)) errors.push(`branch reused: ${raw} by ${branches.get(raw)} and ${t.id}`);
    else branches.set(raw, t.id);
  }
  console.log(JSON.stringify({ ok: errors.length === 0, tasks: tasks.map((t) => ({ id: t.id, mode: t.mode, isolation: t.isolation, workdir: relTo(project, t.workDir) || '.', owns: t.owns })), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
} catch (e) {
  if (e instanceof TaskError) { printError(e); process.exit(1); }
  throw e;
}
