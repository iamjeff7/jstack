#!/usr/bin/env node
/* Prototype descriptor selector. No deps, no proof, no scoring.
 * Call when: a human needs to pick descriptors from generations of one component.
 * Do not call: when no prototype rounds exist, or to score a task result.
 * Usage: node scripts/best-of-n.mjs <projectDir> --task <id> --prototype <component>
 * Reads <projectDir>/.jstack/tasks/<id>/prototypes/<component>/<generation>/DESIGN.md.
 * Writes nothing. Human writes selected IDs into the component DESIGN.md Locked section.
 * Output: JSON { ok, task, component, generations[], ids[] } on stdout. Exit 0 ok, 1 fail, 2 usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { firstPositional, opt, resolveTaskOrExit } from './lib/task.mjs';
import { parseDesign, uniqueDescriptors } from './lib/design.mjs';

const args = process.argv.slice(2);
const projArg = firstPositional(args, ['task', 'project', 'prototype']);
const t = resolveTaskOrExit(projArg || process.cwd(), args);
const component = opt(args, 'prototype');
if (!component || typeof component !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(component)) {
  console.error('usage: node best-of-n.mjs <projectDir> --task <id> --prototype <component>');
  process.exit(2);
}

const base = path.join(t.stateDir, 'prototypes', component);
const errors = [];
if (!fs.existsSync(base)) errors.push(`missing component dir: ${base} (run jstack prototype next first)`);

const generations = [];
if (fs.existsSync(base)) {
  const dirs = fs.readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^\d+$/.test(e.name))
    .sort((a, b) => Number(a.name) - Number(b.name));
  for (const d of dirs) {
    const file = path.join(base, d.name, 'DESIGN.md');
    if (!fs.existsSync(file)) {
      generations.push({ generation: d.name, ok: false, reason: 'missing DESIGN.md', descriptors: [] });
      continue;
    }
    const sections = parseDesign(fs.readFileSync(file, 'utf8'));
    const descriptors = uniqueDescriptors(sections.Descriptors || []);
    generations.push({ generation: d.name, ok: descriptors.length > 0, descriptors });
  }
  if (generations.length === 0) errors.push(`no numbered generations under ${base}`);
  else if (!generations.some((g) => g.descriptors.length > 0)) errors.push(`no descriptors found under ${base}`);
}

const ids = uniqueDescriptors(generations.flatMap((g) => g.descriptors)).map((d) => d.id);
const out = { ok: errors.length === 0, task: t.id, component, generations, ids, errors };
if (errors.length === 0) {
  out.next = {
    command: `jstack prototype next ${JSON.stringify(t.project)} --task ${t.id} --component <next-component>`,
    reason: 'write selected IDs into the component DESIGN.md Locked section, then start the next component',
    safe: false,
  };
}
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
