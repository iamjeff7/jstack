/* UI proof lanes. Scripted proof is the default; a login wall may use the
 * EVIDENCE-only lane when the spec records it and EVIDENCE carries the fields.
 * No deps, no writes.
 */

export const REQUIRED_VIEWPORTS = ['1440', '768', '390'];

export function readUiProofEscape(specText = '') {
  return {
    evidenceOnly: /^ui-proof:\s*evidence-only\s*$/m.test(specText),
    noUi: /^no-ui-proof:\s*true\s*$/m.test(specText),
    reason: (specText.match(/^(?:ui-proof|no-ui-proof)-reason:\s*(.+?)\s*$/m) || [])[1] || null,
  };
}

export function lintEvidenceUiProof(evidenceText = '') {
  const errors = [];
  const field = (name) => (evidenceText.match(new RegExp(`^-\\s*${name}:\\s*(.+?)\\s*$`, 'mi')) || [])[1] || '';

  const viewport = field('Viewport');
  if (!viewport) errors.push('EVIDENCE.md needs "- Viewport: 1440, 768, 390" for the evidence-only UI lane');
  else {
    const tiers = viewport.match(/\d{3,4}/g) || [];
    for (const vp of REQUIRED_VIEWPORTS) {
      if (!tiers.includes(vp)) errors.push(`EVIDENCE.md evidence-only lane missing viewport ${vp}`);
    }
  }

  const asserts = field('Measured asserts');
  if (!asserts) errors.push('EVIDENCE.md needs "- Measured asserts: ..." with the measured DOM numbers');
  else if (!/\d/.test(asserts)) errors.push('EVIDENCE.md Measured asserts needs numbers, not a claim');

  const consoleStatus = field('Console status');
  if (!consoleStatus) errors.push('EVIDENCE.md needs "- Console status: ..." for the evidence-only UI lane');
  else if (!/^(clean|none|no errors?)\b/i.test(consoleStatus) && !/(^|\D)0\s+errors?\b/i.test(consoleStatus)) {
    errors.push(`EVIDENCE.md Console status must be clean, got: ${consoleStatus.slice(0, 80)}`);
  }

  const commit = field('Commit under test').replace(/`/g, '');
  if (!commit) errors.push('EVIDENCE.md needs "- Commit under test: <sha>" for the evidence-only UI lane');
  else if (!/^[0-9a-f]{7,40}$/i.test(commit)) errors.push(`EVIDENCE.md Commit under test must be a 7-40 char hex SHA, got: ${commit.slice(0, 80)}`);

  return errors;
}
