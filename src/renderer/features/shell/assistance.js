import {mountAccessibilityMenu} from './accessibility-menu.js';
import {createDiscardHistory} from './discard-history.js';
import {mountTour} from '../tour/index.js';
import {resolveTarget} from '../tour/coach.js';

/**
 * Wires the accessibility tools, Take a tour and the discard history into the desktop shell. Everything it needs from
 * the app comes in as plain functions, so the app file only passes adapters.
 */
const SETTINGS_COPY = {
  'accessibility-settings-title': ['Accessibility', '無障礙'],
  'accessibility-button-setting-label': ['Show accessibility button', '顯示無障礙掣'],
  'accessibility-button-setting-help': ['Keeps the accessibility tools button in the title bar. Hiding it keeps every accessibility choice; Alt+Shift+X and this switch always bring the tools back.', '喺標題列保留無障礙工具掣。收埋佢唔會改你任何無障礙設定；Alt+Shift+X 同呢個開關隨時可以叫返啲工具出嚟。'],
  'accessibility-tools-label': ['Accessibility tools', '無障礙工具'],
  'accessibility-tools-help': ['Text size, contrast, reduced motion, stronger focus, larger targets, keyboard help and read aloud.', '文字大小、對比、減少動畫、更明顯嘅焦點、更大嘅按鈕、鍵盤說明同朗讀。'],
  'open-accessibility-tools-label': ['Open accessibility tools', '打開無障礙工具']
};

export function mountShellAssistance({doc = globalThis.document, storage = globalThis.localStorage, getLanguage, foundation, textSize, contrast, motion, confirm, isLocked, labels, reducedMotion, isBlocked, onboarding, school = () => false}) {
  const pick = ([en, yue]) => { const language = getLanguage(); return language === 'yue' ? yue : language === 'bilingual' ? `${en} · ${yue}` : en; };
  const announce = message => foundation.notify({title: message, message: '', level: 'info', narration: true});
  const accessibility = mountAccessibilityMenu({doc, storage, button: doc.getElementById('accessibility-button'), getLanguage, textSize, contrast, motion, confirm, announce});
  const visibleSwitch = doc.getElementById('accessibility-button-setting');
  const syncSwitch = () => { if (visibleSwitch) visibleSwitch.selected = accessibility.visible; };
  accessibility.store.subscribe(syncSwitch); syncSwitch();
  visibleSwitch?.addEventListener('change', () => accessibility.setVisible(visibleSwitch.selected === true));
  doc.getElementById('open-accessibility-tools')?.addEventListener('click', event => accessibility.open(event.currentTarget));

  const activate = id => { foundation.model.openTab({id, label: id}); foundation.shell.activate(id); };
  const tour = mountTour({
    doc, storage, getLanguage, activate, labels, isLocked, reducedMotion, isBlocked,
    reveal: {
      navigation: () => resolveTarget(doc, 'mfe-top-bar >>> .drawer')?.click(),
      accessibility: () => accessibility.setVisible(true)
    }
  });
  const helpButton = tour.button('app', {elementId: 'take-tour-button'});
  const settingsButton = tour.button('settings', {variant: 'md-text-button', elementId: 'settings-take-tour'});
  doc.getElementById('help-tour-slot')?.replaceWith(helpButton);
  doc.getElementById('settings-tour-slot')?.replaceWith(settingsButton);

  const discards = createDiscardHistory({storage});
  const discardCommands = () => [{
    id: 'history:discarded-drafts', label: {en: 'Restore a discarded draft…', yue: '還原已捨棄嘅草稿…'}, group: {en: 'History', yue: '歷史記錄'}, keywords: ['discard', 'unsaved', 'draft', 'restore', '草稿'],
    run: () => {
      const rows = discards.list().filter(row => row.action === 'discarded').slice(0, 30);
      const anchor = doc.querySelector('mfe-top-bar') ?? doc.body;
      foundation.openContextMenu({anchor, target: anchor, language: getLanguage(), items: rows.length ? rows.map(row => ({id: 'discard-' + row.id, label: {en: `${row.label}: ${row.title || row.draft.slice(0, 40) || 'empty draft'} · ${new Date(row.at).toLocaleString()}`, yue: `${row.label}：${row.title || row.draft.slice(0, 40) || '空白草稿'} · ${new Date(row.at).toLocaleString()}`}, run: () => { discards.restore(row.id); activate(row.page); }})) : [{id: 'discard-none', label: {en: 'No discarded drafts yet', yue: '未有捨棄咗嘅草稿'}, disabled: true, run: () => {}}]});
    }
  }];

  let dropCommands = foundation.registerCommands([...tour.commands(), ...accessibility.commands(), ...discardCommands()]);
  /** Pages register after start-up; their per-page tours join the palette when this runs again. */
  const refreshCommands = () => { dropCommands?.(); dropCommands = foundation.registerCommands([...tour.commands(), ...accessibility.commands(), ...discardCommands()]); };

  // Offered once after the setup guide is finished or skipped; never while it runs, in School mode or during work.
  const offer = () => { tour.offerIfDue(onboarding?.status, {school: school()}); };
  const stopOnboarding = onboarding?.subscribe?.(() => offer());

  function setLanguage() {
    for (const [id, copy] of Object.entries(SETTINGS_COPY)) { const node = doc.getElementById(id); if (node) node.textContent = pick(copy); }
    visibleSwitch?.setAttribute('aria-label', pick(SETTINGS_COPY['accessibility-button-setting-label']));
    helpButton.refresh(); settingsButton.refresh();
    accessibility.setLanguage(); tour.setLanguage();
  }
  setLanguage();
  return {
    accessibility, tour, discards, offer, setLanguage, refreshCommands,
    /** Asks before quitting with unsaved drafts, recording each discard before the quit goes ahead. */
    async beforeQuit() {
      const dirty = discards.dirtyPages();
      if (!dirty.length) return true;
      const names = dirty.map(id => labels().get(id)?.en ?? id).join(', ');
      const ok = await confirm(pick(['Quit and discard unsaved work?', '結束並捨棄未儲存嘅內容？']), pick([`Unsaved work in ${names} will be discarded. A copy is kept in History > Restore a discarded draft.`, `「${names}」入面未儲存嘅內容會被捨棄。副本會保留喺 歷史記錄 > 還原已捨棄嘅草稿。`]), pick(['Discard and quit', '捨棄並結束']));
      if (!ok) return false;
      for (const id of dirty) discards.record(id, {label: labels().get(id)?.en ?? id, reason: 'app quit'});
      return true;
    },
    destroy() { dropCommands?.(); stopOnboarding?.(); accessibility.destroy(); tour.destroy(); }
  };
}
