const NS = 'http://www.w3.org/2000/svg';
export const PART_LIMIT = 96;
const GOLDEN_ANGLE = 2.399963229728653;
const round = value => Math.round(value * 100) / 100;

function seeded(identity) {
  let hash = 0x811c9dc5;
  for (const char of String(identity ?? 'file')) { hash ^= char.codePointAt(0); hash = Math.imul(hash, 0x01000193) >>> 0; }
  let state = hash || 1;
  return () => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state / 4294967296; };
}

/**
 * One node for every encrypted part of a file, laid out in a spiral and joined to its nearest earlier neighbour, so a
 * file with six parts looks like six joined points and a file with sixty looks like a small galaxy. The count is the
 * real part count (capped so a huge file never floods the pane); the only other fact drawn is whether the parts are
 * kept on this PC. The same file always gets the same drawing.
 */
export function partsDrawing(identity, count, {kept = false, limit = PART_LIMIT} = {}) {
  const shown = Math.max(0, Math.min(Math.floor(Number(count)) || 0, limit));
  const next = seeded(identity), scale = shown > 1 ? 42 / Math.sqrt(shown) : 0;
  const radius = Math.max(1.8, Math.min(5, 5.6 - shown * 0.04));
  const nodes = Array.from({length: shown}, (_, index) => {
    const distance = scale * Math.sqrt(index + 0.6), angle = index * GOLDEN_ANGLE + next() * 0.5;
    return {index, x: round(50 + distance * Math.cos(angle)), y: round(50 + distance * Math.sin(angle)), r: round(radius * (0.85 + next() * 0.3))};
  });
  const links = [];
  if (shown <= 40) for (let index = 1; index < shown; index += 1) {
    let best = 0, bestDistance = Infinity;
    for (let other = 0; other < index; other += 1) { const gap = Math.hypot(nodes[other].x - nodes[index].x, nodes[other].y - nodes[index].y); if (gap < bestDistance) { best = other; bestDistance = gap; } }
    links.push({from: best, to: index});
  }
  return {nodes, links, shown, kept: Boolean(kept)};
}

/** The drawing as an SVG. Each node keeps the part-cell class, one per shown part. Decoration: the label says the rest. */
export function renderPartsDrawing(doc, model) {
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'parts-art'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  if (model.links.length) {
    const lines = doc.createElementNS(NS, 'path');
    lines.setAttribute('class', 'part-links');
    lines.setAttribute('d', model.links.map(({from, to}) => `M${model.nodes[from].x} ${model.nodes[from].y}L${model.nodes[to].x} ${model.nodes[to].y}`).join(''));
    svg.append(lines);
  }
  for (const node of model.nodes) {
    const circle = doc.createElementNS(NS, 'circle');
    circle.setAttribute('class', model.kept ? 'part-cell is-kept' : 'part-cell');
    circle.setAttribute('cx', String(node.x)); circle.setAttribute('cy', String(node.y)); circle.setAttribute('r', String(node.r));
    circle.style.setProperty('--part-index', String(Math.min(node.index, 40)));
    svg.append(circle);
  }
  return svg;
}
