import { withIcon } from '../../icons.js';

const ACTION_ICONS = ['check', 'history', 'close'];

/**
 * The reminder's own small card. It never takes focus and never blocks: a status region in the corner with the
 * question, the reason in full, and the three choices the reminder offers. Each choice is handed to `onAction` and the
 * card closes; the reminder itself decides when to dismiss it. It draws with the page's own controls and styles.
 */
export function createCleanMessToast({doc, translate = text => text, onAction = () => {}} = {}) {
  let node = null, serial = 0, currentId = null;
  const make = (tag, props = {}, children = []) => { const element = doc.createElement(tag); for (const [key, value] of Object.entries(props)) { if (key === 'text') element.textContent = value; else if (key === 'class') element.className = value; else element.setAttribute(key, value); } element.append(...children); return element; };
  function hide(id) {
    if (id !== undefined && id !== currentId) return false;
    node?.remove(); node = null; currentId = null;
    return true;
  }
  /** The board's mark: a leaf inside a dashed circle on an amber tile. Decoration only. */
  function mark() {
    const ns = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('class', 'clean-mess-art'); svg.setAttribute('aria-hidden', 'true');
    const path = (d, cls) => { const node = doc.createElementNS(ns, 'path'); node.setAttribute('d', d); node.setAttribute('class', cls); return node; };
    svg.append(path('M24 8a16 16 0 1 1 0 32 16 16 0 0 1 0-32', 'clean-mess-ring'), path('M17 31c0-9 6-14 15-15-1 9-6 15-15 15z', 'clean-mess-leaf'), path('M17 31l8-8', 'clean-mess-vein'), path('M37 21h.01', 'clean-mess-spark'));
    return svg;
  }
  function show({title = '', message = '', recovery = [], lifetimeMs = 0} = {}) {
    hide();
    currentId = `clean-mess-toast-${++serial}`;
    const heading = make('h2', {id: currentId + '-title', text: translate(title)});
    const body = make('p', {text: translate(message)});
    const actions = make('div', {class: 'clean-mess-actions'}, recovery.map((action, index) => {
      const button = make('md-text-button', {type: 'button', 'data-action': action.id});
      button.textContent = translate(action.label);
      withIcon(button, ACTION_ICONS[index] || 'check');
      button.addEventListener('click', () => { const id = currentId; onAction(action.id); hide(id); });
      return button;
    }));
    const tile = make('span', {class: 'clean-mess-mark', 'aria-hidden': 'true'}); tile.append(mark());
    // A line along the bottom runs down while the card is shown, so the person can see when it will leave by itself.
    const countdown = make('span', {class: 'clean-mess-countdown', 'aria-hidden': 'true'}, [make('span', {class: 'clean-mess-countdown-fill'})]);
    if (lifetimeMs > 0) countdown.firstChild.style?.setProperty?.('animation-duration', `${Math.round(lifetimeMs)}ms`); else countdown.hidden = true;
    node = make('section', {class: 'clean-mess-toast', role: 'status', 'aria-live': 'polite', 'aria-labelledby': currentId + '-title'}, [tile, make('div', {class: 'clean-mess-text'}, [heading, body, actions]), countdown]);
    doc.body.append(node);
    return currentId;
  }
  return {show, hide, get current() { return currentId; }};
}
