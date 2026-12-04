// Target-specific actions every rendered element offers in its context menu, whether or not a surface registered a
// provider for it. A provider's own items come first; these follow, and an item id a provider already supplied is
// never repeated. Every element also gets Edit appearance… and Lock this element…, routed through the services the
// app registers with setElementServices. When a service is missing the item stays visible, disabled, with its reason.

const text = (en, yue) => ({ en, yue });
const services = { editAppearance: null, lockElement: null, describe: null };

/** The app's appearance editor and element locks. Each takes the element and returns true, false or a promise. */
export function setElementServices(next = {}) {
  for (const key of Object.keys(services)) if (key in next) services[key] = typeof next[key] === 'function' ? next[key] : null;
  return () => { for (const key of Object.keys(services)) if (services[key] === next[key]) services[key] = null; };
}
export function elementServices() { return { ...services }; }

const tag = node => String(node?.localName || '').toLowerCase();
const attr = (node, name) => node?.getAttribute?.(name) ?? null;
const isDisabled = node => !!(node?.disabled || attr(node, 'aria-disabled') === 'true' || node?.hasAttribute?.('disabled'));

/** The element a menu is about: the nearest light-DOM element on the path that is not menu plumbing. */
export function resolveMenuTarget(path = [], fallback = null) {
  for (const node of path) {
    if (!node || node.nodeType !== 1) continue;
    const name = tag(node);
    if (name === 'mfe-context-menu' || name === 'md-menu' || name === 'md-menu-item' || name === 'html' || name === 'body') continue;
    if (node.closest?.('[data-context-overlay]')) continue;
    return node;
  }
  return fallback;
}

export function targetKind(node) {
  const name = tag(node), role = attr(node, 'role'), type = String(node?.type || attr(node, 'type') || '').toLowerCase();
  if (name === 'md-switch' || role === 'switch') return 'switch';
  if (name === 'md-checkbox' || role === 'checkbox' || (name === 'input' && type === 'checkbox')) return 'checkbox';
  if (name === 'md-slider' || role === 'slider' || (name === 'input' && type === 'range')) return 'slider';
  if (name === 'md-outlined-select' || name === 'select' || role === 'combobox' || role === 'listbox') return 'select';
  if (name === 'md-outlined-text-field' || name === 'textarea' || (name === 'input' && !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'file', 'color'].includes(type)) || node?.isContentEditable === true) return 'text';
  if ((name === 'a' && attr(node, 'href')) || role === 'link') return 'link';
  if (name === 'img' || name === 'svg' || role === 'img') return 'image';
  if (name === 'button' || /^md-.*button$/.test(name) || role === 'button' || role === 'menuitem' || role === 'tab' || name === 'md-primary-tab') return 'button';
  return 'element';
}

/** A short human name for the element, used as the menu header. */
export function targetName(node) {
  const label = attr(node, 'aria-label') || node?.label || attr(node, 'title') || attr(node, 'alt') || String(node?.textContent || '').trim();
  return String(label || '').replace(/\s+/g, ' ').slice(0, 60);
}

const clipboard = () => globalThis.navigator?.clipboard;
const fieldValue = node => String(node?.value ?? node?.textContent ?? '');
const setFieldValue = (node, value) => {
  if ('value' in node) node.value = value; else node.textContent = value;
  node.dispatchEvent?.(new Event('input', { bubbles: true, composed: true }));
  node.dispatchEvent?.(new Event('change', { bubbles: true, composed: true }));
};
const selectionText = doc => { try { return String(doc?.getSelection?.() || '').trim(); } catch { return ''; } };

function fire(node, value, property) {
  node[property] = value;
  node.dispatchEvent?.(new Event('input', { bubbles: true, composed: true }));
  node.dispatchEvent?.(new Event('change', { bubbles: true, composed: true }));
}

function selectChoices(node) {
  const options = [...(node.querySelectorAll?.('md-select-option,option') || [])];
  return options.map(option => ({ value: option.value ?? attr(option, 'value') ?? '', label: String(option.textContent || '').trim(), disabled: !!option.disabled }));
}

/**
 * The baseline menu items for one element. Every value or state the element holds becomes a live control row
 * (switch, choice or slider) that changes the element itself, so the element's own listeners save it.
 */
export function elementContextActions(target, { doc = target?.ownerDocument } = {}) {
  if (!target || target.nodeType !== 1) return [];
  const kind = targetKind(target), disabled = isDisabled(target), items = [];
  const disabledReason = disabled ? (attr(target, 'data-disabled-reason') || attr(target, 'aria-description') || text('This control is unavailable right now.', '呢個控制項而家用唔到。')) : null;
  const name = targetName(target) || text('This element', '呢個元素');
  if (kind === 'switch' || kind === 'checkbox') {
    const property = tag(target) === 'md-switch' ? 'selected' : 'checked';
    items.push({ id: 'element.toggle', section: 0, label: name, icon: 'check_circle', control: { type: 'switch', get: () => property in target ? !!target[property] : attr(target, 'aria-checked') === 'true', set: value => { if (property in target) fire(target, !!value, property); else target.click?.(); }, disabledReason } });
  } else if (kind === 'slider') {
    const min = Number(target.min ?? attr(target, 'aria-valuemin') ?? 0), max = Number(target.max ?? attr(target, 'aria-valuemax') ?? 100), step = Number(target.step || 1);
    items.push({ id: 'element.level', section: 0, label: name, icon: 'tune', control: { type: 'slider', min, max, step, get: () => Number(target.value ?? attr(target, 'aria-valuenow')), set: value => fire(target, value, 'value'), disabledReason } });
  } else if (kind === 'select') {
    const choices = selectChoices(target);
    if (choices.length && choices.length <= 4) items.push({ id: 'element.choice', section: 0, label: name, icon: 'tune', control: { type: 'choice', options: choices.filter(choice => !choice.disabled).map(({ value, label }) => ({ value, label })), get: () => target.value, set: value => fire(target, value, 'value'), disabledReason } });
    else if (choices.length) items.push({ id: 'element.choose', section: 0, label: text('Choose…', '選擇…'), icon: 'search', disabled, description: disabledReason || undefined, run: () => { target.focus?.(); target.click?.(); } });
  } else if (kind === 'text') {
    const readOnly = !!(target.readOnly || attr(target, 'readonly') !== null);
    items.push(
      { id: 'text.cut', section: 0, icon: 'copy', label: text('Cut', '剪下'), shortcutId: 'text.cut', disabled: disabled || readOnly, run: async () => { const value = fieldValue(target); await clipboard()?.writeText(value); setFieldValue(target, ''); } },
      { id: 'text.copy', section: 0, icon: 'copy', label: text('Copy', '複製'), shortcutId: 'text.copy', disabled: attr(target, 'type') === 'password', description: attr(target, 'type') === 'password' ? text('Passwords are never copied from a menu.', '密碼唔會由選單複製。') : undefined, run: () => clipboard()?.writeText(fieldValue(target)) },
      { id: 'text.paste', section: 0, icon: 'copy', label: text('Paste', '貼上'), shortcutId: 'text.paste', disabled: disabled || readOnly || typeof clipboard()?.readText !== 'function', run: async () => setFieldValue(target, fieldValue(target) + await clipboard().readText()) },
      { id: 'text.select-all', section: 0, icon: 'check', label: text('Select all', '全選'), shortcutId: 'text.select-all', run: () => { target.focus?.(); target.select?.(); } },
      { id: 'text.clear', section: 0, icon: 'remove', label: text('Clear', '清除'), disabled: disabled || readOnly || !fieldValue(target), run: () => setFieldValue(target, '') }
    );
  } else if (kind === 'link') {
    const href = attr(target, 'href') || '';
    items.push(
      { id: 'link.open', section: 0, icon: 'open', label: text('Open link', '開啟連結'), shortcutId: 'item.activate', run: () => target.click?.() },
      { id: 'link.copy', section: 0, icon: 'link', label: text('Copy link address', '複製連結地址'), disabled: !href, run: () => clipboard()?.writeText(href) }
    );
  } else if (kind === 'button') {
    items.push({ id: 'element.activate', section: 0, icon: 'play', label: text('Activate', '啟用'), shortcutId: 'item.activate', disabled, description: disabledReason || undefined, run: () => target.click?.() });
  }
  const selected = selectionText(doc);
  if (selected && kind !== 'text') items.push({ id: 'selection.copy', section: 0, icon: 'copy', label: text('Copy selected text', '複製已選文字'), shortcutId: 'text.copy', run: () => clipboard()?.writeText(selected) });
  else if (kind === 'element' || kind === 'image') {
    const words = String(target.textContent || '').trim();
    if (words && !target.closest?.('[data-sensitive],[data-secret]')) items.push({ id: 'element.copy-text', section: 0, icon: 'copy', label: text('Copy text', '複製文字'), run: () => clipboard()?.writeText(words.slice(0, 20000)) });
  }
  if (typeof services.describe === 'function') items.push({ id: 'element.help', section: 1, icon: 'help', label: text('What is this?', '呢個係咩？'), run: () => services.describe(target) });
  items.push(
    { id: 'appearance.edit', group: 'customize', icon: 'palette', label: text('Edit appearance…', '編輯外觀…'), shortcutId: 'appearance.edit', disabled: !services.editAppearance, description: services.editAppearance ? undefined : text('The appearance editor is not available on this surface.', '呢個畫面用唔到外觀編輯器。'), run: element => run(services.editAppearance, element) },
    { id: 'appearance.lock', group: 'customize', icon: 'lock', label: text('Lock this element…', '鎖定呢個元素…'), disabled: !services.lockElement, description: services.lockElement ? undefined : text('Element locks are not available on this surface.', '呢個畫面用唔到元素鎖。'), run: element => run(services.lockElement, element) }
  );
  return items;
}

async function run(service, element) {
  if (typeof service !== 'function') throw new Error('This action is not available here.');
  const result = await service(element);
  if (result === false) throw new Error('This element cannot be changed here.');
  return result;
}
