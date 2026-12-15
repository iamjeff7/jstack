import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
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

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

export function png(width, height = 1) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = zlib.deflateSync(Buffer.alloc((1 + width * 3) * height));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function resultsFile(project, id = 'demo') {
  return path.join(project, '.jstack', 'tasks', id, 'proof', 'results.json');
}

export function editProof(project, fn, id = 'demo') {
  const file = resultsFile(project, id);
  const results = JSON.parse(fs.readFileSync(file, 'utf8'));
  fn(results);
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  return results;
}

function responsiveProof(vp) {
  const width = Number(vp);
  const inner = Math.max(0, width - 32);
  return {
    document: { scrollWidth: width, clientWidth: width },
    dialog: { scrollWidth: Math.min(width, 1180), clientWidth: Math.min(width, 1180) },
    controls: [
      {
        selector: '.settings-footer .apply',
        ancestor: { selector: '.settings-footer', rect: { left: 16, right: width - 16, top: 600, bottom: 660 } },
        control: { rect: { left: 16, right: width - 16, top: 604, bottom: 656 }, scrollWidth: inner, clientWidth: inner, scrollHeight: 52, clientHeight: 52 },
        edge: 'none',
        overflowPx: 0,
      },
    ],
    worstControl: { selector: '.settings-footer .apply', overflowPx: 0, edge: 'none' },
  };
}

export function writeProof(project, { id = 'demo', deliverable = 'D1', views = ['1440', '768', '390'], journeys = true, shots = null, visualGate = true, workingWidth = 1440 } = {}) {
  const dir = path.join(project, '.jstack', 'tasks', id);
  const shotList = shots
    ? shots.map((s) => (typeof s === 'string' ? { file: s } : { ...s }))
    : views.map((vp) => ({
      file: `proof/shots/${vp}/01_home.png`,
      route: '/',
      state: `home at ${vp}`,
      viewport: Number(vp),
      strategy: 'playwright',
      proves: `home route renders at ${vp} without overflow`,
      ...(deliverable ? { deliverable } : {}),
    }));

  let gate = null;
  if (visualGate === true && !shots && views.includes(String(workingWidth))) {
    const before = {
      file: `proof/shots/${workingWidth}/02_dialog-before.png`,
      route: '/',
      state: 'settings dialog open, before fix',
      viewport: workingWidth,
      strategy: 'playwright',
      proves: 'the save button overlaps the dialog footer before the fix',
      ...(deliverable ? { deliverable } : {}),
    };
    const after = {
      file: `proof/shots/${workingWidth}/03_dialog-after.png`,
      route: '/',
      state: 'settings dialog open, after fix',
      viewport: workingWidth,
      strategy: 'playwright',
      proves: 'the save button sits inside the dialog footer after the fix',
      ...(deliverable ? { deliverable } : {}),
    };
    shotList.push(before, after);
    gate = {
      workingWidth,
      state: 'settings dialog open',
      strategy: 'playwright',
      before: before.file,
      after: after.file,
      pass: true,
    };
  } else if (visualGate && visualGate !== true) {
    gate = visualGate;
  }

  for (const s of shotList) write(path.join(dir, s.file), png(Number(s.viewport) || folderWidth(s.file) || workingWidth));
  const results = {
    shots: shotList,
    journeys: journeys ? [{ name: 'home', route: '/', ...(deliverable ? { deliverable } : {}) }] : [],
    asserts: {
      overflow: { 1440: true, 768: true, 390: true },
      responsive: { 1440: responsiveProof(1440), 768: responsiveProof(768), 390: responsiveProof(390) },
      consoleErrors: [],
      netFailures: [],
      checkErrors: [],
    },
    shotCoverage: { routes: ['/'], orphanShots: [], pass: true },
    ...(gate ? { visualGate: gate } : {}),
  };
  write(path.join(dir, 'proof', 'results.json'), JSON.stringify(results, null, 2));
  const evPath = path.join(dir, 'EVIDENCE.md');
  const prev = fs.existsSync(evPath) ? fs.readFileSync(evPath, 'utf8').replace(/\s*$/, '') : '# EVIDENCE';
  const shotLines = shotList.map((s) => `- ${s.file} | state: ${s.state || 'demo state'} | viewport: ${s.viewport || folderWidth(s.file) || workingWidth} | strategy: ${s.strategy || 'playwright'} | proves: ${s.proves || 'demo shot proves the demo state'}`);
  const gateBlock = gate
    ? ['', '## Visual gate', '', `- Working width: ${gate.workingWidth}`, `- State: ${gate.state}`, `- Strategy: ${gate.strategy}`, `- Before: ![before: ${gate.state}](${gate.before})`, `- After: ![after: ${gate.state}](${gate.after})`, '- Proves: the dialog footer is fixed without overlap'].join('\n')
    : '';
  write(evPath, `${prev}\n\n## Shots\n\n${shotLines.join('\n')}\n${gateBlock}\n`);
  return results;
}

function folderWidth(file) {
  const m = String(file || '').match(/(?:^|\/)(\d{3,4})\//);
  return m ? Number(m[1]) : null;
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
