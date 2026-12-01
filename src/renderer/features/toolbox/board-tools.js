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
  ['#view-converter #converter-panel-0>pre', 'files', ''],
  ['#view-quicktype .feature-content>p:last-child', 'calm', 'error']
]);

export function decorateToolPages({doc = globalThis.document, scenes = TOOL_SCENES} = {}) {
  if (!doc?.body) return {destroy() {}};
  const apply = () => {
    for (const [selector, kind, tone] of scenes) {
      for (const target of doc.querySelectorAll(selector)) {
        if (target.hidden || target.previousElementSibling?.classList?.contains('bt-scene')) continue;
        // The scene is only worth drawing when the target says something (an empty box needs no picture).
        if (!target.textContent.trim()) continue;
        // An error scene is only for the failure line the page itself marked.
        if (tone === 'error' && !/error|failed|cannot|unavailable/i.test(target.textContent)) continue;
        const wrap = doc.createElement('div');
        wrap.className = 'bt-scene'; wrap.setAttribute('aria-hidden', 'true');
        if (tone) wrap.dataset.tone = tone;
        wrap.append(emptyScene(doc, kind));
        target.before(wrap);
      }
    }
  };
  let queued = false;
  const observer = new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; observer.disconnect(); apply(); observer.observe(doc.body, {childList: true, subtree: true}); }); });
  apply();
  observer.observe(doc.body, {childList: true, subtree: true});
  return {destroy() { observer.disconnect(); for (const node of doc.querySelectorAll('.bt-scene')) node.remove(); }};
}
