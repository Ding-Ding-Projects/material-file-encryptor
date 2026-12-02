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
  function show({title = '', message = '', recovery = []} = {}) {
    hide();
    currentId = `clean-mess-toast-${++serial}`;
    const heading = make('h2', {id: currentId + '-title', text: translate(title)});
    const body = make('p', {text: translate(message)});
    const actions = make('div', {class: 'clean-mess-actions'}, recovery.map((action, index) => {
      const button = make(index === 0 ? 'md-filled-tonal-button' : 'md-text-button', {type: 'button', 'data-action': action.id});
      button.textContent = translate(action.label);
      withIcon(button, ACTION_ICONS[index] || 'check');
      button.addEventListener('click', () => { const id = currentId; onAction(action.id); hide(id); });
      return button;
    }));
    node = make('section', {class: 'clean-mess-toast', role: 'status', 'aria-live': 'polite', 'aria-labelledby': currentId + '-title'}, [make('span', {class: 'clean-mess-mark', 'aria-hidden': 'true', text: '!'}), make('div', {class: 'clean-mess-text'}, [heading, body, actions])]);
    doc.body.append(node);
    return currentId;
  }
  return {show, hide, get current() { return currentId; }};
}
