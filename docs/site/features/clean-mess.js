// "Did you clean the mess yet?" on the website. It reuses the application's reminder engine and card unchanged: at most
// one reminder every 3 hours, kept in this browser's storage so every open page and tab shares one clock, never a
// dialog and never focus. It waits while a tour, a dialog or a hidden tab would make it intrusive.
import {mountCleanMessReminder, CLEAN_MESS_COPY} from '../../../src/renderer/features/clean-mess-reminder/index.js';
import {pickText} from './common.js';

/** Translates the reminder's English source strings for the current language mode. */
export function cleanMessTranslator(getLanguage) {
  return text => { const yue = CLEAN_MESS_COPY[text]; return yue ? pickText(getLanguage(), text, yue) : text; };
}

export function mountSiteCleanMess({doc = document, storage = globalThis.localStorage, getLanguage = () => 'en', settingsHost = null, isTourActive = () => false, isQuiet = () => false, notify = () => {}, registerCommands = () => {}, siteBase = doc.baseURI} = {}) {
  const translate = cleanMessTranslator(getLanguage);
  const mounted = mountCleanMessReminder({
    host: settingsHost, doc, storage, translate,
    notify: input => notify(input),
    getQuiet: () => ({lowStimulation: isQuiet() === true}),
    // Never stack on top of a tour, an open dialog or a page the visitor cannot see.
    isBlocked: () => isTourActive() || doc.hidden === true || Boolean(doc.querySelector('dialog[open],mfe-dialog[open]')),
  });
  registerCommands([
    {id: 'site-clean-mess:settings', label: {en: 'Clean-up reminder settings', yue: '執嘢提醒設定'}, description: {en: 'Turn the 3-hour reminder off or change its gap', yue: '關閉 3 個鐘提醒或者改間隔'}, run: () => { const section = doc.getElementById('clean-mess-settings'); if (section) { section.scrollIntoView({block: 'start'}); section.querySelector('md-switch')?.focus(); } else doc.defaultView.location.assign(new URL('settings.html#clean-mess-settings', siteBase)); }},
  ]);
  return {...mounted, refreshLanguage() { mounted.refresh(); }};
}
