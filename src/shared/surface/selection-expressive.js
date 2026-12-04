// Expressive Material 3 selection controls.
//
// Material Web draws md-checkbox, md-radio, md-switch, md-slider and md-filter-chip inside their own shadow roots, so a
// page stylesheet can only reach them through their documented --md-* custom properties (set app-wide in
// src/renderer/features/shell/expressive.css). This module adds the parts those properties cannot express, for every
// instance in any root:
//   * the checked or selected state is reflected to the host as data-checked / data-selected, so a host animation can
//     spring when the state turns on (Material Web does not reflect `checked` on checkbox and switch);
//   * every switch carries its check / close handle icons and every slider shows its value bubble while dragged,
//     unless the element opts out with data-plain;
//   * one small stylesheet is adopted into each control's shadow root: a squash on press, a spring when the state
//     turns on, and a shape morph on the slider handle while it is dragged.
// It starts no animation itself. Every animation in the adopted sheet stops under prefers-reduced-motion and the
// in-app data-motion=off / reduced and data-low-stimulation=true settings.

const STILL = ':host-context(html[data-motion=off]),:host-context(html[data-motion=reduced]),:host-context(html[data-low-stimulation=true])';

export const SELECTION_SHADOW_CSS = [
  ':host{transition:transform var(--motion-control-duration,180ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}',
  '@keyframes sel-spring{0%{transform:scale(.72)}55%{transform:scale(1.12)}100%{transform:scale(1)}}',
  '@keyframes sel-squash{0%{transform:scale(1.14,.82)}60%{transform:scale(.96,1.05)}100%{transform:none}}',
  ':host([data-sel=checkbox]:active){transform:scale(1.1,.86)}',
  ':host([data-sel=checkbox][data-checked]){animation:sel-squash var(--motion-medium,400ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}',
  ':host([data-sel=radio]:hover){transform:scale(1.06)}',
  ':host([data-sel=radio]:active){transform:scale(.9)}',
  ':host([data-sel=radio][data-checked]){animation:sel-spring var(--motion-medium,400ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}',
  ':host([data-sel=switch]:active){transform:scaleX(1.04)}',
  ':host([data-sel=chip][selected]){animation:sel-squash var(--motion-medium,400ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}',
  ':host([data-sel=chip]:active){transform:scale(.96)}',
  // The slider handle is a tall pill that narrows while it is held, as the Material 3 Expressive slider draws it.
  ':host([data-sel=slider]:active){--md-slider-handle-width:2px}',
  '@media (prefers-reduced-motion:reduce){:host{animation:none!important;transition:none!important}}',
  `${STILL}{animation:none!important;transition:none!important}`
].join('\n');

const KINDS = Object.freeze({'md-checkbox': 'checkbox', 'md-radio': 'radio', 'md-switch': 'switch', 'md-slider': 'slider', 'md-filter-chip': 'chip'});
const STATE = Object.freeze({checkbox: ['checked', 'data-checked'], radio: ['checked', 'data-checked'], switch: ['selected', 'data-selected']});
const installed = new WeakSet();

/** Reflects the control's on state to the host so the adopted sheet can spring when it turns on. */
export function reflectSelection(host, kind) {
  const state = STATE[kind];
  if (!state || typeof host?.toggleAttribute !== 'function') return;
  const on = Boolean(host[state[0]]);
  if (host.hasAttribute(state[1]) !== on) host.toggleAttribute(state[1], on);
}

function sheetFor(view) {
  if (!view?.CSSStyleSheet) return null;
  if (!view.__mfeSelectionSheet) { const sheet = new view.CSSStyleSheet(); sheet.replaceSync(SELECTION_SHADOW_CSS); view.__mfeSelectionSheet = sheet; }
  return view.__mfeSelectionSheet;
}

function prepare(host, kind) {
  if (host.getAttribute('data-sel') !== kind) host.setAttribute('data-sel', kind);
  if (!host.hasAttribute('data-plain')) {
    if (kind === 'switch' && !host.icons) host.icons = true;
    if (kind === 'slider' && !host.labeled) host.labeled = true;
  }
  const shadow = host.shadowRoot, sheet = sheetFor(host.ownerDocument?.defaultView);
  if (shadow && sheet && 'adoptedStyleSheets' in shadow && !shadow.adoptedStyleSheets.includes(sheet)) shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
  reflectSelection(host, kind);
}

/** Patches each Material Web selection control class once, so every instance in any root is prepared. */
export function installExpressiveSelection(doc = globalThis.document) {
  const registry = doc?.defaultView?.customElements;
  if (!registry || installed.has(registry)) return;
  installed.add(registry);
  for (const [tag, kind] of Object.entries(KINDS)) {
    registry.whenDefined(tag).then(() => {
      const Control = registry.get(tag);
      if (!Control || Control.prototype.__mfeSelection) return;
      Control.prototype.__mfeSelection = true;
      const connected = Control.prototype.connectedCallback, updated = Control.prototype.updated;
      Control.prototype.connectedCallback = function connectedCallback(...args) { connected?.apply(this, args); try { prepare(this, kind); } catch { /* decoration only */ } };
      Control.prototype.updated = function updatedCallback(...args) { updated?.apply(this, args); try { prepare(this, kind); } catch { /* decoration only */ } };
      // Instances that connected before the patch.
      for (const node of doc.querySelectorAll(tag)) { try { prepare(node, kind); } catch { /* decoration only */ } }
    }).catch(() => {});
  }
}
