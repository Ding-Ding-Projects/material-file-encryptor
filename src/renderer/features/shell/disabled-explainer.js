// Greyed-out controls explain themselves. Pointing at, focusing or press-holding a disabled control opens a glass card
// next to it that lists every reason it is greyed out right now and the steps, with direct actions, that turn it on.
// Disabled custom elements stop receiving pointer events, so the pointer is matched against their boxes instead.
const CONTROL = 'md-filled-button,md-outlined-button,md-text-button,md-filled-tonal-button,md-icon-button,md-switch,md-checkbox,md-radio,md-outlined-select,md-outlined-text-field,button,input,select,textarea,[role=button],[role=tab],[role=menuitem]';
export const isGreyedOut = el => Boolean(el && (el.disabled === true || el.hasAttribute?.('disabled') || el.getAttribute?.('aria-disabled') === 'true'));

/** Registry of reason providers: selector -> (element) => [{text, steps:[{text, done, action:{label, run}}]}]. */
export function createReasonRegistry() {
  const providers = [];
  return {
    add(selector, provide) { providers.push({selector, provide}); return () => providers.splice(providers.findIndex(p => p.provide === provide), 1); },
    /** Every current reason for one element, from every provider that matches it, with a description fallback. */
    reasons(el) {
      const out = [];
      for (const {selector, provide} of providers) if (el.matches?.(selector)) for (const r of provide(el) || []) if (r && r.text) out.push({text: String(r.text), steps: (r.steps || []).filter(s => s && s.text)});
      if (!out.length) {
        const own = el.getAttribute?.('data-disabled-reason') || el.getAttribute?.('aria-description') || '';
        if (own) out.push({text: own, steps: []});
      }
      return out;
    },
  };
}

export function installDisabledExplainer({doc = document, registry, translate = s => s, delay = 350} = {}) {
  const win = doc.defaultView;
  const card = doc.createElement('div');
  card.className = 'disabled-explainer'; card.id = 'disabled-explainer'; card.setAttribute('role', 'tooltip'); card.hidden = true;
  doc.body.append(card);
  let target = null, timer = 0, leaveTimer = 0, poll = 0;
  const label = el => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  function render() {
    const reasons = registry.reasons(target);
    card.replaceChildren();
    const head = doc.createElement('div'); head.className = 'disabled-explainer-head';
    const title = doc.createElement('strong'); title.textContent = translate('Why {name} is greyed out').replace('{name}', label(target) || translate('this control'));
    const count = doc.createElement('span'); count.textContent = reasons.length ? translate(reasons.length === 1 ? '1 thing blocks it right now' : '{count} things block it right now').replace('{count}', reasons.length) : translate('No reason is recorded for this control yet.');
    head.append(title, count); card.append(head);
    const list = doc.createElement('ol'); list.className = 'disabled-explainer-reasons';
    for (const reason of reasons) {
      const li = doc.createElement('li'); const p = doc.createElement('p'); p.textContent = reason.text; li.append(p);
      for (const step of reason.steps) {
        const row = doc.createElement('div'); row.className = 'disabled-explainer-step'; row.dataset.done = String(Boolean(step.done));
        const mark = doc.createElement('span'); mark.className = 'disabled-explainer-mark'; mark.setAttribute('aria-hidden', 'true'); mark.textContent = step.done ? '✓' : '';
        const text = doc.createElement('span'); text.textContent = step.text;
        row.append(mark, text);
        if (step.action && !step.done) { const b = doc.createElement('md-filled-tonal-button'); b.textContent = step.action.label; b.addEventListener('click', () => step.action.run()); row.append(b); }
        li.append(row);
      }
      list.append(li);
    }
    card.append(list);
    const foot = doc.createElement('p'); foot.className = 'disabled-explainer-foot'; foot.textContent = translate('Each step ticks off as you do it. This card closes by itself when the control turns on. Press Esc to close it now.');
    card.append(foot);
  }
  function place() {
    const r = target.getBoundingClientRect(); card.hidden = false;
    const w = card.offsetWidth, h = card.offsetHeight, vw = win.innerWidth, vh = win.innerHeight;
    let top = r.bottom + 10; if (top + h > vh - 8) top = Math.max(8, r.top - h - 10);
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), vw - w - 8);
    card.style.top = `${top}px`; card.style.left = `${left}px`;
  }
  function open(el) {
    target = el; render(); place();
    el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), card.id].filter(Boolean).join(' '));
    clearInterval(poll); poll = win.setInterval(() => { if (!target) return; if (!isGreyedOut(target) || !target.isConnected) close(); else render(); }, 500);
  }
  function close() {
    clearInterval(poll); clearTimeout(timer); if (!target) return;
    const ids = (target.getAttribute('aria-describedby') || '').split(' ').filter(id => id && id !== card.id);
    if (ids.length) target.setAttribute('aria-describedby', ids.join(' ')); else target.removeAttribute('aria-describedby');
    target = null; card.hidden = true;
  }
  const at = (x, y) => [...doc.querySelectorAll(CONTROL)].find(el => { if (!isGreyedOut(el) || el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); return r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  const onMove = event => {
    if (card.contains(event.target)) { clearTimeout(leaveTimer); return; }
    const el = at(event.clientX, event.clientY);
    if (el === target) { clearTimeout(leaveTimer); return; }
    clearTimeout(timer);
    if (el) timer = win.setTimeout(() => open(el), delay);
    else if (target) { clearTimeout(leaveTimer); leaveTimer = win.setTimeout(close, 300); }
  };
  const onFocus = event => { const el = event.target.closest?.(CONTROL); if (el && isGreyedOut(el)) open(el); else if (target && !card.contains(event.target)) close(); };
  const onKey = event => { if (event.key === 'Escape' && target) { const back = target; close(); back.focus?.(); } };
  doc.addEventListener('pointermove', onMove, true);
  doc.addEventListener('focusin', onFocus, true);
  doc.addEventListener('keydown', onKey, true);
  return {open, close, card, stop() { close(); doc.removeEventListener('pointermove', onMove, true); doc.removeEventListener('focusin', onFocus, true); doc.removeEventListener('keydown', onKey, true); card.remove(); }};
}
