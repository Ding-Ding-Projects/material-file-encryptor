/**
 * Plain mode: one switch that replaces the modern Material 3 glass look with a generic one that uses the
 * operating system's own colours and fonts, with no glass, blur, gradients, shine, shadows or animation.
 * Only the look changes. Every control and destination stays where it is and keeps working.
 *
 * The stored value lives in the local personalization settings (`look: 'modern' | 'plain'`), so schedules can
 * override it like any other appearance setting. The styles are in plain-mode.css, scoped to
 * `:root[data-look=plain]`.
 */
export const LOOKS = Object.freeze(['modern', 'plain']);

/**
 * Applies a look to the document root. While plain, glass surfaces are forced off; when the look returns to
 * modern, the glass attribute goes back to the user's own glass preference.
 * @param {HTMLElement} root the document root element
 * @param {string} look 'modern' or 'plain'
 * @param {{glass?: boolean}} [options] the stored glass preference, restored when the look is modern
 */
export function applyLook(root, look, {glass = true} = {}) {
  if (!root?.dataset) return 'modern';
  if (look === 'plain') {
    root.dataset.look = 'plain';
    root.dataset.glass = 'off';
    return 'plain';
  }
  delete root.dataset.look;
  root.dataset.glass = glass === false ? 'off' : 'on';
  return 'modern';
}

/** The look that is in effect for a settings record, falling back to modern for anything unknown. */
export function lookOf(settings) {
  return settings?.look === 'plain' ? 'plain' : 'modern';
}

export const PLAIN_MODE_COPY = Object.freeze({
  'Plain mode': '樸素模式',
  'Plain mode on': '樸素模式已開啟',
  'Plain mode off': '樸素模式已關閉',
  'Turn plain mode on or off': '開關樸素模式',
  'Use your system\'s own colours and fonts, with no glass, shadows or animation. Every feature stays.': '用系統自己嘅顏色同字型，冇玻璃、陰影或者動畫。所有功能都會保留。'
});
