/* UI proof lanes. Scripted proof is the default; a login wall may use the
 * EVIDENCE-only lane when the spec records it and EVIDENCE carries the fields.
 * Stdlib only, no writes.
 */
import fs from 'node:fs';

export const REQUIRED_VIEWPORTS = ['1440', '768', '390'];
export const REAL_BROWSER_STRATEGIES = ['playwright', 'browser', 'chrome-devtools', 'puppeteer', 'webdriver', 'cdp', 'selenium'];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const field = (text, name) => (String(text || '').match(new RegExp(`^\\s*-?\\s*${name}:\\s*(.+?)\\s*$`, 'mi')) || [])[1] || '';
const normalizeStrategy = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, '-');
const dirname = (file) => String(file || '').split('/').slice(0, -1).join('/');

export function viewportOf(value) {
  const m = String(value ?? '').match(/\d{3,4}/);
  return m ? Number(m[0]) : null;
}

function folderOf(file) {
  const m = String(file || '').match(/(?:^|\/)(\d{3,4})\//);
  return m ? Number(m[1]) : null;
}

function shotNumber(file) {
  const m = String(file || '').split('/').pop().match(/^(\d\d)_/);
  return m ? Number(m[1]) : null;
}

export function pngInfo(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

export function readUiProofEscape(specText = '') {
  return {
    evidenceOnly: /^ui-proof:\s*evidence-only\s*$/m.test(specText),
    noUi: /^no-ui-proof:\s*true\s*$/m.test(specText),
    reason: (specText.match(/^(?:ui-proof|no-ui-proof)-reason:\s*(.+?)\s*$/m) || [])[1] || null,
  };
}

export function readVisualGateEscape(specText = '') {
  const lane = readUiProofEscape(specText);
  const width = (specText.match(/^working-width:\s*(\d{3,4})\s*$/m) || [])[1];
  return {
    noUi: lane.noUi,
    notApplicable: /^visual-gate:\s*not-applicable\s*$/m.test(specText),
    reason: (specText.match(/^visual-gate-reason:\s*(.+?)\s*$/m) || [])[1] || null,
    workingWidth: width ? Number(width) : null,
  };
}

export function normalizeShots(shots = {}) {
  if (Array.isArray(shots)) return shots.filter(Boolean).map((s) => (typeof s === 'string' ? { file: s } : { ...s }));
  if (shots && typeof shots === 'object') {
    return Object.entries(shots).map(([file, meta]) => ({ file, ...(meta && typeof meta === 'object' ? meta : {}) }));
  }
  return [];
}

export function lintShotMeta(shots = {}) {
  const errors = [];
  for (const s of normalizeShots(shots)) {
    const file = s.file || '(shot without file)';
    if (!String(s.state || '').trim()) errors.push(`shot ${file} needs state: <what is on screen>`);
    const vp = viewportOf(s.viewport);
    if (!vp) errors.push(`shot ${file} needs viewport: <pixel width>`);
    else {
      const folder = folderOf(file);
      if (folder && folder !== vp) errors.push(`shot ${file} viewport ${vp} does not match its folder ${folder}`);
    }
    const strategy = normalizeStrategy(s.strategy);
    if (!strategy) errors.push(`shot ${file} needs strategy: <real browser capture tool>`);
    else if (!REAL_BROWSER_STRATEGIES.includes(strategy)) {
      errors.push(`shot ${file} strategy must be a real browser capture (${REAL_BROWSER_STRATEGIES.join(', ')}); hand-written mockups and static renders do not count, got: ${strategy}`);
    }
    const proves = String(s.proves || '').trim();
    if (!proves) errors.push(`shot ${file} needs proves: <what the shot proves>`);
    else if (proves.length < 12 || /^(screenshot|proof|shot|image)$/i.test(proves)) {
      errors.push(`shot ${file} proves is too vague; say what the shot proves`);
    }
  }
  return errors;
}

export function lintEvidenceShotLines(evidenceText = '', shots = {}) {
  const errors = [];
  const lines = String(evidenceText || '').split(/\r?\n/);
  for (const s of normalizeShots(shots)) {
    const file = s.file || '';
    const short = file.split('/').slice(-2).join('/');
    const matches = lines.filter((l) => file && (l.includes(file) || (short && l.includes(short))));
    const line = matches.find((l) => l.includes('|')) || matches[0];
    if (!line) continue; // the path cross-check reports omissions once
    const pipeFields = {};
    for (const part of line.split('|').slice(1)) {
      const m = part.match(/^\s*([A-Za-z ]+):\s*(.+?)\s*$/);
      if (m) pipeFields[m[1].trim().toLowerCase()] = m[2];
    }
    for (const key of ['state', 'viewport', 'strategy', 'proves']) {
      if (!pipeFields[key]) errors.push(`EVIDENCE.md shot line ${file} needs ${key}: <value>`);
    }
    if (pipeFields.viewport && viewportOf(pipeFields.viewport) !== viewportOf(s.viewport)) {
      errors.push(`EVIDENCE.md shot line ${file} viewport does not match results.json`);
    }
    if (pipeFields.strategy && normalizeStrategy(pipeFields.strategy) !== normalizeStrategy(s.strategy)) {
      errors.push(`EVIDENCE.md shot line ${file} strategy does not match results.json`);
    }
  }
  return errors;
}

export function lintVisualGate({ results = {}, specText = '', artifact = () => null } = {}) {
  const errors = [];
  const lane = readVisualGateEscape(specText);
  if (lane.noUi) return { ok: true, skipped: 'no-ui-proof', errors };
  if (lane.notApplicable) {
    if (!lane.reason) errors.push('visual-gate: not-applicable needs visual-gate-reason in spec.md');
    return { ok: errors.length === 0, skipped: errors.length ? null : 'not-applicable', errors };
  }
  const vg = results.visualGate;
  if (!vg || typeof vg !== 'object') {
    errors.push('missing visualGate in results.json: two consecutive shots of the real dialog before and after the fix at the working width (see design/ui-proof.md A3)');
    return { ok: false, errors };
  }
  const width = viewportOf(vg.workingWidth);
  if (!width) errors.push('visualGate.workingWidth must be a pixel width');
  else if (lane.workingWidth && width !== lane.workingWidth) errors.push(`visualGate.workingWidth ${width} does not match spec working-width ${lane.workingWidth}`);
  if (vg.pass !== true) errors.push('visualGate.pass must be true');
  if (!String(vg.state || '').trim()) errors.push('visualGate.state needs the dialog state shown');
  const strategy = normalizeStrategy(vg.strategy);
  if (!REAL_BROWSER_STRATEGIES.includes(strategy)) {
    errors.push(`visualGate.strategy must be a real browser capture (${REAL_BROWSER_STRATEGIES.join(', ')}), got: ${strategy || '(empty)'}`);
  }

  const byFile = new Map(normalizeShots(results.shots).map((s) => [s.file, s]));
  for (const side of ['before', 'after']) {
    const file = vg[side];
    if (!file) { errors.push(`visualGate.${side} needs a shot path`); continue; }
    const shot = byFile.get(file);
    if (!shot) { errors.push(`visualGate.${side} is not in results.shots: ${file}`); continue; }
    if (!new RegExp(side, 'i').test(String(shot.state || ''))) errors.push(`visualGate.${side} shot state must say ${side}: ${file}`);
    if (width && viewportOf(shot.viewport) !== width) errors.push(`visualGate.${side} shot viewport must be the working width ${width}: ${file}`);
    if (width && folderOf(file) !== width) errors.push(`visualGate.${side} shot folder must be shots/${width}/: ${file}`);
    const resolved = artifact(file);
    if (!resolved) { errors.push(`visualGate.${side} shot file missing: ${file}`); continue; }
    let info = null;
    try { info = pngInfo(fs.readFileSync(resolved)); } catch { info = null; }
    if (!info) errors.push(`visualGate.${side} must be a real PNG screenshot: ${file}`);
    else if (width && info.width !== width) errors.push(`visualGate.${side} PNG width ${info.width} != working width ${width}: ${file}`);
  }
  const a = shotNumber(vg.before);
  const b = shotNumber(vg.after);
  if (a === null || b === null) errors.push('visualGate before/after need NN_name.png names');
  else if (b !== a + 1) errors.push(`visualGate before/after must be consecutive shots: ${vg.before} then ${vg.after}`);
  if (vg.before && vg.after && dirname(vg.before) !== dirname(vg.after)) errors.push('visualGate before/after must live in the same viewport folder');
  return { ok: errors.length === 0, errors };
}

export function lintEvidenceVisualGate(evidenceText = '', { visualGate = null, artifact = null } = {}) {
  const errors = [];
  const lines = String(evidenceText || '').split(/\r?\n/);
  const at = lines.findIndex((l) => /^##\s+Visual gate\s*$/i.test(l));
  if (at < 0) return ['EVIDENCE.md needs a "## Visual gate" section with the before/after shots embedded'];
  let end = lines.findIndex((l, i) => i > at && /^##\s+/.test(l));
  if (end < 0) end = lines.length;
  const body = lines.slice(at + 1, end).join('\n');

  const width = viewportOf(field(body, 'Working width'));
  if (!width) errors.push('EVIDENCE.md Visual gate needs "- Working width: <px>"');
  else if (visualGate && viewportOf(visualGate.workingWidth) && width !== viewportOf(visualGate.workingWidth)) {
    errors.push('EVIDENCE.md Visual gate working width does not match results.json');
  }
  if (!field(body, 'State')) errors.push('EVIDENCE.md Visual gate needs "- State: <dialog state>"');
  if (!REAL_BROWSER_STRATEGIES.includes(normalizeStrategy(field(body, 'Strategy')))) {
    errors.push(`EVIDENCE.md Visual gate needs "- Strategy: <real browser capture>" (${REAL_BROWSER_STRATEGIES.join(', ')})`);
  }
  const paths = {};
  for (const side of ['Before', 'After']) {
    const line = field(body, side);
    if (!line) { errors.push(`EVIDENCE.md Visual gate needs "- ${side}: ![${side.toLowerCase()}](<shot path>)"`); continue; }
    const m = line.match(/!\[[^\]]*\]\(([^)]+)\)/);
    if (!m) { errors.push(`EVIDENCE.md Visual gate ${side} must embed the image, not only a path`); continue; }
    paths[side.toLowerCase()] = m[1];
    const expected = visualGate && visualGate[side.toLowerCase()];
    if (expected && m[1] !== expected) errors.push(`EVIDENCE.md Visual gate ${side} image does not match results.json ${expected}`);
  }
  if (!field(body, 'Proves')) errors.push('EVIDENCE.md Visual gate needs "- Proves: <what the pair proves>"');
  if (paths.before && paths.after) {
    if (dirname(paths.before) !== dirname(paths.after)) errors.push('EVIDENCE.md Visual gate before/after must live in the same viewport folder');
    const a = shotNumber(paths.before);
    const b = shotNumber(paths.after);
    if (a === null || b === null) errors.push('EVIDENCE.md Visual gate before/after need NN_name.png names');
    else if (b !== a + 1) errors.push(`EVIDENCE.md Visual gate before/after must be consecutive shots: ${paths.before} then ${paths.after}`);
    if (width && folderOf(paths.before) !== width) errors.push(`EVIDENCE.md Visual gate Before must live under shots/${width}/`);
    if (artifact && width) {
      for (const side of ['before', 'after']) {
        const resolved = artifact(paths[side]);
        if (!resolved) { errors.push(`EVIDENCE.md Visual gate ${side} image missing: ${paths[side]}`); continue; }
        let info = null;
        try { info = pngInfo(fs.readFileSync(resolved)); } catch { info = null; }
        if (!info) errors.push(`EVIDENCE.md Visual gate ${side} must be a real PNG screenshot: ${paths[side]}`);
        else if (info.width !== width) errors.push(`EVIDENCE.md Visual gate ${side} PNG width ${info.width} != working width ${width}`);
      }
    }
  }
  return errors;
}

export function lintEvidenceUiProof(evidenceText = '', { specText = '' } = {}) {
  const errors = [];

  const viewport = field(evidenceText, 'Viewport');
  if (!viewport) errors.push('EVIDENCE.md needs "- Viewport: 1440, 768, 390" for the evidence-only UI lane');
  else {
    const tiers = viewport.match(/\d{3,4}/g) || [];
    for (const vp of REQUIRED_VIEWPORTS) {
      if (!tiers.includes(vp)) errors.push(`EVIDENCE.md evidence-only lane missing viewport ${vp}`);
    }
  }

  const asserts = field(evidenceText, 'Measured asserts');
  if (!asserts) errors.push('EVIDENCE.md needs "- Measured asserts: ..." with the measured DOM numbers');
  else if (!/\d/.test(asserts)) errors.push('EVIDENCE.md Measured asserts needs numbers, not a claim');

  const consoleStatus = field(evidenceText, 'Console status');
  if (!consoleStatus) errors.push('EVIDENCE.md needs "- Console status: ..." for the evidence-only UI lane');
  else if (!/^(clean|none|no errors?)\b/i.test(consoleStatus) && !/(^|\D)0\s+errors?\b/i.test(consoleStatus)) {
    errors.push(`EVIDENCE.md Console status must be clean, got: ${consoleStatus.slice(0, 80)}`);
  }

  const commit = field(evidenceText, 'Commit under test').replace(/`/g, '');
  if (!commit) errors.push('EVIDENCE.md needs "- Commit under test: <sha>" for the evidence-only UI lane');
  else if (!/^[0-9a-f]{7,40}$/i.test(commit)) errors.push(`EVIDENCE.md Commit under test must be a 7-40 char hex SHA, got: ${commit.slice(0, 80)}`);

  const lane = readVisualGateEscape(specText);
  if (lane.notApplicable) {
    if (!lane.reason) errors.push('visual-gate: not-applicable needs visual-gate-reason in spec.md');
  } else {
    errors.push(...lintEvidenceVisualGate(evidenceText, { visualGate: lane.workingWidth ? { workingWidth: lane.workingWidth } : null }));
  }
  return errors;
}

const finite = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const roundPx = (n) => Math.round(n * 100) / 100;
const EDGES = ['left', 'right', 'top', 'bottom', 'none'];
const BOX_EPS = 0.5;

function rectOf(value) {
  if (!value || typeof value !== 'object') return null;
  const out = {};
  for (const key of ['left', 'right', 'top', 'bottom']) {
    const n = finite(value[key]);
    if (n === null) return null;
    out[key] = n;
  }
  return out;
}

function worstOverflow({ ancestor, control, scrollWidth, clientWidth, scrollHeight, clientHeight }) {
  const candidates = [
    { edge: 'left', px: ancestor.left - control.left },
    { edge: 'right', px: control.right - ancestor.right },
    { edge: 'top', px: ancestor.top - control.top },
    { edge: 'bottom', px: control.bottom - ancestor.bottom },
    { edge: 'right', px: scrollWidth - clientWidth },
    { edge: 'bottom', px: scrollHeight - clientHeight },
  ];
  let best = { edge: 'none', px: 0 };
  for (const c of candidates) if (c.px > best.px + 1e-9) best = { edge: c.edge, px: c.px };
  return best;
}

/* Box-level responsive proof: numbers per viewport, not one overflow boolean.
 * Every in-scope control must sit inside its nearest clipping ancestor on both
 * axes, and its scroll box must fit its client box. Also the two-strike rule:
 * a repeated human correction of one defect class needs a new assertion.
 */
export function lintResponsiveProof({ results = {}, specText = '' } = {}) {
  const errors = [];
  const lane = readUiProofEscape(specText);
  if (lane.noUi) return { ok: true, skipped: 'no-ui-proof', errors };
  const asserts = results.asserts;
  if (!asserts || typeof asserts !== 'object') return { ok: false, errors };
  const responsive = asserts.responsive;
  if (!responsive || typeof responsive !== 'object' || Array.isArray(responsive)) {
    errors.push('missing asserts.responsive: per-viewport numbers for document overflow, dialog overflow and worst inner-control overflow (see design/ui-proof.md A4)');
    return { ok: false, errors };
  }
  for (const vp of REQUIRED_VIEWPORTS) {
    if (!responsive[vp] || typeof responsive[vp] !== 'object') errors.push(`asserts.responsive[${vp}] missing: measure document, dialog and every in-scope control at ${vp}`);
  }

  for (const [vp, entry] of Object.entries(responsive)) {
    if (!entry || typeof entry !== 'object') { errors.push(`asserts.responsive[${vp}] must be an object`); continue; }
    let vpWorst = 0;
    let vpEdge = 'none';
    let vpSelector = '';
    const bump = (px, edge, selector) => {
      if (px > vpWorst + 1e-9) { vpWorst = px; vpEdge = edge; vpSelector = selector; }
    };

    const doc = entry.document;
    if (!doc || typeof doc !== 'object') errors.push(`asserts.responsive[${vp}].document needs scrollWidth and clientWidth`);
    else {
      const sw = finite(doc.scrollWidth);
      const cw = finite(doc.clientWidth);
      if (sw === null || cw === null) errors.push(`asserts.responsive[${vp}].document needs numeric scrollWidth and clientWidth`);
      else {
        const px = sw - cw;
        if (px > BOX_EPS) errors.push(`asserts.responsive[${vp}].document overflows by ${roundPx(px)}px (scrollWidth ${sw} > clientWidth ${cw})`);
        bump(px, 'right', 'document');
      }
    }

    const dialog = entry.dialog;
    if (dialog === 'n/a' || dialog === null) {
      if (!String(entry.dialogReason || '').trim()) errors.push(`asserts.responsive[${vp}].dialog is n/a without dialogReason`);
    } else if (!dialog || typeof dialog !== 'object') {
      errors.push(`asserts.responsive[${vp}].dialog needs scrollWidth and clientWidth, or "n/a" plus dialogReason`);
    } else {
      const sw = finite(dialog.scrollWidth);
      const cw = finite(dialog.clientWidth);
      if (sw === null || cw === null) errors.push(`asserts.responsive[${vp}].dialog needs numeric scrollWidth and clientWidth`);
      else {
        const px = sw - cw;
        if (px > BOX_EPS) errors.push(`asserts.responsive[${vp}].dialog overflows by ${roundPx(px)}px (scrollWidth ${sw} > clientWidth ${cw})`);
        bump(px, 'right', 'dialog');
      }
    }

    const measured = [];
    if (!Array.isArray(entry.controls) || entry.controls.length === 0) {
      errors.push(`asserts.responsive[${vp}].controls needs at least one in-scope control with boxes measured`);
    } else {
      entry.controls.forEach((c, i) => {
        const label = `asserts.responsive[${vp}].controls[${i}]`;
        const sel = String(c?.selector || '').trim();
        const named = sel || '(no selector)';
        if (!sel) errors.push(`${label} needs selector`);
        if (!String(c?.ancestor?.selector || '').trim()) errors.push(`${label} (${named}) needs ancestor.selector, the nearest clipping ancestor`);
        const ancestor = rectOf(c?.ancestor?.rect);
        if (!ancestor) errors.push(`${label} (${named}) needs ancestor.rect with numeric left/right/top/bottom`);
        const control = rectOf(c?.control?.rect);
        if (!control) errors.push(`${label} (${named}) needs control.rect with numeric left/right/top/bottom`);
        const sw = finite(c?.control?.scrollWidth);
        const cw = finite(c?.control?.clientWidth);
        const sh = finite(c?.control?.scrollHeight);
        const ch = finite(c?.control?.clientHeight);
        if (sw === null || cw === null) errors.push(`${label} (${named}) needs numeric control.scrollWidth and control.clientWidth`);
        if (sh === null || ch === null) errors.push(`${label} (${named}) needs numeric control.scrollHeight and control.clientHeight`);
        const claimedPx = finite(c?.overflowPx);
        if (claimedPx === null || claimedPx < 0) errors.push(`${label} (${named}) needs a non-negative numeric overflowPx`);
        const claimedEdge = String(c?.edge || '').trim();
        if (!EDGES.includes(claimedEdge)) errors.push(`${label} (${named}) edge must be left, right, top, bottom or none`);
        if (!ancestor || !control || sw === null || cw === null || sh === null || ch === null) return;
        const worst = worstOverflow({ ancestor, control, scrollWidth: sw, clientWidth: cw, scrollHeight: sh, clientHeight: ch });
        measured.push({ selector: named, ...worst });
        if (worst.px > BOX_EPS) {
          errors.push(`${label} (${named}) clips by ${roundPx(worst.px)}px at the ${worst.edge} edge: control rect [${control.left}, ${control.top}, ${control.right}, ${control.bottom}] outside ancestor [${ancestor.left}, ${ancestor.top}, ${ancestor.right}, ${ancestor.bottom}], scroll ${sw}/${cw} x, ${sh}/${ch} y`);
        }
        if (claimedPx !== null && Math.abs(claimedPx - worst.px) > BOX_EPS) errors.push(`${label} (${named}) overflowPx ${claimedPx} does not match measured ${roundPx(worst.px)}px`);
        const wantEdge = worst.px > BOX_EPS ? worst.edge : 'none';
        if (claimedEdge && claimedEdge !== wantEdge) errors.push(`${label} (${named}) edge ${claimedEdge} does not match measured ${wantEdge}`);
        bump(worst.px, worst.edge, named);
      });

      const wc = entry.worstControl;
      if (!wc || typeof wc !== 'object') errors.push(`asserts.responsive[${vp}].worstControl needs {selector, overflowPx, edge}`);
      else {
        if (!String(wc.selector || '').trim()) errors.push(`asserts.responsive[${vp}].worstControl needs selector`);
        const wpx = finite(wc.overflowPx);
        if (wpx === null || wpx < 0) errors.push(`asserts.responsive[${vp}].worstControl needs a non-negative numeric overflowPx`);
        const wedge = String(wc.edge || '').trim();
        if (!EDGES.includes(wedge)) errors.push(`asserts.responsive[${vp}].worstControl edge must be left, right, top, bottom or none`);
        if (measured.length) {
          const max = measured.reduce((a, b) => (b.px > a.px ? b : a), measured[0]);
          if (wpx !== null && Math.abs(wpx - max.px) > BOX_EPS) errors.push(`asserts.responsive[${vp}].worstControl overflowPx ${wpx} does not match measured worst ${roundPx(max.px)}px (${max.selector})`);
          const wantEdge = max.px > BOX_EPS ? max.edge : 'none';
          if (wedge && wedge !== wantEdge) errors.push(`asserts.responsive[${vp}].worstControl edge ${wedge} does not match measured ${wantEdge}`);
        }
      }
    }

    const claimed = asserts.overflow && typeof asserts.overflow === 'object' ? asserts.overflow[vp] : undefined;
    if (claimed === true && vpWorst > BOX_EPS) {
      errors.push(`asserts.overflow[${vp}] claims true but responsive proof measures ${roundPx(vpWorst)}px overflow (${vpSelector || 'control'}, ${vpEdge} edge)`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function lintHumanCorrections(results = {}) {
  const errors = [];
  const list = results.humanCorrections;
  if (list === undefined) return errors;
  if (!Array.isArray(list)) return ['humanCorrections must be an array of {class, correction, assertion}'];
  const byClass = new Map();
  list.forEach((c, i) => {
    const label = `humanCorrections[${i}]`;
    const cls = String(c?.class || '').trim();
    const correction = String(c?.correction || '').trim();
    const assertion = String(c?.assertion || '').trim();
    if (!cls) errors.push(`${label} needs class: <defect class>`);
    if (!correction) errors.push(`${label} needs correction: <what the human corrected>`);
    if (!assertion) errors.push(`${label} needs assertion: <the assertion that would have caught it>`);
    if (!cls) return;
    const key = cls.toLowerCase();
    const prior = byClass.get(key) || [];
    if (prior.length >= 1) {
      if (!assertion) errors.push(`two-strike rule: class "${cls}" corrected again without a new assertion`);
      else if (prior.includes(assertion)) errors.push(`two-strike rule: class "${cls}" repeats assertion "${assertion}"; add an assertion that would have caught this correction`);
    }
    if (assertion) prior.push(assertion);
    byClass.set(key, prior);
  });
  return errors;
}

export function lintProofVisuals({ results = {}, evidenceText = '', specText = '', artifact = () => null } = {}) {
  const errors = [];
  errors.push(...lintShotMeta(results.shots));
  if (evidenceText) errors.push(...lintEvidenceShotLines(evidenceText, results.shots));
  const visualGate = lintVisualGate({ results, specText, artifact });
  errors.push(...visualGate.errors);
  if (visualGate.ok && !visualGate.skipped && results.visualGate && evidenceText) {
    errors.push(...lintEvidenceVisualGate(evidenceText, { visualGate: results.visualGate, artifact }));
  }
  return { errors, visualGate };
}
