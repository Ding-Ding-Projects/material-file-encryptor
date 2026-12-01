import {text} from '../../../shared/surface/registry.js';

/**
 * The Local tools page groups its tools by what a person wants to get done, not by the kind of software they are.
 * Every tool the catalogue knows about must sit in exactly one group here; a tool that is registered but not listed
 * falls into "More tools" so it can never disappear from the page.
 */
export const TASK_GROUPS = Object.freeze([
  {id: 'create', label: text('Convert and create', '轉換同創作'), shape: 'scallop', ids: ['converter', 'drawing', 'screen-recording']},
  {id: 'data', label: text('Text and data', '文字同資料'), shape: 'blob', ids: ['quicktype', 'base64-tools', 'ollama']},
  {id: 'connect', label: text('Share and connect', '分享同連接'), shape: 'flower', ids: ['browser-pairing', 'server-manager', 'split-storage']},
  {id: 'care', label: text('Care for this PC', '照顧呢部電腦'), shape: 'diamond', ids: ['virtual-disks', 'workflow', 'live-charts', 'status']},
  {id: 'fun', label: text('Just for fun', '輕鬆一下'), shape: 'cookie', ids: ['dimsum']},
]);
export const PINNED_GROUP = Object.freeze({id: 'pinned', label: text('Pinned', '已釘選'), shape: 'star', ids: []});
export const MORE_GROUP = Object.freeze({id: 'more', label: text('More tools', '更多工具'), shape: 'cookie', ids: []});

/** One small glyph per tool on the shared 24-unit grid. Decoration only; the tool name always sits beside it. */
export const TOOL_GLYPHS = Object.freeze({
  converter: ['M7 8h11l-3-3', 'M17 16H6l3 3'],
  drawing: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'],
  'screen-recording': ['M3 7h12v10H3z', 'M15 11l6-3v8l-6-3'],
  quicktype: ['M9 4C6 4 7 9 5 12c2 3 1 8 4 8', 'M15 4c3 0 2 5 4 8-2 3-1 8-4 8'],
  'base64-tools': ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M13 6l-2 12'],
  ollama: ['M7 7h10v10H7z', 'M10 10h4v4h-4z', 'M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4'],
  'browser-pairing': ['M4 5h16v14H4z', 'M4 9h16'],
  'server-manager': ['M4 4h16v6H4z', 'M4 14h16v6H4z', 'M7 7h.01M7 17h.01'],
  'split-storage': ['M12 3v7', 'M12 10l-6 8M12 10l6 8', 'M4 20h4M16 20h4'],
  'virtual-disks': ['M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16', 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4'],
  workflow: ['M4 6h6l2 2h8v10H4z', 'M12 11v5', 'M9.5 13.5L12 16l2.5-2.5'],
  'live-charts': ['M4 20V4M4 20h16', 'M8 16l4-5 3 3 5-7'],
  status: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M12 11v6M12 7.5h.01'],
  dimsum: ['M4 14a8 6 0 0 1 16 0z', 'M3 17h18', 'M8 10V6M12 10V5M16 10V6'],
});
export const FALLBACK_GLYPH = Object.freeze(['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z']);
export const PIN_PATH = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z';

const round = value => Math.round(value * 100) / 100;
/** A closed outline on a 48-unit square: a circle whose radius swells `bumps` times by `depth`. */
function bumpy(bumps, depth, turn = 0, base = 20) {
  const points = [];
  for (let step = 0; step < 72; step += 1) {
    const angle = (step / 72) * Math.PI * 2 + turn, radius = base * (1 + depth * Math.cos(bumps * angle));
    points.push(`${step ? 'L' : 'M'}${round(24 + radius * Math.cos(angle))} ${round(24 + radius * Math.sin(angle))}`);
  }
  return `${points.join('')}Z`;
}
function star() {
  const points = [];
  for (let step = 0; step < 10; step += 1) {
    const angle = (step / 10) * Math.PI * 2 - Math.PI / 2, radius = step % 2 ? 9 : 21;
    points.push(`${step ? 'L' : 'M'}${round(24 + radius * Math.cos(angle))} ${round(24 + radius * Math.sin(angle))}`);
  }
  return `${points.join('')}Z`;
}
/** The drawn shape behind a group's name. Every group has its own so a person can tell them apart at a glance. */
export function groupShape(kind) {
  switch (kind) {
    case 'scallop': return bumpy(8, 0.07);
    case 'blob': return bumpy(3, 0.1, 0.4, 19);
    case 'flower': return bumpy(6, 0.14, 0, 17);
    case 'diamond': return bumpy(4, 0.16, Math.PI / 4, 17);
    case 'star': return star();
    default: return bumpy(12, 0.05);
  }
}

/**
 * Splits registered tool ids into the task groups, in page order, with pinned tools gathered in a Pinned group first.
 * `ids` are the registered tools; `pinned` is the person's saved list. Every id appears exactly once.
 */
export function arrangeTools(ids, pinned = [], {pinnedFirst = true} = {}) {
  const have = new Set(ids), pins = pinnedFirst ? pinned.filter(id => have.has(id)) : [], taken = new Set(pins);
  const groups = [];
  if (pins.length) groups.push({...PINNED_GROUP, ids: pins});
  for (const group of TASK_GROUPS) {
    const items = group.ids.filter(id => have.has(id) && !taken.has(id));
    for (const id of items) taken.add(id);
    if (items.length) groups.push({...group, ids: items});
  }
  const rest = ids.filter(id => !taken.has(id));
  if (rest.length) groups.push({...MORE_GROUP, ids: rest});
  return groups;
}
