/* Shared task-state resolver for jstack scripts. No deps.
 * One task lives at <project>/.jstack/tasks/<id>/ with its own spec, research, task,
 * evidence, proof, optional handoff and prototypes/<component>/DESIGN.md. DECISIONS.md
 * and STATUS.md stay project-level.
 * Legacy layout (root SPEC.md or spec.md, EVIDENCE.md, proof/, flat .jstack state) resolves as task `legacy`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const jstackRoot = path.resolve(here, '..', '..');
export const coreDir = path.join(jstackRoot, 'core');

export class TaskError extends Error {
  constructor(message, code = 'task') {
    super(message);
    this.name = 'TaskError';
    this.code = code;
  }
}

/* Minimal option scanner: --key value, --key=value, bare flags. */
export function opt(argv, key) {
  const prefix = `--${key}`;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === prefix) {
      const n = argv[i + 1];
      return n && !n.startsWith('--') ? n : true;
    }
    if (a.startsWith(prefix + '=')) return a.slice(prefix.length + 1);
  }
  return null;
}

/* First positional argument, skipping values that belong to known flags. */
export function firstPositional(argv, valueFlags = []) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = eq >= 0 ? a.slice(2, eq) : a.slice(2);
      if (eq < 0 && valueFlags.includes(k)) i++;
      continue;
    }
    return a;
  }
  return null;
}

export function parseArgs(argv, valueFlags = []) {
  const opts = {};
  const flags = new Set();
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { pos.push(...argv.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = eq >= 0 ? a.slice(2, eq) : a.slice(2);
      if (eq >= 0) opts[k] = a.slice(eq + 1);
      else if (valueFlags.includes(k)) {
        if (i + 1 >= argv.length) throw new TaskError(`--${k} needs a value`, 'args');
        opts[k] = argv[++i];
      } else flags.add(k);
    } else pos.push(a);
  }
  return { opts, flags, pos };
}

export function relTo(project, p) {
  const r = path.relative(project, p);
  return (r || '.').split(path.sep).join('/');
}

/* Usage lines from a script's leading block comment. */
export function headerUsage(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const start = lines.findIndex((l) => /^\s*\*\s*Usage:/.test(l));
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^\s*\*\//.test(l));
  return lines.slice(start, end < 0 ? undefined : end).map((l) => l.replace(/^\s*\* ?/, '')).join('\n');
}

export function parseTaskFile(file) {
  const out = {};
  const text = fs.readFileSync(file, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    if (/^##\s/.test(line)) break;
    const m = line.match(/^\s*-\s*([A-Za-z][A-Za-z0-9 _-]*):\s*(.*)$/);
    if (m) out[m[1].trim().toLowerCase().replace(/\s+/g, '-')] = m[2].trim();
  }
  out.title = (text.match(/^#\s+(.+)$/m) || [])[1] || '';
  return out;
}

export function setTaskField(file, key, value) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const re = new RegExp(`^(\\s*-\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*).*$`, 'i');
  const firstH2 = lines.findIndex((l) => /^##\s/.test(l));
  const metaEnd = firstH2 < 0 ? lines.length : firstH2;
  const at = lines.findIndex((l, i) => i < metaEnd && re.test(l));
  if (at >= 0) lines[at] = lines[at].replace(re, `$1${value}`);
  else {
    let insert = metaEnd;
    while (insert > 0 && lines[insert - 1].trim() === '') insert--;
    lines.splice(insert, 0, `- ${key}: ${value}`);
  }
  fs.writeFileSync(file, lines.join('\n'));
}

/* Record the agent session id in TASK.md metadata so wrap-up can gather the
 * chat history across every session of the task. */
export function appendSessionId(file, sessionId = process.env.OPENCODE_SESSION_ID) {
  if (!file || !fs.existsSync(file)) return [];
  const sid = String(sessionId || '').trim();
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const firstH2 = lines.findIndex((l) => /^##\s/.test(l));
  const metaEnd = firstH2 < 0 ? lines.length : firstH2;
  const sessionsRe = /^\s*-\s*Sessions:\s*(.*)$/i;
  const at = lines.findIndex((l, i) => i < metaEnd && sessionsRe.test(l));
  const ids = at >= 0
    ? lines[at].replace(sessionsRe, '$1').split(/[,\s]+/).filter((x) => x && x !== '-')
    : [];
  if (at >= 0) {
    const updated = lines[at].replace(sessionsRe, '$1').trim();
    const current = updated.split(/[,\s]+/).filter((x) => x && x !== '-');
    if (updated === '-' || updated === '') ids.length = 0;
    for (const x of current) if (!ids.includes(x)) ids.push(x);
  }
  if (sid && !ids.includes(sid)) {
    ids.push(sid);
    const line = `- Sessions: ${ids.join(', ')}`;
    if (at >= 0) lines[at] = line;
    else {
      let insert = metaEnd;
      while (insert > 0 && lines[insert - 1].trim() === '') insert--;
      lines.splice(insert, 0, line);
    }
    fs.writeFileSync(file, lines.join('\n'));
  }
  return ids;
}

export function activeTaskIds(project) {
  const root = path.join(project, '.jstack', 'tasks');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((id) => {
      const tf = path.join(root, id, 'TASK.md');
      if (!fs.existsSync(tf)) return true;
      return !/^(closed|archived|abandoned)$/i.test(parseTaskFile(tf).status || '');
    })
    .sort();
}

function archivedTaskIds(project) {
  const root = path.join(project, '.jstack', 'archive', 'tasks');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
}

/* Legacy flat projects keep the spec at the repo root. Canonical name is SPEC.md;
 * spec.md is still accepted so old projects resolve until `jstack migrate` renames it. */
export function findLegacySpec(project) {
  for (const name of ['SPEC.md', 'spec.md']) {
    const p = path.join(project, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function resolveTask(projectDir, argv = [], env = process.env) {
  const explicitProject = opt(argv, 'project');
  const project = path.resolve(typeof explicitProject === 'string' ? explicitProject : env.JSTACK_PROJECT || projectDir || process.cwd());
  const tasksRoot = path.join(project, '.jstack', 'tasks');
  const legacySpec = findLegacySpec(project);
  const hasTasks = fs.existsSync(tasksRoot);
  const active = activeTaskIds(project);
  let id = opt(argv, 'task') || env.JSTACK_TASK;
  if (id === true) throw new TaskError('--task needs a value', 'args');
  let legacy = false;
  if (!id) {
    if (active.length === 1) id = active[0];
    else if (active.length > 1) throw new TaskError(`multiple active tasks: ${active.join(', ')} (pass --task <id>)`, 'ambiguous');
    else if (!hasTasks && legacySpec) { id = 'legacy'; legacy = true; }
    else throw new TaskError('no active task (run: jstack task start)', 'none');
  }
  if (id === 'legacy' && !hasTasks) legacy = true;
  const stateDir = legacy ? path.join(project, '.jstack') : path.join(tasksRoot, id);
  if (!legacy && !fs.existsSync(stateDir)) throw new TaskError(`task not found: ${id}`, 'notfound');
  const taskFile = path.join(stateDir, 'TASK.md');
  const task = fs.existsSync(taskFile) ? parseTaskFile(taskFile) : {};
  const workDir = task.workdir ? path.resolve(project, task.workdir) : project;
  let specPath;
  if (legacy) specPath = legacySpec;
  else {
    const specs = fs.readdirSync(stateDir).filter((f) => /^spec.*\.md$/i.test(f)).sort();
    const preferred = specs.find((f) => f === 'SPEC.md') || specs.find((f) => f.toLowerCase() === 'spec.md') || specs[0];
    const extras = specs.filter((f) => f !== preferred && f.toLowerCase() !== preferred.toLowerCase());
    if (extras.length) throw new TaskError(`multiple spec files in ${relTo(project, stateDir)}: ${specs.join(', ')} (keep one)`, 'multispec');
    specPath = specs.length ? path.join(stateDir, preferred) : path.join(stateDir, 'SPEC.md');
  }
  const proofRel = task.proof && task.proof !== '-' ? task.proof : 'proof';
  return {
    project,
    id,
    legacy,
    stateDir,
    workDir,
    task,
    taskFile,
    specPath,
    researchPath: path.join(stateDir, 'RESEARCH.md'),
    planPath: taskFile,
    progressPath: taskFile,
    evidencePath: legacy ? path.join(project, 'EVIDENCE.md') : path.join(stateDir, 'EVIDENCE.md'),
    proofDir: legacy ? path.join(project, 'proof') : path.resolve(stateDir, proofRel),
    decisionsPath: path.join(project, '.jstack', 'DECISIONS.md'),
    statusPath: path.join(project, '.jstack', 'STATUS.md'),
  };
}

export function resolveTaskOrExit(projectDir, argv = []) {
  try {
    return resolveTask(projectDir, argv);
  } catch (e) {
    const code = e instanceof TaskError ? e.code : 'task';
    const hint = code === 'ambiguous' ? 'jstack task list' : 'jstack task start';
    console.log(JSON.stringify({ ok: false, errors: [e.message], next: hint }, null, 2));
    process.exit(1);
  }
}

const STOP = new Set(`a an the to for of in on at with and or after before when while from by as is are was were be been being do does did i you we they he she it this that these those my our your please can could should would want needs need make made get got there here about into over under`.split(/\s+/));

export function slugify(text, { date = new Date().toISOString().slice(0, 10), maxWords = 5 } = {}) {
  const words = String(text || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[`*_#>\[\](){}]/g, ' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .filter((w) => !STOP.has(w))
    .slice(0, maxWords);
  let base = words.join('-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  if (!base) base = createHash('sha256').update(String(text || 'task')).digest('hex').slice(0, 4);
  return `${date}-${base}`;
}

export function normalizeId(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

export function uniqueTaskId(project, base) {
  const used = new Set([...activeTaskIds(project), ...archivedTaskIds(project)]);
  if (!used.has(base)) return base;
  for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
}

export function copyTemplate(name, dest) {
  const src = path.join(coreDir, `${name}-template.md`);
  if (!fs.existsSync(src)) throw new TaskError(`missing core template: ${name}`, 'template');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

export function ensureProjectState(project) {
  fs.mkdirSync(path.join(project, '.jstack'), { recursive: true });
  fs.mkdirSync(path.join(project, '.jstack', 'explainers'), { recursive: true });
  for (const [name, file] of [['decisions', 'DECISIONS.md'], ['status', 'STATUS.md']]) {
    const dest = path.join(project, '.jstack', file);
    if (!fs.existsSync(dest)) copyTemplate(name, dest);
  }
}

export function upsertStatusRow(project, row) {
  const file = path.join(project, '.jstack', 'STATUS.md');
  if (!fs.existsSync(file)) ensureProjectState(project);
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const line = `| ${row.id} | ${row.mode || 'main'} | ${row.state || 'active'} | ${(row.workdir || '.').replace(/\|/g, '\\|')} | ${(row.next || '').replace(/\|/g, '\\|')} |`;
  const hi = lines.findIndex((l) => /^## Active tasks\s*$/.test(l));
  if (hi < 0) {
    lines.push('', '## Active tasks', '', '| Task | Mode | State | Workdir | Next |', '| --- | --- | --- | --- | --- |', line);
  } else {
    let hdr = lines.findIndex((l, i) => i > hi && /^\|\s*Task\s*\|/.test(l));
    if (hdr < 0) {
      lines.splice(hi + 1, 0, '', '| Task | Mode | State | Workdir | Next |', '| --- | --- | --- | --- | --- |');
      hdr = hi + 3;
    }
    const rows = [];
    for (let i = hdr + 2; i < lines.length && lines[i].trim().startsWith('|'); i++) rows.push(i);
    const same = rows.find((i) => (lines[i].split('|')[1] || '').trim() === row.id);
    const placeholder = rows.find((i) => (lines[i].split('|')[1] || '').trim() === 'none');
    if (same !== undefined) lines[same] = line;
    else if (placeholder !== undefined) lines[placeholder] = line;
    else lines.splice(rows.length ? rows[rows.length - 1] + 1 : hdr + 2, 0, line);
  }
  fs.writeFileSync(file, lines.join('\n'));
}

export function removeStatusRow(project, id) {
  const file = path.join(project, '.jstack', 'STATUS.md');
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const kept = lines.filter((l) => !(l.trim().startsWith('|') && (l.split('|')[1] || '').trim() === id));
  fs.writeFileSync(file, kept.join('\n'));
}

export function appendDecision(project, entry) {
  const file = path.join(project, '.jstack', 'DECISIONS.md');
  if (!fs.existsSync(file)) ensureProjectState(project);
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const hi = lines.findIndex((l) => /^## Decisions\s*$/.test(l));
  const line = `- ${entry}`;
  if (hi < 0) lines.push('', '## Decisions', '', line);
  else {
    let end = lines.findIndex((l, i) => i > hi && /^## /.test(l));
    if (end < 0) end = lines.length;
    while (end > hi + 1 && lines[end - 1].trim() === '') end--;
    lines.splice(end, 0, line);
  }
  fs.writeFileSync(file, lines.join('\n'));
}

export function withLock(project, fn) {
  const file = path.join(project, '.jstack', 'tasks.lock');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let acquired = false;
  for (let attempt = 0; attempt < 2 && !acquired; attempt++) {
    try {
      const fd = fs.openSync(file, 'wx');
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }));
      fs.closeSync(fd);
      acquired = true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let stale = false;
      try {
        const info = JSON.parse(fs.readFileSync(file, 'utf8'));
        stale = Date.now() - info.at > 600000;
        if (!stale) {
          try { process.kill(info.pid, 0); } catch { stale = true; }
        }
      } catch { stale = true; }
      if (!stale) throw new TaskError(`task lock held: ${file} (another task command running; remove if stale)`, 'locked');
      fs.rmSync(file, { force: true });
    }
  }
  if (!acquired) throw new TaskError('could not acquire task lock', 'locked');
  try { return fn(); } finally { fs.rmSync(file, { force: true }); }
}

export function resolveCitePath(project, workDir, frameworkRoot, f) {
  // Documented shorthand: ".../path" resolves from the project root.
  const rootPrefix = /^(?:\.\.\.|…)[\\/]/.test(f);
  const rel = rootPrefix ? f.replace(/^(?:\.\.\.|…)[\\/]/, '') : f;
  for (const base of [...new Set(rootPrefix ? [project] : [workDir, project])]) {
    if (!fs.existsSync(base)) continue;
    const cand = path.join(base, rel);
    if (!fs.existsSync(cand)) continue;
    const real = fs.realpathSync(cand);
    const baseReal = fs.realpathSync(base);
    if (real === baseReal || real.startsWith(baseReal + path.sep)) return real;
    return null;
  }
  const inRoot = path.join(frameworkRoot, rel);
  if (!fs.existsSync(inRoot)) return null;
  const inRootRel = path.relative(frameworkRoot, fs.realpathSync(inRoot));
  if (/^(core|scripts|playbooks|design|builders|stacks|metrics|guides|references)[\\/]/.test(inRootRel)) return inRoot;
  return null;
}

export function printError(e, extra = {}) {
  const errors = e instanceof TaskError ? [e.message] : [String((e && e.message) || e)];
  console.log(JSON.stringify({ ok: false, errors, ...extra }, null, 2));
}
