import {emptyScene} from '../living-vault/scenes.js';

/**
 * Drawn scenes for the empty places of the tool pages. Decoration only: the page's own words stay where they are and
 * say what is going on, so nothing here changes what a screen reader announces. A scene is added once, before the
 * target, and only while the target is visible; the pages' own markup is never replaced.
 */
export const TOOL_SCENES = Object.freeze([
  // [selector inside the page, scene kind, tone]
  ['#view-virtual-disks .studio-col p:only-child:not([class])', 'drives', ''],
  ['#view-ollama .ollama-cart>p', 'recycle', ''],
  ['#view-server-manager .server-list>p', 'drives', ''],
  ['#view-converter #converter-panel-0>pre', 'files', '', 'always'],
  // The history list: a drawn empty scene while it is empty, a drawn done scene once it holds results.
  ['#view-converter #converter-panel-3 section>div:first-of-type', 'history', '', 'empty'],
  ['#view-converter #converter-panel-3 section>div:first-of-type', 'calm', '', 'done'],
  ['#view-quicktype .feature-content>p:last-child', 'calm', 'error']
]);

/** Words for pieces the pages do not own, in the three language modes the app has. */
export function modeOf(doc) {
  const title = doc.querySelector?.('.page-intro-title')?.textContent || '';
  if (title.includes(' · ')) return 'bilingual';
  return /^yue/i.test(doc.documentElement?.lang || '') ? 'yue' : 'en';
}
export function words(doc, en, yue) { const mode = modeOf(doc); return mode === 'yue' ? yue : mode === 'bilingual' ? en + ' · ' + yue : en; }

/**
 * The converter's side card lists the real catalogue categories the Formats tab holds, so it never claims a format the
 * converter does not offer. It appears once the catalogue has loaded and follows language changes.
 */
export function decorateConverterSide(doc) {
  const suite = doc.querySelector?.('#view-converter .converter-suite');
  if (!suite) return;
  const names = [...suite.querySelectorAll('#converter-panel-1 section>h3')].map(node => node.textContent.trim()).filter(Boolean);
  let side = suite.querySelector(':scope>.bt-side');
  if (!names.length) { side?.remove(); return; }
  if (!side) { side = doc.createElement('aside'); side.className = 'bt-side'; suite.append(side); }
  const key = words(doc, 'x', 'y') + names.join('|');
  if (side.dataset.key === key) return;
  side.dataset.key = key;
  const heading = doc.createElement('h3'); heading.textContent = words(doc, 'What it can change', '可以轉換咩');
  const list = doc.createElement('ul');
  names.forEach((name, index) => { const item = doc.createElement('li'); item.className = 'bt-side-item'; item.dataset.index = String(index + 1); item.textContent = name; list.append(item); });
  side.replaceChildren(heading, list);
}

/** Whether the scene for a state is the one to show: empty means no entries (a lone message line does not count), done means entries exist. */
export function sceneActive(state, target) {
  const entries = [...(target.children || [])].some(node => node.tagName !== 'P' && !node.classList?.contains('bt-scene'));
  if (state === 'empty') return !entries;
  if (state === 'done') return entries;
  if (state === 'always') return !target.textContent.trim();
  return true;
}

export function decorateToolPages({doc = globalThis.document, scenes = TOOL_SCENES} = {}) {
  if (!doc?.body) return {destroy() {}};
  const apply = () => {
    decorateConverterSide(doc);
    for (const [selector, kind, tone, state] of scenes) {
      for (const target of doc.querySelectorAll(selector)) {
        if (target.hidden || target.classList?.contains('bt-scene')) continue;
        // One scene per kind and state before a target; a second pass never adds another.
        let before = target.previousElementSibling, seen = false;
        while (before?.classList?.contains('bt-scene')) { if (before.dataset.state === (state || '') && before.dataset.kind === kind) seen = true; before = before.previousElementSibling; }
        if (seen) continue;
        // Unless the entry says otherwise, a scene is only worth drawing when the target says something.
        if (!state && !target.textContent.trim()) continue;
        // An error scene is only for the failure line the page itself marked.
        if (tone === 'error' && !/error|failed|cannot|unavailable/i.test(target.textContent)) continue;
        const wrap = doc.createElement('figure');
        wrap.className = 'bt-scene'; wrap.setAttribute('aria-hidden', 'true');
        if (tone) wrap.dataset.tone = tone;
        wrap.dataset.kind = kind; wrap.dataset.state = state || '';
        wrap.append(emptyScene(doc, kind));
        target.before(wrap);
      }
      for (const target of doc.querySelectorAll(selector)) {
        if (!state || target.classList?.contains('bt-scene')) continue;
        let node = target.previousElementSibling;
        while (node?.classList?.contains('bt-scene')) { if (node.dataset.kind === kind && node.dataset.state === state) node.dataset.active = String(sceneActive(state, target)); node = node.previousElementSibling; }
      }
    }
  };
  let queued = false;
  const observer = new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; observer.disconnect(); apply(); observer.observe(doc.body, {childList: true, subtree: true}); }); });
  apply();
  observer.observe(doc.body, {childList: true, subtree: true});
  return {destroy() { observer.disconnect(); for (const node of doc.querySelectorAll('.bt-scene')) node.remove(); }};
}
