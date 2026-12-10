/* Shared explainer promotion for migrate and `jstack explainer promote`. No deps.
 * Obvious names contain "explainer"; other human-facing HTML is only a candidate.
 */
import fs from 'node:fs';
import path from 'node:path';
import { appendDecision, ensureProjectState, relTo, TaskError } from './task.mjs';

const rel = (project, p) => path.relative(project, p).split(path.sep).join('/');
const obvious = (name) => /explainer/i.test(name);
const html = (name) => /\.(?:html|htm)$/i.test(name);

function scan(project, roots, match) {
  const out = [];
  const seen = new Set();
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const e of fs.readdirSync(root, { withFileTypes: true })) {
      if (!match(e.name)) continue;
      const from = path.join(root, e.name);
      if (seen.has(from)) continue;
      seen.add(from);
      out.push({ from, to: path.join(project, '.jstack', 'explainers', e.name), label: rel(project, from) });
    }
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

export function findObvious(project, roots) {
  return scan(project, roots, obvious);
}

export function findCandidates(project, roots) {
  return scan(project, roots, (n) => html(n) && !obvious(n));
}

export function explicitItems(project, paths) {
  return paths.map((p) => {
    const from = path.resolve(project, p);
    if (!fs.existsSync(from)) throw new TaskError(`explainer path missing: ${p}`, 'explainer');
    return { from, to: path.join(project, '.jstack', 'explainers', path.basename(from)), label: rel(project, from) };
  });
}

export function dedupeItems(items) {
  const seen = new Set();
  return items.filter((it) => {
    if (seen.has(it.from)) return false;
    seen.add(it.from);
    return true;
  });
}

export function promote(project, items, force = false) {
  ensureProjectState(project);
  const promoted = [];
  for (const it of items) {
    if (!fs.existsSync(it.from)) throw new TaskError(`explainer path missing: ${it.label}`, 'explainer');
    if (fs.existsSync(it.to)) {
      if (!force) throw new TaskError(`target exists: ${relTo(project, it.to)} (use --force to overwrite)`, 'explainer');
      fs.rmSync(it.to, { recursive: true, force: true });
    }
    fs.mkdirSync(path.dirname(it.to), { recursive: true });
    fs.renameSync(it.from, it.to);
    promoted.push(rel(project, it.to));
  }
  if (promoted.length) appendDecision(project, `Explainer promoted: ${promoted.join(', ')}.`);
  return promoted;
}
