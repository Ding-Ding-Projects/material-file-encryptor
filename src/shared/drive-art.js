/**
 * Drive identity artwork. Every drive gets one picture drawn from its identifier alone, so the same drive looks the
 * same on its card, in the drawer, on its tab and on the unlock screen, on every run and every computer. The picture
 * is decoration: it is never used to decide anything, and it reveals nothing beyond the identifier it is drawn from.
 */
export const ART_FAMILIES = Object.freeze(['rings', 'waves', 'facets', 'constellation', 'weave']);
export const ART_VIEWBOX = '0 0 100 100';

/** FNV-1a, then a small xorshift: deterministic, fast, and not a security function. */
function seedOf(text) { let hash = 0x811c9dc5; for (const char of String(text)) { hash ^= char.codePointAt(0); hash = Math.imul(hash, 0x01000193) >>> 0; } return hash || 1; }
function generator(seed) { let state = seed >>> 0; return () => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state / 4294967296; }; }
const round = value => Math.round(value * 100) / 100;
const circle = (x, y, r) => `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(r * 2)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-r * 2)} 0`;

const FAMILY = {
  rings(next) {
    const x = 30 + next() * 40, y = 30 + next() * 40, count = 4 + Math.floor(next() * 3), shapes = [];
    for (let i = 0; i < count; i++) shapes.push({d: circle(x, y, 9 + i * (9 + next() * 4)), tone: i % 2, stroke: 2 + next() * 4, fill: false});
    shapes.push({d: circle(100 - x, 100 - y, 5 + next() * 6), tone: 1, stroke: 0, fill: true});
    return shapes;
  },
  waves(next) {
    const count = 5 + Math.floor(next() * 3), amplitude = 5 + next() * 9, shapes = [];
    for (let i = 0; i < count; i++) {
      const y = 12 + i * (80 / (count - 1)), shift = next() * 30 - 15;
      shapes.push({d: `M-10 ${round(y)}C${round(15 + shift)} ${round(y - amplitude)} ${round(35 + shift)} ${round(y + amplitude)} 50 ${round(y)}S${round(85 + shift)} ${round(y - amplitude)} 110 ${round(y)}`, tone: i % 2, stroke: 2.5 + next() * 4, fill: false});
    }
    return shapes;
  },
  facets(next) {
    const centre = [35 + next() * 30, 35 + next() * 30], points = [[0, 0], [50, -6], [100, 0], [106, 50], [100, 100], [50, 106], [0, 100], [-6, 50]], shapes = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      shapes.push({d: `M${round(centre[0])} ${round(centre[1])}L${a[0]} ${a[1]}L${b[0]} ${b[1]}Z`, tone: i % 2, stroke: 0, fill: true, opacity: round(.25 + next() * .6)});
    }
    return shapes;
  },
  constellation(next) {
    const nodes = Array.from({length: 8 + Math.floor(next() * 3)}, () => [8 + next() * 84, 8 + next() * 84]), shapes = [];
    for (let i = 1; i < nodes.length; i++) {
      const near = nodes.slice(0, i).reduce((best, node) => Math.hypot(node[0] - nodes[i][0], node[1] - nodes[i][1]) < Math.hypot(best[0] - nodes[i][0], best[1] - nodes[i][1]) ? node : best);
      shapes.push({d: `M${round(near[0])} ${round(near[1])}L${round(nodes[i][0])} ${round(nodes[i][1])}`, tone: 0, stroke: 1.5, fill: false});
    }
    for (const node of nodes) shapes.push({d: circle(node[0], node[1], 2.2 + next() * 4), tone: 1, stroke: 0, fill: true});
    return shapes;
  },
  weave(next) {
    const step = 14 + next() * 8, lean = 12 + next() * 22, shapes = [];
    for (let x = -lean; x < 100 + lean; x += step) { shapes.push({d: `M${round(x)} -5L${round(x + lean)} 105`, tone: 0, stroke: 4, fill: false}); shapes.push({d: `M${round(x + lean)} -5L${round(x)} 105`, tone: 1, stroke: 2, fill: false}); }
    return shapes;
  }
};

/** { family, hues: [a, b], shapes: [{ d, tone: 0|1, stroke, fill, opacity }] } for one identifier. */
export function driveArt(identifier) {
  const next = generator(seedOf(identifier || 'drive'));
  for (let i = 0; i < 4; i++) next();
  const family = ART_FAMILIES[Math.floor(next() * ART_FAMILIES.length)];
  const first = Math.floor(next() * 360), second = (first + 40 + Math.floor(next() * 120)) % 360;
  return {family, hues: [first, second], shapes: FAMILY[family](next).map(shape => ({opacity: 1, ...shape}))};
}

/** Theme-safe colours for the two tones and the ground behind them. */
export function artColours({hues}, dark) {
  return dark
    ? {ground: `oklch(0.30 0.055 ${hues[0]})`, tones: [`oklch(0.62 0.12 ${hues[0]})`, `oklch(0.78 0.12 ${hues[1]})`]}
    : {ground: `oklch(0.90 0.05 ${hues[0]})`, tones: [`oklch(0.66 0.13 ${hues[0]})`, `oklch(0.50 0.13 ${hues[1]})`]};
}

/** Draws the artwork as an SVG element. Colours follow the theme through custom properties set by the caller. */
export function renderDriveArt(document, identifier, {className = 'drive-art', animated = true} = {}) {
  const art = driveArt(identifier), ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', ART_VIEWBOX); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', animated ? `${className} is-drawing` : className); svg.dataset.family = art.family;
  const ground = document.createElementNS(ns, 'rect');
  for (const [key, value] of Object.entries({x: -5, y: -5, width: 110, height: 110, class: 'art-ground'})) ground.setAttribute(key, value);
  svg.append(ground);
  art.shapes.forEach((shape, index) => {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', shape.d); path.setAttribute('class', `art-shape art-tone-${shape.tone}${shape.fill ? ' art-fill' : ''}`);
    path.setAttribute('pathLength', '1'); path.setAttribute('opacity', String(shape.opacity));
    if (shape.stroke) path.setAttribute('stroke-width', String(round(shape.stroke)));
    path.dataset.step = String(Math.min(index, 11));
    svg.append(path);
  });
  svg.style?.setProperty?.('--art-hue-a', String(art.hues[0])); svg.style?.setProperty?.('--art-hue-b', String(art.hues[1]));
  return svg;
}
