#!/usr/bin/env node
/* jstack installer. One command setup for a fresh machine. No deps.
 * Call when: setting up jstack on a machine, same role as pstack install.
 * Do not call: per task, this is once per machine (global) or once per repo (local).
 * Usage: node scripts/install.mjs [--local [<projectDir>]] [--global-dir <dir>] [--no-reference]
 *   default: global install into ~/.config/opencode (skill, commands, @jstack reference).
 *   --local: project install into <projectDir>/.opencode (default: current directory).
 * Copies skill plus commands and registers the jstack reference. Idempotent.
 * Output: JSON { ok, scope, skill, commands[], reference } on stdout. Exit 0 ok, 1 fail.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};
const out = { ok: false, scope: 'global', skill: null, commands: [], reference: null };
try {
  const localIdx = args.indexOf('--local');
  const localDir = localIdx >= 0 ? (args[localIdx + 1] && !args[localIdx + 1].startsWith('--') ? args[localIdx + 1] : process.cwd()) : null;
  if (localDir) out.scope = 'local';
  const baseDir = localDir ? path.join(path.resolve(localDir), '.opencode') : (opt('--global-dir') || path.join(os.homedir(), '.config', 'opencode'));
  fs.mkdirSync(baseDir, { recursive: true });
  const skillSrc = path.join(root, 'skills', 'jstack');
  const skillDst = path.join(baseDir, 'skills', 'jstack');
  fs.mkdirSync(path.dirname(skillDst), { recursive: true });
  fs.cpSync(skillSrc, skillDst, { recursive: true });
  out.skill = skillDst;
  const cmdDir = path.join(root, 'commands');
  const cmdDstDir = path.join(baseDir, 'commands');
  fs.mkdirSync(cmdDstDir, { recursive: true });
  for (const f of fs.readdirSync(cmdDir)) {
    if (!f.endsWith('.md')) continue;
    fs.copyFileSync(path.join(cmdDir, f), path.join(cmdDstDir, f));
    out.commands.push(path.join(cmdDstDir, f));
  }
  if (!args.includes('--no-reference')) {
    const cfgPath = path.join(baseDir, 'opencode.json');
    let cfg = { $schema: 'https://opencode.ai/config.json' };
    if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.references = cfg.references || {};
    cfg.references.jstack = {
      path: root.replace(/\\/g, '/'),
      description: 'Delivery workflow: research-first gates, slice loop, proof lint. When attached or named, load jstack/AGENTS.md first and run the assignment through its gates and playbooks against the current project. Read-only, never write inside it.',
    };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');
    out.reference = cfgPath;
  }
  out.ok = true;
} catch (e) {
  out.error = String(e.message || e);
}
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
