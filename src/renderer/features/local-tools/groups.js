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
  {id: 'care', label: text('Care for this PC', '照顧呢部電腦'), shape: 'diamond', ids: ['virtual-disks', 'vm-manager', 'installer-builder', 'api-machine', 'site-builder', 'extensions', 'workflow', 'live-charts', 'status']},
  {id: 'fun', label: text('Just for fun', '輕鬆一下'), shape: 'cookie', ids: ['dimsum']},
]);
export const PINNED_GROUP = Object.freeze({id: 'pinned', label: text('Pinned', '已釘選'), shape: 'star', ids: []});
export const MORE_GROUP = Object.freeze({id: 'more', label: text('More tools', '更多工具'), shape: 'cookie', ids: []});

/** One Material Symbol per tool (names from material-symbols.js), drawn filled. Decoration only; the tool name always sits beside it. */
export const TOOL_GLYPHS = Object.freeze({
  converter: 'sync', drawing: 'edit', 'screen-recording': 'image', quicktype: 'text', 'base64-tools': 'regex', ollama: 'tune',
  'browser-pairing': 'link', 'server-manager': 'connection', 'split-storage': 'split', 'virtual-disks': 'drive', extensions: 'layouts', 'vm-manager': 'computer', 'installer-builder': 'archive', 'api-machine': 'send', 'site-builder': 'layouts', workflow: 'download',
  'live-charts': 'curve', status: 'info', dimsum: 'palette',
});
export const FALLBACK_GLYPH = 'tools';
export const PIN_ICON = 'pin';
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
