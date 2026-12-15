/* Deliverable, sub-task and unit state shared by gate, task, subtask, proof-lint.
 * A deliverable is an acceptance unit (D1, D2a). A sub-task is one bounded work
 * cycle toward exactly one deliverable, id <deliverable>.<n> (D2c.1). A unit is
 * a finer work unit under one sub-task, id <sub-task>.<n> (D2c.1.1).
 * State lives inside the same TASK.md, never in a second task.
 *
 * TASK.md shape:
 *   ## Deliverables
 *
 *   ### D1: one-line outcome
 *   Status: OPEN
 *   Spec: SPEC.md#problem
 *
 *   #### D1.1: one-line outcome
 *   Status: OPEN
 *   Spec: SPEC.md#problem
 *
 *   ##### D1.1.1: one-line outcome
 *   Status: OPEN
 *   Spec: SPEC.md#problem
 *
 * A task without the section keeps today's behavior: one implicit deliverable.
 */
import fs from 'node:fs';

const DELIVERABLE_HEADING = /^###\s+(D\d+[A-Za-z]?)\s*:\s*(.*)$/;
const SUBTASK_HEADING = /^####\s+(D\d+[A-Za-z]?\.\d+)\s*:\s*(.*)$/;
const UNIT_HEADING = /^#####\s+(D\d+[A-Za-z]?\.\d+\.\d+)\s*:\s*(.*)$/;
const STATUS_LINE = /^\s*Status:\s*(\S+)\s*$/i;
const SPEC_LINE = /^\s*Spec:\s*(.*)$/i;
const AUTHORIZED_LINE = /^-\s*Authorized deliverables:\s*(.*)$/im;
const FIELD_LINE = /^\s*(?:[-*]\s*)?([A-Z][A-Za-z ]*):\s*(\S.*)$/;
const ALLOWED_FIELDS = new Set(['status', 'spec', 'authorized deliverables']);

export const DELIVERABLE_STATUSES = ['OPEN', 'IN_PROGRESS', 'PARTIAL', 'DONE'];

/* Parent status is derived from children, in this order: all DONE, any
 * IN_PROGRESS, a DONE/OPEN-or-PARTIAL mix, then OPEN. A node with no children
 * keeps its own explicit status. */
export function deriveStatus(children) {
  const list = children || [];
  if (!list.length) return 'OPEN';
  const statuses = list.map((c) => c.status);
  if (statuses.every((s) => s === 'DONE')) return 'DONE';
  if (statuses.includes('IN_PROGRESS')) return 'IN_PROGRESS';
  if (statuses.includes('DONE') && statuses.some((s) => s === 'OPEN' || s === 'PARTIAL')) return 'PARTIAL';
  return 'OPEN';
}

export function parseDeliverables(text) {
  const raw = String(text || '');
  const authMatch = raw.match(AUTHORIZED_LINE);
  const authorized = authMatch
    ? authMatch[1].split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
    : ['D1'];
  const lines = raw.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Deliverables\s*$/.test(l));
  if (start < 0) return { present: false, implicit: true, deliverables: [], authorized, unknownFields: [] };
  let end = lines.findIndex((l, i) => i > start && /^##\s+/.test(l));
  if (end < 0) end = lines.length;
  const deliverables = [];
  const unknownFields = [];
  let cur = null;
  let sub = null;
  let unit = null;
  for (const line of lines.slice(start + 1, end)) {
    const field = line.match(FIELD_LINE);
    if (field && !ALLOWED_FIELDS.has(field[1].toLowerCase())) unknownFields.push(field[1].trim());
    let m = line.match(DELIVERABLE_HEADING);
    if (m) {
      cur = { id: m[1].toUpperCase(), outcome: m[2].trim(), status: 'OPEN', spec: null, subtasks: [] };
      deliverables.push(cur);
      sub = null;
      unit = null;
      continue;
    }
    m = line.match(SUBTASK_HEADING);
    if (m) {
      if (!cur) continue;
      sub = { id: m[1].toUpperCase(), outcome: m[2].trim(), status: 'OPEN', spec: null, deliverable: cur.id, units: [] };
      cur.subtasks.push(sub);
      unit = null;
      continue;
    }
    m = line.match(UNIT_HEADING);
    if (m) {
      if (!sub) continue;
      unit = {
        id: m[1].toUpperCase(), outcome: m[2].trim(), status: 'OPEN', spec: null,
        subtask: sub.id, deliverable: cur.id,
      };
      sub.units.push(unit);
      continue;
    }
    m = line.match(STATUS_LINE);
    if (m) {
      const status = m[1].toUpperCase();
      if (unit) unit.status = status;
      else if (sub) sub.status = status;
      else if (cur) cur.status = status;
      continue;
    }
    m = line.match(SPEC_LINE);
    if (m) {
      if (unit) unit.spec = m[1].trim();
      else if (sub) sub.spec = m[1].trim();
      else if (cur) cur.spec = m[1].trim();
    }
  }
  return { present: true, implicit: false, deliverables, authorized, unknownFields };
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

export function findUnit(parsed, id) {
  const want = String(id || '').toUpperCase();
  for (const d of parsed.deliverables) {
    for (const s of d.subtasks) {
      const u = (s.units || []).find((x) => x.id === want);
      if (u) return { deliverable: d, subtask: s, unit: u };
    }
  }
  return null;
}

export function knownIds(parsed) {
  const ids = new Set();
  for (const d of parsed.deliverables) {
    ids.add(d.id);
    for (const s of d.subtasks) {
      ids.add(s.id);
      for (const u of s.units || []) ids.add(u.id);
    }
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

export function nextUnitId(parsed, subtaskId) {
  const hit = findSubtask(parsed, subtaskId);
  if (!hit) return null;
  let max = 0;
  for (const u of hit.subtask.units || []) {
    const m = u.id.match(/\.(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${hit.subtask.id}.${max + 1}`;
}

function validateLevelStatus(item, children, label, childLabel, errors) {
  const statuses = children.map((c) => c.status);
  if (item.status === 'IN_PROGRESS' && statuses.length && statuses.every((s) => s === 'OPEN')) {
    errors.push(`${label} ${item.id} is IN_PROGRESS but has no started ${childLabel}`);
  }
  if (item.status === 'PARTIAL') {
    const hasDone = statuses.includes('DONE');
    const hasOpenOrPartial = statuses.some((s) => s === 'OPEN' || s === 'PARTIAL');
    if (!hasDone || !hasOpenOrPartial) {
      const one = childLabel === 'units' ? 'unit' : 'sub-task';
      errors.push(`${label} ${item.id} is PARTIAL but needs at least one DONE and one OPEN/PARTIAL ${one}`);
    }
  }
  if (item.status === 'DONE') {
    const open = children.filter((c) => c.status !== 'DONE');
    if (open.length) errors.push(`${label} ${item.id} is DONE but ${childLabel} are open: ${open.map((c) => c.id).join(', ')}`);
  }
}

export function validateDeliverables(parsed) {
  const errors = [];
  const seen = new Set();
  // Template integrity: the Deliverables section accepts only headings plus
  // Status:/Spec:. Any other "Label: value" line is agent drift (Why DONE:,
  // Why OPEN:, Commit:, ...) and fails the gate.
  for (const field of [...new Set(parsed.unknownFields || [])]) {
    errors.push(`unexpected field in Deliverables: "${field}:" (allowed: Status:, Spec:)`);
  }
  // Scope integrity: a new deliverable exists only after an explicit human
  // request recorded by `jstack subtask add-deliverable`, which extends the
  // Authorized deliverables line in TASK.md.
  const authorized = new Set((parsed.authorized || ['D1']).map((id) => String(id).toUpperCase()));
  for (const d of parsed.deliverables) {
    if (!authorized.has(d.id)) errors.push(`deliverable ${d.id} is not authorized (add it only via jstack subtask add-deliverable after an explicit human request)`);
    if (seen.has(d.id)) errors.push(`duplicate deliverable id: ${d.id}`);
    seen.add(d.id);
    if (!DELIVERABLE_STATUSES.includes(d.status)) errors.push(`deliverable ${d.id}: status must be OPEN, IN_PROGRESS, PARTIAL or DONE, got ${d.status}`);
    for (const s of d.subtasks) {
      if (seen.has(s.id)) errors.push(`duplicate sub-task id: ${s.id}`);
      seen.add(s.id);
      if (!s.id.startsWith(d.id + '.')) errors.push(`sub-task ${s.id} does not belong to deliverable ${d.id} (want ${d.id}.<n>)`);
      if (!DELIVERABLE_STATUSES.includes(s.status)) errors.push(`sub-task ${s.id}: status must be OPEN, IN_PROGRESS, PARTIAL or DONE, got ${s.status}`);
      for (const u of s.units || []) {
        if (seen.has(u.id)) errors.push(`duplicate unit id: ${u.id}`);
        seen.add(u.id);
        if (!u.id.startsWith(s.id + '.')) errors.push(`unit ${u.id} does not belong to sub-task ${s.id} (want ${s.id}.<n>)`);
        if (!DELIVERABLE_STATUSES.includes(u.status)) errors.push(`unit ${u.id}: status must be OPEN, IN_PROGRESS, PARTIAL or DONE, got ${u.status}`);
      }
      validateLevelStatus(s, s.units || [], 'sub-task', 'units', errors);
    }
    validateLevelStatus(d, d.subtasks, 'deliverable', 'sub-tasks', errors);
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
    subtasks: d.subtasks.map((s) => ({
      id: s.id, status: s.status, outcome: s.outcome, spec: s.spec,
      units: (s.units || []).map((u) => ({ id: u.id, status: u.status, outcome: u.outcome, spec: u.spec })),
    })),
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
  if (/^#####\s+/.test(line)) return 5;
  if (/^####\s+/.test(line)) return 4;
  if (/^###\s+/.test(line)) return 3;
  if (/^##\s+/.test(line)) return 2;
  if (/^#\s+/.test(line)) return 1;
  return 0;
}

/* Derive parent statuses from children after every child start/add/close.
 * Leaf nodes keep their explicit status; only nodes with children are recomputed. */
export function recomputeStatuses(taskFile) {
  const parsed = readDeliverables(taskFile);
  if (!parsed.present) return parsed;
  const updates = [];
  for (const d of parsed.deliverables) {
    for (const s of d.subtasks) {
      if (!(s.units || []).length) continue;
      const status = deriveStatus(s.units);
      if (status !== s.status) updates.push([s.id, status]);
      s.status = status;
    }
    if (!d.subtasks.length) continue;
    const status = deriveStatus(d.subtasks);
    if (status !== d.status) updates.push([d.id, status]);
    d.status = status;
  }
  for (const [id, status] of updates) setDeliverableStatus(taskFile, id, status);
  return updates.length ? readDeliverables(taskFile) : parsed;
}

/* Replace Status for one deliverable or sub-task, preserving the rest of TASK.md. */
export function setDeliverableStatus(taskFile, id, status) {
  const want = String(id).toUpperCase();
  const next = String(status || '').toUpperCase();
  if (!DELIVERABLE_STATUSES.includes(next)) {
    throw new Error(`invalid status ${status}: want ${DELIVERABLE_STATUSES.join(', ')}`);
  }
  const lines = fs.readFileSync(taskFile, 'utf8').split(/\r?\n/);
  const visible = visibleLines(lines);
  const dots = (want.match(/\./g) || []).length;
  const level = dots >= 2 ? 5 : dots === 1 ? 4 : 3;
  const re = level === 5 ? UNIT_HEADING : level === 4 ? SUBTASK_HEADING : DELIVERABLE_HEADING;
  const at = visible.findIndex((l) => {
    const m = l.match(re);
    return m && m[1].toUpperCase() === want;
  });
  if (at < 0) return false;
  let end = visible.findIndex((l, i) => i > at && headingLevel(l) && headingLevel(l) <= level);
  if (end < 0) end = lines.length;
  for (let i = at + 1; i < end; i++) {
    if (STATUS_LINE.test(visible[i])) {
      lines[i] = lines[i].replace(STATUS_LINE, `Status: ${next}`);
      fs.writeFileSync(taskFile, lines.join('\n'));
      return true;
    }
  }
  lines.splice(at + 1, 0, `Status: ${next}`);
  fs.writeFileSync(taskFile, lines.join('\n'));
  return true;
}

/* Append a sub-task under its deliverable heading. */
export function addSubtask(taskFile, deliverableId, { id, outcome, spec = 'SPEC.md' }) {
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

/* Append a third-level unit under its sub-task heading. */
export function addUnit(taskFile, subtaskId, { id, outcome, spec = 'SPEC.md' } = {}) {
  const want = String(subtaskId).toUpperCase();
  const lines = fs.readFileSync(taskFile, 'utf8').split(/\r?\n/);
  const visible = visibleLines(lines);
  const at = visible.findIndex((l) => {
    const m = l.match(SUBTASK_HEADING);
    return m && m[1].toUpperCase() === want;
  });
  if (at < 0) return false;
  let end = visible.findIndex((l, i) => i > at && headingLevel(l) && headingLevel(l) <= 4);
  if (end < 0) end = lines.length;
  while (end > at + 1 && lines[end - 1].trim() === '') end--;
  const block = ['', `##### ${id}: ${outcome}`, 'Status: OPEN', `Spec: ${spec}`];
  lines.splice(end, 0, ...block);
  fs.writeFileSync(taskFile, lines.join('\n'));
  return true;
}

/* Append a deliverable to an existing section. */
export function addDeliverable(taskFile, { id = 'D1', outcome = 'task outcome', spec = 'SPEC.md' } = {}) {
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

/* Replace the authorized deliverables allowlist in TASK.md metadata. */
export function setAuthorizedDeliverables(taskFile, ids) {
  const list = [...new Set((ids || []).map((id) => String(id).toUpperCase()).filter(Boolean))];
  const line = `- Authorized deliverables: ${list.join(', ')}`;
  const text = fs.readFileSync(taskFile, 'utf8');
  if (AUTHORIZED_LINE.test(text)) {
    fs.writeFileSync(taskFile, text.replace(/^-\s*Authorized deliverables:.*$/im, line));
  } else {
    const lines = text.split(/\r?\n/);
    const proof = lines.findIndex((l) => /^-\s*Proof:/i.test(l));
    lines.splice(proof >= 0 ? proof + 1 : 1, 0, line);
    fs.writeFileSync(taskFile, lines.join('\n'));
  }
}

/* Add the section to a task that predates deliverables. Caller opts in. */
export function ensureDeliverablesSection(taskFile, { id = 'D1', outcome = 'task outcome', spec = 'SPEC.md' } = {}) {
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
