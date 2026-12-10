/* Design descriptor parser for prototype DESIGN.md files. No deps.
 * Sections are `## Name`. Descriptors are `- [ID] text` lines.
 */
export function parseDesign(text) {
  const sections = {};
  let current = null;
  for (const line of String(text || '').split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) {
      current = h[1].trim();
      if (!(current in sections)) sections[current] = [];
      continue;
    }
    const d = current && line.match(/^-\s+\[([^\]]+)\]\s*(.*)$/);
    if (d) sections[current].push({ id: d[1].trim(), text: d[2].trim() });
  }
  return sections;
}

export function uniqueDescriptors(items) {
  const seen = new Set();
  const out = [];
  for (const d of items || []) {
    if (!d || !d.id || seen.has(d.id)) continue;
    seen.add(d.id);
    out.push({ id: d.id, text: d.text || '' });
  }
  return out;
}

export function formatDescriptors(items) {
  return uniqueDescriptors(items).map((d) => `- [${d.id}] ${d.text}`.trim()).join('\n');
}
