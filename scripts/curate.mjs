#!/usr/bin/env node
/* Curator. Archives one small improvement delta for morning review. No deps.
 * Call when: failure-mine produced a finding worth keeping across sessions.
 * Do not call: to edit core/scripts/playbooks directly, this only archives; human promotes.
 * Usage: node scripts/curate.mjs <projectDir> --finding '<json>' [--apply] [--eval]
 * Reads task RESEARCH.md Approval for lane check. Writes one file under .jstack/archive/deltas/ with --apply.
 * Output: JSON { ok, archived, errors[] } on stdout. Exit 0 archived/dry-run, 1 fail.
 */
import fs from 'node:fs';
import path from 'node:path';
import { firstPositional, resolveTaskOrExit } from './lib/task.mjs';

const args = process.argv.slice(2);
const projArg = firstPositional(args, ['task', 'project', 'finding']);
const proj = projArg ? path.resolve(projArg) : process.cwd();
const opt = (k) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : null; };
const apply = args.includes('--apply');
const evalMode = args.includes('--eval');
if (!proj) { console.error(`usage: node curate.mjs <projectDir> --finding '<json>' [--apply] [--eval]`); process.exit(2); }

const errors = [];
const findingRaw = opt('--finding');
if (!findingRaw) errors.push('missing --finding JSON (from failure-mine findings[0])');
let finding = null;
if (findingRaw) {
  try { finding = JSON.parse(findingRaw); }
  catch { errors.push('unparseable --finding JSON'); }
}
if (finding) {
  if (!finding.signal) errors.push('finding needs signal');
  if (!finding.delta) errors.push('finding needs delta');
  const lines = String(finding.delta).split('\n').length;
  if (lines > 10) errors.push(`delta too big: ${lines} lines, max 10 (keep curator delta small)`);
}

const t = resolveTaskOrExit(proj, args);
const research = t.researchPath;
const researchText = fs.existsSync(research) ? fs.readFileSync(research, 'utf8') : '';
const humanOk = /^Approved:\s*yes\s*$/m.test(researchText);
const evalOk = /^Approved:\s*yes-eval\s*$/m.test(researchText);
if (apply) {
  if (evalMode) { if (!evalOk) errors.push('eval lane needs Approval: yes-eval before --apply'); }
  else { if (!humanOk) errors.push('real lane needs human-affirmed Approval: yes before --apply (agent never self-approves)'); }
}

if (errors.length) { console.log(JSON.stringify({ ok: false, archived: null, errors }, null, 2)); process.exit(1); }

const slug = String(finding.signal).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'delta';
const date = new Date().toISOString().slice(0, 10);
const dir = path.join(t.project, '.jstack', 'archive', 'deltas');
const file = path.join(dir, `${date}-${slug}.md`);
const body = `# Archive ${date} ${finding.signal}\n\n- Signal: ${finding.signal}\n- Cause: ${finding.cause || 'n/a'}\n- Playbook: ${finding.playbook || 'n/a'}\n- Delta: ${finding.delta}\n- Lane: ${evalMode ? 'eval-harness' : 'human-review'}\n- Promoted: no (morning review decides)\n`;

if (!apply) {
  console.log(JSON.stringify({ ok: true, archived: null, dryRun: { file: path.relative(process.cwd(), file), body }, errors: [] }, null, 2));
  process.exit(0);
}

fs.mkdirSync(dir, { recursive: true });
if (fs.existsSync(file)) { console.log(JSON.stringify({ ok: false, archived: null, errors: [`archive exists: ${file}`] }, null, 2)); process.exit(1); }
fs.writeFileSync(file, body);
console.log(JSON.stringify({ ok: true, archived: file, errors: [] }, null, 2));
