import { symbol } from '../../material-symbols.js';
// Draws the Split storage map and the little mirror lane. Nodes are created once and then updated in place, so a
// travelling part is never restarted by an edit. Nothing moves unless the layout says something is really being copied.
// The page forbids inline styles: positions use CSSOM setProperty and shapes use SVG attributes. Every function is a
// quiet no-op when the document cannot create SVG, so a plain test document still works.
import { HUB, MAP_WIDTH, MAP_HEIGHT, islandPath } from './map-model.js';

const NS = 'http://www.w3.org/2000/svg';
const PARTS = [['M-6 -6h12v12h-12z', 'part-square'], ['M0 -8L8 6H-8z', 'part-triangle'], ['M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0', 'part-dot']];
const PARTS_PER_ROAD = 3;
const canSvg = doc => typeof doc?.createElementNS === 'function';
const svg = (doc, tag, attrs = {}) => { const node = doc.createElementNS(NS, tag); for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value)); return node; };
const html = (doc, tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
const setStyle = (node, name, value) => { try { node.style?.setProperty?.(name, value); } catch { /* a document without CSSOM */ } };

/** The drive glyph in the middle: a rounded tray with a slot and a light. Drawn, never a bitmap. */

/** Builds the map. `update(layout, labels)` redraws; `element` is what the page mounts. */
export function createLocationMap(doc) {
  if (!canSvg(doc)) return null;
  const wrapper = html(doc, 'div', 'map');
  wrapper.setAttribute('role', 'img');
  const canvas = svg(doc, 'svg', { class: 'map-canvas', viewBox: `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`, 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet' });
  const roads = svg(doc, 'g', { class: 'map-roads' });
  const islands = svg(doc, 'g', { class: 'map-islands' });
  const hub = svg(doc, 'g', { class: 'map-hub' });
  hub.append(svg(doc, 'path', { class: 'map-hub-shape', d: islandPath(HUB.x, HUB.y, HUB.r, 9, 0.06) }));
  // The hub carries the filled Material Symbols drive icon, nested as its own 40 px square at the hub's centre.
  const glyph = symbol('drive', { filled: true, className: 'map-hub-glyph', doc });
  for (const [key, value] of Object.entries({ x: HUB.x - 20, y: HUB.y - 20, width: 40, height: 40 })) glyph.setAttribute(key, String(value));
  hub.append(glyph);
  const parts = svg(doc, 'g', { class: 'map-parts' });
  canvas.append(roads, islands, hub, parts);
  const tags = html(doc, 'div', 'map-tags');
  wrapper.append(canvas, tags);
  const entries = new Map();

  function entry(id) {
    let item = entries.get(id);
    if (item) return item;
    const road = svg(doc, 'path', { class: 'map-road' });
    const island = svg(doc, 'path', { class: 'map-island' });
    const particles = Array.from({ length: PARTS_PER_ROAD }, (_unused, index) => { const [d, shape] = PARTS[index % PARTS.length]; const node = svg(doc, 'path', { class: `map-part ${shape}`, d }); setStyle(node, 'animation-delay', `${index * 0.55}s`); return node; });
    const tag = html(doc, 'div', 'map-tag');
    const name = html(doc, 'span', 'map-tag-name'), share = html(doc, 'span', 'map-tag-share');
    tag.append(name, share);
    roads.append(road); islands.append(island); parts.append(...particles); tags.append(tag);
    item = { road, island, particles, tag, name, share };
    entries.set(id, item);
    return item;
  }

  return {
    element: wrapper,
    update(layout, { label = '', percentText = value => `${value}%`, stateText = () => '' } = {}) {
      wrapper.setAttribute('aria-label', label);
      wrapper.dataset.copying = String(layout.copying === true);
      const live = new Set(layout.islands.map(island => island.id));
      for (const [id, item] of [...entries]) if (!live.has(id)) { item.road.remove(); item.island.remove(); item.particles.forEach(node => node.remove()); item.tag.remove(); entries.delete(id); }
      for (const island of layout.islands) {
        const item = entry(island.id);
        item.road.setAttribute('d', island.road);
        item.road.setAttribute('stroke-width', String(island.roadWidth));
        item.road.dataset.state = island.off ? 'off' : island.offline ? 'offline' : island.mirror ? 'mirror' : 'share';
        item.island.setAttribute('d', island.outline);
        item.island.dataset.tone = String(island.tone);
        item.island.dataset.state = island.off ? 'off' : island.offline ? 'offline' : island.active ? 'active' : 'idle';
        item.island.dataset.mirror = String(island.mirror);
        for (const node of item.particles) { setStyle(node, 'offset-path', `path('${island.road}')`); node.dataset.active = String(island.active); }
        setStyle(item.tag, 'left', `${island.tagX}%`); setStyle(item.tag, 'top', `${island.tagY}%`);
        item.name.textContent = island.name;
        item.share.textContent = island.mirror ? stateText(island) : percentText(island.share);
        item.tag.dataset.side = island.tagSide;
        item.tag.dataset.state = island.off ? 'off' : island.offline ? 'offline' : 'ok';
      }
    },
    destroy() { wrapper.remove(); entries.clear(); }
  };
}

/** The mirror lane: the drive, a dotted road with parts, and the mirror. `state` is copying, behind, current, offline or none. */
export function createMirrorLane(doc) {
  if (!canSvg(doc)) return null;
  const lane = svg(doc, 'svg', { class: 'lane', viewBox: '0 0 300 56', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet' });
  lane.append(svg(doc, 'path', { class: 'lane-from', d: islandPath(28, 28, 20, 8, 0.1, 48) }));
  lane.append(svg(doc, 'path', { class: 'lane-road', d: 'M52 28H248' }));
  lane.append(svg(doc, 'path', { class: 'lane-to', d: islandPath(272, 28, 20, 6, 0.1, 48) }));
  const moving = [0, 1, 2].map(index => { const [d, shape] = PARTS[index]; const node = svg(doc, 'path', { class: `lane-part ${shape}`, d }); setStyle(node, 'offset-path', "path('M56 28H244')"); setStyle(node, 'animation-delay', `${index * 0.6}s`); return node; });
  lane.append(...moving);
  return { element: lane, update(state) { lane.dataset.state = state; } };
}
