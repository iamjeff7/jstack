import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const jstack = path.join(root, 'scripts', 'jstack.mjs');

export function tempDir(prefix = 'jstack-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}

export function run(args, { cwd = root, expect = null } = {}) {
  const env = { ...process.env };
  delete env.JSTACK_PROJECT;
  delete env.JSTACK_TASK;
  const unwrap = (raw) => {
    const parsed = JSON.parse(raw);
    return parsed && parsed.result && typeof parsed.result === 'object' ? parsed.result : parsed;
  };
  try {
    const stdout = execFileSync(process.execPath, [jstack, ...args], { cwd, encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] });
    const json = unwrap(stdout);
    if (expect !== null && expect !== true && expect !== 0) throw new Error(`expected exit ${expect} but command passed: ${args.join(' ')}`);
    return { code: 0, json, stdout };
  } catch (e) {
    const stdout = e.stdout || '';
    let json = null;
    try { json = unwrap(stdout); } catch { /* raw */ }
    const code = typeof e.status === 'number' ? e.status : 1;
    if (expect !== null && expect !== code) throw new Error(`expected exit ${expect}, got ${code}: ${args.join(' ')}\n${stdout}\n${e.stderr || ''}`);
    return { code, json, stdout, stderr: e.stderr || '' };
  }
}

export function taskFile(project, id = 'demo') {
  return path.join(project, '.jstack', 'tasks', id, 'TASK.md');
}

export function makeTask(project, { id = 'demo', deliverables = 'D1', status = 'OPEN', extra = '' } = {}) {
  const dir = path.join(project, '.jstack', 'tasks', id);
  const section = deliverables === null ? '' : [
    '## Deliverables',
    '',
    `### ${deliverables}: Demo outcome`,
    `Status: ${status}`,
    'Spec: spec.md',
    '',
  ].join('\n');
  write(path.join(dir, 'TASK.md'), [
    `# TASK ${id}`, '',
    `- Id: ${id}`,
    '- Mode: main',
    '- Isolation: main',
    '- Explainer: direct',
    '- Status: active',
    '- Branch: -',
    '- Workdir: .',
    '- Base: -',
    '- Owns: -',
    '- Proof: proof',
    '- Created: 2026-01-01', '',
    '## Intent', '',
    'Demo intent.', '',
    section,
    '## Notes', '',
    '- Demo state.',
    extra,
  ].join('\n'));
  write(path.join(dir, 'PROGRESS.md'), '# PROGRESS\n');
  write(path.join(dir, 'EVIDENCE.md'), '# EVIDENCE\n');
  write(path.join(project, '.jstack', 'STATUS.md'), '# STATUS\n\n## Active tasks\n');
  write(path.join(project, '.jstack', 'DECISIONS.md'), '# DECISIONS\n\n## Decisions\n\n- 2026-01-01: demo decision.\n');
  return dir;
}

export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082', 'hex');

export function writeProof(project, { id = 'demo', deliverable = 'D1', views = ['1440', '768', '390'], journeys = true, shots = null } = {}) {
  const dir = path.join(project, '.jstack', 'tasks', id);
  const shotList = shots || views.map((vp) => ({ file: `proof/shots/${vp}/01_home.png`, route: '/', ...(deliverable ? { deliverable } : {}) }));
  for (const s of shotList) write(path.join(dir, s.file), PNG);
  const results = {
    shots: shotList,
    journeys: journeys ? [{ name: 'home', route: '/', ...(deliverable ? { deliverable } : {}) }] : [],
    asserts: { overflow: { 1440: true, 768: true, 390: true }, consoleErrors: [], netFailures: [], checkErrors: [] },
    shotCoverage: { routes: ['/'], orphanShots: [], pass: true },
  };
  write(path.join(dir, 'proof', 'results.json'), JSON.stringify(results, null, 2));
  const evPath = path.join(dir, 'EVIDENCE.md');
  const prev = fs.existsSync(evPath) ? fs.readFileSync(evPath, 'utf8').replace(/\s*$/, '') : '# EVIDENCE';
  write(evPath, `${prev}\n\n## Shots\n\n${shotList.map((s) => `- ${s.file}`).join('\n')}\n`);
  return results;
}

export function makeGreenProject(project, { id = 'demo', deliverables = null } = {}) {
  const dir = makeTask(project, { id, deliverables });
  write(path.join(project, 'src', 'a.js'), 'export const a = 1;\nexport const aa = 2;\n');
  write(path.join(project, 'src', 'b.js'), 'export const b = 1;\nexport const bb = 2;\n');
  write(path.join(project, 'src', 'c.js'), 'export const c = 1;\nexport const cc = 2;\n');
  write(path.join(dir, 'RESEARCH.md'), [
    '# RESEARCH.md', '',
    '## Destination', '', 'Reach a locked demo spec.', '',
    '## Goal', '', 'Prove the demo pipeline works end to end.', '',
    '## Codebase map', '', '- src/a.js:1 entry', '- src/b.js:1 helper', '- src/c.js:1 util', '',
    '## Source versions', '', '- demo v1, committed 2026-01-01', '',
    '## Flow', '', '1. read a', '2. call b', '3. return c', '',
    '## Files touched', '', '- src/a.js:1 edit', '',
    '## Terms', '', '- demo: small example', '',
    '## Alternatives rejected', '', '- Skip the demo: rejected because coverage matters.', '',
    '## Risks', '', '- Flaky test: rerun twice.', '',
    '## Test plan', '', '- Run node --test and the demo gate.', '',
    '## Not yet specified (fog)', '', '- none right now', '',
    '## Out of scope', '', '- production', '',
    '## Approval', '',
    'Approved: yes',
    'Date: 2026-01-01',
    'By: Test Human',
    'RESEARCH: 000000000000',
    'SPEC: 000000000000',
    'DECISIONS: 000000000000',
    '',
  ].join('\n'));
  write(path.join(dir, 'spec.md'), [
    '# Demo spec', '',
    '## Problem', '', 'Demo problem with enough detail to pass the gate.', '',
    '## Users', '', '- Developer uses the demo.', '',
    '## Scope', '', '- One demo flow.', '',
    '## Non-goals', '', '- No production.', '',
    'no-ui-proof: true',
    'no-ui-proof-reason: demo project has no UI',
    '',
    'Based on RESEARCH.md 000000000000',
    '',
  ].join('\n'));
  write(path.join(dir, 'PLAN.md'), [
    '# PLAN', '',
    '## Tasks', '',
    '### demo task', '',
    '- Done: demo passes with proof and a recorded gate run.', '',
  ].join('\n'));
  run(['sha', project, '--task', id, '--sync'], { expect: 0 });
  const sha = run(['sha', project, '--task', id], { expect: 0 });
  const citeLines = Object.entries(sha.json.cites).map(([c, h]) => `CITE ${c} ${h}`);
  if (citeLines.length) {
    const researchFile = path.join(dir, 'RESEARCH.md');
    fs.appendFileSync(researchFile, `${citeLines.join('\n')}\n`);
    run(['sha', project, '--task', id, '--sync'], { expect: 0 });
  }
  return dir;
}
