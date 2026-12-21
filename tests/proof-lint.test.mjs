import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { editProof, makeTask, png, run, taskFile, tempDir, write, writeProof } from './helpers.mjs';

test('proof-lint accepts untagged proof and reports shots without deliverable state', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
  assert.equal(out.json.shots, 5);
  assert.equal(out.json.deliverables, undefined);
});

test('proof-lint fails a shot without state, a real strategy, or a real proves claim', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => {
    delete r.shots[0].state;
    r.shots[0].strategy = 'mockup';
    r.shots[0].proves = 'screenshot';
  });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  const text = JSON.stringify(out.json);
  assert.match(text, /needs state/);
  assert.match(text, /hand-written mockups/);
  assert.match(text, /proves is too vague/);
});

test('proof-lint fails proof without the before/after visual gate', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => { delete r.visualGate; });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /missing visualGate/);
});

test('proof-lint fails a visual gate whose before/after are not consecutive', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => { r.visualGate.after = r.visualGate.before; });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /must be consecutive shots/);
});

test('proof-lint fails a visual gate whose PNG width is not the working width', () => {
  const project = tempDir();
  makeTask(project);
  const results = writeProof(project);
  write(path.join(project, '.jstack', 'tasks', 'demo', results.visualGate.after), png(390));
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /PNG width 390 != working width 1440/);
});

test('proof-lint fails a visual gate without embedded before/after images in EVIDENCE', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  const ev = path.join(project, '.jstack', 'tasks', 'demo', 'EVIDENCE.md');
  fs.writeFileSync(ev, fs.readFileSync(ev, 'utf8').split('## Visual gate')[0]);
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /Visual gate.*section with the before\/after shots embedded/);
});

test('proof-lint allows visual-gate: not-applicable only with a reason', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  const spec = path.join(project, '.jstack', 'tasks', 'demo', 'SPEC.md');
  write(spec, 'visual-gate: not-applicable\n');
  const refused = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(refused.json), /visual-gate-reason/);
  write(spec, 'visual-gate: not-applicable\nvisual-gate-reason: backend-only change, no rendered interface\n');
  const allowed = run(['proof', project, '--task', 'demo']);
  assert.equal(allowed.code, 0, allowed.stdout);
});

test('proof-lint fails a visual gate whose width disagrees with the spec working-width', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  write(path.join(project, '.jstack', 'tasks', 'demo', 'SPEC.md'), 'working-width: 1280\n');
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /does not match spec working-width 1280/);
});

test('proof-lint passes the corrected box-level proof', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
});

test('proof-lint fails inner-control clipping case 1 even when document overflow passes', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => {
    const e = r.asserts.responsive['390'];
    e.controls[0] = {
      selector: '.sort-label',
      ancestor: { selector: '.toolbar', rect: { left: 16, right: 374, top: 100, bottom: 140 } },
      control: { rect: { left: 16, right: 386, top: 104, bottom: 136 }, scrollWidth: 40, clientWidth: 28, scrollHeight: 20, clientHeight: 32 },
      edge: 'right',
      overflowPx: 12,
    };
    e.worstControl = { selector: '.sort-label', overflowPx: 12, edge: 'right' };
  });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  const text = JSON.stringify(out.json);
  assert.match(text, /clips by 12px at the right edge/);
  assert.match(text, /asserts\.overflow\[390\] claims true but responsive proof measures 12px/);
});

test('proof-lint fails left-edge clipping case 2 from flex geometry after a text-only change', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => {
    const e = r.asserts.responsive['390'];
    e.controls[0] = {
      selector: '.focus-row',
      ancestor: { selector: '.focus-field', rect: { left: 55, right: 335.8, top: 200, bottom: 240 } },
      control: { rect: { left: 5.8, right: 335.8, top: 204, bottom: 236 }, scrollWidth: 330, clientWidth: 330, scrollHeight: 32, clientHeight: 32 },
      edge: 'left',
      overflowPx: 49.2,
    };
    e.worstControl = { selector: '.focus-row', overflowPx: 49.2, edge: 'left' };
  });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /clips by 49\.2px at the left edge/);
});

test('proof-lint fails a responsive proof without per-viewport numbers', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => { delete r.asserts.responsive['768']; });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /asserts\.responsive\[768\] missing/);
});

test('proof-lint fails a responsive entry without dialog numbers', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => { delete r.asserts.responsive['390'].dialog; });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /asserts\.responsive\[390\]\.dialog needs/);
});

test('proof-lint fails a worstControl summary that understates the boxes', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => {
    const e = r.asserts.responsive['390'];
    e.controls[0].control.rect.right = e.controls[0].ancestor.rect.right + 18;
    e.controls[0].overflowPx = 18;
    e.controls[0].edge = 'right';
    e.worstControl = { selector: '.settings-footer .apply', overflowPx: 0, edge: 'none' };
  });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /worstControl overflowPx 0 does not match measured worst 18px/);
});

test('proof-lint skips box-level responsive proof for the no-ui lane', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => { delete r.asserts.responsive; });
  write(path.join(project, '.jstack', 'tasks', 'demo', 'SPEC.md'), 'no-ui-proof: true\nno-ui-proof-reason: backend-only change\n');
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
});

test('proof-lint fails a repeated human correction without a new assertion', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => {
    r.humanCorrections = [
      { class: 'inner-control clipping', correction: 'sort label wrapped at 390', assertion: 'control rect within ancestor' },
      { class: 'inner-control clipping', correction: 'focus value clipped at 390', assertion: 'control rect within ancestor' },
    ];
  });
  const out = run(['proof', project, '--task', 'demo'], { expect: 1 });
  assert.match(JSON.stringify(out.json), /two-strike rule: class .*inner-control clipping.* repeats assertion/);
});

test('proof-lint accepts a repeated correction once a new assertion is added', () => {
  const project = tempDir();
  makeTask(project);
  writeProof(project);
  editProof(project, (r) => {
    r.humanCorrections = [
      { class: 'inner-control clipping', correction: 'sort label wrapped at 390', assertion: 'control rect within ancestor' },
      { class: 'inner-control clipping', correction: 'focus value clipped at 390', assertion: 'focus row width <= field content box' },
    ];
  });
  const out = run(['proof', project, '--task', 'demo']);
  assert.equal(out.code, 0, out.stdout);
});
