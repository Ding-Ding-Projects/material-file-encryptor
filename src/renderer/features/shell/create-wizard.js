import {symbol} from '../../material-symbols.js';

/**
 * Create a drive on this PC as the five-step wizard the Drive wizard board draws: Where, Backup, Details, Unlock and
 * Review. It reuses the existing form: the same fields keep their ids, the same submit handler sends the same create
 * request with the same validation. The wizard only groups the fields into steps, checks each step before moving
 * on, and shows a review of what will be created. Outside create mode the steps are invisible wrappers, so the
 * unlock and upgrade forms look and behave exactly as before.
 */

export const WIZARD_STEPS = Object.freeze([
  {id: 'where', label: 'Where', hint: 'Where the encrypted files are kept'},
  {id: 'backup', label: 'Backup', hint: 'An optional copy on GitHub releases'},
  {id: 'details', label: 'Details', hint: 'Its letter, name and part size'},
  {id: 'unlock', label: 'Unlock', hint: 'How you will open it'},
  {id: 'review', label: 'Review', hint: 'Check, then create'}
]);

/** Which existing nodes belong to each step, by selector inside the form. Kept in document order. */
const STEP_NODES = Object.freeze({
  where: ['#vault-place', 'label[for="transport-mode"]', '#transport-mode', '#private-git-fields', 'label[for="storage-input"]', 'folder:storage-input', 'help:storage-input', 'label[for="cache-input"]', 'folder:cache-input', 'help:cache-input'],
  backup: ['#cheap-lfs-fields'],
  details: ['#drive-letter-label', '#drive-picker', '#drive-letter-help', 'label[for="drive-name"]', '#drive-name', '#drive-name-help', '#drive-name-count', '#drive-name-error', '#create-split'],
  unlock: ['fieldset.credential-selector', '#password-fields', '#key-fields']
});

/** Finds one node of a step. "folder:x" is the folder row holding #x, "help:x" the help line right after that row. */
function findNode(form, selector) {
  if (selector.startsWith('folder:')) return form.querySelector(`#${selector.slice(7)}`)?.closest('.folder-input') ?? null;
  if (selector.startsWith('help:')) { const row = findNode(form, `folder:${selector.slice(5)}`); const next = row?.nextElementSibling; return next?.classList?.contains('field-help') ? next : null; }
  return form.querySelector(selector);
}

/**
 * Mounts the wizard into the vault form.
 *   form          the vault form element
 *   translate     the app's translation function (English in, the chosen language out)
 *   validateStep  (stepId) => '' when the step may be left, or an English message to show
 *   describe      () => [[label, value], ...] rows for the review step; values are already readable
 *   showError     (message) => shows the message in the dialog's error line
 */
export function mountCreateWizard({form, translate = text => text, validateStep = () => '', describe = () => [], showError = () => {}, doc = form?.ownerDocument}) {
  if (!form || !doc) return {setMode() {}, go() {}, get step() { return 0; }, destroy() {}};
  const body = form.querySelector('.dialog-body'), footer = form.querySelector('.dialog-actions'), errorLine = form.querySelector('#dialog-error'), submit = form.querySelector('#dialog-submit');
  const make = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // Progress: the numbered steps, a bar and a spoken "Step n of 5".
  const progress = make('div', 'wizard-progress');
  const list = make('ol', 'wizard-steps'); list.setAttribute('aria-label', translate('Create a drive'));
  const bar = make('div', 'wizard-bar'), fill = make('span', 'wizard-bar-fill'); bar.append(fill); bar.setAttribute('aria-hidden', 'true');
  const count = make('p', 'wizard-count'); count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
  progress.append(list, bar, count);
  const items = WIZARD_STEPS.map(step => { const item = make('li', 'wizard-step-chip'); item.dataset.step = step.id; list.append(item); return item; });
  // The steps: wrappers around the existing nodes, plus the review panel.
  const sections = new Map();
  for (const step of WIZARD_STEPS) {
    const section = make('section', 'wizard-step'); section.dataset.step = step.id;
    const heading = make('h3', 'wizard-step-title'); const hint = make('p', 'wizard-step-hint');
    section.append(heading, hint);
    sections.set(step.id, {section, heading, hint});
  }
  const review = make('dl', 'wizard-review'); sections.get('review').section.append(review);
  body.insertBefore(progress, body.firstElementChild?.nextElementSibling ?? null);
  // Find every node first: moving a row changes what follows it, and the help lines are found by what follows.
  const found = new Map(WIZARD_STEPS.map(step => [step.id, (STEP_NODES[step.id] || []).map(selector => findNode(form, selector)).filter(Boolean)]));
  for (const step of WIZARD_STEPS) {
    const {section} = sections.get(step.id);
    section.append(...found.get(step.id));
    body.insertBefore(section, errorLine);
  }
  // Back and Next sit beside Cancel; Create (the existing submit button) shows only on the review step.
  const back = make('md-outlined-button', 'wizard-back'); back.setAttribute('type', 'button');
  const next = make('md-filled-button', 'wizard-next'); next.setAttribute('type', 'button');
  footer.insertBefore(back, submit); footer.insertBefore(next, submit);
  let active = false, at = 0;

  function paint() {
    form.dataset.wizard = active ? 'on' : 'off';
    const total = WIZARD_STEPS.length;
    WIZARD_STEPS.forEach((step, index) => {
      const {section, heading, hint} = sections.get(step.id);
      heading.textContent = `${index + 1}. ${translate(step.label)}`; hint.textContent = translate(step.hint);
      section.hidden = active && index !== at;
      section.setAttribute('aria-hidden', String(active && index !== at));
      const item = items[index];
      const state = index < at ? 'done' : index === at ? 'current' : 'next';
      // The marker is the step number, or the filled check symbol once the step is done.
      const mark = make('span', 'wizard-step-mark');
      mark.setAttribute('aria-hidden', 'true');
      if (state === 'done' && typeof doc.createElementNS === 'function') mark.append(symbol('check', {filled: true, className: 'wizard-step-symbol', doc}));
      else mark.textContent = String(index + 1);
      item.replaceChildren(mark, make('span', 'wizard-step-label', translate(step.label)));
      item.dataset.state = state;
      if (index === at) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
    });
    progress.hidden = !active;
    fill.style?.setProperty?.('inline-size', `${Math.round(((at + 1) / total) * 100)}%`);
    count.textContent = translate('Step {n} of {total}').replaceAll('{n}', String(at + 1)).replaceAll('{total}', String(total)) + ': ' + translate(WIZARD_STEPS[at].label);
    back.hidden = !active || at === 0; back.textContent = translate('Back');
    next.hidden = !active || at === total - 1; next.textContent = translate('Next');
    if (active) submit.hidden = at !== total - 1; else submit.hidden = false;
    if (active && WIZARD_STEPS[at].id === 'review') renderReview();
  }
  function renderReview() {
    review.replaceChildren();
    for (const [label, value] of describe()) { review.append(make('dt', '', label), make('dd', '', value)); }
  }
  function focusStep() {
    const {section} = sections.get(WIZARD_STEPS[at].id);
    const target = section.querySelector('md-outlined-text-field:not([hidden]),md-checkbox,md-radio,md-filter-chip,input,button') || section.querySelector('h3');
    if (target === section.querySelector('h3')) target.setAttribute('tabindex', '-1');
    try { target?.focus?.(); } catch { /* focus is a convenience */ }
  }
  function go(index, {check = true} = {}) {
    const target = Math.max(0, Math.min(WIZARD_STEPS.length - 1, index));
    if (check && target > at) {
      // Every step between here and the target must pass, so Next never skips an unfinished step.
      for (let step = at; step < target; step++) {
        const problem = validateStep(WIZARD_STEPS[step].id);
        if (problem) { at = step; paint(); showError(problem); focusStep(); return false; }
      }
    }
    if (errorLine) errorLine.hidden = true;
    at = target; paint(); focusStep();
    return true;
  }
  const onBack = () => go(at - 1, {check: false});
  const onNext = () => go(at + 1);
  // Enter in a field moves to the next step instead of creating the drive before the review.
  const onSubmit = event => { if (!active || at === WIZARD_STEPS.length - 1) return; event.preventDefault(); event.stopImmediatePropagation(); onNext(); };
  // A hidden Create button means the browser will not submit on Enter, so Enter in a one-line field moves on here.
  const onKey = event => {
    if (!active || event.key !== 'Enter' || event.isComposing || at === WIZARD_STEPS.length - 1) return;
    const path = event.composedPath?.() || [];
    if (path.some(node => node?.localName === 'textarea' || node?.localName === 'md-text-button' || node?.localName === 'md-outlined-button' || node?.localName === 'md-filled-button' || node?.localName === 'button')) return;
    if (!path.some(node => node?.localName === 'md-outlined-text-field' || node?.localName === 'input')) return;
    event.preventDefault(); onNext();
  };
  back.addEventListener('click', onBack); next.addEventListener('click', onNext);
  form.addEventListener('submit', onSubmit, true);
  form.addEventListener('keydown', onKey, true);
  paint();
  return {
    /** Turns the wizard on for create mode and off for unlock and upgrade, starting again at the first step. */
    setMode(mode) { active = mode === 'create'; at = 0; paint(); },
    go,
    get step() { return active ? WIZARD_STEPS[at].id : null; },
    destroy() { back.removeEventListener('click', onBack); next.removeEventListener('click', onNext); form.removeEventListener('submit', onSubmit, true); form.removeEventListener('keydown', onKey, true); }
  };
}
