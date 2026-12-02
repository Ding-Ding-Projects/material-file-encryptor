// A small drawn scene for a search that found nothing, shared by the command palette, the New tab catalog, the
// notification centre and the tab group manager. The picture is decoration; the words beside it carry the meaning.
const SVG = 'http://www.w3.org/2000/svg';

/** Returns an SVG element, or null when the host cannot create one. */
export function noMatchScene(doc = globalThis.document) {
  if (!doc || typeof doc.createElementNS !== 'function') return null;
  const node = (tag, attrs = {}, kids = []) => {
    const el = doc.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
    el.append(...kids);
    return el;
  };
  return node('svg', { class: 'scene', viewBox: '0 0 200 120', 'aria-hidden': 'true', focusable: 'false' }, [
    node('rect', { class: 'scene-tile', x: 22, y: 20, width: 156, height: 84, rx: 28 }),
    node('path', { class: 'scene-trail', d: 'M40 86 C 60 60 84 100 108 70 S 150 52 164 44', pathLength: 1 }),
    node('circle', { class: 'scene-lens', cx: 96, cy: 58, r: 22 }),
    node('path', { class: 'scene-handle', d: 'M112 74 L 134 96' }),
    node('path', { class: 'scene-dash', d: 'M88 58 H104' }),
    node('circle', { class: 'scene-dot', cx: 40, cy: 86, r: 5 }),
    node('circle', { class: 'scene-dot', cx: 164, cy: 44, r: 5 })
  ]);
}
