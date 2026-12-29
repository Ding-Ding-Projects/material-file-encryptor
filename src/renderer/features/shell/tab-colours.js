import {mountColorPicker, rememberColor} from '../personalization/color-picker.js';
import {COLOR_PICKER_COPY} from '../personalization/color-picker-copy.js';
import {RAINBOW} from '../personalization/color.js';

export const TAB_COLOURS = Object.freeze([
  {id: 'default', en: 'Default', yue: '預設', swatch: 'var(--board-secc,var(--md-sys-color-secondary-container))'},
  {id: 'green', en: 'Green', yue: '綠色', swatch: '#4f7a52'},
  {id: 'blue', en: 'Blue', yue: '藍色', swatch: '#3a5ba0'},
  {id: 'amber', en: 'Amber', yue: '琥珀色', swatch: '#9a6a1d'},
  {id: 'plum', en: 'Plum', yue: '梅子色', swatch: '#6b5778'}
]);

const key = 'mfe.tab-colours.v1';
const custom = value => typeof value === 'string' && /^#[a-f0-9]{6}(?:[a-f0-9]{2})?$/i.test(value);
const preset = value => TAB_COLOURS.find(row => row.id === value);
const valid = value => preset(value) || value === 'rainbow' || custom(value);

export function createTabColours(storage) {
  const colours = new Map();
  try {
    const saved = JSON.parse(storage?.getItem(key) || 'null');
    if (saved?.version === 1 && saved.tabs && typeof saved.tabs === 'object' && !Array.isArray(saved.tabs)) {
      for (const [id, value] of Object.entries(saved.tabs)) {
        if (valid(value) && value !== 'default') colours.set(id, value);
      }
    }
  } catch { /* Unavailable or malformed preferences leave the original theme intact. */ }
  return {
    get: id => colours.get(id) ?? 'default',
    set(id, value) {
      if (!valid(value)) throw new Error('Unknown tab colour.');
      const next = new Map(colours);
      if (value === 'default') next.delete(id);
      else next.set(id, value);
      storage.setItem(key, JSON.stringify({version: 1, tabs: Object.fromEntries(next)}));
      if (value === 'default') colours.delete(id);
      else colours.set(id, value);
    }
  };
}

export function colourLabel(value, t) {
  const row = preset(value);
  if (row) return t(row.en, row.yue);
  return value === 'rainbow' ? t('Rainbow', '彩虹') : value;
}

export function drawTabColour(item, value) {
  if (value === 'default') delete item.dataset.tabColour;
  else item.dataset.tabColour = value;
  const swatch = custom(value) ? value : preset(value)?.swatch;
  if (swatch && value !== 'default') item.style.setProperty('--tab-ink', swatch);
  else item.style.removeProperty('--tab-ink');
  item.closest('.dv-tab')?.toggleAttribute('data-tab-colour', value !== 'default');
}

export function openTabColour({doc, t, title, id, read, write, available, restoreFocus, appearance}) {
  const dialog = doc.createElement('dialog');
  dialog.className = 'tab-colour-editor';
  dialog.setAttribute('aria-labelledby', 'tab-colour-title');
  const heading = doc.createElement('h2');
  heading.id = 'tab-colour-title';
  heading.textContent = t('Tab colour', '分頁顏色') + ' · ' + title;
  const close = doc.createElement('md-text-button');
  close.textContent = t('Close', '關閉');
  close.addEventListener('click', () => dialog.close());
  const header = doc.createElement('header');
  header.append(heading, close);
  const body = doc.createElement('div');
  dialog.append(header, body);
  doc.body.append(dialog);
  const current = () => {
    const value = read(id);
    if (value === 'rainbow') return RAINBOW;
    if (value === 'default') return '#4f7a52ff';
    return preset(value)?.swatch ?? value;
  };
  let picker;
  try {
    picker = mountColorPicker(body, {
      instance: 'dock-tab-' + id, getCurrent: current, disabled: () => !available(),
      translate: source => t(source, COLOR_PICKER_COPY[source] || source),
      mutate(value) {
        write(id, value?.kind === 'rainbow' ? 'rainbow' : value);
        if (appearance && typeof value === 'string') {
          const state = appearance.getState();
          appearance.setState({...state, colorPalette: rememberColor(state.colorPalette, value)});
          picker.refreshPalette();
        }
      },
      reset: () => write(id, 'default'),
      ...(appearance && {
        getPalette: () => appearance.getState().colorPalette,
        setPalette: colorPalette => appearance.setState({...appearance.getState(), colorPalette}),
        getRainbowLevel: () => appearance.getState().rainbowLevel,
        setRainbowLevel: rainbowLevel => appearance.setState({...appearance.getState(), rainbowLevel})
      })
    });
    dialog.showModal();
    close.focus();
  } catch (error) {
    picker?.destroy();
    dialog.remove();
    throw error;
  }
  dialog.addEventListener('close', () => {
    picker.destroy();
    dialog.remove();
    restoreFocus();
  }, {once: true});
  return dialog;
}
