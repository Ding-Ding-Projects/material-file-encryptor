// Shows the visitor's own logo in the website header. The logo editor in Website preferences (presets, local upload
// decoded in an isolated worker, crop, fit, focal point, safe area and background) stores one verified PNG data URL;
// this module only displays it, in every open page, and restores the original mark on reset. Nothing leaves the browser.
import {validateLogoSnapshot} from '../../../src/renderer/features/personalization/logo-image.js';
// The visitor storage prefix of visitor-personalization.js; kept literal so this module stays light.
export const SITE_LOGO_KEY = 'material-file-encryptor.visitor.m4e.logo.private.v1';

/** Accepts only what the editor itself writes: null, or a bounded PNG data URL. */
export function acceptedLogo(value) {
  try { return validateLogoSnapshot({version: 1, dataUrl: value || null}).dataUrl; } catch { return null; }
}

export function mountSiteLogo({doc = document, storage = globalThis.localStorage, registerCommands = () => {}, openEditor = () => {}} = {}) {
  const win = doc.defaultView;
  const brands = () => [...doc.querySelectorAll('.site-header .brand, .sidebar .brand')];
  function apply(dataUrl) {
    const logo = acceptedLogo(dataUrl);
    for (const brand of brands()) {
      const mark = brand.querySelector('svg');
      let image = brand.querySelector('img.site-brand-logo');
      if (!logo) { image?.remove(); if (mark) mark.hidden = false; continue; }
      if (!image) { image = doc.createElement('img'); image.className = 'site-brand-logo'; image.alt = ''; image.width = 32; image.height = 32; image.decoding = 'async'; brand.prepend(image); }
      image.src = logo;
      if (mark) mark.hidden = true;
    }
    doc.documentElement.toggleAttribute('data-custom-logo', Boolean(logo));
    return true;
  }
  const read = () => { try { return storage?.getItem(SITE_LOGO_KEY) ?? null; } catch { return null; } };
  apply(read());
  const changed = event => { if (event.key === SITE_LOGO_KEY) apply(event.newValue); };
  win.addEventListener('storage', changed);
  registerCommands([{id: 'site-logo:edit', label: {en: 'Change the website logo', yue: '更改網站標誌'}, description: {en: 'Presets or your own image, cropped and placed locally', yue: '預設或者你自己嘅圖片，喺本機裁剪同擺位'}, run: openEditor}]);
  return {apply, destroy() { win.removeEventListener('storage', changed); apply(null); }};
}
