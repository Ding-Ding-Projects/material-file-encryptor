// Material tab strips scroll sideways by default, which leaves the last tabs outside a narrow window. The strip's own
// shadow root gets one constructed style sheet (no inline style attribute) so its tabs wrap onto further lines instead.
const RULES = '.tabs{flex-wrap:wrap;overflow:visible;gap:6px;justify-content:flex-start}';
export function wrapTabs(tabs) {
  const apply = () => {
    try {
      const root = tabs.shadowRoot;
      if (!root || !Array.isArray(root.adoptedStyleSheets ? [...root.adoptedStyleSheets] : null) || typeof CSSStyleSheet !== 'function') return false;
      if ([...root.adoptedStyleSheets].some(sheet => sheet.__tabWrap)) return true;
      const sheet = new CSSStyleSheet(); sheet.replaceSync(RULES); sheet.__tabWrap = true;
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      return true;
    } catch { return false; }
  };
  if (apply()) return;
  Promise.resolve(tabs.updateComplete).then(apply, () => {});
}
