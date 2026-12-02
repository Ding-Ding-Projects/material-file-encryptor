// A segmented button group that drives an existing select. The select stays the single source of the value (its id,
// guidance, search and change binding keep working); the segments are the visible way to choose, with radio group
// keyboard behaviour: one tab stop, arrows and Home/End move and choose, Space or Enter chooses. The chosen segment shows a
// check mark, as Material segmented buttons do.
import {icon} from '../../icons.js';
export function mountSegmentedChoice(doc, {control, options, label, onFocusRequest = () => {}}) {
  const group = doc.createElement('div');
  group.className = 'local-ux-segmented';
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', label);
  const buttons = options.map(([value, title]) => {
    const item = doc.createElement('div');
    item.className = 'local-ux-segment';
    item.setAttribute('role', 'radio');
    item.dataset.value = String(value);
    const mark = doc.createElement('span');
    mark.className = 'local-ux-segment-check';
    mark.setAttribute('aria-hidden', 'true');
    mark.append(icon('check'));
    const words = doc.createElement('span');
    words.textContent = title;
    item.append(mark, words);
    item.addEventListener('click', () => choose(item.dataset.value));
    item.addEventListener('keydown', onKey);
    return item;
  });
  function sync() {
    const current = String(control.value);
    let focusable = false;
    for (const item of buttons) {
      const on = item.dataset.value === current;
      item.setAttribute('aria-checked', String(on));
      item.tabIndex = on ? 0 : -1;
      focusable ||= on;
    }
    if (!focusable && buttons[0]) buttons[0].tabIndex = 0;
    if (control.disabled) group.setAttribute('data-disabled', ''); else group.removeAttribute?.('data-disabled');
    group.setAttribute('aria-disabled', String(Boolean(control.disabled)));
  }
  function choose(value) {
    if (control.disabled) return;
    onFocusRequest(value);
    if (String(control.value) !== String(value)) {
      control.value = String(value);
      control.dispatchEvent(new (doc.defaultView?.Event || Event)('change', {bubbles: true, cancelable: true}));
    }
    sync();
    if (group.isConnected) buttons.find(item => item.dataset.value === String(value))?.focus();
  }
  function onKey(event) {
    const index = buttons.indexOf(event.currentTarget);
    const rtl = doc.defaultView?.getComputedStyle?.(group)?.direction === 'rtl';
    const next = {ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1}[event.key];
    let target = null;
    if (next) target = (index + next + buttons.length) % buttons.length;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = buttons.length - 1;
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); choose(event.currentTarget.dataset.value); return; }
    if (target === null) return;
    event.preventDefault();
    event.stopPropagation();
    choose(buttons[target].dataset.value);
  }
  group.append(...buttons);
  control.addEventListener('change', sync);
  sync();
  // A select that is still upgrading reports an empty value at first; read it again once it has rendered.
  Promise.resolve(control.updateComplete).then(sync, () => {});
  doc.defaultView?.requestAnimationFrame?.(sync);
  return {root: group, buttons, sync, focus(value) { buttons.find(item => item.dataset.value === String(value))?.focus(); }, destroy() { control.removeEventListener('change', sync); }};
}
