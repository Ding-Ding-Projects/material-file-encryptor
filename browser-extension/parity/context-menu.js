// A target-specific context menu on every element of the extension popup and workspace, with keyboard (Shift+F10 and the
// Menu key) and touch (long press) equivalents. Every menu carries Edit appearance… and Lock this element…, the target's
// own live control when it shows a value (switch, slider, select, theme and language buttons), the registered shortcuts,
// and the filter field with its anchored regex builder from menu.js. Shift+right-click opens Edit appearance directly.
import {showMenu} from './menu.js';
import {nameOf} from './dom.js';
import {matchShortcut} from './shortcuts.js';

export const CONTEXT_COPY = Object.freeze({
  menuFor: name => [`Actions for ${name}`, `${name} 嘅動作`],
  copyText: ['Copy text', '複製文字'],
  editAppearance: ['Edit appearance…', '編輯外觀…'],
  lock: ['Lock this element…', '鎖定呢個元素…'],
  unlock: ['Unlock this element…', '解鎖呢個元素…'],
  palette: ['Command palette', '指令面板'],
  accessibility: ['Accessibility tools', '無障礙工具'],
  notifications: ['Notification centre', '通知中心'],
  value: ['Value', '數值'],
  readAloud: ['Read this aloud', '朗讀呢段'],
  copied: ['Copied.', '已複製。'],
});

const INTERACTIVE = 'md-switch,md-checkbox,md-slider,md-outlined-select,md-filled-select,md-outlined-text-field,md-filled-button,md-outlined-button,md-text-button,md-filled-tonal-button,md-icon-button,md-list-item,md-primary-tab,md-secondary-tab,md-filter-chip,md-assist-chip,a,button,[role=tab],[role=button],[data-tab],[data-parity-target]';

/** The element a context menu is for: the nearest control, or the nearest identified block. Never the body itself. */
export function contextTarget(start, doc) {
  let node = start;
  while (node && node.nodeType !== 1) node = node.parentNode || node.host;
  if (!node) return null;
  const control = node.closest?.(INTERACTIVE);
  if (control) return control;
  const block = node.closest?.('[id],h1,h2,h3,h4,p,li,article,section,img,label');
  return block && block !== doc.body && block !== doc.documentElement ? block : null;
}

/** The live value row for a target that shows a value, or null. The row writes through the real control. */
export function valueRow(target, fire = (node, type) => node.dispatchEvent(new (node.ownerDocument.defaultView?.Event || Event)(type, {bubbles: true}))) {
  const name = target.localName;
  const label = nameOf(target) || 'Value';
  if (name === 'md-switch' || name === 'md-checkbox') {
    const key = name === 'md-switch' ? 'selected' : 'checked';
    return {id: 'value', kind: 'toggle', label: [label, label], get: () => Boolean(target[key]), set: value => { if (Boolean(target[key]) === value) return; target[key] = value; fire(target, 'input'); fire(target, 'change'); }, disabled: target.disabled ? CONTEXT_COPY.value : null};
  }
  if (name === 'md-slider') {
    const min = Number(target.min ?? 0), max = Number(target.max ?? 100), step = Number(target.step || 1);
    return {id: 'value', kind: 'level', label: [label, label], min, max, step, get: () => Number(target.value), set: value => { target.value = value; fire(target, 'input'); fire(target, 'change'); }};
  }
  if (/select$/.test(name)) {
    const options = [...target.querySelectorAll('md-select-option')].map(option => ({value: option.value, label: [option.textContent.trim(), option.textContent.trim()]}));
    if (!options.length) return null;
    return {id: 'value', kind: 'choice', label: [label, label], options, get: () => target.value, set: value => { target.value = value; fire(target, 'input'); fire(target, 'change'); }};
  }
  // A group of pressed buttons (theme, language): offer the whole group as one choice row.
  const group = target.closest?.('[role=group]');
  if (group && target.hasAttribute?.('aria-pressed')) {
    const buttons = [...group.querySelectorAll('[aria-pressed]')];
    return {id: 'value', kind: 'choice', label: [group.getAttribute('aria-label') || label, group.getAttribute('aria-label') || label], options: buttons.map((button, index) => ({value: index, label: [nameOf(button), nameOf(button)]})), get: () => buttons.findIndex(button => button.getAttribute('aria-pressed') === 'true'), set: index => buttons[index]?.click()};
  }
  return null;
}

/**
 * Installs the menus on a document. `services` supplies the shared features: appearance.open(target), locks.isLocked /
 * locks.openWizard / locks.openUnlock, palette.open(), accessibility.open(), notifications.open/notify, speak(text),
 * language(), and `providers`, a list of functions(target) that return extra items for their own targets (tabs, notes …).
 */
export function installContextMenus(doc, services) {
  const language = () => services.language();
  function itemsFor(target) {
    const locked = services.locks?.isLocked(target) === true;
    const text = String(target.innerText ?? target.textContent ?? '').trim();
    const extra = (services.providers || []).flatMap(provider => { try { return provider(target) || []; } catch { return []; } });
    const value = locked ? null : valueRow(target);
    const items = [
      ...extra.map(item => (locked && item.protected !== false ? {...item, disabled: CONTEXT_COPY.unlock} : item)),
      ...(value ? [value] : []),
      ...(extra.length || value ? [{kind: 'separator'}] : []),
      locked ? {id: 'unlock', kind: 'command', icon: 'lock_open', label: CONTEXT_COPY.unlock, shortcut: 'lock.element', run: () => services.locks.openUnlock(target)}
        : {id: 'lock', kind: 'command', icon: 'lock', label: CONTEXT_COPY.lock, shortcut: 'lock.element', run: () => services.locks?.openWizard(target)},
      {id: 'appearance', kind: 'command', icon: 'palette', label: CONTEXT_COPY.editAppearance, shortcut: 'appearance.edit', run: () => services.appearance?.open(target), disabled: locked ? CONTEXT_COPY.unlock : null},
      ...(text ? [{id: 'copy', kind: 'command', icon: 'copy', label: CONTEXT_COPY.copyText, run: async () => { try { await doc.defaultView.navigator.clipboard.writeText(text.slice(0, 20000)); services.notifications?.notify({message: CONTEXT_COPY.copied, category: 'success'}); } catch {} }}] : []),
      ...(text && services.speak && !services.isSecret?.(target) ? [{id: 'read', kind: 'command', icon: 'play', label: CONTEXT_COPY.readAloud, run: () => services.speak(text)}] : []),
      {kind: 'separator'},
      {id: 'palette', kind: 'command', icon: 'search', label: CONTEXT_COPY.palette, shortcut: 'palette.open', run: () => services.palette?.open()},
      {id: 'accessibility', kind: 'command', icon: 'settings', label: CONTEXT_COPY.accessibility, shortcut: 'accessibility.open', run: () => services.accessibility?.open(target)},
      {id: 'notifications', kind: 'command', icon: 'notifications', label: CONTEXT_COPY.notifications, shortcut: 'notifications.open', run: () => services.notifications?.open()},
    ];
    return items;
  }
  function open(target, {point = null} = {}) {
    if (!target) return null;
    const name = nameOf(target) || target.localName;
    return showMenu({doc, anchor: target, point, title: CONTEXT_COPY.menuFor(name), items: itemsFor(target), language, opener: target, kind: 'context'});
  }
  const ignore = event => event.composedPath().some(node => node?.classList?.contains?.('parity-menu') || node?.classList?.contains?.('tox'));
  doc.addEventListener('contextmenu', event => {
    if (ignore(event)) return;
    const target = contextTarget(event.composedPath()[0] || event.target, doc);
    if (!target) return;
    event.preventDefault();
    if (event.shiftKey && !services.locks?.isLocked(target)) { services.appearance?.open(target); return; }
    open(target, {point: event.clientX || event.clientY ? {x: event.clientX, y: event.clientY} : null});
  });
  doc.addEventListener('keydown', event => {
    const id = matchShortcut(event);
    if (id !== 'context.open') return;
    if (ignore(event)) return;
    event.preventDefault();
    open(contextTarget(doc.activeElement, doc) || doc.getElementById('workspace-heading') || doc.body.firstElementChild);
  });
  // Touch: a long press of 550 ms opens the same menu.
  let pressTimer = null;
  doc.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    const start = event;
    pressTimer = doc.defaultView.setTimeout(() => { open(contextTarget(start.target, doc), {point: {x: start.clientX, y: start.clientY}}); }, 550);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointermove']) doc.addEventListener(type, () => { if (pressTimer) doc.defaultView.clearTimeout(pressTimer); pressTimer = null; });
  return {open, itemsFor};
}
