/* Deliverable and sub-task state shared by gate, task, subtask, proof-lint.
 * A deliverable is an acceptance unit (D1, D2a). A sub-task is one bounded work
 * cycle toward exactly one deliverable, id <deliverable>.<n> (D2c.1).
 * State lives inside the same TASK.md, never in a second task.
 *
 * TASK.md shape:
 *   ## Deliverables
 *
 *   ### D1: one-line outcome
 *   Status: OPEN
 *   Spec: spec.md#problem
 *
 *   #### D1.1: one-line outcome
 *   Status: OPEN
 *   Spec: spec.md#problem
 *
 * A task without the section keeps today's behavior: one implicit deliverable.
 */
import fs from 'node:fs';

const DELIVERABLE_HEADING = /^###\s+(D\d+[A-Za-z]?)\s*:\s*(.*)$/;
const SUBTASK_HEADING = /^####\s+(D\d+[A-Za-z]?\.\d+)\s*:\s*(.*)$/;
const STATUS_LINE = /^\s*Status:\s*(\S+)\s*$/i;
const SPEC_LINE = /^\s*Spec:\s*(.*)$/i;

export function parseDeliverables(text) {
  const lines = String(text || '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Deliverables\s*$/.test(l));
  if (start < 0) return { present: false, implicit: true, deliverables: [] };
  let end = lines.findIndex((l, i) => i > start && /^##\s+/.test(l));
  if (end < 0) end = lines.length;
  const deliverables = [];
  let cur = null;
  let sub = null;
  for (const line of lines.slice(start + 1, end)) {
    let m = line.match(DELIVERABLE_HEADING);
    if (m) {
      cur = { id: m[1].toUpperCase(), outcome: m[2].trim(), status: 'OPEN', spec: null, subtasks: [] };
      deliverables.push(cur);
      sub = null;
      continue;
    }
    m = line.match(SUBTASK_HEADING);
    if (m) {
      if (!cur) continue;
      sub = { id: m[1].toUpperCase(), outcome: m[2].trim(), status: 'OPEN', spec: null, deliverable: cur.id };
      cur.subtasks.push(sub);
      continue;
    }
    m = line.match(STATUS_LINE);
    if (m) {
      const status = m[1].toUpperCase();
      if (sub) sub.status = status;
      else if (cur) cur.status = status;
      continue;
    }
    m = line.match(SPEC_LINE);
    if (m) {
      if (sub) sub.spec = m[1].trim();
      else if (cur) cur.spec = m[1].trim();
    }
  }
  return { present: true, implicit: false, deliverables };
}

export function readDeliverables(taskFile) {
  if (!fs.existsSync(taskFile)) return { present: false, implicit: true, deliverables: [] };
  return parseDeliverables(fs.readFileSync(taskFile, 'utf8'));
}

export function findDeliverable(parsed, id) {
  const want = String(id || '').toUpperCase();
  return parsed.deliverables.find((d) => d.id === want) || null;
}

export function findSubtask(parsed, id) {
  const want = String(id || '').toUpperCase();
  for (const d of parsed.deliverables) {
    const s = d.subtasks.find((x) => x.id === want);
    if (s) return { deliverable: d, subtask: s };
  }
  return null;
}

export function knownIds(parsed) {
  const ids = new Set();
  for (const d of parsed.deliverables) {
    ids.add(d.id);
    for (const s of d.subtasks) ids.add(s.id);
  }
  if (!parsed.present) ids.add('D1');
  return ids;
}

export function nextSubtaskId(parsed, deliverableId) {
  const d = findDeliverable(parsed, deliverableId);
  if (!d) return null;
  let max = 0;
  for (const s of d.subtasks) {
    const m = s.id.match(/\.(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${d.id}.${max + 1}`;
}

export function validateDeliverables(parsed) {
  const errors = [];
  const seen = new Set();
  for (const d of parsed.deliverables) {
    if (seen.has(d.id)) errors.push(`duplicate deliverable id: ${d.id}`);
    seen.add(d.id);
    if (!['OPEN', 'DONE'].includes(d.status)) errors.push(`deliverable ${d.id}: status must be OPEN or DONE, got ${d.status}`);
    for (const s of d.subtasks) {
      if (seen.has(s.id)) errors.push(`duplicate sub-task id: ${s.id}`);
      seen.add(s.id);
      if (!s.id.startsWith(d.id + '.')) errors.push(`sub-task ${s.id} does not belong to deliverable ${d.id} (want ${d.id}.<n>)`);
      if (!['OPEN', 'DONE'].includes(s.status)) errors.push(`sub-task ${s.id}: status must be OPEN or DONE, got ${s.status}`);
    }
    if (d.status === 'DONE') {
      const open = d.subtasks.filter((s) => s.status !== 'DONE');
      if (open.length) errors.push(`deliverable ${d.id} is DONE but sub-tasks are open: ${open.map((s) => s.id).join(', ')}`);
    }
  }
  return errors;
}

/* Count proof entries per deliverable. Shots and journeys both accept deliverable: <ID>. */
export function collectProofDeliverables(results) {
  const out = {};
  const bump = (id, kind) => {
    const key = String(id).toUpperCase();
    out[key] = out[key] || { shots: 0, journeys: 0 };
    out[key][kind]++;
  };
  const each = (value, kind) => {
    const arr = Array.isArray(value)
      ? value
      : value && typeof value === 'object' ? Object.entries(value).map(([file, meta]) => ({ file, ...(meta || {}) })) : [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const v = item.deliverable ?? item.deliverables;
      if (Array.isArray(v)) v.forEach((id) => bump(id, kind));
      else if (v) bump(v, kind);
    }
  };
  each(results.shots, 'shots');
  each(results.journeys, 'journeys');
  return out;
}

export function summary(parsed) {
  return parsed.deliverables.map((d) => ({
    id: d.id,
    status: d.status,
    outcome: d.outcome,
    spec: d.spec,
    subtasks: d.subtasks.map((s) => ({ id: s.id, status: s.status, outcome: s.outcome, spec: s.spec })),
  }));
}

/* Same lines with HTML comments blanked, so headings inside <!-- --> never count. */
function visibleLines(lines) {
  let inComment = false;
  return lines.map((line) => {
    let out = '';
    let i = 0;
    while (i < line.length) {
      if (!inComment) {
        const s = line.indexOf('<!--', i);
        if (s < 0) { out += line.slice(i); break; }
        out += line.slice(i, s);
        inComment = true;
        i = s + 4;
      } else {
        const e = line.indexOf('-->', i);
        if (e < 0) { i = line.length; } else { inComment = false; i = e + 3; }
      }
    }
    return out;
  });
}

function headingLevel(line) {
  if (/^####\s+/.test(line)) return 4;
  if (/^###\s+/.test(line)) return 3;
  if (/^##\s+/.test(line)) return 2;
  if (/^#\s+/.test(line)) return 1;
  return 0;
}

/* Replace Status for one deliverable or sub-task, preserving the rest of TASK.md. */
export function setDeliverableStatus(taskFile, id, status) {
  const want = String(id).toUpperCase();
  const lines = fs.readFileSync(taskFile, 'utf8').split(/\r?\n/);
  const visible = visibleLines(lines);
  const level = want.includes('.') ? 4 : 3;
  const re = level === 4 ? SUBTASK_HEADING : DELIVERABLE_HEADING;
  const at = visible.findIndex((l) => {
    const m = l.match(re);
    return m && m[1].toUpperCase() === want;
  });
  if (at < 0) return false;
  let end = visible.findIndex((l, i) => i > at && headingLevel(l) && headingLevel(l) <= level);
  if (end < 0) end = lines.length;
  for (let i = at + 1; i < end; i++) {
    if (STATUS_LINE.test(visible[i])) {
      lines[i] = lines[i].replace(STATUS_LINE, `Status: ${status}`);
      fs.writeFileSync(taskFile, lines.join('\n'));
      return true;
    }
  }
  lines.splice(at + 1, 0, `Status: ${status}`);
  fs.writeFileSync(taskFile, lines.join('\n'));
  return true;
}

/* Append a sub-task under its deliverable heading. */
export function addSubtask(taskFile, deliverableId, { id, outcome, spec = 'spec.md' }) {
  const want = String(deliverableId).toUpperCase();
  const lines = fs.readFileSync(taskFile, 'utf8').split(/\r?\n/);
  const visible = visibleLines(lines);
  const at = visible.findIndex((l) => {
    const m = l.match(DELIVERABLE_HEADING);
    return m && m[1].toUpperCase() === want;
  });
  if (at < 0) return false;
  let end = visible.findIndex((l, i) => i > at && headingLevel(l) && headingLevel(l) <= 3);
  if (end < 0) end = lines.length;
  while (end > at + 1 && lines[end - 1].trim() === '') end--;
  const block = ['', `#### ${id}: ${outcome}`, 'Status: OPEN', `Spec: ${spec}`];
  lines.splice(end, 0, ...block);
  fs.writeFileSync(taskFile, lines.join('\n'));
  return true;
}

/* Append a deliverable to an existing section. */
export function addDeliverable(taskFile, { id = 'D1', outcome = 'task outcome', spec = 'spec.md' } = {}) {
  const lines = fs.readFileSync(taskFile, 'utf8').split(/\r?\n/);
  const visible = visibleLines(lines);
  const start = visible.findIndex((l) => /^##\s+Deliverables\s*$/.test(l));
  if (start < 0) return false;
  let end = visible.findIndex((l, i) => i > start && /^##\s+/.test(l));
  if (end < 0) end = lines.length;
  while (end > start + 1 && lines[end - 1].trim() === '') end--;
  lines.splice(end, 0, '', `### ${id}: ${outcome}`, 'Status: OPEN', `Spec: ${spec}`);
  fs.writeFileSync(taskFile, lines.join('\n'));
  return true;
}

/* Add the section to a task that predates deliverables. Caller opts in. */
export function ensureDeliverablesSection(taskFile, { id = 'D1', outcome = 'task outcome', spec = 'spec.md' } = {}) {
  const text = fs.readFileSync(taskFile, 'utf8');
  if (parseDeliverables(text).present) return parseDeliverables(text);
  const lines = text.split(/\r?\n/);
  const block = ['## Deliverables', '', `### ${id}: ${outcome}`, 'Status: OPEN', `Spec: ${spec}`, ''];
  const notes = lines.findIndex((l) => /^##\s+Notes\s*$/.test(l));
  if (notes >= 0) lines.splice(notes, 0, ...block);
  else lines.push('', ...block);
  fs.writeFileSync(taskFile, lines.join('\n'));
  return parseDeliverables(fs.readFileSync(taskFile, 'utf8'));
}
