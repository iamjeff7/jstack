#!/usr/bin/env node
/* Metrics contract lint. Every displayed metric has one formula and exactly one owner.
 * Call when: METRICS.md exists or a tab/dashboard contract changed.
 * Do not call: for UI screenshots, proof owns those.
 * Usage: node scripts/metrics-lint.mjs <projectDir>
 * Reads <projectDir>/METRICS.md or <projectDir>/.jstack/METRICS.md. Writes nothing.
 * Output: JSON { ok, tabs, metrics, errors[] } on stdout. Exit 0 clean, 1 drift.
 */
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const projectArg = argv.find((a) => !a.startsWith('--'));
if (!projectArg) { console.error('usage: node metrics-lint.mjs <projectDir>'); process.exit(2); }
const project = path.resolve(projectArg);
const file = [path.join(project, 'METRICS.md'), path.join(project, '.jstack', 'METRICS.md')].find((p) => fs.existsSync(p));
const errors = [];
const tabs = {};
const metrics = [];
let hasTabsSection = false;
const OWNERS = new Set(['SQL', 'BE', 'FE']);
const placeholder = (s) => !s || /^(?:<.*>|tbd|todo|n\/?a|-+)$/i.test(s.trim());

if (!file) {
  errors.push('missing METRICS.md (copy core/metrics-template.md to the project root or .jstack/)');
} else {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const tabStart = lines.findIndex((l) => /^##\s+Tabs\s*$/.test(l));
  if (tabStart >= 0) {
    hasTabsSection = true;
    let end = lines.findIndex((l, i) => i > tabStart && /^##\s+/.test(l));
    if (end < 0) end = lines.length;
    for (const line of lines.slice(tabStart + 1, end)) {
      const m = line.match(/^\s*[-*]\s*([^:]+?)\s*(?::\s*(.*))?$/);
      if (!m) continue;
      const tab = m[1].trim();
      if (tabs[tab]) errors.push(`duplicate tab: ${tab}`);
      tabs[tab] = (m[2] || '').split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (Object.keys(tabs).length === 0) errors.push('METRICS.md ## Tabs has no tabs');
  }
  const tableAt = lines.findIndex((l) => /^\|\s*Tab\s*\|\s*Label\s*\|/i.test(l));
  if (tableAt < 0) errors.push('METRICS.md omits the metrics table (| Tab | Label | Tooltip | Formula | Unit | Owner |)');
  else {
    for (let i = tableAt + 2; i < lines.length && lines[i].trim().startsWith('|'); i++) {
      const cols = lines[i].split('|').slice(1, -1).map((c) => c.trim());
      if (cols.length !== 6) { errors.push(`metric row needs 6 columns (tab|label|tooltip|formula|unit|owner): ${lines[i].slice(0, 80)}`); continue; }
      const [tab, label, tooltip, formula, unit, owner] = cols;
      metrics.push({ tab, label, tooltip, formula, unit, owner });
    }
  }
}

if (file && !hasTabsSection) {
  for (const m of metrics) {
    if (!m.tab) continue;
    tabs[m.tab] = tabs[m.tab] || [];
    tabs[m.tab].push(m.label);
  }
}

for (const m of metrics) {
  const where = `${m.tab || '?'} / ${m.label || '?'}`;
  if (!m.tab) errors.push(`metric ${where}: missing tab`);
  else if (!tabs[m.tab]) errors.push(`metric ${where}: tab not declared in ## Tabs`);
  if (!m.label) errors.push(`metric ${where}: missing label`);
  if (placeholder(m.formula)) errors.push(`metric ${where}: missing formula`);
  if (placeholder(m.unit)) errors.push(`metric ${where}: missing unit`);
  const owners = String(m.owner || '').split(/[,/|+]/).map((s) => s.trim().toUpperCase()).filter(Boolean);
  if (owners.length !== 1) errors.push(`metric ${where}: needs exactly one owner (SQL, BE, or FE), got ${m.owner || 'none'}`);
  else if (!OWNERS.has(owners[0])) errors.push(`metric ${where}: owner must be SQL, BE, or FE, got ${m.owner}`);
  if (m.tab && tabs[m.tab] && m.label && !tabs[m.tab].includes(m.label)) errors.push(`metric ${where}: not displayed in tab list (add "${m.label}" to ${m.tab})`);
}
for (const [tab, labels] of Object.entries(tabs)) {
  for (const label of labels) {
    if (!metrics.some((m) => m.tab === tab && m.label === label)) errors.push(`tab ${tab}: listed metric "${label}" has no metrics row`);
  }
}
const seen = new Set();
for (const m of metrics) {
  const key = `${m.tab}\u0000${m.label}`;
  if (seen.has(key)) errors.push(`duplicate metric: ${m.tab} / ${m.label}`);
  seen.add(key);
}

console.log(JSON.stringify({ ok: errors.length === 0, file: file ? path.relative(project, file).split(path.sep).join('/') : null, tabs, metrics: metrics.length, errors }, null, 2));
process.exit(errors.length ? 1 : 0);
