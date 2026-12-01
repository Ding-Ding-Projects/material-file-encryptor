// Geometry and state for the Split storage location map. Pure: nothing here touches the DOM, so it is tested without a
// browser. Every size comes from a real figure: an island grows with its share of the parts, a road gets wider with the
// same share, and a road carries travelling parts only while something is really being copied to that location.
import { sharePercents } from './model.js';

export const MAP_WIDTH = 640;
export const MAP_HEIGHT = 360;
export const HUB = Object.freeze({ x: 320, y: 180, r: 54 });
const RING = Object.freeze({ rx: 235, ry: 116 });
const START_ANGLE = -150 * Math.PI / 180;
const MAX_ISLANDS = 16;
const round1 = value => Math.round(value * 10) / 10;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** More islands shrink each one a little so they still fit on the ring. */
export const islandScale = count => count <= 6 ? 1 : clamp(6 / count + 0.15, 0.55, 1);
/** Road width in map units for a share (a percentage). A mirror has no share and gets the thinnest road. */
export const roadWidth = share => round1(clamp(2 + Number(share || 0) / 100 * 12, 2, 14));
/** Island radius in map units for a share. The area follows the share, so the radius follows its square root. */
export const islandRadius = (share, count = 1) => round1((26 + 34 * Math.sqrt(clamp(Number(share || 0), 0, 100) / 100)) * islandScale(count));

/** A scalloped outline: a circle whose radius swells and dips `lobes` times. Closed path, 72 points. */
export function islandPath(cx, cy, r, lobes, depth = 0.07, steps = 72) {
  const points = [];
  for (let i = 0; i < steps; i++) {
    const angle = i / steps * Math.PI * 2;
    const radius = r * (1 + depth * Math.cos(lobes * angle));
    points.push(`${round1(cx + radius * Math.cos(angle))} ${round1(cy + radius * Math.sin(angle))}`);
  }
  return `M${points.join('L')}Z`;
}
const LOBES = { folder: 8, registry: 10, cheaplfs: 7 };

/** Name a person reads for a location. */
export const locationName = (row, mainName = 'Main folder') => row.id === 'main' ? mainName : String(row.label || row.path || row.repository || row.id || '').slice(0, 80);

/**
 * Where the name tag sits, as percentages of the map box so it can be real wrapping text. Islands above or below the
 * drive keep their tag beside them, because below them it would run into the drive or off the map.
 */
export function tagPlace(x, y, r) {
  const vertical = Math.abs(y - HUB.y) > 60 && Math.abs(x - HUB.x) < 130;
  if (!vertical) return { tagSide: 'below', tagX: round1(x / MAP_WIDTH * 100), tagY: round1((y + r + 6) / MAP_HEIGHT * 100) };
  const left = x < HUB.x;
  return { tagSide: left ? 'left' : 'right', tagX: round1((left ? x - r - 8 : x + r + 8) / MAP_WIDTH * 100), tagY: round1(y / MAP_HEIGHT * 100) };
}

/** Which locations are really being written to right now. */
export function activeLocationIds(locations, job) {
  const ids = new Set();
  for (const row of locations) if (row.syncing === true) ids.add(row.id);
  if (job && job.active === true && job.phase === 'copying') {
    const named = locations.filter(row => row.id === job.currentLocation || (row.label && row.label === job.currentLocation));
    if (named.length) named.forEach(row => ids.add(row.id));
    else for (const row of locations) if (row.id !== 'main' && row.role !== 'mirror' && row.enabled !== false) ids.add(row.id);
  }
  return ids;
}

/** Layout of the map: where the drive and each location sits, how big, and the road between them. */
export function mapLayout(locations, { job = null, mainName = 'Main folder' } = {}) {
  const rows = (Array.isArray(locations) ? locations : []).filter(row => row && row.id).slice(0, MAX_ISLANDS);
  const percents = sharePercents(rows);
  const active = activeLocationIds(rows, job);
  const count = rows.length;
  const islands = rows.map((row, index) => {
    const mirror = row.role === 'mirror';
    const share = mirror ? 0 : percents.get(row.id) ?? 0;
    const angle = START_ANGLE + index / Math.max(count, 1) * Math.PI * 2;
    const r = islandRadius(share, count);
    const x = round1(HUB.x + RING.rx * Math.cos(angle));
    const y = round1(HUB.y + RING.ry * Math.sin(angle));
    const dx = x - HUB.x, dy = y - HUB.y, length = Math.hypot(dx, dy) || 1;
    const ux = dx / length, uy = dy / length;
    const from = { x: round1(HUB.x + ux * (HUB.r - 4)), y: round1(HUB.y + uy * (HUB.r - 4)) };
    const to = { x: round1(x - ux * (r - 4)), y: round1(y - uy * (r - 4)) };
    const bend = (index % 2 ? 1 : -1) * 16;
    const control = { x: round1((from.x + to.x) / 2 - uy * bend), y: round1((from.y + to.y) / 2 + ux * bend) };
    return {
      id: row.id, name: locationName(row, mainName), kind: row.kind, mirror, share, tone: index % 4,
      offline: row.connected === false, off: row.enabled === false, active: active.has(row.id),
      x, y, r, roadWidth: mirror ? 2 : roadWidth(share),
      outline: islandPath(x, y, r, mirror ? 6 : LOBES[row.kind] || 8),
      road: `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`,
      ...tagPlace(x, y, r)
    };
  });
  return { width: MAP_WIDTH, height: MAP_HEIGHT, hub: HUB, islands, copying: islands.some(island => island.active) };
}

/** One honest line about the mirrors together: copying, behind, up to date or not set up. */
export function mirrorSummary(locations) {
  const mirrors = (Array.isArray(locations) ? locations : []).filter(row => row && row.role === 'mirror' && row.enabled !== false);
  if (!mirrors.length) return { state: 'none', done: 0, total: 0, bytes: 0, count: 0 };
  const syncing = mirrors.filter(row => row.syncing === true);
  if (syncing.length) {
    const progress = syncing.map(row => row.progress).filter(Boolean);
    return { state: 'copying', done: progress.reduce((sum, p) => sum + p.uploadedFiles, 0), total: progress.reduce((sum, p) => sum + p.totalFiles, 0), bytes: progress.reduce((sum, p) => sum + p.uploadedBytes, 0), count: mirrors.length, known: progress.length > 0 };
  }
  if (mirrors.some(row => row.connected === false)) return { state: 'offline', done: 0, total: 0, bytes: 0, count: mirrors.length };
  if (mirrors.some(row => row.upToDate === false)) return { state: 'behind', done: 0, total: 0, bytes: 0, count: mirrors.length, behindParts: mirrors.reduce((sum, row) => sum + (row.behindParts || 0), 0) };
  return { state: 'current', done: 0, total: 0, bytes: 0, count: mirrors.length };
}

/**
 * The relative weight that gives location `id` the wanted share (a percentage) while every other location keeps its
 * weight. Returns null when the share cannot be set: no other location takes part, or the location is not one.
 */
export function weightForPercent(locations, id, percent) {
  const rows = Array.isArray(locations) ? locations : [];
  const target = rows.find(row => row.id === id);
  if (!target || target.role === 'mirror' || target.enabled === false) return null;
  const others = rows.filter(row => row.id !== id && row.role !== 'mirror' && row.enabled !== false && Number(row.weight) > 0).reduce((sum, row) => sum + Number(row.weight), 0);
  if (!(others > 0)) return null;
  const wanted = clamp(Number(percent), 1, 99);
  if (!Number.isFinite(wanted)) return null;
  return Math.round(wanted * others / (100 - wanted) * 1000) / 1000;
}
