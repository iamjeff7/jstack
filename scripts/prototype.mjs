#!/usr/bin/env node
/* Prototype rounds. No deps, no proof, no score.
 * Call when: opening a component round, or listing generation descriptors to lock.
 * Do not call: for final task proof (use jstack proof) or scored eval attempts (retired).
 * Usage: node scripts/prototype.mjs next <projectDir> --task <id> --component <name>
 *        node scripts/prototype.mjs select <projectDir> --task <id> --prototype <component>
 * `next` writes <task>/prototypes/<component>/DESIGN.md seeded with locked IDs.
 * `select` reads numbered generation DESIGN.md files and writes nothing.
 * Output: JSON on stdout. Exit 0 ok, 1 fail.
 */
import fs from 'node:fs';
import path from 'node:path';
import { coreDir, firstPositional, parseArgs, printError, resolveTask, TaskError } from './lib/task.mjs';
import { formatDescriptors, parseDesign, uniqueDescriptors } from './lib/design.mjs';

const VALUE_FLAGS = ['project', 'task', 'component', 'prototype'];
try {
  const argv = process.argv.slice(2);
  const sub = argv[0];
  if (sub !== 'next' && sub !== 'select') throw new TaskError('usage: prototype <next|select> <projectDir> --task <id> [--component|--prototype <name>]', 'usage');
  const rest = argv.slice(1);
  const { opts } = parseArgs(rest, VALUE_FLAGS);
  const project = path.resolve(typeof opts.project === 'string' ? opts.project : process.env.JSTACK_PROJECT || firstPositional(rest, VALUE_FLAGS) || process.cwd());
  const component = opts.component || opts.prototype;
  if (!component || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(component)) throw new TaskError(sub === 'select' ? '--prototype needs a simple slug' : '--component needs a simple slug', 'args');
  const t = resolveTask(project, rest);
  const root = path.join(t.stateDir, 'prototypes');

  if (sub === 'select') {
    const base = path.join(root, component);
    const errors = [];
    const generations = [];
    if (!fs.existsSync(base)) errors.push(`missing component dir: ${base} (run jstack prototype next first)`);
    else {
      const dirs = fs.readdirSync(base, { withFileTypes: true })
        .filter((e) => e.isDirectory() && /^\d+$/.test(e.name))
        .sort((a, b) => Number(a.name) - Number(b.name));
      for (const d of dirs) {
        const file = path.join(base, d.name, 'DESIGN.md');
        if (!fs.existsSync(file)) {
          generations.push({ generation: d.name, ok: false, reason: 'missing DESIGN.md', descriptors: [] });
          continue;
        }
        const descriptors = uniqueDescriptors(parseDesign(fs.readFileSync(file, 'utf8')).Descriptors || []);
        generations.push({ generation: d.name, ok: descriptors.length > 0, descriptors });
      }
      if (generations.length === 0) errors.push(`no numbered generations under ${base}`);
      else if (!generations.some((g) => g.descriptors.length > 0)) errors.push(`no descriptors found under ${base}`);
    }
    const ids = uniqueDescriptors(generations.flatMap((g) => g.descriptors)).map((d) => d.id);
    const out = { ok: errors.length === 0, task: t.id, component, generations, ids, errors };
    if (out.ok) out.next = {
      command: `jstack prototype next ${JSON.stringify(t.project)} --task ${t.id} --component <next-component>`,
      reason: 'write selected IDs into the component DESIGN.md Locked section, then start the next component',
      safe: false,
    };
    console.log(JSON.stringify(out, null, 2));
    process.exit(out.ok ? 0 : 1);
  }

  fs.mkdirSync(root, { recursive: true });
  const others = fs.readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== component)
    .map((e) => path.join(root, e.name, 'DESIGN.md'))
    .filter((p) => fs.existsSync(p));
  const locked = [];
  for (const p of others) locked.push(...(parseDesign(fs.readFileSync(p, 'utf8')).Locked || []));
  const carried = uniqueDescriptors(locked);

  const dir = path.join(root, component);
  const file = path.join(dir, 'DESIGN.md');
  if (fs.existsSync(file)) {
    const have = new Set((parseDesign(fs.readFileSync(file, 'utf8')).Locked || []).map((d) => d.id));
    const missing = carried.filter((d) => !have.has(d.id));
    if (missing.length) throw new TaskError(`component ${component} missing locked descriptors: ${missing.map((d) => d.id).join(', ')}`, 'lock');
    console.log(JSON.stringify({ ok: true, created: false, component, locked: carried.map((d) => d.id) }, null, 2));
    process.exit(0);
  }

  fs.mkdirSync(dir, { recursive: true });
  const src = fs.readFileSync(path.join(coreDir, 'design-template.md'), 'utf8');
  const vars = {
    component, id: t.id, date: new Date().toISOString().slice(0, 10),
    goal: '<what this component round must decide>',
    locked: formatDescriptors(carried) || '(none)',
    rejected: '(none)',
    notes: '<human notes>',
  };
  fs.writeFileSync(file, src.replace(/<([a-z-]+)>/g, (m, k) => (k in vars ? vars[k] : m)));
  console.log(JSON.stringify({ ok: true, created: true, component, locked: carried.map((d) => d.id), file: path.relative(t.project, file).split(path.sep).join('/') }, null, 2));
  process.exit(0);
} catch (e) {
  printError(e);
  process.exit(1);
}
