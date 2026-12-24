import {icon, withIcon} from '../../icons.js';
import {control} from '../../../shared/surface/controls.js';
import {DEFAULT_DRIVE_NAME, DRIVE_NAME_MAX_LENGTH} from '../../../shared/drive-name.js';
import {STEPS} from './model.js';

const STEP_NAMES = Object.freeze({welcome: 'Welcome', look: 'Look and language', requirements: 'Requirements', drive: 'Your drive', browser: 'Pair a browser', done: 'Finish'});
const STEP_CHIPS = Object.freeze({welcome: 'Welcome', look: 'Look and language', requirements: 'Requirements', drive: 'Your drive', browser: 'Browser', done: 'Finish'});
const ONBOARDING_BUTTON_ICONS = Object.freeze({check: 'refresh', install: 'download', 'create-drive': 'add', 'unlock-drive': 'lock_open', back: 'back', 'skip-step': 'next', finish: 'check', next: 'next', 'save-close': 'save', 'skip-setup': 'close', restart: 'restore'});
const STEP_ICONS = Object.freeze({welcome: 'info', look: 'palette', requirements: 'check', drive: 'drive', browser: 'link', done: 'check'});
const STATE_LABELS = Object.freeze({current: 'Current', done: 'Done', skipped: 'Skipped', pending: 'Not started'});
const SVG = 'http://www.w3.org/2000/svg';
const WAVE_PATH = 'M2 7 Q 12 1 22 7 T 42 7 T 62 7 T 82 7 T 102 7 T 122 7 T 142 7 T 162 7 T 182 7 T 202 7 T 222 7 T 242 7 T 262 7 T 282 7 T 302 7 T 322 7 T 342 7 T 362 7 T 382 7';
const svgNode = (doc, tag, attrs = {}, children = []) => {
  const node = typeof doc.createElementNS === 'function' ? doc.createElementNS(SVG, tag) : doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
};
/** Motion is allowed unless the person, the platform or low stimulation asked for stillness. */
const motionAllowed = doc => {
  const root = doc.documentElement, view = doc.defaultView;
  if (!root || !view || typeof view.matchMedia !== 'function') return false;
  if (['off', 'reduced'].includes(root.dataset?.motion) || root.dataset?.lowStimulation === 'true') return false;
  try { return !view.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/**
 * The setup guide view. Every action is a real one and goes through the session's services; the view only
 * collects the person's choices and shows each result. It keeps typed folder paths and the drive name in memory
 * for the length of the view and never stores or displays a password or key file.
 */
export function mountOnboarding(host, {session, translate = value => value, subscribeLanguage = null, chooseFolder = null, getDefaults = () => ({}), mountPairing = null} = {}) {
  if (!session) throw new TypeError('A setup session is required.');
  const doc = host.ownerDocument || document;
  const make = (tag, props = {}, children = []) => {
    const node = doc.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === 'text') node.textContent = value;
      else if (key === 'class') node.className = value;
      else if (key === 'dataset') Object.assign(node.dataset ||= {}, value);
      else node.setAttribute(key, String(value));
    }
    node.append(...children);
    return node;
  };
  const t = source => translate(source);
  const fill = (source, values) => t(source).replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);

  const draft = {driveName: session.progress.choices.driveName || '', storageDir: '', cacheDir: ''};
  let disposed = false, lastStep = null, direction = 'none', pairing = null, focusKey = null, lastFraction = null;
  // Listeners belong to the nodes of one render and are removed before the next render replaces them.
  const listeners = [];
  let browserResult = null;
  const listen = (node, type, fn) => { node.addEventListener(type, fn); listeners.push(() => node.removeEventListener?.(type, fn)); };
  const guarded = work => async (...args) => { try { await work(...args); } finally { if (!disposed) render(); } };

  host.replaceChildren();
  const root = make('section', {class: 'onboarding', 'aria-labelledby': 'onboarding-title'});
  host.append(root);

  // The look step reports the chosen option by its readable name, never by its stored value.
  const LOOK_CHOICE_LABELS = Object.freeze({en: 'English', yue: 'Cantonese', bilingual: 'English and Cantonese', system: 'Device setting', light: 'Light', dark: 'Dark'});
  const resultLine = id => {
    const value = session.result(id);
    const line = make('p', {class: 'onboarding-result', role: 'status', 'aria-live': 'polite'});
    if (!value) return line;
    line.dataset ||= {};
    line.dataset.ok = String(value.ok === true);
    const detail = id === 'look' && Object.hasOwn(LOOK_CHOICE_LABELS, value.detail) ? t(LOOK_CHOICE_LABELS[value.detail]) : value.detail;
    line.textContent = detail ? `${t(value.key)} ${detail}` : t(value.key);
    return line;
  };
  const busyNote = () => make('p', {class: 'onboarding-busy', role: 'status', 'aria-live': 'polite', text: session.busy ? t('Working…') : ''});
  const paragraph = source => make('p', {text: t(source)});
  const button = (key, label, kind, onClick, {disabled = false, hidden = false} = {}) => {
    const node = withIcon(control('button', {class: kind === 'primary' ? 'primary' : kind === 'outlined' ? 'outlined' : '', text: t(label)}, [], doc), key.startsWith('browse') ? 'folder' : ONBOARDING_BUTTON_ICONS[key] || 'check');
    node.dataset ||= {};
    node.dataset.focusKey = key;
    node.disabled = disabled || Boolean(session.busy);
    node.hidden = hidden;
    listen(node, 'click', onClick);
    return node;
  };

  function selectField(key, label, options, current, onChange) {
    const select = control('select', {label: t(label)}, options.map(([value, text]) => control('option', {value, text: t(text)}, [], doc)), doc);
    select.value = current;
    select.setAttribute('aria-label', t(label));
    select.dataset ||= {};
    select.dataset.focusKey = key;
    listen(select, 'change', () => onChange(select.value));
    return select;
  }
  function textField(key, label, field, {maxlength = 260, help = null} = {}) {
    const input = control('input', {type: 'text', label: t(label), value: draft[field], maxlength}, [], doc);
    input.setAttribute('aria-label', t(label));
    input.dataset ||= {};
    input.dataset.focusKey = key;
    listen(input, 'input', () => { draft[field] = String(input.value ?? ''); });
    const row = make('div', {class: 'onboarding-field'}, [input]);
    if (help) row.append(make('p', {class: 'onboarding-help', text: t(help)}));
    return row;
  }

  // One drawn picture per step, in the same style: a soft tile, a few bold strokes and dots drifting around it.
  // Decorative only: the words carry the meaning, and every picture is still under reduced motion.
  const dot = (cx, cy, r, i) => svgNode(doc, 'circle', {cx, cy, r, class: 'onboarding-dot', 'data-i': i});
  const rect = (cls, x, y, width, height, rx) => svgNode(doc, 'rect', {class: cls, x, y, width, height, rx});
  const line = (cls, d) => svgNode(doc, 'path', {class: cls, d, pathLength: 1});
  const dots = () => [dot(60, 96, 6, 0), dot(86, 36, 9, 1), dot(206, 28, 7, 2), dot(236, 100, 12, 3), dot(30, 50, 5, 4)];
  const ART = {
    welcome: () => [rect('onboarding-tile', 84, 22, 112, 80, 28), line('onboarding-shackle', 'M120 58 V50 a20 20 0 0 1 40 0 V58'), rect('onboarding-body', 112, 56, 56, 36, 12), svgNode(doc, 'circle', {class: 'onboarding-keyhole', cx: 140, cy: 72, r: 5})],
    look: () => [rect('onboarding-tile', 70, 20, 140, 84, 28), svgNode(doc, 'circle', {class: 'onboarding-swatch onboarding-swatch-a', cx: 106, cy: 56, r: 14}), svgNode(doc, 'circle', {class: 'onboarding-swatch onboarding-swatch-b', cx: 140, cy: 56, r: 14}), svgNode(doc, 'circle', {class: 'onboarding-swatch onboarding-swatch-c', cx: 174, cy: 56, r: 14}), line('onboarding-stroke', 'M96 86 H184')],
    requirements: () => [rect('onboarding-tile', 76, 18, 128, 88, 28), ...[0, 1, 2].flatMap(row => [svgNode(doc, 'circle', {class: 'onboarding-badge', cx: 102, cy: 40 + row * 24, r: 9}), line('onboarding-check', `M97 ${40 + row * 24} l4 4 l8 -9`), line('onboarding-stroke onboarding-stroke-soft', `M122 ${40 + row * 24} H${176 - row * 14}`)])],
    drive: () => [rect('onboarding-tile', 76, 24, 128, 78, 28), rect('onboarding-body', 96, 44, 88, 20, 8), rect('onboarding-body onboarding-body-soft', 96, 70, 88, 20, 8), svgNode(doc, 'circle', {class: 'onboarding-keyhole', cx: 172, cy: 54, r: 4}), svgNode(doc, 'circle', {class: 'onboarding-keyhole', cx: 172, cy: 80, r: 4})],
    browser: () => [rect('onboarding-tile', 44, 28, 76, 66, 22), rect('onboarding-tile onboarding-tile-alt', 160, 40, 76, 54, 22), line('onboarding-stroke onboarding-link', 'M120 62 C 134 40 146 84 160 66'), svgNode(doc, 'circle', {class: 'onboarding-keyhole', cx: 82, cy: 61, r: 6}), svgNode(doc, 'circle', {class: 'onboarding-keyhole', cx: 198, cy: 67, r: 6})],
    done: () => [svgNode(doc, 'circle', {class: 'onboarding-tile onboarding-tile-round', cx: 140, cy: 62, r: 44}), line('onboarding-check onboarding-check-big', 'M118 62 l16 16 l30 -34')]
  };
  const stepArt = id => svgNode(doc, 'svg', {class: 'onboarding-art', viewBox: '0 0 280 140', 'aria-hidden': 'true', focusable: 'false', 'data-step': id}, [...dots(), ...(ART[id] || ART.welcome)()]);
  const welcomeArt = () => stepArt('welcome');

  const builders = {
    welcome(panel) {
      panel.append(welcomeArt());
      panel.append(paragraph('This short guide sets the app up in a few steps. Each step does a real setup action and shows its result.'));
      panel.append(paragraph('Every step except the first and the last can be skipped. Your progress is saved, and you can return at any time from Help or the command palette.'));
      const list = make('ol', {class: 'onboarding-overview'});
      for (const step of STEPS) list.append(make('li', {text: t(STEP_NAMES[step.id]) + (step.optional ? ` (${t('Optional')})` : '')}));
      panel.append(list);
    },
    look(panel) {
      const snapshot = session.snapshot();
      panel.append(stepArt('look'));
      panel.append(paragraph('Pick a language and a colour theme. Both apply straight away, and you can change them later in Settings.'));
      panel.append(selectField('language', 'Language', [['en', 'English'], ['yue', 'Cantonese'], ['bilingual', 'English and Cantonese']], session.progress.choices.language || snapshot.language || 'en', guarded(value => session.chooseLanguage(value))));
      panel.append(selectField('theme', 'Appearance', [['system', 'Device setting'], ['light', 'Light'], ['dark', 'Dark']], session.progress.choices.theme || snapshot.theme || 'system', guarded(value => session.chooseTheme(value))));
      panel.append(selectField('look', 'Look', [['modern', 'Modern'], ['plain', 'Plain mode']], session.progress.choices.look || snapshot.look || 'modern', guarded(value => session.chooseLook(value))));
      panel.append(paragraph('Plain mode uses your system\'s own colours and fonts, with no glass, shadows or animation. Every feature stays.'));
      panel.append(resultLine('look'));
    },
    requirements(panel) {
      panel.append(stepArt('requirements'));
      panel.append(paragraph('Mounting a drive needs the WinFsp driver. Local game servers need the server runtime. This step only reads their status; installing the driver is your choice.'));
      const value = session.result('requirements');
      const labels = {ready: 'Ready', missing: 'Not installed', checking: 'Still checking', unknown: 'Unknown', unavailable: 'Unavailable'};
      const list = make('ul', {class: 'onboarding-status-list'});
      if (value) {
        list.append(make('li', {text: `${t('WinFsp driver')}: ${t(labels[value.winfsp] || 'Unknown')}${value.winfspDetail ? ' (' + value.winfspDetail + ')' : ''}`}));
        list.append(make('li', {text: `${t('Local server runtime')}: ${t(value.server === 'ready' ? 'Available' : labels[value.server] || 'Unknown')}${value.serverDetail ? ' (' + t(value.serverDetail) + ')' : ''}`}));
      } else list.append(make('li', {text: t('Not checked yet. Choose Check now.')}));
      panel.append(list);
      const actions = make('div', {class: 'onboarding-actions-row'});
      actions.append(button('check', 'Check now', 'outlined', guarded(() => session.checkRequirements())));
      actions.append(button('install', 'Install WinFsp', 'outlined', guarded(() => session.installDriver()), {hidden: !(value && value.canInstall)}));
      panel.append(actions);
      panel.append(resultLine('requirements'));
    },
    drive(panel) {
      panel.append(stepArt('drive'));
      const defaults = getDefaults() || {};
      if (!draft.driveName) draft.driveName = defaults.driveName || DEFAULT_DRIVE_NAME;
      if (!draft.cacheDir && defaults.cacheDir) draft.cacheDir = defaults.cacheDir;
      panel.append(paragraph('Name the drive and choose where its encrypted parts and cache live. The next window asks for the password or key file; this guide never sees it.'));
      panel.append(textField('drive-name', 'Drive name', 'driveName', {maxlength: DRIVE_NAME_MAX_LENGTH}));
      for (const [key, label, field, kind] of [['storage', 'Encrypted storage folder', 'storageDir', 'storage'], ['cache', 'Encrypted cache folder', 'cacheDir', 'cache']]) {
        const row = textField(key, label, field, {help: 'Leave empty to use the suggested folder.'});
        if (chooseFolder) {
          row.append(button(`browse-${key}`, 'Browse', 'outlined', guarded(async () => { const picked = await chooseFolder(kind); if (picked) draft[field] = String(picked); })));
        }
        panel.append(row);
      }
      const actions = make('div', {class: 'onboarding-actions-row'});
      actions.append(button('create-drive', 'Create a drive', 'primary', guarded(() => session.openDrive('create', draft))));
      actions.append(button('unlock-drive', 'Unlock existing drive', 'outlined', guarded(() => session.openDrive('unlock', draft))));
      panel.append(actions);
      panel.append(resultLine('drive'));
    },
    browser(panel) {
      panel.append(stepArt('browser'));
      panel.append(paragraph('Show a pairing code, then type it or scan it in the browser extension. You still approve the pairing on this desktop.'));
      const slot = make('div', {class: 'onboarding-pairing'});
      panel.append(slot);
      if (mountPairing) pairing = mountPairing(slot);
      // The result sits in its own holder so showing a code can update it without rebuilding (and clearing) the pairing view.
      browserResult = make('div', {class: 'onboarding-result-holder'}, [resultLine('browser')]);
      panel.append(browserResult);
    },
    done(panel) {
      panel.append(stepArt('done'));
      panel.append(paragraph('Here is what happened in each step. You can reopen this guide at any time.'));
      const list = make('ul', {class: 'onboarding-summary'});
      for (const step of session.steps().filter(row => !['welcome', 'done'].includes(row.id))) {
        const outcome = session.result(step.id);
        const line = `${t(STEP_NAMES[step.id])}: ${t(step.state === 'current' ? 'Not started' : STATE_LABELS[step.state])}${outcome ? ' — ' + t(outcome.key) : ''}`;
        list.append(make('li', {text: line}));
      }
      panel.append(list);
    }
  };

  function render() {
    if (disposed) return;
    const active = doc.activeElement?.dataset?.focusKey || null;
    focusKey = active;
    for (const off of listeners.splice(0)) off();
    pairing?.destroy?.(); pairing = null; browserResult = null;
    const stepId = session.step, index = session.index, total = STEPS.length;
    if (lastStep !== null && lastStep !== stepId) direction = STEPS.findIndex(step => step.id === stepId) >= STEPS.findIndex(step => step.id === lastStep) ? 'forward' : 'back';
    root.replaceChildren();
    root.setAttribute('aria-label', t('Setup guide: first run and setup'));

    const header = make('header', {class: 'onboarding-header'});
    header.append(make('p', {class: 'eyebrow', text: t('Setup guide')}));
    const title = make('h2', {id: 'onboarding-title', tabindex: '-1', text: t(STEP_NAMES[stepId])});
    header.append(title);
    const progress = control('progress', {}, [], doc);
    progress.max = 1; progress.value = index / (total - 1);
    progress.setAttribute('aria-label', t('Setup progress'));
    // The bar is drawn as a wave that fills as the steps are finished. The real progress control stays beside it for assistive technology.
    const fraction = Math.max(0, Math.min(1, progress.value));
    const waveFill = svgNode(doc, 'path', {class: 'onboarding-wave-fill', d: WAVE_PATH, pathLength: 1, 'stroke-dasharray': `${fraction} 2`, 'stroke-opacity': fraction > 0 ? 1 : 0});
    const wave = svgNode(doc, 'svg', {class: 'onboarding-wave', viewBox: '0 0 384 14', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false'}, [svgNode(doc, 'path', {class: 'onboarding-wave-track', d: WAVE_PATH, pathLength: 1}), waveFill]);
    if (lastFraction !== null && lastFraction !== fraction && motionAllowed(doc) && typeof waveFill.animate === 'function') {
      try { waveFill.animate([{strokeDasharray: `${lastFraction} 2`, strokeOpacity: 1}, {strokeDasharray: `${fraction} 2`, strokeOpacity: 1}], {duration: 520, easing: doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--motion-tab-easing').trim() || 'ease-out'}); } catch { /* the bar is already at its final length */ }
    }
    lastFraction = fraction;
    header.append(wave, progress, make('p', {class: 'onboarding-count', text: fill('Step {n} of {total}', {n: index + 1, total})}));
    const chips = make('ol', {class: 'onboarding-steps', 'aria-label': t('Setup steps')});
    session.steps().forEach((step, stepIndex) => {
      // The marker in front of each step: its number, or a filled check (done) or dash (skipped) symbol.
      const mark = make('span', {class: 'onboarding-step-mark', 'aria-hidden': 'true', dataset: {state: step.state}});
      const symbolName = step.state === 'done' ? 'check' : step.state === 'skipped' ? 'remove' : '';
      if (symbolName) { try { if (typeof doc.createElementNS !== 'function') throw new Error('no svg'); mark.append(icon(symbolName, {doc, filled: true})); } catch { mark.textContent = String(stepIndex + 1); } }
      else mark.textContent = String(stepIndex + 1);
      const chip = withIcon(control('button', {text: t(STEP_CHIPS[step.id]), class: 'onboarding-step-chip'}, [], doc), STEP_ICONS[step.id] || 'check');
      chip.setAttribute('aria-label', `${t(STEP_CHIPS[step.id])}: ${t(STATE_LABELS[step.state])}`);
      if (step.state === 'current') chip.setAttribute('aria-current', 'step');
      chip.dataset ||= {};
      chip.dataset.state = step.state;
      chip.disabled = !step.reachable || Boolean(session.busy);
      listen(chip, 'click', () => { session.goTo(step.id); });
      chips.append(make('li', {}, [mark, chip]));
    });
    const rail = make('aside', {class: 'onboarding-rail'}, [chips]);
    const main = make('div', {class: 'onboarding-main'}, [header]);
    root.append(rail, main);

    const panel = make('div', {class: 'onboarding-panel', dataset: {direction, step: stepId}});
    builders[stepId](panel);
    panel.append(busyNote());
    main.append(panel);

    main.append(make('p', {class: 'onboarding-persistence', role: 'status', text: session.loadState === 'invalid' ? t('Saved progress was not usable, so the guide started again.') : session.persistence === 'saved' ? t('Your progress is saved on this device.') : t('Progress cannot be saved on this device, so it is lost when the app closes.')}));
    main.append(make('p', {class: 'onboarding-help', text: t('Alt+Left goes back and Alt+Right goes forward.')}));

    const footer = make('footer', {class: 'onboarding-actions'});
    footer.append(button('back', 'Back', 'outlined', () => { session.back(); }, {disabled: !session.canGoBack()}));
    footer.append(button('skip-step', 'Skip this step', '', () => { session.skipStep(); }, {hidden: !session.canSkip()}));
    if (stepId === 'done') footer.append(button('finish', 'Open the workspace home', 'primary', () => { session.finish(); }));
    else footer.append(button('next', 'Next', 'primary', () => { session.next(); }, {disabled: !session.canGoNext()}));
    footer.append(button('save-close', 'Save and close', '', () => { session.saveAndClose(); }));
    footer.append(button('skip-setup', 'Skip setup', '', () => { session.dismiss(); }, {hidden: stepId === 'done'}));
    footer.append(button('restart', 'Start over', '', () => { session.restart(); direction = 'none'; }, {hidden: stepId !== 'done'}));
    main.append(footer);

    if (lastStep !== stepId) { title.focus?.(); }
    else if (focusKey) { const again = findByKey(root, focusKey); again?.focus?.(); }
    lastStep = stepId;
  }
  const findByKey = (scope, key) => {
    const stack = [scope];
    while (stack.length) {
      const node = stack.pop();
      if (node.dataset?.focusKey === key) return node;
      if (node.children) stack.push(...node.children);
    }
    return null;
  };

  // The keys work wherever focus is while the guide is on screen, so a person who has just clicked a button or the page
  // background can still move on. They are ignored while another view is showing.
  const onScreen = () => host.isConnected !== false && !host.closest?.('[hidden]');
  const onKey = event => {
    if (!event.altKey || disposed || !onScreen()) return;
    if (event.key === 'ArrowRight') { event.preventDefault?.(); session.next(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault?.(); session.back(); }
  };
  doc.addEventListener?.('keydown', onKey);
  const stop = session.subscribe(() => {
    // While the pairing code is on screen, only the result line changes. Rebuilding the view would clear the code.
    if (pairing && browserResult && session.step === 'browser' && lastStep === 'browser' && !session.busy) { browserResult.replaceChildren(resultLine('browser')); return; }
    render();
  });
  const stopLanguage = typeof subscribeLanguage === 'function' ? subscribeLanguage(() => render()) : null;
  render();
  return {
    render,
    get step() { return session.step; },
    destroy() {
      if (disposed) return;
      disposed = true;
      stop();
      if (typeof stopLanguage === 'function') stopLanguage();
      doc.removeEventListener?.('keydown', onKey);
      for (const off of listeners.splice(0)) off();
      pairing?.destroy?.(); pairing = null;
      host.replaceChildren();
    }
  };
}
