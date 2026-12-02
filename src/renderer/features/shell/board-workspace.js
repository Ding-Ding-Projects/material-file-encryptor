import {localized, text} from '../../../shared/surface/registry.js';

/**
 * Small additions the workspace pages need beyond styling, both working on markup that already exists:
 * the floating command pill shows its buttons as icons, so every button keeps its name as a tooltip, and the Help page
 * gets a drawing on each of its three steps and links to its two sibling pages. Nothing here changes what a control does.
 */
const SVG = 'http://www.w3.org/2000/svg';

const CHIPS = [
  {id: 'help', label: ['How it works', '運作方式']},
  {id: 'documentation', label: ['Documentation', '說明文件']},
  {id: 'changelog', label: ['What is new', '新功能']}
];

function svgNode(doc, name, attributes = {}, children = []) {
  const node = doc.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

/** The three step drawings: a folder holding parts, parts in a row, and a lock. Drawn, never a picture file. */
export const HELP_DRAWINGS = Object.freeze([
  doc => {
    const parts = [0, 1, 2].map(index => svgNode(doc, 'rect', {class: 'art-part', x: 62 + index * 28, y: 52, width: 20, height: 20, rx: 6}));
    parts.forEach((part, index) => part.style.setProperty('--art-index', String(index)));
    return [svgNode(doc, 'path', {class: 'art-ground', d: 'M40 36a10 10 0 0 1 10-10h24l10 12h56a10 10 0 0 1 10 10v50a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10z'}), ...parts];
  },
  doc => [0, 1, 2, 3, 4, 5].map(index => {
    const part = svgNode(doc, 'rect', {class: 'art-part', x: 22 + index * 27, y: index % 2 ? 62 : 44, width: 20, height: 20, rx: 6});
    part.style.setProperty('--art-index', String(index));
    return part;
  }),
  doc => [
    svgNode(doc, 'rect', {class: 'art-ground', x: 62, y: 52, width: 76, height: 56, rx: 12}),
    svgNode(doc, 'path', {class: 'art-line', d: 'M80 52V40a20 20 0 0 1 40 0v12', 'stroke-dasharray': 'none', 'stroke-width': 8}),
    svgNode(doc, 'circle', {class: 'art-ink art-part', cx: 100, cy: 80, r: 8})
  ]
]);

export function mountBoardWorkspace({doc = document, getLanguage = () => 'en', openDestination = null} = {}) {
  const disposers = [];
  const goTo = id => {
    if (typeof openDestination === 'function') { openDestination(id); return; }
    const walk = (root, found = []) => { found.push(...root.querySelectorAll(`[data-destination="${id}"]`)); for (const node of root.querySelectorAll('*')) if (node.shadowRoot) walk(node.shadowRoot, found); return found; };
    walk(doc)[0]?.click();
  };

  // The floating pill shows icons; each button keeps its text as a tooltip so nothing loses its name.
  const bar = doc.getElementById('command-bar');
  const nameButtons = () => {
    for (const button of bar?.querySelectorAll('.file-actions>md-text-button,.file-actions>md-filled-button,.file-actions>md-outlined-button') ?? []) {
      if (button.id === 'new-button') continue;
      const label = [...button.children].filter(child => !child.hasAttribute('data-icon') && child.localName !== 'svg').map(child => child.textContent.trim()).join(' ').trim();
      if (label && button.getAttribute('title') !== label) button.setAttribute('title', label);
    }
  };
  if (bar) {
    nameButtons();
    if (typeof MutationObserver === 'function') {
      const observer = new MutationObserver(nameButtons);
      observer.observe(bar, {childList: true, subtree: true, characterData: true});
      disposers.push(() => observer.disconnect());
    }
  }

  // Help: a drawing on each step and links to the pages that sit beside it.
  const help = doc.getElementById('view-help');
  const content = help?.querySelector('.help-content');
  const chips = doc.createElement('div');
  chips.className = 'help-chips';
  chips.setAttribute('role', 'navigation');
  const chipButtons = CHIPS.map(chip => {
    const button = doc.createElement('md-filled-tonal-button');
    button.type = 'button';
    button.dataset.helpChip = chip.id;
    if (chip.id === 'help') button.setAttribute('aria-current', 'page');
    else button.addEventListener('click', () => goTo(chip.id));
    chips.append(button);
    return [button, chip];
  });
  const labelChips = () => {
    const language = getLanguage();
    chips.setAttribute('aria-label', localized(text('Help pages', '說明頁面'), language));
    for (const [button, chip] of chipButtons) button.textContent = localized(text(...chip.label), language);
  };
  if (content) {
    content.prepend(chips);
    labelChips();
    [...content.querySelectorAll(':scope>ol>li')].slice(0, HELP_DRAWINGS.length).forEach((item, index) => {
      if (item.querySelector(':scope>.help-art')) return;
      const art = svgNode(doc, 'svg', {class: 'help-art', viewBox: '0 0 200 130', 'aria-hidden': 'true', focusable: 'false'}, HELP_DRAWINGS[index](doc));
      item.append(art);
    });
  }
  return {
    setLanguage: labelChips,
    destroy() { for (const dispose of disposers) dispose(); chips.remove(); for (const art of help?.querySelectorAll('.help-art') ?? []) art.remove(); }
  };
}
