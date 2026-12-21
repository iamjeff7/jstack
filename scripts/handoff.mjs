#!/usr/bin/env node
/* Handoff brief per task. One short current-state file a fresh session resumes from. No deps.
 * Call when: the human says "jstack, handoff" and the thread has an active task or is fresh.
 * Do not call: at wrap-up of a finished task; wrap-up is separate.
 * Usage: node scripts/handoff.mjs <write|resume> <projectDir> [--task <id>]
 *   write:  create HANDOFF.md skeleton when absent, stamp TASK.md Handoff timestamp, record session id.
 *   resume: pick the active task with the newest Handoff timestamp, validate HANDOFF.md, record session id, return its content.
 * Reads/writes <project>/.jstack/tasks/<id>/HANDOFF.md plus TASK.md metadata. Closed tasks stay frozen in archive and are never resumed.
 * Output: JSON { ok, ... } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  activeTaskIds, appendSessionId, coreDir, firstPositional, parseArgs, parseTaskFile, printError,
  relTo, resolveTask, setTaskField, TaskError,
} from './lib/task.mjs';

const VALUE_FLAGS = ['project', 'task'];
const KNOWN = ['write', 'resume'];
const SECTIONS = [
  'Task', 'Goal', 'State', 'Stopping point', 'Next actions',
  'Open questions and blockers', 'Key files', 'Verify', 'Read first',
];

function esc(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function handoffPath(t) {
  return path.join(t.stateDir, 'HANDOFF.md');
}

function renderTemplate(t) {
  const src = path.join(coreDir, 'handoff-template.md');
  if (!fs.existsSync(src)) throw new TaskError('missing core template: handoff', 'template');
  return fs.readFileSync(src, 'utf8').replace(/<id>/g, t.id);
}

export function validateHandoff(text) {
  const errors = [];
  for (const section of SECTIONS) {
    const heading = new RegExp(`^##\\s+${esc(section)}\\s*$`, 'mi');
    const m = text.match(heading);
    if (!m) { errors.push(`missing section: ## ${section}`); continue; }
    const rest = text.slice(m.index + m[0].length);
    const next = rest.search(/^##\s+/m);
    const body = (next < 0 ? rest : rest.slice(0, next)).trim();
    if (!body) errors.push(`empty section: ## ${section}`);
    else if (/<!--\s*replace/i.test(body)) errors.push(`placeholder left in section: ## ${section}`);
  }
  return errors;
}

function latestArchivedHandoff(project) {
  const root = path.join(project, '.jstack', 'archive', 'tasks');
  if (!fs.existsSync(root)) return null;
  const found = [];
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const dir = path.join(root, e.name);
    const hp = path.join(dir, 'HANDOFF.md');
    const tf = path.join(dir, 'TASK.md');
    if (!fs.existsSync(hp) || !fs.existsSync(tf)) continue;
    const task = parseTaskFile(tf);
    found.push({ id: task.id || e.name, stamp: task.handoff || task.closed || '', hp });
  }
  found.sort((a, b) => String(b.stamp).localeCompare(String(a.stamp)) || b.id.localeCompare(a.id));
  return found[0] || null;
}

function latestActiveHandoff(project) {
  const found = [];
  for (const id of activeTaskIds(project)) {
    let t;
    try { t = resolveTask(project, ['--task', id]); } catch { continue; }
    const hp = handoffPath(t);
    if (!t.task.handoff || !fs.existsSync(hp)) continue;
    found.push({ id, stamp: t.task.handoff, t, hp });
  }
  found.sort((a, b) => String(b.stamp).localeCompare(String(a.stamp)) || b.id.localeCompare(a.id));
  return found[0] || null;
}

const sub = process.argv[2];
const rest = process.argv.slice(3);
if (!KNOWN.includes(sub)) {
  console.error(`usage: node scripts/handoff.mjs <${KNOWN.join('|')}> <projectDir> [--task <id>]`);
  process.exit(2);
}

try {
  const { opts, pos } = parseArgs(rest, VALUE_FLAGS);
  const project = path.resolve(
    typeof opts.project === 'string' ? opts.project
      : process.env.JSTACK_PROJECT || firstPositional(rest, VALUE_FLAGS) || pos[0] || process.cwd(),
  );
  const sessionId = process.env.OPENCODE_SESSION_ID || null;

  if (sub === 'write') {
    const t = resolveTask(project, rest);
    const hp = handoffPath(t);
    let created = false;
    if (!fs.existsSync(hp)) {
      fs.writeFileSync(hp, renderTemplate(t));
      created = true;
    }
    appendSessionId(t.taskFile, sessionId);
    const timestamp = new Date().toISOString();
    setTaskField(t.taskFile, 'Handoff', timestamp);
    const errors = validateHandoff(fs.readFileSync(hp, 'utf8'));
    console.log(JSON.stringify({
      ok: true,
      task: t.id,
      handoff: relTo(project, hp),
      path: hp,
      timestamp,
      created,
      valid: errors.length === 0,
      errors,
      next: {
        command: `jstack handoff resume ${project}`,
        reason: 'handoff saved; a fresh session resumes it',
        safe: false,
      },
    }, null, 2));
    process.exit(0);
  }

  if (sub === 'resume') {
    const explicit = typeof opts.task === 'string' ? opts.task : null;
    let t;
    if (explicit) {
      t = resolveTask(project, rest);
    } else {
      const hit = latestActiveHandoff(project);
      if (!hit) {
        const closed = latestArchivedHandoff(project);
        if (closed) throw new TaskError(`last task is closed: ${closed.id} (no active handoff to resume)`, 'closed');
        throw new TaskError(`no handoff found (run: jstack handoff write ${project} --task <id>)`, 'none');
      }
      t = hit.t;
    }
    const hp = handoffPath(t);
    if (!fs.existsSync(hp)) throw new TaskError(`handoff missing: ${relTo(project, hp)} (run: jstack handoff write ${project} --task ${t.id})`, 'handoff');
    const content = fs.readFileSync(hp, 'utf8');
    const errors = validateHandoff(content);
    if (errors.length) throw new TaskError(`handoff invalid for ${t.id}: ${errors.join('; ')}`, 'handoff');
    appendSessionId(t.taskFile, sessionId);
    const updated = parseTaskFile(t.taskFile);
    const sessions = String(updated.sessions || '').split(/[,\s]+/).filter(Boolean);
    console.log(JSON.stringify({
      ok: true,
      task: t.id,
      handoff: relTo(project, hp),
      path: hp,
      content,
      workDir: t.workDir,
      branch: t.task.branch || null,
      sessions,
      next: {
        command: `jstack gate ${project} --task ${t.id}`,
        reason: 'handoff loaded; work its Next actions, then verify with gate',
        safe: true,
      },
    }, null, 2));
    process.exit(0);
  }
} catch (e) {
  printError(e);
  process.exit(1);
}
