// The anchored, non-modal "Lock this element…" wizard. It opens beside the exact element that asked for it, names
// that element by what a person sees, walks policy → each credential factor in order → unlock duration → the
// just-for-fun disclosure, and returns focus to the element on completion or cancellation. It never asks for a typed
// element identifier and never navigates away from the page the person is on.
import {localized} from '../../../shared/surface/localization.js';
import {LOCK_POLICY_CATALOG,UNLOCK_DURATIONS,createLockWizardModel,describeLockTarget,placeBeside,groupSecret,generateSecret,factorLabel} from './lock-wizard-model.js';
import {otpUri,qrSvg} from './qr.js';
import {withIcon} from '../../icons.js';

const STYLE_HREF = new URL('./lock-wizard.css', import.meta.url).href;
const KIND_LABEL = {tab: {en: 'tab', yue: '分頁'}, button: {en: 'button', yue: '按鈕'}, field: {en: 'field', yue: '欄位'}, 'menu item': {en: 'menu item', yue: '選單項目'}, row: {en: 'row', yue: '列'}, heading: {en: 'heading', yue: '標題'}, section: {en: 'section', yue: '區域'}, element: {en: 'element', yue: '元素'}};
const COPY = {
  title: {en: 'Lock this element', yue: '鎖住呢個元素'},
  step: {en: 'Step {n} of {m}', yue: '第 {n} 步，共 {m} 步'},
  policyHead: {en: 'Choose how it unlocks', yue: '揀點樣解鎖'},
  durationHead: {en: 'How long an unlock lasts', yue: '解鎖可以維持幾耐'},
  minutes: {en: 'Minutes', yue: '分鐘'},
  confirmHead: {en: 'Before you create it', yue: '建立之前'},
  disclosure: {en: 'This lock is just for fun. It is not security and does not encrypt or protect anything. If you forget it, close the app and delete the application data folder: {path}', yue: '呢個鎖只係玩下，唔係保安，亦唔會加密或者保護任何嘢。如果唔記得，關咗程式再刪除應用程式資料夾：{path}'},
  acknowledge: {en: 'I understand this is a toy lock and how to reset it.', yue: '我明白呢個係玩具鎖，亦知道點樣重設。'},
  back: {en: 'Back', yue: '上一步'}, next: {en: 'Next', yue: '下一步'}, cancel: {en: 'Cancel', yue: '取消'}, create: {en: 'Create lock', yue: '建立鎖'}, close: {en: 'Close', yue: '關閉'},
  pinConfirm: {en: 'PIN again', yue: '再輸入 PIN 碼'}, passwordConfirm: {en: 'Password again', yue: '再輸入密碼'},
  keypad: {en: 'PIN keypad', yue: 'PIN 碼鍵盤'}, backspace: {en: 'Backspace', yue: '刪除'}, clear: {en: 'Clear', yue: '清除'},
  generate: {en: 'Generate a new authenticator secret', yue: '產生新嘅驗證器密鑰'},
  totpHelp: {en: 'Scan the code with your authenticator or type the secret, then enter the code it shows. SHA-1, 6 digits, 30 seconds.', yue: '用驗證器掃描，或者輸入密鑰，再輸入佢顯示嘅碼。SHA-1、六位數字、三十秒。'},
  code: {en: 'Current code', yue: '而家嘅碼'},
  secret: {en: 'Manual secret', yue: '手動密鑰'},
  qrAlt: {en: 'QR code that pairs an authenticator with the lock for {name}', yue: '將驗證器同「{name}」嘅鎖配對嘅 QR 碼'},
  created: {en: 'Locked: {name}', yue: '已鎖：{name}'},
  unavailable: {en: 'The local credential vault is unavailable, so no lock was created.', yue: '本機憑證庫用唔到，所以冇建立鎖。'},
  pathUnknown: {en: 'the application data folder', yue: '應用程式資料夾'},
};

function ensureStyles(doc) {
  if (!doc?.head || doc.querySelector?.('link[data-lock-wizard-style]')) return;
  const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = STYLE_HREF; link.setAttribute('data-lock-wizard-style', ''); doc.head.append(link);
}

let openWizard = null;

/**
 * Opens the wizard for one element. `controller` is the LockController; `lockId` is the stable id the app derives
 * for that element. Returns {element, close}. Opening a second wizard cancels the first without keeping its state.
 */
export function openAnchoredLockWizard({target, lockId, controller, getLanguage = () => 'en', dataPath = '', onCreated = () => {}, notify = () => {}, now = Date.now} = {}) {
  const doc = target?.ownerDocument || globalThis.document;
  if (!lockId || !controller) throw new Error('This element cannot be locked here.');
  openWizard?.close();
  ensureStyles(doc);
  const L = (value, vars = {}) => Object.entries(vars).reduce((text, [key, item]) => text.replaceAll('{' + key + '}', String(item)), localized(value, getLanguage()));
  const model = createLockWizardModel({now});
  const targetInfo = describeLockTarget(target);
  const targetName = targetInfo.name || L(KIND_LABEL[targetInfo.kind]);
  const origin = target || doc.activeElement;
  const el = (tag, attrs = {}, children = []) => { const node = doc.createElement(tag); for (const [key, value] of Object.entries(attrs)) { if (key === 'text') node.textContent = value; else if (key === 'class') node.className = value; else node.setAttribute(key, value); } node.append(...children); return node; };
  const actionButton = (tag, label, run, icon) => { const node = el(tag, {type: 'button'}); node.append(label); if (icon) withIcon(node, icon); node.addEventListener('click', run); return node; };

  const panel = el('section', {class: 'lock-wizard', role: 'dialog', 'aria-modal': 'false'});
  panel.dataset.accessWizard = ''; panel.dataset.lockTarget = lockId;
  const heading = el('h2', {class: 'lock-wizard-title', id: 'lock-wizard-title-' + Math.random().toString(36).slice(2)});
  panel.setAttribute('aria-labelledby', heading.id);
  const targetLine = el('p', {class: 'lock-wizard-target'});
  const progress = el('p', {class: 'lock-wizard-progress', 'aria-live': 'polite'});
  const body = el('div', {class: 'lock-wizard-body'});
  const error = el('p', {class: 'lock-wizard-error', role: 'alert'});
  const actions = el('div', {class: 'lock-wizard-actions'});
  panel.append(heading, targetLine, progress, body, error, actions);

  let closed = false, busy = false;
  function position() {
    if (closed || !panel.style) return;
    const view = doc.defaultView; if (!view) return;
    const anchor = target?.getBoundingClientRect?.() || null, size = panel.getBoundingClientRect?.() || {width: 400, height: 480};
    const place = placeBeside(anchor, {width: Math.max(size.width, 360), height: size.height}, {width: view.innerWidth, height: view.innerHeight});
    Object.assign(panel.style, {position: 'fixed', left: place.left + 'px', top: place.top + 'px', width: place.width + 'px', maxHeight: place.maxHeight + 'px'});
    panel.dataset.side = place.side;
  }

  function textField(label, value, onInput, type = 'text', extra = {}) {
    const field = el('md-outlined-text-field', {label, 'aria-label': label, type, ...extra});
    field.value = value || '';
    field.addEventListener('input', () => onInput(field.value));
    return field;
  }

  function pinPad(field, key) {
    const pad = el('div', {class: 'lock-wizard-keypad', role: 'group', 'aria-label': L(COPY.keypad)});
    const press = value => { const current = model.values[key] || ''; const next = value === 'back' ? current.slice(0, -1) : value === 'clear' ? '' : (current + value).slice(0, 12); model.set({[key]: next}); field.value = next; field.focus?.(); };
    for (const digit of '1234567890') pad.append(actionButton('md-outlined-button', digit, () => press(digit)));
    pad.append(actionButton('md-text-button', L(COPY.backspace), () => press('back'), 'back'), actionButton('md-text-button', L(COPY.clear), () => press('reset'), 'reset'));
    return pad;
  }

  function renderStep() {
    const step = model.step, steps = model.steps();
    heading.textContent = L(COPY.title);
    targetLine.textContent = targetName + ' · ' + L(KIND_LABEL[targetInfo.kind]);
    progress.textContent = L(COPY.step, {n: model.index + 1, m: steps.length});
    body.replaceChildren(); error.textContent = '';
    if (step === 'policy') {
      const group = el('div', {class: 'lock-wizard-choices', role: 'radiogroup', 'aria-label': L(COPY.policyHead)});
      body.append(el('h3', {text: L(COPY.policyHead)}), group);
      for (const policy of LOCK_POLICY_CATALOG) {
        const radio = el('md-radio', {name: 'lock-policy', value: policy.id, 'aria-label': L(policy.label)});
        radio.checked = model.values.policy === policy.id;
        radio.addEventListener('change', () => model.set({policy: policy.id}));
        group.append(el('label', {class: 'lock-wizard-choice'}, [radio, el('span', {class: 'lock-wizard-choice-text'}, [el('strong', {text: L(policy.label)}), el('small', {text: L(policy.detail)})])]));
      }
    } else if (step === 'factor:pin') {
      const pin = textField(L(factorLabel('pin')), model.values.pin, value => model.set({pin: value.replace(/\D/g, '').slice(0, 12)}), 'password', {inputmode: 'numeric', maxlength: '12', autocomplete: 'off'});
      const again = textField(L(COPY.pinConfirm), model.values.pinConfirm, value => model.set({pinConfirm: value.replace(/\D/g, '').slice(0, 12)}), 'password', {inputmode: 'numeric', maxlength: '12', autocomplete: 'off'});
      body.append(el('h3', {text: L(factorLabel('pin'))}), pin, pinPad(pin, 'pin'), again);
    } else if (step === 'factor:password') {
      body.append(el('h3', {text: L(factorLabel('password'))}),
        textField(L(factorLabel('password')), model.values.password, value => model.set({password: value}), 'password', {autocomplete: 'new-password'}),
        textField(L(COPY.passwordConfirm), model.values.passwordConfirm, value => model.set({passwordConfirm: value}), 'password', {autocomplete: 'new-password'}));
    } else if (step === 'factor:totp') {
      if (!model.values.totp) model.set({totp: {secret: generateSecret(), issuer: 'Material File Encryptor', account: (targetName || 'lock').slice(0, 60), algorithm: 'SHA1', digits: 6, period: 30}});
      const qr = el('div', {class: 'lock-wizard-qr', role: 'img', 'aria-label': L(COPY.qrAlt, {name: targetName})});
      const secretText = el('code', {class: 'lock-wizard-secret', 'aria-label': L(COPY.secret)});
      const paint = () => { try { qr.innerHTML = qrSvg(otpUri(model.values.totp)); } catch { qr.textContent = ''; } secretText.textContent = groupSecret(model.values.totp.secret); };
      paint();
      body.append(el('h3', {text: L(factorLabel('totp'))}), el('p', {text: L(COPY.totpHelp)}), qr, secretText,
        actionButton('md-text-button', L(COPY.generate), () => { model.set({totp: {...model.values.totp, secret: generateSecret()}, code: ''}); paint(); }, 'refresh'),
        textField(L(COPY.code), model.values.code, value => model.set({code: value.replace(/\D/g, '').slice(0, 8)}), 'text', {inputmode: 'numeric', autocomplete: 'one-time-code'}));
    } else if (step === 'duration') {
      const group = el('div', {class: 'lock-wizard-choices', role: 'radiogroup', 'aria-label': L(COPY.durationHead)});
      body.append(el('h3', {text: L(COPY.durationHead)}), group);
      const minutes = textField(L(COPY.minutes), String(model.values.minutes), value => model.set({minutes: Number(value)}), 'number', {min: '1', max: '1440'});
      for (const choice of UNLOCK_DURATIONS) {
        const radio = el('md-radio', {name: 'lock-duration', value: choice.id, 'aria-label': L(choice.label)});
        radio.checked = model.values.duration === choice.id;
        radio.addEventListener('change', () => { model.set({duration: choice.id}); minutes.hidden = choice.id !== 'minutes'; });
        group.append(el('label', {class: 'lock-wizard-choice'}, [radio, el('span', {class: 'lock-wizard-choice-text'}, [el('strong', {text: L(choice.label)}), el('small', {text: L(choice.detail)})])]));
      }
      minutes.hidden = model.values.duration !== 'minutes';
      body.append(minutes);
    } else if (step === 'confirm') {
      // The disclosure states facts only; the funny level never restyles it.
      const check = el('md-checkbox', {'aria-label': L(COPY.acknowledge)}); check.checked = model.values.acknowledged;
      check.addEventListener('change', () => model.set({acknowledged: check.checked === true}));
      body.append(el('h3', {text: L(COPY.confirmHead)}), el('p', {class: 'lock-wizard-disclosure', text: L(COPY.disclosure, {path: dataPath || L(COPY.pathUnknown)})}), el('label', {class: 'lock-wizard-check'}, [check, el('span', {text: L(COPY.acknowledge)})]));
    }
    actions.replaceChildren();
    actions.append(actionButton('md-text-button', L(COPY.cancel), () => close()));
    if (model.index > 0) actions.append(actionButton('md-outlined-button', L(COPY.back), () => { model.back(); renderStep(); }, 'back'));
    actions.append(step === 'confirm' ? actionButton('md-filled-button', L(COPY.create), create, 'lock') : actionButton('md-filled-button', L(COPY.next), advance, 'next'));
    position();
    body.querySelector?.('md-radio,md-outlined-text-field,md-checkbox')?.focus?.();
  }

  async function advance() {
    if (busy || closed) return;
    busy = true;
    try { const result = await model.next(); if (closed) return; if (!result.ok) { error.textContent = result.error; return; } renderStep(); }
    finally { busy = false; }
  }

  async function create() {
    if (busy || closed) return;
    busy = true;
    try {
      const {policy, credentials, duration, sessionMode} = await model.credentials();
      if (!controller.store) throw new Error(L(COPY.unavailable));
      await controller.set(lockId, policy, credentials, duration, sessionMode);
      if (closed) return;
      notify(L(COPY.created, {name: targetName}));
      onCreated({id: lockId, policy, duration, sessionMode});
      close(false);
    } catch (failure) { if (!closed) error.textContent = failure?.message || String(failure); }
    finally { busy = false; }
  }

  function close(cancelPending = true) {
    if (closed) return;
    closed = true;
    if (cancelPending) controller.cancel?.(lockId);
    model.clear();
        doc.defaultView?.removeEventListener?.('resize', position);
    doc.removeEventListener?.('scroll', position, true);
    panel.remove();
    if (openWizard?.element === panel) openWizard = null;
    origin?.focus?.();
  }

  function onKey(event) { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault?.(); close(); } }

  panel.addEventListener('keydown', onKey);
  doc.defaultView?.addEventListener?.('resize', position);
  doc.addEventListener?.('scroll', position, true);
  doc.body.append(panel);
  renderStep();
  openWizard = {element: panel, close: () => close(), model};
  return openWizard;
}
