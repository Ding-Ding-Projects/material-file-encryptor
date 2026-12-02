// Side navigation for the options workspace. While a section is open, the ten sections stay listed in a rail beside it,
// so moving between sections does not need a trip back to Home. The rail owns no behaviour of its own: each entry
// presses the matching Home card, which remains the single route that opens a section, saves the choice and moves focus.
// Home cards, their ids and listeners are untouched; the rail is hidden on Home, where the cards themselves are shown.
const RAIL_ID = 'section-rail';

export function buildSectionRail(doc = globalThis.document) {
  const home = doc?.getElementById?.('home-view');
  const main = home?.parentElement;
  if (!home || !main || doc.getElementById(RAIL_ID)) return null;
  const cards = [...home.querySelectorAll('button.home-card[data-tab]')];
  if (!cards.length) return null;
  const rail = doc.createElement('nav');
  rail.id = RAIL_ID;
  rail.className = 'section-rail';
  const list = doc.createElement('ul');
  rail.append(list);
  const entries = cards.map(card => {
    const item = doc.createElement('li');
    const entry = doc.createElement('md-text-button');
    entry.className = 'section-rail-entry';
    entry.dataset.tab = card.dataset.tab;
    entry.setAttribute('type', 'button');
    entry.setAttribute('has-icon', '');
    const icon = card.querySelector('.home-icon svg')?.cloneNode(true);
    if (icon) { icon.setAttribute('slot', 'icon'); icon.setAttribute('aria-hidden', 'true'); entry.append(icon); }
    const name = doc.createElement('span');
    name.className = 'section-rail-name';
    entry.append(name);
    entry.addEventListener('click', () => { if (entry.dataset.current !== 'true') card.click(); });
    item.append(entry);
    list.append(item);
    return {card, entry, name};
  });
  // Arrow keys move between rail entries, Home and End jump to the ends, like every other list in the workspace.
  rail.addEventListener('keydown', event => {
    const at = entries.findIndex(row => row.entry === event.target || row.entry.contains?.(event.target));
    if (at < 0) return;
    const next = event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    entries[(next + entries.length) % entries.length].entry.focus();
  });
  const sync = () => {
    const section = doc.documentElement.dataset.view === 'section';
    if (rail.hidden !== !section) rail.hidden = !section;
    const railLabel = home.getAttribute('aria-label') || 'Workspace';
    if (rail.getAttribute('aria-label') !== railLabel) rail.setAttribute('aria-label', railLabel);
    for (const {card, entry, name} of entries) {
      const label = card.querySelector('.home-name')?.textContent?.trim() || card.dataset.tab;
      if (name.textContent !== label) name.textContent = label;
      if (entry.getAttribute('aria-label') !== label) entry.setAttribute('aria-label', label);
      const panel = doc.getElementById('panel-' + card.dataset.tab);
      const open = section && panel && !panel.hidden;
      // The current section is marked twice: aria-current for assistive technology, data-current for the stylesheet,
      // because a Material button may move its aria attributes onto its inner control after it upgrades.
      if (entry.dataset.current !== String(Boolean(open))) entry.dataset.current = String(Boolean(open));
      if (open && entry.getAttribute('aria-current') !== 'page') entry.setAttribute('aria-current', 'page'); else if (!open && entry.hasAttribute('aria-current')) entry.removeAttribute('aria-current');
      const gone = card.closest('li')?.hidden === true || card.hidden === true;
      if (entry.hidden !== gone) entry.hidden = gone;
    }
  };
  main.insertBefore(rail, home.nextSibling);
  sync();
  // Follow the workspace's own state: the view attribute, panels opening and closing, and language changes on the cards.
  const observer = new doc.defaultView.MutationObserver(sync);
  observer.observe(doc.documentElement, {attributes: true, attributeFilter: ['data-view', 'lang', 'data-control-language']});
  observer.observe(main, {attributes: true, attributeFilter: ['hidden'], subtree: true, childList: true, characterData: true});
  return {rail, sync, destroy() { observer.disconnect(); rail.remove(); }};
}

if (globalThis.document?.readyState === 'loading') globalThis.document.addEventListener('DOMContentLoaded', () => buildSectionRail());
else if (globalThis.document) buildSectionRail();
