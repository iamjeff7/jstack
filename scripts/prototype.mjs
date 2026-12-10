#!/usr/bin/env node
/* Prototype rounds. No deps.
 * Call when: starting the next component round of visual prototyping.
 * Do not call: for scored eval attempts (there is no per-prototype proof).
 * Usage: node scripts/prototype.mjs next <projectDir> --task <id> --component <name>
 * Writes only <task>/prototypes/<component>/DESIGN.md, seeded with locked descriptor IDs.
 * Output: JSON { ok, created, component, locked[] } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { coreDir, firstPositional, parseArgs, printError, resolveTask, TaskError } from './lib/task.mjs';
import { formatDescriptors, parseDesign, uniqueDescriptors } from './lib/design.mjs';

const VALUE_FLAGS = ['project', 'task', 'component'];
try {
  const argv = process.argv.slice(2);
  const sub = argv[0];
  if (sub !== 'next') throw new TaskError('usage: prototype next <projectDir> --task <id> --component <name>', 'usage');
  const rest = argv.slice(1);
  const { opts } = parseArgs(rest, VALUE_FLAGS);
  const project = path.resolve(typeof opts.project === 'string' ? opts.project : process.env.JSTACK_PROJECT || firstPositional(rest, VALUE_FLAGS) || process.cwd());
  const component = opts.component;
  if (!component || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(component)) throw new TaskError('--component needs a simple slug', 'args');
  const t = resolveTask(project, rest);
  const root = path.join(t.stateDir, 'prototypes');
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
