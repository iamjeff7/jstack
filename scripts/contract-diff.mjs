#!/usr/bin/env node
/* Shared contract diff. Static exact check, both directions. No deps.
 * Call when: API routes or contract.json changed, or gate demands it.
 * Do not call: for live payload probes, those stay project-specific.
 * Usage: node scripts/contract-diff.mjs --contract <contract.json> --src <apiDir> [--out <result.json>]
 * Reads contract file plus C# sources. Writes result file only with --out.
 * Output: JSON { contract, routes, onlyInContract, onlyInCode, exact } on stdout. Exit 0 exact, 1 drift.
 */
import fs from 'node:fs';
import path from 'node:path';

function args() {
  const out = {};
  for (let i = 2; i < process.argv.length; i += 2) out[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
  return out;
}

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'obj' || e.name === 'bin') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.name.endsWith('.cs')) acc.push(p);
  }
  return acc;
}

const { contract: contractPath, src: srcDir, out: outPath } = args();
if (!contractPath || !srcDir) {
  console.error('usage: node contract-diff.mjs --contract <contract.json> --src <apiDir> [--out <result.json>]');
  process.exit(2);
}

const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
const files = walk(srcDir);
const codeRoutes = new Set();
const hits = [];
const mapRe = /\bMap(Get|Post|Put|Delete|Patch)\(\s*"([^"]+)"/g;
const attrRe = /\bHttp(Get|Post|Put|Delete|Patch)(?:\(\s*"([^"]*)"\s*\))?/g;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = mapRe.exec(src))) {
    codeRoutes.add(`${m[1].toUpperCase()} ${m[2]}`);
    hits.push({ file: path.relative(srcDir, f), route: `${m[1].toUpperCase()} ${m[2]}` });
  }
  while ((m = attrRe.exec(src))) {
    if (m[2]) {
      codeRoutes.add(`${m[1].toUpperCase()} ${m[2]}`);
      hits.push({ file: path.relative(srcDir, f), route: `${m[1].toUpperCase()} ${m[2]}` });
    }
  }
}

const norm = (s) => s.replace(/\{[^}]+\}/g, '{id}');
const contracted = new Set(contract.routes.map((r) => `${r.method.toUpperCase()} ${r.path}`));
const codeNorm = new Set([...codeRoutes].map(norm));
const onlyInContract = [...contracted].filter((r) => ![...codeNorm].some((c) => norm(c) === norm(r)));
const onlyInCode = [...codeNorm].filter((c) => ![...contracted].some((r) => norm(r) === norm(c)));
const codeOnlyReal = onlyInCode.filter((c) => !c.includes('/}') && !c.endsWith('/'));

const result = {
  contract: contractPath,
  routes: contract.routes.length,
  onlyInContract,
  onlyInCode: codeOnlyReal,
  exact: onlyInContract.length === 0 && codeOnlyReal.length === 0,
  scannedFiles: files.length,
};
const text = JSON.stringify(result, null, 2);
if (outPath) fs.writeFileSync(outPath, text);
console.log(text);
process.exit(result.exact ? 0 : 1);
