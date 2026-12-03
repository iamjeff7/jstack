#!/usr/bin/env node
/* jstack installer. One command setup for a fresh machine. No deps.
 * Call when: setting up jstack on a machine, same role as pstack install.
 * Do not call: per project, this is once per machine.
 * Usage: node scripts/install.mjs [--global-dir <dir>] [--no-reference]
 * Copies skills/jstack plus commands/ into the global OpenCode config and registers the jstack reference. Idempotent.
 * Output: JSON { ok, skill, commands[], reference } on stdout. Exit 0 ok, 1 fail.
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
const out = { ok: false, skill: null, commands: [], reference: null };
try {
  const globalDir = opt('--global-dir') || path.join(os.homedir(), '.config', 'opencode');
  fs.mkdirSync(globalDir, { recursive: true });
  const skillSrc = path.join(root, 'skills', 'jstack');
  const skillDst = path.join(globalDir, 'skills', 'jstack');
  fs.mkdirSync(path.dirname(skillDst), { recursive: true });
  fs.cpSync(skillSrc, skillDst, { recursive: true });
  out.skill = skillDst;
  const cmdDir = path.join(root, 'commands');
  const cmdDstDir = path.join(globalDir, 'commands');
  fs.mkdirSync(cmdDstDir, { recursive: true });
  for (const f of fs.readdirSync(cmdDir)) {
    if (!f.endsWith('.md')) continue;
    fs.copyFileSync(path.join(cmdDir, f), path.join(cmdDstDir, f));
    out.commands.push(path.join(cmdDstDir, f));
  }
  if (!args.includes('--no-reference')) {
    const cfgPath = path.join(globalDir, 'opencode.json');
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
