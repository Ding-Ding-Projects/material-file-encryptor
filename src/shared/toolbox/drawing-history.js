// Pure drawing document model: shapes, undo/redo history and SVG serialisation. No DOM access.

export const TOOLS = Object.freeze(['pen', 'marker', 'eraser', 'line', 'rect', 'ellipse', 'arrow', 'text', 'pencil', 'fineliner', 'highlighter', 'brush', 'fountain']);
/** Freehand tools: a list of points, and for the pens whose width changes, one width per point. */
export const STROKE_TOOLS = Object.freeze(['pencil', 'pen', 'fineliner', 'marker', 'highlighter', 'brush', 'fountain', 'eraser']);
/** How each pen behaves. Speed-sensitive pens thin as you move faster; the fountain pen follows the stroke direction. */
export const PEN_KINDS = Object.freeze({
  pencil: {width: 1.6, color: '#5f6a5c', opacity: 0.9, behaviour: 'speed'},
  pen: {width: 3, color: '#2b4c7e', opacity: 1, behaviour: 'speed'},
  fineliner: {width: 2, color: '#1b1b1b', opacity: 1, behaviour: 'constant'},
  marker: {width: 12, color: '#c62828', opacity: 0.45, behaviour: 'constant'},
  highlighter: {width: 22, color: '#fdd835', opacity: 0.4, behaviour: 'constant'},
  brush: {width: 8, color: '#2e7d32', opacity: 1, behaviour: 'speed'},
  fountain: {width: 5, color: '#4a148c', opacity: 1, behaviour: 'direction'},
  eraser: {width: 18, color: '#ffffff', opacity: 1, behaviour: 'constant'}
});
const MAX_SHAPES = 5000;
const MAX_POINTS = 4000;

const num = (value, fallback = 0) => Number.isFinite(value) ? Math.round(value * 100) / 100 : fallback;
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colour = value => /^#[0-9a-f]{3,8}$/i.test(value) ? value : '#000000';

export function normalizeShape(shape) {
  if (!shape || !TOOLS.includes(shape.tool)) throw new TypeError('Unknown drawing tool.');
  const base = { tool: shape.tool, color: colour(shape.color), width: Math.min(64, Math.max(1, num(shape.width, 3))) };
  if (STROKE_TOOLS.includes(shape.tool)) {
    const points = (shape.points || []).slice(0, MAX_POINTS).map(p => [num(p[0]), num(p[1])]);
    if (!points.length) throw new TypeError('A stroke needs at least one point.');
    const out = { ...base, points };
    if (Array.isArray(shape.widths) && shape.widths.length === points.length) out.widths = shape.widths.map(w => Math.min(64, Math.max(0.3, num(w, base.width))));
    if (Number.isFinite(shape.opacity) && shape.opacity < 1) out.opacity = Math.max(0.05, num(shape.opacity, 1));
    return out;
  }
  if (shape.tool === 'text') return { ...base, x: num(shape.x), y: num(shape.y), text: String(shape.text || '').slice(0, 500), size: Math.min(200, Math.max(8, num(shape.size, 24))) };
  return { ...base, x1: num(shape.x1), y1: num(shape.y1), x2: num(shape.x2), y2: num(shape.y2), fill: shape.fill === true };
}

export function createHistory(initial = []) {
  let shapes = initial.map(normalizeShape);
  const undone = [];
  let revision = 0;
  const api = {
    get shapes() { return shapes; },
    get revision() { return revision; },
    get canUndo() { return shapes.length > 0; },
    get canRedo() { return undone.length > 0; },
    add(shape) {
      if (shapes.length >= MAX_SHAPES) throw new RangeError('The drawing has reached its shape limit.');
      shapes = [...shapes, normalizeShape(shape)]; undone.length = 0; revision++; return shapes.length;
    },
    undo() { if (!shapes.length) return false; undone.push(shapes[shapes.length - 1]); shapes = shapes.slice(0, -1); revision++; return true; },
    redo() { if (!undone.length) return false; shapes = [...shapes, undone.pop()]; revision++; return true; },
    clear() { if (!shapes.length) return false; undone.length = 0; shapes = []; revision++; return true; },
    toJSON() { return { version: 1, shapes }; },
  };
  return api;
}

export function restoreHistory(json) {
  const parsed = typeof json === 'string' ? JSON.parse(json) : json;
  if (parsed?.version !== 1 || !Array.isArray(parsed.shapes)) throw new TypeError('Unsupported drawing file.');
  return createHistory(parsed.shapes);
}

/** Width at each point for a pen. Speed is in canvas units per sample; direction uses a 45 degree nib. */
export function strokeWidths(points, tool, base) {
  const kind = PEN_KINDS[tool]?.behaviour ?? 'constant';
  if (kind === 'constant' || points.length < 2) return null;
  let smooth = base;
  return points.map((point, index) => {
    const previous = points[Math.max(0, index - 1)], dx = point[0] - previous[0], dy = point[1] - previous[1];
    let target = base;
    if (kind === 'speed') target = base * Math.max(0.35, 1 - Math.hypot(dx, dy) / 60);
    else if (index > 0 && (dx || dy)) target = base * (0.3 + 0.7 * Math.abs(Math.sin(Math.atan2(dy, dx) - Math.PI / 4)));
    smooth = smooth * 0.6 + target * 0.4;
    return Math.round(smooth * 100) / 100;
  });
}

/** Holding Shift locks a freehand stroke to the nearest of eight directions from where it started. */
export function constrainStroke(x0, y0, x, y) {
  const angle = Math.round(Math.atan2(y - y0, x - x0) / (Math.PI / 4)) * (Math.PI / 4), length = Math.hypot(x - x0, y - y0);
  return [num(x0 + Math.cos(angle) * length), num(y0 + Math.sin(angle) * length)];
}

function shapeToSvg(shape) {
  const stroke = `stroke="${shape.color}" stroke-width="${shape.width}" stroke-linecap="round" stroke-linejoin="round"`;
  switch (shape.tool) {
    case 'pencil': case 'fineliner': case 'highlighter': case 'brush': case 'fountain': case 'pen': case 'marker': {
      const alpha = shape.opacity ?? (shape.tool === 'marker' ? 0.45 : 1);
      const opacity = alpha < 1 ? ` stroke-opacity="${alpha}" fill-opacity="${alpha}"` : '';
      if (shape.widths && shape.points.length > 1) {
        const segments = shape.points.slice(1).map((p, i) => `<line x1="${shape.points[i][0]}" y1="${shape.points[i][1]}" x2="${p[0]}" y2="${p[1]}" stroke-width="${num((shape.widths[i] + shape.widths[i + 1]) / 2)}"/>`).join('');
        return `<g stroke="${shape.color}" stroke-linecap="round" fill="none"${opacity}>${segments}</g>`;
      }
      if (shape.points.length === 1) return `<circle cx="${shape.points[0][0]}" cy="${shape.points[0][1]}" r="${shape.width / 2}" fill="${shape.color}"${opacity}/>`;
      return `<polyline points="${shape.points.map(p => p.join(',')).join(' ')}" fill="none" ${stroke}${opacity}/>`;
    }
    case 'line': return `<line x1="${shape.x1}" y1="${shape.y1}" x2="${shape.x2}" y2="${shape.y2}" ${stroke}/>`;
    case 'rect': return `<rect x="${Math.min(shape.x1, shape.x2)}" y="${Math.min(shape.y1, shape.y2)}" width="${Math.abs(shape.x2 - shape.x1)}" height="${Math.abs(shape.y2 - shape.y1)}" fill="${shape.fill ? shape.color : 'none'}" ${stroke}/>`;
    case 'ellipse': return `<ellipse cx="${(shape.x1 + shape.x2) / 2}" cy="${(shape.y1 + shape.y2) / 2}" rx="${Math.abs(shape.x2 - shape.x1) / 2}" ry="${Math.abs(shape.y2 - shape.y1) / 2}" fill="${shape.fill ? shape.color : 'none'}" ${stroke}/>`;
    case 'arrow': {
      const angle = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1), head = Math.max(10, shape.width * 4);
      const a = [shape.x2 - head * Math.cos(angle - 0.45), shape.y2 - head * Math.sin(angle - 0.45)];
      const b = [shape.x2 - head * Math.cos(angle + 0.45), shape.y2 - head * Math.sin(angle + 0.45)];
      return `<g ${stroke} fill="none"><line x1="${shape.x1}" y1="${shape.y1}" x2="${shape.x2}" y2="${shape.y2}"/><polyline points="${num(a[0])},${num(a[1])} ${shape.x2},${shape.y2} ${num(b[0])},${num(b[1])}"/></g>`;
    }
    case 'text': return `<text x="${shape.x}" y="${shape.y}" font-size="${shape.size}" fill="${shape.color}" font-family="sans-serif">${esc(shape.text)}</text>`;
    default: return '';
  }
}

/** Serialise exactly what is shown. The eraser is rendered as a white-or-background stroke so the export matches the canvas. */
export function toSvg(shapes, { width = 960, height = 600, background = '#ffffff' } = {}) {
  const w = Math.max(1, Math.min(8192, Math.floor(width))), h = Math.max(1, Math.min(8192, Math.floor(height)));
  const body = shapes.map(shape => shape.tool === 'eraser'
    ? shapeToSvg({ ...shape, tool: 'pen', color: background })
    : shapeToSvg(shape)).join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n  <rect width="100%" height="100%" fill="${colour(background)}"/>\n  ${body}\n</svg>\n`;
}

/** Snap an end point to a 45 degree angle or a square, used while Shift is held. */
export function constrainPoint(x1, y1, x2, y2, tool) {
  const dx = x2 - x1, dy = y2 - y1;
  if (tool === 'rect' || tool === 'ellipse') { const side = Math.max(Math.abs(dx), Math.abs(dy)); return [x1 + Math.sign(dx || 1) * side, y1 + Math.sign(dy || 1) * side]; }
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), length = Math.hypot(dx, dy);
  return [num(x1 + length * Math.cos(angle)), num(y1 + length * Math.sin(angle))];
}
