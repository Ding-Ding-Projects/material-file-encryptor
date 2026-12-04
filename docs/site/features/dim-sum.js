// The dim sum surprise on the website. A visit is one launch: once per browser tab session there is a 10% draw, and on a
// hit one dish from the public catalogue says hello with its English and Cantonese names and its picture. It never
// appears on a first visit, during a tour, while a dialog is open, after the visitor has started interacting, in School
// mode or with Low stimulation; it never takes focus and leaves by itself. The Settings switch cannot turn it off.
import {createStartupSurprise, observeStartupInteraction} from '../../../src/shared/local-ux/surprise.js';
import {CATALOG_URL, RELEASES_URL, normaliseCatalog, photoMap} from '../../../src/features/dimsum/catalogue.mjs';
import {make, pickText, mdIconButton, mdSwitch, reducedMotion} from './common.js';

export const VISITED_KEY = 'mfe.site.visited.v1';
export const SESSION_KEY = 'mfe.site.dimsum.drawn.v1';
const MAX_JSON = 16 * 1024 * 1024;

/** Picks one dish that has a published picture. Returns null when none qualifies. */
export function pickPublishedDish(catalog, photos, random = Math.random) {
  const ready = (catalog?.dishes || []).filter(dish => dish.imageFile && photos.has(dish.imageFile) && dish.name.en && dish.name.zhHant);
  if (!ready.length) return null;
  const dish = ready[Math.min(ready.length - 1, Math.floor(random() * ready.length))];
  return {name: {en: dish.name.en, zhHant: dish.name.zhHant}, imageUrl: photos.get(dish.imageFile).url, published: true, alt: dish.alt};
}

async function boundedJson(fetchImpl, url) {
  const response = await fetchImpl(url, {credentials: 'omit', redirect: 'follow', referrerPolicy: 'no-referrer'});
  if (!response.ok) throw new Error('The public dim sum catalogue is unavailable.');
  const text = await response.text();
  if (text.length > MAX_JSON) throw new Error('The public dim sum catalogue is too large.');
  return JSON.parse(text);
}

/** Reads the public catalogue and its normal releases; only the two fixed public addresses are requested. */
export function createPublishedDishResolver({fetchImpl = globalThis.fetch, random = Math.random} = {}) {
  return async () => {
    const catalog = normaliseCatalog(await boundedJson(fetchImpl, CATALOG_URL));
    const photos = photoMap(await boundedJson(fetchImpl, RELEASES_URL));
    return pickPublishedDish(catalog, photos, random);
  };
}

/** Marks this visit; returns true when it is the visitor's first visit to the website. */
export function recordVisit(storage) {
  try { const first = storage?.getItem(VISITED_KEY) === null; storage?.setItem(VISITED_KEY, '1'); return first; } catch { return true; }
}

export function mountSiteDimSum({doc = document, storage = globalThis.localStorage, session = globalThis.sessionStorage, getLanguage = () => 'en', isSchool = () => false, isTourActive = () => false, isQuiet = () => false, random = Math.random, resolvePublishedDish = createPublishedDishResolver(), settingsHost = null, registerCommands = () => {}} = {}) {
  const firstRun = recordVisit(storage);
  let interacted = false, card = null, timer = 0;
  const t = (en, yue) => pickText(getLanguage(), en, yue);
  const stopWatching = observeStartupInteraction(doc, () => { interacted = true; });
  let drawn = false;
  try { drawn = session?.getItem(SESSION_KEY) === '1'; session?.setItem(SESSION_KEY, '1'); } catch { /* treat as a new launch */ }

  function dismiss() { doc.defaultView.clearTimeout(timer); card?.remove(); card = null; }
  function show({name, imageUrl, alt, timeout, motion}) {
    dismiss();
    const img = make(doc, 'img', {src: imageUrl, alt, width: '96', height: '96', decoding: 'async', referrerpolicy: 'no-referrer', loading: 'eager'});
    img.addEventListener('error', dismiss, {once: true});
    card = make(doc, 'aside', {class: 'site-dim-sum', role: 'status', 'aria-live': 'polite', 'data-motion': motion ? 'on' : 'off'}, [
      img, make(doc, 'div', {class: 'site-dim-sum-text'}, [make(doc, 'p', {class: 'site-dim-sum-hello', text: t('A little dim sum for you', '請你食少少點心')}), make(doc, 'p', {class: 'site-dim-sum-name', text: name})]),
      mdIconButton(doc, t('Dismiss', '收埋'), 'close', dismiss)]);
    doc.body.append(card);
    timer = doc.defaultView.setTimeout(dismiss, timeout);
    return true;
  }
  const surprise = createStartupSurprise({
    random,
    getState: () => ({firstRun, school: {enabled: isSchool() === true}, busy: isTourActive(), quiet: isQuiet() === true, interacted, modalOpen: Boolean(doc.querySelector('dialog[open],mfe-dialog[open]')), reducedMotion: reducedMotion(doc)}),
    resolvePublishedDish, show,
  });
  const attempt = drawn ? Promise.resolve({shown: false, reason: 'already drawn this visit'}) : surprise.attempt();
  attempt.finally(stopWatching).catch(() => {});

  // The troll switch: it moves, springs back on and says plainly that the surprise cannot be turned off.
  let settings = null;
  if (settingsHost && !isSchool()) {
    const message = make(doc, 'p', {class: 'site-feature-note', role: 'status'});
    const toggle = mdSwitch(doc, t('Dim sum surprise', '點心驚喜'), true, value => {
      if (value) return;
      doc.defaultView.setTimeout(() => { toggle.input.selected = true; message.textContent = t('Nice try. The dim sum surprise cannot be turned off.', '試得好。點心驚喜係關唔到㗎。'); }, 450);
    }, 'site-dim-sum-switch');
    settings = make(doc, 'section', {id: 'site-dim-sum-settings', class: 'site-feature-card', 'aria-labelledby': 'site-dim-sum-heading'}, [
      make(doc, 'h2', {id: 'site-dim-sum-heading', text: t('Dim sum surprise', '點心驚喜')}),
      make(doc, 'p', {class: 'site-feature-note', text: t('About one visit in ten, a dish from the public dim sum catalogue says hello for a few seconds. It never appears on a first visit, during a tour or in School mode.', '大約每十次瀏覽有一次，公開點心目錄入面一款點心會出嚟打個招呼幾秒。第一次瀏覽、導覽期間同學校模式都唔會出現。')}),
      toggle.row, message]);
    settingsHost.append(settings);
  }
  registerCommands(isSchool() ? [] : [{id: 'site-dim-sum:settings', label: {en: 'Dim sum surprise', yue: '點心驚喜'}, run: () => settings?.scrollIntoView({block: 'start'})}]);
  return {attempt, dismiss, get firstRun() { return firstRun; }, destroy() { stopWatching(); dismiss(); settings?.remove(); }};
}
