import {createInfoIconController} from './info-icon-controller.js';
import {SITE_PAGES_INFO_ICON_INVENTORY, ARTICLE_DISCLOSURE_TAGS} from '../local-ux/info-icon-site-pages.js';

/** Marks the generated article disclosures so their inventory selectors can find them. Returns how many were tagged. */
export function tagArticleDisclosures(doc) {
  let count = 0;
  for (const [selector, attribute] of ARTICLE_DISCLOSURE_TAGS) for (const node of doc.querySelectorAll?.(selector) || []) { if (!node.hasAttribute(attribute)) { node.setAttribute(attribute, ''); count++; } }
  return count;
}

/** Every copy of a repeated control (one chip per group, one editor per animation kind). */
export const sitePagesQueryAll = (scope, descriptor) => [...(scope.querySelectorAll?.(descriptor.selector) || [])];

/**
 * Mounts the information icons of the generated website pages (Settings, Features, Examples, articles). A control
 * that is not on the current page is reported as missing, not as an error. The controller rebuilds on a language
 * change: call setLanguage(language).
 */
export function mountSitePageInfoIcons(doc, {t = value => value, getLanguage = () => 'en', registerCommands, openHelp, pair = true, onReport} = {}) {
  tagArticleDisclosures(doc);
  return createInfoIconController(doc, {inventory: SITE_PAGES_INFO_ICON_INVENTORY, t, getLanguage, registerCommands, openHelp, pair, queryAll: sitePagesQueryAll, ...(onReport ? {onReport} : {})});
}
