// Mounts the website's feature layer on every public page: the front-screen version line, the accessibility tools menu,
// "Take a tour", the clean-up reminder, the dim sum surprise, the visitor's logo, "Update coming soon" and the local
// tools page (Base64, the type generator and live build charts). Each part is independent: one failing never stops the
// others, and the page stays readable without any of them.
import {mountFrontProvenance} from './features/front-provenance.js';
import {mountAccessibilityMenu} from './features/accessibility.js';
import {mountSiteTour} from './features/tour.js';
import {SITE_TOURS} from './features/tour-steps.js';
import {mountSiteCleanMess} from './features/clean-mess.js';
import {mountSiteDimSum} from './features/dim-sum.js';
import {mountSiteLogo} from './features/logo.js';
import {mountSiteUpdateComingSoon} from './features/update-coming-soon.js';
import {readBuild, createApiGetter} from './features/update-coming-soon-model.js';
import {mountSiteBase64} from './features/base64.js';
import {mountSiteQuicktype} from './features/quicktype.js';
import {make, pickText, mdButton, mdIconButton} from './features/common.js';

/** The source commit of the release this website documents, from the release record the build embedded. */
export function documentedSourceCommit(doc) {
  try { const value = JSON.parse(doc.getElementById('release-record')?.textContent || 'null')?.sourceCommit; return /^[a-f0-9]{40}$/.test(String(value)) ? value : ''; } catch { return ''; }
}

/** A small non-blocking offer card with one action. It never takes focus and leaves by itself. */
function offerCard(doc, {title, message, action, closeLabel}) {
  const card = make(doc, 'aside', {class: 'site-offer', role: 'status', 'aria-live': 'polite'});
  const close = () => card.remove();
  card.append(make(doc, 'div', {class: 'site-offer-text'}, [make(doc, 'p', {class: 'site-offer-title', text: title}), make(doc, 'p', {text: message})]),
    mdButton(doc, 'filled-tonal', action.label, 'help', () => { close(); action.run(); }), mdIconButton(doc, closeLabel, 'close', close));
  doc.body.append(card);
  doc.defaultView.setTimeout(close, 15000);
  return card;
}

export function mountSiteFeatures({doc = document, storage = globalThis.localStorage, session = globalThis.sessionStorage, foundation = null, siteBase = new URL('./', doc.baseURI).href, getLanguage = () => 'en', openPreferences = () => {}, openPreferenceSection = () => {}} = {}) {
  const parts = new Map();
  let school = false;
  const registerCommands = rows => foundation?.registerCommands?.(rows);
  const notify = message => foundation?.notify?.({title: pickText(getLanguage(), 'Website', '網站'), message, level: 'info'});
  const t = (en, yue) => pickText(getLanguage(), en, yue);
  const page = doc.defaultView.location.pathname.split('/').pop() || 'index.html';
  const run = (name, start) => { try { const value = start(); if (value) parts.set(name, value); } catch (error) { console.error(`Website feature "${name}" is unavailable.`, error); } };

  run('provenance', () => mountFrontProvenance({doc, getLanguage}));
  run('tour', () => mountSiteTour({doc, storage, getLanguage, registerCommands, tours: SITE_TOURS}));
  const tour = parts.get('tour');
  run('accessibility', () => mountAccessibilityMenu({doc, storage, getLanguage, registerCommands, startTour: options => tour?.start(options), notify}));
  run('logo', () => mountSiteLogo({doc, storage, registerCommands, openEditor: () => openPreferenceSection('appearance')}));

  // Settings page: the reminder switch, the dim sum switch and every tour.
  const settingsHost = doc.getElementById('site-feature-settings');
  if (settingsHost) {
    const tourSection = make(doc, 'section', {id: 'site-tour-settings', class: 'site-feature-card', 'aria-labelledby': 'site-tour-settings-title'}, [
      make(doc, 'h2', {id: 'site-tour-settings-title', text: t('Take a tour', '睇導覽')}),
      make(doc, 'p', {class: 'site-feature-note', text: t('Each page has its own short tour. Start this one, resume where you stopped, or open another page and choose Take a tour from Ctrl+Shift+F.', '每頁都有自己嘅簡短導覽。可以喺度開始、由上次停低嘅地方繼續，或者去其他頁面再用 Ctrl+Shift+F 揀「睇導覽」。')}),
      make(doc, 'div', {class: 'site-tool-row'}, [mdButton(doc, 'filled-tonal', t('Take a tour', '睇導覽'), 'help', event => tour?.start({from: event.currentTarget})), mdButton(doc, 'text', t('Resume the tour', '繼續導覽'), 'next', event => tour?.start({resume: true, from: event.currentTarget})),
        mdButton(doc, 'text', t('Show the accessibility button', '顯示無障礙按鈕'), 'visibility', () => parts.get('accessibility')?.reveal())])]);
    settingsHost.append(tourSection);
  }
  run('cleanMess', () => mountSiteCleanMess({doc, storage, getLanguage, settingsHost, siteBase, registerCommands, isTourActive: () => tour?.active === true, notify: input => foundation?.notify?.(input)}));
  run('dimSum', () => mountSiteDimSum({doc, storage, session, getLanguage, settingsHost, registerCommands, isSchool: () => school, isTourActive: () => tour?.active === true, isQuiet: () => doc.documentElement.dataset.lowStimulation === 'true'}));

  // Local tools page.
  const base64Host = doc.getElementById('site-tool-base64'), quicktypeHost = doc.getElementById('site-tool-quicktype'), updateHost = doc.getElementById('site-tool-update');
  if (base64Host) run('base64', () => mountSiteBase64(base64Host, {doc, storage, getLanguage}));
  if (quicktypeHost) run('quicktype', () => mountSiteQuicktype(quicktypeHost, {doc, getLanguage}));
  if (updateHost) run('update', () => mountSiteUpdateComingSoon(updateHost, {doc, getLanguage, currentSourceCommit: documentedSourceCommit(doc), downloadsHref: new URL('index.html#download', siteBase).href}));
  registerCommands([
    {id: 'site-tools:base64', label: {en: 'Base64 toolkit', yue: 'Base64 工具'}, run: () => doc.defaultView.location.assign(new URL('tools.html#site-tool-base64', siteBase))},
    {id: 'site-tools:quicktype', label: {en: 'Type generator and JSON editor', yue: '型別產生器同 JSON 編輯器'}, run: () => doc.defaultView.location.assign(new URL('tools.html#site-tool-quicktype', siteBase))},
    {id: 'site-tools:update', label: {en: 'Update coming soon', yue: '更新即將推出'}, description: {en: 'Watch a newer build being made', yue: '睇住新版本點樣整'}, run: () => doc.defaultView.location.assign(new URL('tools.html#site-tool-update', siteBase))},
  ]);

  // Home: a short line only while a newer build is actually being made, read at most once every 5 minutes per tab.
  const banner = doc.getElementById('site-update-banner');
  if (banner && !updateHost) run('updateBanner', () => {
    let cached = null;
    try { cached = JSON.parse(session?.getItem('mfe.site.update-banner.v1') || 'null'); } catch { cached = null; }
    const show = record => {
      if (record?.state !== 'building') { banner.hidden = true; return; }
      banner.replaceChildren(make(doc, 'span', {class: 'status-dot', 'aria-hidden': 'true'}), make(doc, 'span', {text: t(`Update coming soon: build #${record.runNumber} is being made.`, `更新即將推出：第 ${record.runNumber} 次建置整緊。`)}), make(doc, 'a', {href: new URL('tools.html#site-tool-update', siteBase).href, text: t('Watch its progress', '睇進度')}));
      banner.hidden = false;
    };
    if (cached && Date.now() - cached.at < 300000) show(cached.record);
    else readBuild({getJson: createApiGetter(), currentSourceCommit: documentedSourceCommit(doc)}).then(record => { try { session?.setItem('mfe.site.update-banner.v1', JSON.stringify({at: Date.now(), record: {state: record.state, runNumber: record.runNumber}})); } catch { /* memory only */ } show(record); });
    return {destroy() { banner.hidden = true; }};
  });

  // A first visit gets one gentle offer of the tour, never on top of the reminder or a dialog.
  if (tour && page !== 'workspace.html') doc.defaultView.setTimeout(() => { if (!tour.active && !doc.querySelector('dialog[open],.clean-mess-toast')) tour.offer({toast: ({title, message, action}) => offerCard(doc, {title, message, action, closeLabel: t('Not now', '遲啲先')})}); }, 2500);

  const refresh = () => { for (const part of parts.values()) part.refreshLanguage?.() ?? part.refresh?.(); };
  const language = () => refresh();
  const shared = event => { if (event.detail?.verified === true && typeof event.detail?.school?.enabled === 'boolean') school = event.detail.school.enabled; };
  doc.defaultView.addEventListener('site-language', language);
  doc.defaultView.addEventListener('site-shared-settings', shared);
  return {
    parts, tour,
    destroy() { doc.defaultView.removeEventListener('site-language', language); doc.defaultView.removeEventListener('site-shared-settings', shared); for (const part of parts.values()) part.destroy?.(); parts.clear(); },
  };
}
