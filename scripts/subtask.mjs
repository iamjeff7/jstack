#!/usr/bin/env node
/* Sub-task lifecycle. One bounded work cycle toward exactly one deliverable.
 * Call when: a deliverable needs a scoped cycle (start), status (show), or proof-backed close.
 * Do not call: to create a second task; sub-task state lives in the same task directory.
 * Usage: node scripts/subtask.mjs <start|show|close|add-deliverable> <projectDir> --task <id> --deliverable <D> [--from-prompt "<ask>"] [--subtask <D.n>]
 *   start:  --deliverable <D> --from-prompt "<ask>" [--unit <D.n>] [--name <slug>] [--spec <pointer>]
 *   show:   [--deliverable <D>] [--subtask <D.n>] [--unit <D.n.n>]
 *   close:  --deliverable <D> [--subtask <D.n>] [--unit <D.n.n>] [--reason "<text>"]
 *   add-deliverable: --deliverable <D> --from-prompt "<explicit human request>"  (the only legal way to add a deliverable)
 * Reads/writes TASK.md (plan, deliverables and cycles), EVIDENCE.md, proof/results.json and subtasks/ under the task dir.
 * Output: JSON { ok, ... } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  appendDecision, parseArgs, printError, relTo, resolveTask, slugify, TaskError,
} from './lib/task.mjs';
import {
  addDeliverable, addSubtask, addUnit, ensureDeliverablesSection, findDeliverable, findSubtask,
  findUnit, nextSubtaskId, nextUnitId, readDeliverables, setAuthorizedDeliverables,
  setDeliverableStatus, summary,
} from './lib/deliverables.mjs';
import { lintEvidenceUiProof, lintProofVisuals, readUiProofEscape } from './lib/ui-proof.mjs';

const VALUE_FLAGS = ['project', 'task', 'deliverable', 'from-prompt', 'name', 'spec', 'subtask', 'unit', 'reason'];
const argv = process.argv.slice(2);
const sub = argv[0];
const rest = argv.slice(1);
const KNOWN = ['start', 'show', 'close', 'add-deliverable'];
if (!KNOWN.includes(sub)) {
  console.error(`usage: node scripts/subtask.mjs <${KNOWN.join('|')}> [projectDir] --task <id> --deliverable <D> [--unit <D.n>] [--from-prompt "<ask>"]`);
  process.exit(2);
}

const oneLine = (s, max = 140) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const idRe = (id) => new RegExp(`(?:^|\\s)${esc(id)}(?=\\s|$)`);

function section(lines, startAt, stopRe) {
  let end = lines.findIndex((l, i) => i > startAt && stopRe.test(l));
  if (end < 0) end = lines.length;
  return { start: startAt, end, lines: lines.slice(startAt, end) };
}

function progressCycle(text, id) {
  const lines = text.split(/\r?\n/);
  const re = idRe(id);
  const at = lines.findIndex((l) => /^##\s+/.test(l) && re.test(l));
  if (at < 0) return null;
  return section(lines, at, /^##\s+/);
}

function evidenceSection(text, id) {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((l) => new RegExp(`^###\\s+${esc(id)}\\s*$`, 'i').test(l));
  if (at < 0) return null;
  return section(lines, at, /^##\s+|^###\s+/);
}

function removeSection(file, sec) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.splice(sec.start, sec.end - sec.start);
  fs.writeFileSync(file, lines.join('\n'));
}

function appendBlock(file, block) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\s*$/, '') : '';
  fs.writeFileSync(file, `${text}\n\n${block.replace(/\s*$/, '')}\n`);
}

function promptSteps(prompt) {
  const parts = String(prompt || '').split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [oneLine(prompt)];
}

function proofTags(proofDir) {
  const file = path.join(proofDir, 'results.json');
  if (!fs.existsSync(file)) return null;
  let results;
  try { results = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new TaskError(`bad proof/results.json: ${file}`, 'proof'); }
  const tags = new Set();
  const collect = (value) => {
    const arr = Array.isArray(value)
      ? value
      : value && typeof value === 'object' ? Object.entries(value).map(([k, v]) => ({ file: k, ...(v || {}) })) : [];
    for (const item of arr) {
      if (item && typeof item === 'object') {
        for (const key of ['deliverable', 'deliverables']) {
          const v = item[key];
          if (Array.isArray(v)) v.forEach((x) => tags.add(String(x).toUpperCase()));
          else if (v) tags.add(String(v).toUpperCase());
        }
      }
    }
  };
  collect(results.shots);
  collect(results.journeys);
  return { tags, results };
}

function uiProofEscape(t) {
  const spec = fs.existsSync(t.specPath) ? fs.readFileSync(t.specPath, 'utf8') : '';
  const lane = readUiProofEscape(spec);
  if (lane.noUi && !lane.evidenceOnly && lane.reason) return { ok: true, mode: 'no-ui-proof', errors: [] };
  if (lane.evidenceOnly && !lane.noUi) {
    const errors = [];
    if (!lane.reason) errors.push('ui-proof: evidence-only needs ui-proof-reason in SPEC.md');
    const evidence = fs.existsSync(t.evidencePath) ? fs.readFileSync(t.evidencePath, 'utf8') : '';
    if (!evidence) errors.push('missing EVIDENCE.md for the evidence-only UI lane');
    else errors.push(...lintEvidenceUiProof(evidence, { specText: spec }));
    return { ok: errors.length === 0, mode: 'evidence-only', errors };
  }
  return { ok: false, mode: 'scripted', errors: [] };
}

function visualProofErrors(t, results) {
  const artifact = (f) => [t.stateDir, t.project].map((base) => path.resolve(base, f)).find((p) => fs.existsSync(p)) || null;
  const spec = fs.existsSync(t.specPath) ? fs.readFileSync(t.specPath, 'utf8') : '';
  const evidence = fs.existsSync(t.evidencePath) ? fs.readFileSync(t.evidencePath, 'utf8') : '';
  return lintProofVisuals({ results, evidenceText: evidence, specText: spec, artifact }).errors;
}

function evidenceIndex(t, deliverableId, subtaskId) {
  const file = t.evidencePath;
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/) : [];
  let at = lines.findIndex((l) => /^##\s+Deliverable index\s*$/.test(l));
  if (at < 0) {
    lines.push('', '## Deliverable index');
    at = lines.length - 1;
  }
  let end = lines.findIndex((l, i) => i > at && /^##\s+/.test(l));
  if (end < 0) end = lines.length;
  const group = new RegExp(`^###\\s+${esc(deliverableId)}\\s*$`, 'i');
  let g = lines.findIndex((l, i) => i > at && i < end && group.test(l));
  const line = `- ${subtaskId}: archived ${new Date().toISOString().slice(0, 10)} -> subtasks/${subtaskId}/`;
  if (g < 0) {
    while (end > at + 1 && lines[end - 1].trim() === '') end--;
    lines.splice(end, 0, '', `### ${deliverableId}`, line);
  } else {
    let gEnd = lines.findIndex((l, i) => i > g && /^###\s+|^##\s+/.test(l));
    if (gEnd < 0) gEnd = lines.length;
    while (gEnd > g + 1 && lines[gEnd - 1].trim() === '') gEnd--;
    lines.splice(gEnd, 0, line);
  }
  fs.writeFileSync(file, lines.join('\n'));
}

try {
  const { opts, pos } = parseArgs(rest, VALUE_FLAGS);
  const project = path.resolve(
    typeof opts.project === 'string' ? opts.project
      : process.env.JSTACK_PROJECT || pos[0] || process.cwd(),
  );
  const t = resolveTask(project, rest);
  const deliverableId = opts.deliverable ? String(opts.deliverable).toUpperCase() : null;
  const specName = path.basename(t.specPath);

  if (sub === 'add-deliverable') {
    if (!deliverableId) throw new TaskError('add-deliverable needs --deliverable <D>', 'args');
    const id = deliverableId.toUpperCase();
    if (!/^D\d+[A-Z]?$/.test(id)) throw new TaskError(`invalid deliverable id: ${id} (want D<n> or D<n><letter>)`, 'args');
    const prompt = oneLine(opts['from-prompt'] || '');
    if (!prompt) throw new TaskError('add-deliverable needs --from-prompt "<explicit human request>"', 'args');
    let before = readDeliverables(t.taskFile);
    const exists = findDeliverable(before, id);
    if (!before.present) {
      ensureDeliverablesSection(t.taskFile, { id: 'D1', outcome: 'task outcome', spec: specName });
      before = readDeliverables(t.taskFile);
    }
    // An already-present deliverable is adopted, not duplicated: say so in the
    // --from-prompt when the human explicitly authorizes work that exists.
    if (!exists) addDeliverable(t.taskFile, { id, outcome: prompt, spec: specName });
    const after = readDeliverables(t.taskFile);
    const authorized = [...new Set([...(after.authorized || []), id])];
    setAuthorizedDeliverables(t.taskFile, authorized);
    appendDecision(project, `[${t.id}] deliverable ${id} ${exists ? 'adopted' : 'added'} after explicit human request: ${prompt}`);
    console.log(JSON.stringify({
      ok: true, task: t.id, deliverable: id, adopted: !!exists, authorized,
      state: summary(readDeliverables(t.taskFile)),
      next: { command: `jstack subtask start ${project} --task ${t.id} --deliverable ${id} --from-prompt "<ask>"`, reason: 'deliverable authorized; open its first bounded cycle', safe: false },
    }, null, 2));
    process.exit(0);
  }

  if (sub === 'start') {
    if (!deliverableId) throw new TaskError('subtask start needs --deliverable <D>', 'args');
    const prompt = oneLine(opts['from-prompt'] || '');
    if (!prompt) throw new TaskError('subtask start needs --from-prompt "<ask>"', 'args');
    let parsed = readDeliverables(t.taskFile);
    if (!parsed.present) {
      ensureDeliverablesSection(t.taskFile, { id: 'D1', outcome: prompt, spec: specName });
      parsed = readDeliverables(t.taskFile);
    }
    let d = findDeliverable(parsed, deliverableId);
    if (!d && deliverableId === 'D1' && parsed.deliverables.length === 0) {
      addDeliverable(t.taskFile, { id: 'D1', outcome: prompt, spec: specName });
      parsed = readDeliverables(t.taskFile);
      d = findDeliverable(parsed, deliverableId);
    }
    if (!d) throw new TaskError(`deliverable not found: ${deliverableId} (add it to TASK.md ## Deliverables)`, 'deliverable');
    if (d.status === 'DONE') throw new TaskError(`deliverable ${d.id} is DONE; open a new deliverable before starting more work`, 'refused');
    if (opts.unit) {
      const hit = findSubtask(parsed, opts.unit);
      if (!hit || hit.deliverable.id !== d.id) throw new TaskError(`sub-task ${opts.unit} is not under deliverable ${d.id}`, 'notfound');
      if (hit.subtask.status === 'DONE') throw new TaskError(`sub-task ${hit.subtask.id} is DONE; open a new sub-task before starting more units`, 'refused');
      const id = nextUnitId(parsed, hit.subtask.id);
      const spec = typeof opts.spec === 'string' ? opts.spec : specName;
      const outcome = oneLine(opts.name || prompt, 120);
      const slug = slugify(opts.name || prompt, { maxWords: 5 }).replace(/^\d{4}-\d{2}-\d{2}-/, '');
      addUnit(t.taskFile, hit.subtask.id, { id, outcome, spec });
      const steps = promptSteps(prompt);
      appendBlock(t.progressPath, [
        `## ${new Date().toISOString().slice(0, 10)} ${id} ${slug}`,
        '',
        `- Deliverable: ${d.id}`,
        `- Sub-task: ${hit.subtask.id}`,
        '- Status: OPEN',
        '- Steps:',
        ...steps.map((s) => `  - [ ] ${s}`),
      ].join('\n'));
      appendBlock(t.evidencePath, [`### ${id}`, '', `- Deliverable: ${d.id}`, `- Sub-task: ${hit.subtask.id}`, '- Status: OPEN', '- Proof: pending'].join('\n'));
      const after = readDeliverables(t.taskFile);
      console.log(JSON.stringify({
        ok: true, task: t.id, deliverable: d.id, subtask: hit.subtask.id, unit: id, slug, steps,
        state: summary(after),
        next: { command: `jstack subtask close ${project} --task ${t.id} --deliverable ${d.id} --unit ${id}`, reason: 'work the steps, record proof, then close the unit', safe: false },
      }, null, 2));
      process.exit(0);
    }
    const id = nextSubtaskId(parsed, d.id);
    const spec = typeof opts.spec === 'string' ? opts.spec : specName;
    const outcome = oneLine(opts.name || prompt, 120);
    const slug = slugify(opts.name || prompt, { maxWords: 5 }).replace(/^\d{4}-\d{2}-\d{2}-/, '');
    addSubtask(t.taskFile, d.id, { id, outcome, spec });
    const steps = promptSteps(prompt);
    appendBlock(t.progressPath, [
      `## ${new Date().toISOString().slice(0, 10)} ${id} ${slug}`,
      '',
      `- Deliverable: ${d.id}`,
      '- Status: OPEN',
      '- Steps:',
      ...steps.map((s) => `  - [ ] ${s}`),
    ].join('\n'));
    appendBlock(t.evidencePath, [`### ${id}`, '', `- Deliverable: ${d.id}`, '- Status: OPEN', '- Proof: pending'].join('\n'));
    const after = readDeliverables(t.taskFile);
    console.log(JSON.stringify({
      ok: true, task: t.id, deliverable: d.id, subtask: id, slug, steps,
      state: summary(after),
      next: { command: `jstack subtask close ${project} --task ${t.id} --deliverable ${d.id} --subtask ${id}`, reason: 'work the steps, record proof, then close the sub-task', safe: false },
    }, null, 2));
    process.exit(0);
  }

  if (sub === 'show') {
    const parsed = readDeliverables(t.taskFile);
    const subId = opts.subtask ? String(opts.subtask).toUpperCase() : null;
    const unitId = opts.unit ? String(opts.unit).toUpperCase() : null;
    let view = summary(parsed);
    if (deliverableId) view = view.filter((d) => d.id === deliverableId);
    if (subId) view = view.map((d) => ({ ...d, subtasks: d.subtasks.filter((s) => s.id === subId) })).filter((d) => d.subtasks.length);
    if (unitId) view = view.map((d) => ({
      ...d,
      subtasks: d.subtasks.map((s) => ({ ...s, units: s.units.filter((u) => u.id === unitId) })).filter((s) => s.units.length),
    })).filter((d) => d.subtasks.length);
    const tags = proofTags(t.proofDir);
    console.log(JSON.stringify({
      ok: true, task: t.id, present: parsed.present, implicit: parsed.implicit,
      deliverables: view, proofDeliverables: tags ? [...tags.tags].sort() : [],
      next: { command: `jstack subtask start ${project} --task ${t.id} --deliverable ${deliverableId || 'D1'} --from-prompt "<ask>"`, reason: 'open the next bounded cycle', safe: false },
    }, null, 2));
    process.exit(0);
  }

  if (sub === 'close') {
    if (!deliverableId) throw new TaskError('subtask close needs --deliverable <D>', 'args');
    let parsed = readDeliverables(t.taskFile);
    let d = findDeliverable(parsed, deliverableId);
    if (!d) throw new TaskError(`deliverable not found: ${deliverableId}`, 'deliverable');
    if (d.status === 'DONE') throw new TaskError(`deliverable ${d.id} is already DONE`, 'refused');
    let target = null;
    let parent = null;
    const pickFrom = (s) => {
      const openUnits = (s.units || []).filter((u) => u.status !== 'DONE');
      if (openUnits.length > 1) throw new TaskError(`sub-task ${s.id} has ${openUnits.length} open units (${openUnits.map((u) => u.id).join(', ')}); pass --unit <id>`, 'ambiguous');
      if (openUnits.length === 1) { parent = s; return openUnits[0]; }
      return s;
    };
    if (opts.unit) {
      const hit = findUnit(parsed, opts.unit);
      if (!hit || hit.deliverable.id !== d.id) throw new TaskError(`unit ${opts.unit} is not under deliverable ${d.id}`, 'notfound');
      if (hit.unit.status === 'DONE') throw new TaskError(`unit ${hit.unit.id} is already DONE`, 'refused');
      parent = hit.subtask;
      target = hit.unit;
    } else if (opts.subtask) {
      const hit = findSubtask(parsed, opts.subtask);
      if (!hit || hit.deliverable.id !== d.id) throw new TaskError(`sub-task ${opts.subtask} is not under deliverable ${d.id}`, 'notfound');
      if (hit.subtask.status === 'DONE') throw new TaskError(`sub-task ${hit.subtask.id} is already DONE`, 'refused');
      target = pickFrom(hit.subtask);
    } else {
      const open = d.subtasks.filter((s) => s.status !== 'DONE');
      if (open.length > 1) throw new TaskError(`deliverable ${d.id} has ${open.length} open sub-tasks (${open.map((s) => s.id).join(', ')}); pass --subtask <id>`, 'ambiguous');
      if (open[0]) target = pickFrom(open[0]);
    }
    const tags = proofTags(t.proofDir);
    const lane = tags ? null : uiProofEscape(t);
    if (!tags && !lane.ok) {
      const why = lane.errors.length ? `: ${lane.errors.join('; ')}` : '';
      throw new TaskError(`subtask close needs proof/results.json covering ${d.id} (or ui-proof: evidence-only plus reason and EVIDENCE fields, or no-ui-proof: true plus reason when there is no UI)${why}`, 'proof');
    }
    if (tags && !tags.tags.has(d.id)) throw new TaskError(`proof/results.json has no entry tagged deliverable: ${d.id}`, 'proof');
    if (tags) {
      const visualErrors = visualProofErrors(t, tags.results);
      if (visualErrors.length) throw new TaskError(`subtask close refused: ${visualErrors.join('; ')}`, 'proof');
    }

    const archived = [];
    if (target) {
      const cycle = progressCycle(fs.readFileSync(t.progressPath, 'utf8'), target.id);
      if (cycle) {
        const openSteps = cycle.lines.filter((l) => /^\s*-\s*\[ \]/.test(l)).map((l) => l.replace(/^\s*-\s*\[ \]\s*/, '').trim());
        if (openSteps.length) throw new TaskError(`${parent ? 'unit' : 'sub-task'} ${target.id} has open required steps: ${openSteps.join('; ')}`, 'steps');
      }
      const dir = path.join(t.stateDir, 'subtasks', target.id);
      fs.mkdirSync(dir, { recursive: true });
      if (cycle) {
        const body = cycle.lines.join('\n').replace(/^- Status: OPEN$/m, '- Status: DONE');
        fs.writeFileSync(path.join(dir, 'PROGRESS.md'), `${body.replace(/\s*$/, '')}\n`);
        removeSection(t.progressPath, cycle);
        archived.push(relTo(t.project, path.join(dir, 'PROGRESS.md')));
      }
      const evText = fs.existsSync(t.evidencePath) ? fs.readFileSync(t.evidencePath, 'utf8') : '';
      const ev = evidenceSection(evText, target.id);
      if (ev) {
        const body = ev.lines.join('\n')
          .replace(/^- Status: OPEN$/m, '- Status: DONE')
          .replace(/^- Proof: pending$/m, `- Proof: proof/results.json (deliverable ${d.id})`);
        fs.writeFileSync(path.join(dir, 'EVIDENCE.md'), `${body.replace(/\s*$/, '')}\n`);
        removeSection(t.evidencePath, ev);
        archived.push(relTo(t.project, path.join(dir, 'EVIDENCE.md')));
        evidenceIndex(t, d.id, target.id);
      }
      setDeliverableStatus(t.taskFile, target.id, 'DONE');
      if (parent) {
        parsed = readDeliverables(t.taskFile);
        const hit = findSubtask(parsed, parent.id);
        if (hit && (hit.subtask.units || []).every((u) => u.status === 'DONE')) {
          setDeliverableStatus(t.taskFile, parent.id, 'DONE');
        }
      }
    }
    parsed = readDeliverables(t.taskFile);
    d = findDeliverable(parsed, d.id);
    const allDone = d.subtasks.every((s) => s.status === 'DONE');
    if (allDone && (tags ? tags.tags.has(d.id) : lane.ok)) {
      setDeliverableStatus(t.taskFile, d.id, 'DONE');
    }
    parsed = readDeliverables(t.taskFile);
    const final = findDeliverable(parsed, d.id);
    const allDeliverablesDone = parsed.deliverables.every((x) => x.status === 'DONE');
    console.log(JSON.stringify({
      ok: true, task: t.id, deliverable: final.id, deliverableStatus: final.status,
      subtask: parent ? parent.id : (target ? target.id : null),
      unit: parent ? target.id : null, archived,
      state: summary(parsed),
      next: { command: allDeliverablesDone ? `jstack task close ${project} --task ${t.id}` : `jstack subtask start ${project} --task ${t.id} --deliverable ${final.status === 'DONE' ? (parsed.deliverables.find((x) => x.status !== 'DONE') || final).id : final.id} --from-prompt "<ask>"`, reason: allDeliverablesDone ? 'all deliverables done; close the task' : 'deliverable still open; continue its sub-tasks', safe: false },
    }, null, 2));
    process.exit(0);
  }
} catch (e) {
  printError(e);
  process.exit(1);
}
