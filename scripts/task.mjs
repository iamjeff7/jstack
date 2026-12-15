#!/usr/bin/env node
/* Task lifecycle. One task directory per unit of work, auto-named. No deps.
 * Call when: starting, inspecting, renaming or closing a task.
 * Do not call: for gate checks, use jstack gate.
 * Usage: node scripts/task.mjs <start|list|show|env|rename|template|set|close> [projectDir] [flags]
 *   start:   --from-prompt "<ask>" [--name <slug>] [--side] [--base <ref>] [--owns <globs>]
 *   list:    no flags
 *   show:    [--task <id>]
 *   env:     [--task <id>] [--shell pwsh|bash]
 *   rename:  [--task <id>] --name <slug>
 *   template: <research|plan|progress|evidence|spec|task|decisions|status|glossary|metrics> [--task <id>] [--force]
 *   set:     [--task <id>] [--state <state>] [--next "<text>"]
 *   close:   [--task <id>] [--merge|--abandon] [--reason "<text>"] [--force]
 * Reads and writes <project>/.jstack/tasks/<id>/ plus STATUS.md, DECISIONS.md and archive.
 * Output: JSON { ok, ... } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  activeTaskIds, appendDecision, coreDir, ensureProjectState, findLegacySpec, jstackRoot, normalizeId,
  parseArgs, parseTaskFile, printError, relTo, removeStatusRow, resolveTask, setTaskField,
  slugify, TaskError, uniqueTaskId, upsertStatusRow, withLock,
} from './lib/task.mjs';
import { readDeliverables } from './lib/deliverables.mjs';

const VALUE_FLAGS = ['project', 'task', 'name', 'from-prompt', 'base', 'reason', 'shell', 'template', 'owns', 'state', 'next'];
const argv = process.argv.slice(2);
const sub = argv[0];
const rest = argv.slice(1);
const KNOWN = ['start', 'list', 'show', 'env', 'rename', 'template', 'set', 'close'];
if (!KNOWN.includes(sub)) {
  console.error(`usage: node scripts/task.mjs <${KNOWN.join('|')}> [projectDir] [flags]`);
  process.exit(2);
}

function git(cwd, args, { allowFail = false } = {}) {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    if (allowFail) return null;
    throw new TaskError(`git ${args.join(' ')} failed: ${String(e.stderr || e.message || '').trim()}`, 'git');
  }
}

function render(name, vars) {
  const src = path.join(coreDir, `${name}-template.md`);
  if (!fs.existsSync(src)) throw new TaskError(`missing core template: ${name}`, 'template');
  return fs.readFileSync(src, 'utf8').replace(/<([a-z-]+)>/g, (m, k) => (k in vars ? vars[k] : m));
}

function writeTemplate(name, dest, vars = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, render(name, vars));
}

function oneLine(s, max = 140) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function inferIsolation(text) {
  return /(?:^|[^\w])\.jstack\b|\bexplainers?\b|\bcurat(?:e|or|ion)\b|\bdocs?\b/i.test(text) ? 'state' : 'worktree';
}

function listFiles(root) {
  const out = [];
  if (!fs.existsSync(root)) return out;
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else out.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return out.sort();
}

function fileHash(p) {
  return createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 12);
}

function writeExplainersManifest(project, stateDir) {
  const shared = path.join(project, '.jstack', 'explainers');
  const files = {};
  for (const f of listFiles(shared)) files[f] = fileHash(path.join(shared, f));
  fs.writeFileSync(
    path.join(stateDir, 'explainers-manifest.json'),
    JSON.stringify({ created: new Date().toISOString(), shared: '.jstack/explainers', files }, null, 2) + '\n',
  );
}

function explainersConflicts(t) {
  const shared = path.join(t.project, '.jstack', 'explainers');
  const staged = path.join(t.stateDir, 'explainers');
  const files = listFiles(staged);
  if (files.length === 0) return { staged: [], conflicts: [] };
  const manifestPath = path.join(t.stateDir, 'explainers-manifest.json');
  let manifest = { files: {} };
  if (fs.existsSync(manifestPath)) {
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch { /* empty manifest */ }
  }
  const conflicts = [];
  for (const f of files) {
    const target = path.join(shared, f);
    if (!fs.existsSync(target)) continue;
    const base = (manifest.files || {})[f];
    const now = fileHash(target);
    if (base === undefined || base !== now) conflicts.push({ file: `.jstack/explainers/${f}`, base: base ?? null, now });
  }
  return { staged: files, conflicts };
}

function applyExplainers(t) {
  const shared = path.join(t.project, '.jstack', 'explainers');
  const staged = path.join(t.stateDir, 'explainers');
  const promoted = [];
  for (const f of listFiles(staged)) {
    const target = path.join(shared, f);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(staged, f), target);
    promoted.push(`.jstack/explainers/${f}`);
  }
  return promoted;
}

try {
  const { opts, flags, pos } = parseArgs(rest, VALUE_FLAGS);
  const project = path.resolve(
    typeof opts.project === 'string' ? opts.project
      : process.env.JSTACK_PROJECT || pos[0] || process.cwd(),
  );

  if (sub === 'start') {
    ensureProjectState(project);
    const mode = flags.has('side') ? 'side' : 'main';
    const intent = oneLine(opts['from-prompt'] || '');
    const isolation = mode === 'main'
      ? 'main'
      : flags.has('worktree') ? 'worktree'
        : flags.has('state') ? 'state'
          : inferIsolation(intent);
    const baseId = opts.name ? normalizeId(opts.name) : slugify(intent || 'task');
    const id = /^\d{4}-\d{2}-\d{2}-/.test(baseId) ? baseId : `${new Date().toISOString().slice(0, 10)}-${baseId}`;
    const out = withLock(project, () => {
      const taskId = uniqueTaskId(project, id);
      const stateDir = path.join(project, '.jstack', 'tasks', taskId);
      if (fs.existsSync(stateDir)) throw new TaskError(`task exists: ${taskId}`, 'exists');
      let workdir = '.';
      let branch = '-';
      let base = '-';
      let worktree = null;
      if (isolation === 'worktree') {
        const root = git(project, ['rev-parse', '--show-toplevel']);
        base = opts.base ? git(root, ['rev-parse', opts.base]) : git(root, ['rev-parse', 'HEAD']);
        branch = `jstack/${taskId}`;
        worktree = path.join(path.dirname(root), `${path.basename(root)}.tasks`, taskId);
        if (fs.existsSync(worktree)) throw new TaskError(`worktree exists: ${worktree}`, 'exists');
        if (git(root, ['rev-parse', '--verify', '--quiet', branch], { allowFail: true }) !== null) {
          throw new TaskError(`branch exists: ${branch}`, 'exists');
        }
        workdir = worktree;
      }
      fs.mkdirSync(stateDir, { recursive: true });
      fs.mkdirSync(path.join(stateDir, 'prototypes'), { recursive: true });
      try {
        const vars = {
          id: taskId, mode, isolation, explainer: mode === 'side' ? 'staged' : 'direct',
          branch, workdir, base, owns: opts.owns || '-',
          date: new Date().toISOString().slice(0, 10), intent: intent || 'not recorded',
        };
        writeTemplate('task', path.join(stateDir, 'TASK.md'), vars);
        writeTemplate('research', path.join(stateDir, 'RESEARCH.md'));
        writeTemplate('plan', path.join(stateDir, 'PLAN.md'));
        writeTemplate('progress', path.join(stateDir, 'PROGRESS.md'));
        writeTemplate('evidence', path.join(stateDir, 'EVIDENCE.md'));
        if (mode === 'side') writeExplainersManifest(project, stateDir);
        if (isolation === 'worktree') {
          const root = git(project, ['rev-parse', '--show-toplevel']);
          git(root, ['worktree', 'add', '-b', branch, worktree, base]);
        }
      } catch (e) {
        fs.rmSync(stateDir, { recursive: true, force: true });
        throw e;
      }
      upsertStatusRow(project, {
        id: taskId, mode, state: 'active',
        workdir: workdir === '.' ? '.' : relTo(project, workdir),
        next: 'write SPEC.md, then spec',
      });
      return {
        ok: true, task: { id: taskId, mode, isolation, stateDir: relTo(project, stateDir), workdir, branch, base },
        next: { command: `jstack spec ${project} --task ${taskId}`, reason: 'task created; lock SPEC next', safe: true },
      };
    });
    console.log(JSON.stringify(out, null, 2));
    process.exit(0);
  }

  if (sub === 'list') {
    const ids = activeTaskIds(project);
    const tasks = ids.map((id) => {
      const t = resolveTask(project, ['--task', id]);
      const mode = t.task.mode || 'main';
      return { id, mode, isolation: t.task.isolation || (mode === 'side' ? 'worktree' : 'main'), status: t.task.status || 'active', workdir: relTo(project, t.workDir), branch: t.task.branch || null, owns: t.task.owns || null };
    });
    const legacy = !fs.existsSync(path.join(project, '.jstack', 'tasks')) && !!findLegacySpec(project);
    if (legacy) tasks.push({ id: 'legacy', mode: 'main', status: 'active', workdir: '.', branch: null, owns: null });
    console.log(JSON.stringify({ ok: true, project, tasks, ambiguous: tasks.length > 1 }, null, 2));
    process.exit(0);
  }

  if (sub === 'show') {
    const t = resolveTask(project, rest);
    console.log(JSON.stringify({
      ok: true, task: t.id, legacy: t.legacy, mode: t.task.mode || 'main',
      isolation: t.task.isolation || ((t.task.mode || 'main') === 'side' ? 'worktree' : 'main'),
      explainer: t.task.explainer || null, status: t.task.status || 'active',
      workDir: t.workDir, stateDir: t.stateDir, spec: t.specPath, evidence: t.evidencePath, proof: t.proofDir,
      fields: t.task,
    }, null, 2));
    process.exit(0);
  }

  if (sub === 'env') {
    const t = resolveTask(project, rest);
    const env = { JSTACK_PROJECT: t.project, JSTACK_TASK: t.id, JSTACK_WORKDIR: t.workDir };
    const shell = opts.shell || (process.platform === 'win32' ? 'pwsh' : 'bash');
    const lines = Object.entries(env).map(([k, v]) => shell === 'pwsh'
      ? `$env:${k} = "${String(v).replace(/"/g, '`"')}"`
      : `export ${k}="${String(v).replace(/"/g, '\\"')}"`);
    console.log(JSON.stringify({ ok: true, task: t.id, shell, env, lines }, null, 2));
    process.exit(0);
  }

  if (sub === 'rename') {
    const t = resolveTask(project, rest);
    if ((t.task.mode || 'main') === 'side' || t.workDir !== t.project) throw new TaskError('rename refused: side task has a worktree; close it or rename the branch manually', 'refused');
    if (!opts.name) throw new TaskError('rename needs --name <slug>', 'args');
    const date = (t.id.match(/^(\d{4}-\d{2}-\d{2})/) || [])[1];
    let base = normalizeId(opts.name);
    if (date && !/^\d{4}-\d{2}-\d{2}-/.test(base)) base = `${date}-${base}`;
    const nextId = uniqueTaskId(project, base);
    const dest = path.join(project, '.jstack', 'tasks', nextId);
    withLock(project, () => {
      fs.renameSync(t.stateDir, dest);
      const taskFile = path.join(dest, 'TASK.md');
      const titleText = fs.readFileSync(taskFile, 'utf8').replace(/^# TASK .*$/m, `# TASK ${nextId}`);
      fs.writeFileSync(taskFile, titleText);
      setTaskField(taskFile, 'Id', nextId);
      removeStatusRow(project, t.id);
      upsertStatusRow(project, { id: nextId, mode: t.task.mode || 'main', state: t.task.status || 'active', workdir: relTo(project, t.workDir), next: t.task.next || 'continue' });
    });
    console.log(JSON.stringify({ ok: true, renamed: { from: t.id, to: nextId } }, null, 2));
    process.exit(0);
  }

  if (sub === 'template') {
    const t = resolveTask(project, rest);
    const name = opts.template || (pos.length > 1 ? pos[1] : null);
    const map = {
      research: [path.join(t.stateDir, 'RESEARCH.md'), 'research'],
      plan: [path.join(t.stateDir, 'PLAN.md'), 'plan'],
      progress: [path.join(t.stateDir, 'PROGRESS.md'), 'progress'],
      evidence: [t.evidencePath, 'evidence'],
      spec: [t.specPath, 'spec'],
      task: [t.taskFile, 'task'],
      decisions: [path.join(project, '.jstack', 'DECISIONS.md'), 'decisions'],
      status: [path.join(project, '.jstack', 'STATUS.md'), 'status'],
      glossary: [path.join(project, 'GLOSSARY.md'), 'glossary'],
      metrics: [path.join(project, 'METRICS.md'), 'metrics'],
    };
    if (!name || !map[name]) throw new TaskError(`template needs one of: ${Object.keys(map).join(', ')}`, 'args');
    const [dest, tpl] = map[name];
    if (fs.existsSync(dest) && !flags.has('force')) throw new TaskError(`exists: ${dest} (use --force to overwrite)`, 'exists');
    writeTemplate(tpl, dest, { id: t.id });
    console.log(JSON.stringify({ ok: true, wrote: dest }, null, 2));
    process.exit(0);
  }

  if (sub === 'set') {
    const t = resolveTask(project, rest);
    if (!opts.state && !opts.next) throw new TaskError('set needs --state or --next', 'args');
    if (opts.state) setTaskField(t.taskFile, 'Status', opts.state);
    if (opts.next) setTaskField(t.taskFile, 'Next', opts.next);
    upsertStatusRow(project, {
      id: t.id, mode: t.task.mode || 'main', state: opts.state || t.task.status || 'active',
      workdir: relTo(project, t.workDir), next: opts.next || t.task.next || '',
    });
    console.log(JSON.stringify({ ok: true, task: t.id, state: opts.state || t.task.status, next: opts.next || t.task.next || null }, null, 2));
    process.exit(0);
  }

  if (sub === 'close') {
    const t = resolveTask(project, rest);
    const mode = t.task.mode || 'main';
    const isolation = t.task.isolation || (mode === 'side' ? 'worktree' : 'main');
    const abandon = flags.has('abandon');
    const force = flags.has('force');
    const promote = flags.has('promote-explainer');
    const partial = flags.has('partial');
    if (partial && !opts.reason) throw new TaskError('--partial needs --reason "<why>" so DECISIONS.md records what is still open', 'args');
    const del = readDeliverables(t.taskFile);
    const openDeliverables = del.present ? del.deliverables.filter((d) => d.status !== 'DONE') : [];
    if (openDeliverables.length && !partial && !abandon) {
      throw new TaskError(`task close refused: deliverable(s) still OPEN: ${openDeliverables.map((d) => d.id).join(', ')} (finish them, or pass --partial --reason "<why>")`, 'deliverables');
    }
    const out = withLock(project, () => {
      let merged = false;
      let promotePlan = null;
      if (promote) {
        promotePlan = explainersConflicts(t);
        if (promotePlan.staged.length === 0) throw new TaskError(`no staged explainer files under ${relTo(project, path.join(t.stateDir, 'explainers'))}`, 'explainer');
        if (promotePlan.conflicts.length && !force) {
          throw new TaskError(`explainer promote blocked, shared files changed since task start: ${promotePlan.conflicts.map((c) => c.file).join(', ')} (re-run with --force to overwrite)`, 'explainer');
        }
      }
      if (isolation === 'worktree') {
        if (!fs.existsSync(t.workDir)) throw new TaskError(`workdir missing: ${t.workDir}`, 'notfound');
        const dirtyTask = git(t.workDir, ['status', '--porcelain']);
        if (dirtyTask && !force) throw new TaskError('task worktree has uncommitted changes: commit them, or pass --force to discard on close', 'dirty');
        if (!abandon) {
          if (!partial) {
            let gate = null;
            try {
              const raw = execFileSync('node', [path.join(jstackRoot, 'scripts', 'jstack.mjs'), 'gate', project, '--task', t.id], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
              gate = JSON.parse(raw);
            } catch (e) {
              let parsed = null;
              try { parsed = JSON.parse(e.stdout || ''); } catch { /* keep null */ }
              const detail = parsed && parsed.result ? JSON.stringify(parsed.result).slice(0, 800) : String(e.stdout || e.message || '').slice(0, 800);
              throw new TaskError(`gate not green, not merging: ${detail}`, 'gate');
            }
            if (!gate.ok) throw new TaskError('gate not green, not merging', 'gate');
          }
          const dirtyMain = git(project, ['status', '--porcelain']);
          if (dirtyMain && !force) throw new TaskError('main worktree has uncommitted changes: commit or stash first, or pass --force', 'dirty');
          git(project, ['merge', '--no-ff', t.task.branch, '-m', `merge jstack task ${t.id}`]);
          merged = true;
        }
        git(project, ['worktree', 'remove', ...(force ? ['--force'] : []), t.workDir]);
      }
      const promoted = promote ? applyExplainers(t) : [];
      setTaskField(t.taskFile, 'Status', 'closed');
      setTaskField(t.taskFile, 'Merge', abandon ? 'abandoned' : (merged ? 'merged' : 'n/a'));
      setTaskField(t.taskFile, 'Explainer', promote ? 'promoted' : 'dropped');
      setTaskField(t.taskFile, 'Closed', new Date().toISOString().slice(0, 10));
      const archiveRoot = path.join(project, '.jstack', 'archive', 'tasks');
      fs.mkdirSync(archiveRoot, { recursive: true });
      let dest = path.join(archiveRoot, t.id);
      if (fs.existsSync(dest)) dest = path.join(archiveRoot, `${t.id}-${Date.now()}`);
      fs.renameSync(t.stateDir, dest);
      removeStatusRow(project, t.id);
      const explainerNote = promote
        ? ` Explainer promoted: ${promoted.length} file(s)${promotePlan.conflicts.length ? ` (forced over ${promotePlan.conflicts.length} changed shared file(s))` : ''}.`
        : '';
      const partialNote = partial ? ` Partial close, open deliverables: ${openDeliverables.map((d) => d.id).join(', ') || 'none'}. Reason: ${oneLine(opts.reason)}.` : '';
      appendDecision(project, `[${t.id}] closed ${abandon ? 'abandoned' : (merged ? 'merged' : 'done')} ${new Date().toISOString().slice(0, 10)}${opts.reason ? `: ${oneLine(opts.reason)}` : ''}.${partialNote}${explainerNote} Archive: ${relTo(project, dest)}`);
      return { ok: true, closed: { id: t.id, mode, isolation, merged, abandoned: abandon, explainer: promote ? 'promoted' : 'dropped', archive: relTo(project, dest) }, next: { command: `jstack task list ${project}`, reason: 'task closed; pick or start the next task', safe: true } };
    });
    console.log(JSON.stringify(out, null, 2));
    process.exit(0);
  }
} catch (e) {
  printError(e);
  process.exit(1);
}
