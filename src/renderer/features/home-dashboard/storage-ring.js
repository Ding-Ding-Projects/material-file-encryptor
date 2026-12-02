const SVG = 'http://www.w3.org/2000/svg';

/** Bytes as a short readable number, the way the rest of the app writes sizes (1024 based, one decimal under 10). */
export function shortBytes(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = number, unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++; }
  return `${unit === 0 || size >= 10 ? Math.round(size) : size.toFixed(1)} ${units[unit]}`;
}

/** Only real numbers draw a ring: a disk with no known size, or a used figure above the total, draws nothing. */
export function ringFraction(space) {
  const used = Number(space?.usedBytes), total = Number(space?.totalBytes);
  if (!space || !Number.isFinite(used) || !Number.isFinite(total) || total <= 0 || used < 0 || used > total) return null;
  return used / total;
}

/**
 * A ring of how full the disk holding a drive's encrypted storage is. `label` is the accessible sentence; the arc is
 * drawn with a dash length (an attribute, never an inline style) and starts at the top.
 */
export function storageRing(doc, space, {label = ''} = {}) {
  const fraction = ringFraction(space);
  if (fraction === null) return null;
  const node = (name, attributes = {}, children = []) => { const element = doc.createElementNS(SVG, name); for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value)); element.append(...children); return element; };
  const percent = Math.round(fraction * 100);
  const wrap = doc.createElement('div');
  wrap.className = 'storage-ring';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', label || `${shortBytes(space.usedBytes)} / ${shortBytes(space.totalBytes)}`);
  wrap.dataset.percent = String(percent);
  const circle = 2 * Math.PI * 20;
  const svg = node('svg', {viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false'}, [
    node('circle', {class: 'ring-track', cx: 24, cy: 24, r: 20}),
    node('circle', {class: 'ring-value', cx: 24, cy: 24, r: 20, 'stroke-dasharray': `${(circle * fraction).toFixed(2)} ${circle.toFixed(2)}`, transform: 'rotate(-90 24 24)'})
  ]);
  const text = doc.createElement('span');
  text.className = 'ring-percent';
  text.textContent = `${percent}%`;
  wrap.append(svg, text);
  return wrap;
}
