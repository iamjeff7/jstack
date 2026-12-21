#!/usr/bin/env node
/* Proactive next-command suggestions. No deps.
 * Call when: any jstack command finishes, or a session needs the one next action.
 * Do not call: for gate logic itself, this only reads state.
 * Usage: node scripts/next-step.mjs [projectDir] [--run]
 * Reads task state, spec, research approval line, proof results. Writes nothing (--run only runs read-only commands).
 * Output: JSON { ok, suggestion } or { ok, suggestions[] } on stdout.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { jstackRoot, resolveTask, TaskError } from './lib/task.mjs';

const SAFE = new Set(['gate', 'spec', 'proof', 'mine', 'lane', 'tasklint', 'help']);
const READ_ONLY_TASK = new Set(['list', 'show', 'env']);

export function q(s) {
  s = String(s);
  return /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
}

export function projectFrom(argv = [], cwd = process.cwd()) {
  const i = argv.indexOf('--project');
  if (i >= 0 && argv[i + 1]) return path.resolve(argv[i + 1]);
  if (process.env.JSTACK_PROJECT) return path.resolve(process.env.JSTACK_PROJECT);
  const valueFlags = ['task', 'project', 'eval', 'n', 'loops', 'until', 'finding', 'name', 'from-prompt', 'base', 'reason', 'shell', 'template', 'owns', 'state', 'next', 'contract', 'src', 'out', 'list-json', 'write', 'host'];
  for (let j = 0; j < argv.length; j++) {
    const a = argv[j];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = eq >= 0 ? a.slice(2, eq) : a.slice(2);
      if (eq < 0 && valueFlags.includes(k)) j++;
      continue;
    }
    if (fs.existsSync(a) && fs.statSync(a).isDirectory()) return path.resolve(a);
  }
  return path.resolve(cwd);
}

function suggest(argv, reason, safe = false) {
  return { argv, command: `jstack ${argv.map(q).join(' ')}`, reason, safe };
}

function taskArgv(project, id, sub, extra = []) {
  return ['task', sub, project, '--task', id, ...extra];
}

function prototypeHint(t) {
  const root = path.join(t.stateDir, 'prototypes');
  if (!fs.existsSync(root)) return null;
  const components = fs.readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  for (const component of components) {
    const generations = fs.readdirSync(path.join(root, component), { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^\d+$/.test(e.name));
    if (generations.length) {
      return suggest(
        ['prototype', 'select', t.project, '--task', t.id, '--prototype', component],
        `prototype ${component} has ${generations.length} generation(s); lock descriptors before the next round`,
        true,
      );
    }
  }
  return null;
}

export function suggestNext({ project, argv = [], command = null, result = null } = {}) {
  project = path.resolve(project || projectFrom(argv));
  if (['docs', 'models', 'contract', 'help'].includes(command)) return null;
  const sub = argv[0] || null;

  // Successful lifecycle commands change the task set; answer from the result, not a re-resolve.
  if (command === 'task' && sub === 'start' && result && result.ok && result.task && result.task.id) {
    return suggest(['spec', project, '--task', result.task.id], 'task created; lock SPEC next', true);
  }
  if (command === 'task' && sub === 'close' && result && result.ok) {
    return suggest(['task', 'list', project], 'task closed; pick or start the next one', true);
  }
  if (command === 'handoff') {
    if (sub === 'write' && result && result.ok) {
      return suggest(['handoff', 'resume', project], 'handoff saved; a fresh session resumes it', false);
    }
    if (sub === 'resume' && result && result.ok && result.task) {
      return suggest(['gate', project, '--task', result.task], 'handoff loaded; work its Next actions, then verify with gate', true);
    }
    return suggest(['task', 'list', project], 'handoff did not complete; list active tasks', true);
  }

  let t = null;
  let resolveErr = null;
  try { t = resolveTask(project, argv); } catch (e) { resolveErr = e; }

  if (resolveErr && resolveErr.code === 'ambiguous') {
    return suggest(['task', 'list', project], 'multiple tasks active; pick one with --task', true);
  }
  if (!t) {
    // No task state yet. Start one; the name is derived, never asked.
    return suggest(['task', 'start', project, '--from-prompt', '<your ask>'], 'no task state yet; start one (name is derived from the ask)', false);
  }

  const id = t.id;
  const exists = (p) => fs.existsSync(p);

  if (command === 'gate' || command === 'spec') {
    if (result && result.ok) {
      return command === 'spec'
        ? suggest(['gate', project, '--task', id], 'SPEC green; keep building, then run the full gate', true)
        : suggest(taskArgv(project, id, 'close', ['--merge']), 'gate green; close the task or keep going');
    }
    if (result && Array.isArray(result.errors) && result.errors.length) {
      if (result.errors.some((e) => /RESEARCH\.md/.test(e)) && !exists(t.researchPath)) {
        return suggest(taskArgv(project, id, 'template', ['--template', 'research']), 'RESEARCH.md missing; create it from the template');
      }
      if (result.errors.some((e) => /SPEC\.md/i.test(e)) && !exists(t.specPath)) {
        return suggest(taskArgv(project, id, 'template', ['--template', 'spec']), 'SPEC.md missing; create it, fill it, then spec');
      }
      return suggest(['mine', project, '--task', id], 'gate red; mine the failure for the next fix', true);
    }
    return suggest(['spec', project, '--task', id], 'check SPEC state first', true);
  }

  if (command === 'proof') {
    if (result && result.ok) return suggest(['gate', project, '--task', id], 'proof clean; run the full gate', true);
    return suggest(['mine', project, '--task', id], 'proof red; mine the failure', true);
  }

  if (command === 'mine') {
    const n = result && Array.isArray(result.findings) ? result.findings.length : 0;
    return n
      ? suggest(['curate', project, '--task', id, '--finding', '<finding json>', '--apply'], `${n} finding(s); archive the smallest delta after review`)
      : suggest(['gate', project, '--task', id], 'no findings; re-run the gate', true);
  }

  if (command === 'task') {
    if (sub === 'start') {
      if (result && result.ok) return suggest(['spec', project, '--task', id], 'task created; lock SPEC next', true);
      return suggest(['task', 'list', project], 'start failed; list tasks and retry', true);
    }
    if (sub === 'close') {
      if (result && result.ok) return suggest(['task', 'list', project], 'task closed; pick or start the next one', true);
      return suggest(['task', 'show', project, '--task', id], 'close failed; read the task state, fix the error, retry', true);
    }
    if (sub === 'template') return suggest(['spec', project, '--task', id], 'template written; fill it, then spec', true);
    if (sub === 'list' || sub === 'show' || sub === 'env') {
      return suggest(['gate', project, '--task', id], 'run the gate for this task', true);
    }
  }

  if (command === 'migrate') {
    if (result && result.applied === false) {
      return suggest(['migrate', project, '--name', result.task, '--apply'], 'dry run only; add --apply to move the files', false);
    }
    return suggest(['gate', project, '--task', id], 'migrated; verify the gate', true);
  }

  // State-based default, no command history.
  const missing = [
    ['task', t.taskFile], ['status', t.statusPath], ['decisions', t.decisionsPath],
    ['research', t.researchPath], ['evidence', t.evidencePath],
  ].filter(([, p]) => !exists(p));
  if (missing.length) {
    const name = missing[0][0];
    return suggest(taskArgv(project, id, 'template', ['--template', name]), `task state incomplete (${missing.map((m) => m[0]).join(', ')}); create ${name}`);
  }
  if (!exists(t.specPath)) {
    return suggest(taskArgv(project, id, 'template', ['--template', 'spec']), 'no spec; create one, then spec');
  }
  const research = fs.readFileSync(t.researchPath, 'utf8');
  if (!/^Approved:\s*yes(-eval)?\s*$/m.test(research)) {
    return suggest(['spec', project, '--task', id], 'research not approved; list paths, get human yes, write Approval, then spec', true);
  }
  if (!exists(path.join(t.proofDir, 'results.json'))) {
    const proto = prototypeHint(t);
    if (proto) return proto;
    return suggest(['proof', project, '--task', id], 'no proof results yet; run the proof script, then lint it', false);
  }
  return suggest(['gate', project, '--task', id], 'run the full gate', true);
}

export function homeSuggestions(project) {
  const out = [suggestNext({ project })];
  const add = (argv, reason, safe = true) => {
    if (out.length >= 5) return;
    if (out.some((s) => s.argv.join(' ') === argv.join(' '))) return;
    out.push(suggest(argv, reason, safe));
  };
  let t = null;
  try { t = resolveTask(project, []); } catch { /* ambiguous or none */ }
  if (t) {
    add(['gate', project, '--task', t.id], 'full gate for this task', true);
    const proto = prototypeHint(t);
    if (proto) add(proto.argv, proto.reason, proto.safe);
    add(['task', 'show', project, '--task', t.id], 'task state and paths', true);
    add(['task', 'close', project, '--task', t.id, ...((t.task.mode || 'main') === 'side' ? ['--promote-explainer'] : [])], 'close the task', false);
  } else {
    add(['task', 'list', project], 'active tasks', true);
    add(['task', 'start', project, '--from-prompt', '<your ask>'], 'start a new auto-named task', false);
  }
  add(['help'], 'all commands', true);
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('usage: node scripts/next-step.mjs [projectDir] [--run]\n  --run executes the suggestion only when it is read-only');
    process.exit(0);
  }
  const project = projectFrom(argv);
  const run = argv.includes('--run');
  const s = suggestNext({ project });
  if (run && s.safe) {
    const jstack = path.join(jstackRoot, 'scripts', 'jstack.mjs');
    try {
      execFileSync('node', [jstack, ...s.argv], { stdio: 'inherit' });
      process.exit(0);
    } catch (e) {
      process.exit(e.status || 1);
    }
  }
  console.log(JSON.stringify({ ok: true, project, suggestion: s, ran: false }, null, 2));
  process.exit(0);
}
