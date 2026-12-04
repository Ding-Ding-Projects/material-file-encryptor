// Toy locks on every element: the anchored, non-modal lock wizard, the anchored unlock prompt with a PIN keypad, the
// guard that keeps a locked element truly disabled (pointer, keyboard, touch, programmatic clicks, shortcuts and palette
// teleport all stop and open that element's own unlock prompt), and the searchable list of locks.
import {el, elementKey, findByKey, nameOf} from './dom.js';
import {pick, message, wordingSettings} from './text.js';
import {POLICIES, POLICY_NAMES, LOCK_COPY, DURATIONS, readLocks, writeLocks, createLock, verifyLock, createAttemptBudget, checkPin, checkPassword, checkTotpSecret, base32Encode, otpauthUri, unlockUntil, lockHistoryEntry} from './lock-model.js';
import {appendJournal} from './journal.js';
import {placeOverlay} from './geometry.js';
import {makePanel} from './panel.js';
import {matchShortcut, shortcut as shortcutRow} from './shortcuts.js';

const COPY = {
  wizardTitle: name => [`Lock “${name}”`, `鎖定「${name}」`],
  unlockTitle: name => [`Unlock “${name}”`, `解鎖「${name}」`],
  policy: ['Choose what unlocks it', '揀用乜嘢解鎖'],
  pin: ['PIN (4 to 12 digits)', 'PIN（4 至 12 位數字）'], pinAgain: ['Enter the PIN again', '再輸入一次 PIN'],
  password: ['Password (8 to 128 characters)', '密碼（8 至 128 個字元）'], passwordAgain: ['Enter the password again', '再輸入一次密碼'],
  totpSecret: ['Authenticator secret (Base32)', '驗證器密鑰（Base32）'], totpMake: ['Make a new secret', '產生新密鑰'],
  totpHelp: ['Add this secret to your own authenticator app by typing it in, then enter the 6-digit code it shows.', '將呢個密鑰手動加入你自己嘅驗證器 app，再輸入佢顯示嘅 6 位數字。'],
  totpCode: ['Authenticator code', '驗證碼'],
  duration: ['An unlock lasts', '解鎖維持'], surface: ['While this section stays open', '呢個部分仲開住嘅時候'], minutes: ['A set number of minutes', '指定分鐘數'], close: ['Until this page closes', '直至呢頁關閉'],
  minutesField: ['Minutes', '分鐘'],
  understand: ['I understand this is just for fun and how to recover', '我明白呢個只係玩吓，亦知道點樣還原'],
  create: ['Lock it', '鎖定'], cancel: ['Cancel', '取消'], back: ['Back', '返回'], next: ['Next', '下一步'], unlock: ['Unlock', '解鎖'], lockAgain: ['Lock again', '重新鎖定'],
  step: (n, total) => [`Step ${n} of ${total}`, `第 ${n} 步，共 ${total} 步`],
  mismatch: ['The two entries are different.', '兩次輸入唔一樣。'],
  locked: name => [`“${name}” is locked. It is just for fun.`, `「${name}」已鎖定。只係玩吓。`],
  unlocked: name => [`“${name}” is unlocked.`, `「${name}」已解鎖。`],
  keypad: ['PIN keypad', 'PIN 數字鍵盤'], shuffle: ['Shuffle keypad', '打亂數字鍵盤'], clear: ['Clear', '清除'], backspace: ['Delete last digit', '刪除最後一位'],
  digits: count => [`${count} digits entered`, `已輸入 ${count} 位`],
  listTitle: ['Element locks', '元素鎖'], listEmpty: ['No element is locked. Right-click any element and choose Lock this element… to add one.', '未有元素被鎖定。喺任何元素按右鍵，揀「鎖定呢個元素…」就可以加。'],
  remove: ['Remove lock', '移除鎖'], removeLocked: ['Unlock it first; a locked lock cannot be removed.', '要先解鎖，鎖住嘅鎖移除唔到。'],
  removed: ['Lock removed.', '已移除鎖。'], removeSelected: ['Remove selected unlocked locks', '移除所揀嘅已解鎖鎖'],
  skipped: count => [`${count} skipped because they are still locked.`, `${count} 個因為仲鎖住所以略過。`],
  filter: ['Search locks', '搜尋鎖'],
};
const BLOCKED_EVENTS = ['click', 'dblclick', 'auxclick', 'pointerdown', 'mousedown', 'input', 'change', 'beforeinput', 'dragstart', 'submit', 'keydown'];

export function installLocks(doc, {storage, language, notify = () => {}, onChange = () => {}}) {
  const lang = () => language();
  const budget = createAttemptBudget();
  const unlocked = new Map();
  let records = readLocks(storage);
  const save = () => { writeLocks(storage, records); onChange(); };
  const recordFor = node => {
    for (let current = node; current && current.nodeType === 1; current = current.parentElement || current.getRootNode?.()?.host) {
      const key = elementKey(current), record = records.find(row => row.target === key);
      if (record) return {record, node: current};
    }
    return null;
  };
  const open = record => { const until = unlocked.get(record.id); if (until === undefined) return false; if (typeof until === 'number' && until !== Infinity && until < Date.now()) { unlocked.delete(record.id); return false; } return true; };
  const isLocked = node => { const found = recordFor(node); return Boolean(found && !open(found.record)); };
  function paint() {
    for (const node of doc.querySelectorAll('[data-parity-locked]')) { node.removeAttribute('data-parity-locked'); node.removeAttribute('aria-disabled'); }
    for (const record of records) {
      const node = findByKey(doc, record.target);
      if (!node) continue;
      const locked = !open(record);
      if (locked) { node.setAttribute('data-parity-locked', 'true'); node.setAttribute('aria-disabled', 'true'); }
    }
  }
  // The guard: capture-phase listeners stop every protected interaction before the element's own handlers run.
  const guard = event => {
    const found = recordFor(event.target);
    if (!found || open(found.record)) return;
    if (event.composedPath().some(node => node?.classList?.contains?.('parity-lock-panel'))) return;
    if (event.type === 'keydown' && !['Enter', ' ', 'Spacebar'].includes(event.key) && !/^[0-9a-z]$/i.test(event.key)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.type === 'click' || event.type === 'keydown') openUnlock(found.node);
  };
  for (const type of BLOCKED_EVENTS) doc.addEventListener(type, guard, true);
  // Shortcuts that open a locked section are refused and prompt instead.
  doc.defaultView?.addEventListener('keydown', event => {
    const id = matchShortcut(event);
    const section = id ? shortcutRow(id)?.section : null;
    if (!section) return;
    const card = doc.getElementById('tab-' + section);
    if (card && isLocked(card)) { event.preventDefault(); event.stopImmediatePropagation(); openUnlock(card); }
  }, true);
  // An unlock that lasts "while this section stays open" ends when the section changes.
  doc.defaultView?.addEventListener('hashchange', () => { for (const record of records) if (unlocked.get(record.id) === 'surface') unlocked.delete(record.id); paint(); });

  function anchoredPanel(target, title, id) {
    const header = el(doc, 'header', {class: 'parity-panel-head'}, [el(doc, 'h2', {text: pick(title, lang())})]);
    const body = el(doc, 'div', {class: 'parity-panel-body'});
    const panel = el(doc, 'section', {class: 'parity-surface parity-lock-panel', role: 'dialog', 'aria-modal': 'false', 'aria-label': pick(title, lang())}, [header, body]);
    doc.body.append(panel);
    const view = doc.defaultView;
    const place = placeOverlay(target.getBoundingClientRect(), {width: 380, height: 460}, {width: view.innerWidth, height: view.innerHeight});
    makePanel(panel, {id, storage, header, persist: false, fallback: () => ({left: place.left, top: place.top, width: place.width, height: Math.min(460, place.maxHeight)})});
    const close = () => { panel.remove(); target.focus?.(); };
    panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); close(); } });
    return {panel, body, close};
  }
  const field = (label, type = 'password', extra = {}) => el(doc, 'md-outlined-text-field', {label: pick(label, lang()), type, autocomplete: 'off', ...extra});
  const disclosure = () => [el(doc, 'p', {class: 'parity-note', text: message(LOCK_COPY.disclosure, wordingSettings(storage), 'security')}), el(doc, 'p', {class: 'parity-note', text: pick(LOCK_COPY.recovery, lang())}), el(doc, 'p', {class: 'parity-note', text: pick(LOCK_COPY.storage, lang())})];

  /** The anchored wizard. Each run has its own state; nothing is reused between elements. */
  function openWizard(target) {
    if (!target) return;
    const key = elementKey(target), name = nameOf(target) || target.localName;
    const {body, close} = anchoredPanel(target, COPY.wizardTitle(name), 'lock-wizard');
    const state = {step: 1, policy: 'pin', credentials: {}, duration: {mode: 'close', minutes: 15}};
    const status = el(doc, 'p', {role: 'status', 'aria-live': 'polite', class: 'parity-status'});
    function render() {
      const factors = POLICIES[state.policy], total = 4;
      const children = [el(doc, 'p', {class: 'parity-step', text: pick(COPY.step(state.step, total), lang())})];
      if (state.step === 1) {
        children.push(el(doc, 'h3', {text: pick(COPY.policy, lang())}));
        const group = el(doc, 'div', {role: 'radiogroup', 'aria-label': pick(COPY.policy, lang()), class: 'parity-radio-list'});
        for (const policy of Object.keys(POLICIES)) {
          const radio = el(doc, 'md-radio', {name: 'parity-lock-policy-' + key, value: policy, checked: policy === state.policy, 'aria-label': pick(POLICY_NAMES[policy], lang())});
          radio.addEventListener('change', () => { state.policy = policy; });
          group.append(el(doc, 'label', {class: 'parity-radio'}, [radio, el(doc, 'span', {text: pick(POLICY_NAMES[policy], lang())})]));
        }
        children.push(group, ...disclosure());
      }
      if (state.step === 2) {
        if (factors.includes('pin')) children.push(field(COPY.pin, 'password', {inputmode: 'numeric', dataset: {factor: 'pin'}}), field(COPY.pinAgain, 'password', {inputmode: 'numeric', dataset: {factor: 'pin-again'}}));
        if (factors.includes('password')) children.push(field(COPY.password, 'password', {dataset: {factor: 'password'}}), field(COPY.passwordAgain, 'password', {dataset: {factor: 'password-again'}}));
        if (factors.includes('totp')) {
          const secret = field(COPY.totpSecret, 'text', {dataset: {factor: 'totp'}});
          const make = el(doc, 'md-text-button', {text: pick(COPY.totpMake, lang())});
          const uri = el(doc, 'p', {class: 'parity-note parity-mono'});
          make.addEventListener('click', () => { const value = base32Encode(globalThis.crypto.getRandomValues(new Uint8Array(20))); secret.value = value; uri.textContent = otpauthUri(value, name); });
          children.push(el(doc, 'p', {class: 'parity-note', text: pick(COPY.totpHelp, lang())}), secret, make, uri, field(COPY.totpCode, 'text', {inputmode: 'numeric', dataset: {factor: 'totp-code'}}));
        }
      }
      if (state.step === 3) {
        const group = el(doc, 'div', {role: 'radiogroup', 'aria-label': pick(COPY.duration, lang()), class: 'parity-radio-list'});
        for (const mode of DURATIONS) {
          const radio = el(doc, 'md-radio', {name: 'parity-lock-duration-' + key, value: mode, checked: mode === state.duration.mode, 'aria-label': pick(COPY[mode], lang())});
          radio.addEventListener('change', () => { state.duration.mode = mode; });
          group.append(el(doc, 'label', {class: 'parity-radio'}, [radio, el(doc, 'span', {text: pick(COPY[mode], lang())})]));
        }
        const minutes = el(doc, 'md-outlined-text-field', {type: 'number', min: '1', max: '1440', label: pick(COPY.minutesField, lang()), value: String(state.duration.minutes)});
        minutes.addEventListener('input', () => { state.duration.minutes = Number(minutes.value); });
        children.push(el(doc, 'h3', {text: pick(COPY.duration, lang())}), group, minutes);
      }
      if (state.step === 4) {
        const agree = el(doc, 'md-checkbox', {'aria-label': pick(COPY.understand, lang()), dataset: {factor: 'agree'}});
        children.push(...disclosure(), el(doc, 'label', {class: 'parity-radio'}, [agree, el(doc, 'span', {text: pick(COPY.understand, lang())})]));
      }
      const back = el(doc, 'md-text-button', {text: pick(state.step === 1 ? COPY.cancel : COPY.back, lang())});
      const next = el(doc, 'md-filled-button', {text: pick(state.step === 4 ? COPY.create : COPY.next, lang())});
      back.addEventListener('click', () => { if (state.step === 1) close(); else { state.step -= 1; render(); } });
      next.addEventListener('click', () => void advance());
      body.replaceChildren(...children, status, el(doc, 'div', {class: 'parity-actions'}, [back, next]));
      body.querySelector('md-radio[checked],md-outlined-text-field,md-checkbox')?.focus?.();
    }
    const value = factor => String(body.querySelector(`[data-factor="${factor}"]`)?.value ?? '');
    async function advance() {
      status.textContent = '';
      if (state.step === 2) {
        const factors = POLICIES[state.policy];
        const problems = [];
        if (factors.includes('pin')) { problems.push(checkPin(value('pin'))); if (value('pin') !== value('pin-again')) problems.push(pick(COPY.mismatch, lang())); state.credentials.pin = value('pin'); }
        if (factors.includes('password')) { problems.push(checkPassword(value('password'))); if (value('password') !== value('password-again')) problems.push(pick(COPY.mismatch, lang())); state.credentials.password = value('password'); }
        if (factors.includes('totp')) {
          problems.push(checkTotpSecret(value('totp')));
          state.credentials.totp = value('totp').toUpperCase().replace(/\s/g, '');
          if (!problems.filter(Boolean).length) {
            const {verifyTotp, base32Decode} = await import('./lock-model.js');
            if (!(await verifyTotp(base32Decode(state.credentials.totp), value('totp-code'), Date.now()))) problems.push(pick(LOCK_COPY.mismatch, lang()));
          }
        }
        const first = problems.find(Boolean);
        if (first) { status.textContent = first; return; }
      }
      if (state.step === 3 && state.duration.mode === 'minutes' && !(Number.isInteger(state.duration.minutes) && state.duration.minutes >= 1 && state.duration.minutes <= 1440)) { status.textContent = pick(['Choose 1 to 1440 minutes.', '請揀 1 至 1440 分鐘。'], lang()); return; }
      if (state.step === 4) {
        if (!body.querySelector('[data-factor="agree"]')?.checked) { status.textContent = pick(COPY.understand, lang()); return; }
        try {
          const record = await createLock({id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), target: key, name, policy: state.policy, credentials: state.credentials, duration: state.duration});
          state.credentials = {};
          records = [...records.filter(row => row.target !== key), record];
          save(); appendJournal(storage, lockHistoryEntry('lock-created', record)); paint(); close();
          notify({message: COPY.locked(name), category: 'security'});
        } catch (error) { status.textContent = error.message; }
        return;
      }
      state.step += 1; render();
    }
    render();
  }

  /** The anchored unlock prompt, with explicit ordered steps and a keypad for a PIN. */
  function openUnlock(target) {
    const found = recordFor(target);
    if (!found) return;
    const {record} = found, factors = POLICIES[record.policy];
    const {body, close} = anchoredPanel(found.node, COPY.unlockTitle(record.name), 'lock-unlock');
    const answers = {};
    let index = 0, shuffled = false;
    const status = el(doc, 'p', {role: 'status', 'aria-live': 'polite', class: 'parity-status'});
    function render() {
      const factor = factors[index];
      const children = [el(doc, 'p', {class: 'parity-step', text: pick(COPY.step(index + 1, factors.length), lang()) + ' · ' + pick(POLICY_NAMES[record.policy], lang())})];
      const input = field(factor === 'pin' ? COPY.pin : factor === 'password' ? COPY.password : COPY.totpCode, factor === 'totp' ? 'text' : 'password', {inputmode: factor === 'password' ? undefined : 'numeric'});
      children.push(input);
      if (factor === 'pin') children.push(keypad(input));
      const go = el(doc, 'md-filled-button', {text: pick(index === factors.length - 1 ? COPY.unlock : COPY.next, lang())});
      const cancel = el(doc, 'md-text-button', {text: pick(COPY.cancel, lang())});
      cancel.addEventListener('click', close);
      const submit = async () => {
        const wait = budget.blockedFor(record.id);
        if (wait) { status.textContent = pick(LOCK_COPY.cooldown(wait), lang()); return; }
        answers[factor] = String(input.value || '');
        if (index < factors.length - 1) { index += 1; render(); return; }
        const result = await verifyLock(record, answers);
        for (const key of Object.keys(answers)) answers[key] = '';
        if (!result.ok) { const blocked = budget.fail(record.id); index = 0; render(); status.textContent = blocked ? pick(LOCK_COPY.cooldown(blocked), lang()) : message(LOCK_COPY.mismatch, wordingSettings(storage), 'security'); return; }
        budget.succeed(record.id); unlocked.set(record.id, unlockUntil(record)); paint(); close();
        appendJournal(storage, lockHistoryEntry('lock-opened', record));
        notify({message: COPY.unlocked(record.name), category: 'security'});
      };
      go.addEventListener('click', () => void submit());
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); void submit(); } });
      body.replaceChildren(...children, el(doc, 'p', {class: 'parity-note', text: pick(LOCK_COPY.disclosure, lang())}), el(doc, 'p', {class: 'parity-note', text: pick(LOCK_COPY.recovery, lang())}), status, el(doc, 'div', {class: 'parity-actions'}, [cancel, go]));
      input.focus?.();
    }
    function keypad(input) {
      const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
      if (shuffled) for (let i = digits.length - 1; i > 0; i--) { const j = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [digits[i], digits[j]] = [digits[j], digits[i]]; }
      const announce = el(doc, 'span', {class: 'parity-visually-hidden', 'aria-live': 'polite'});
      const press = digit => { if (String(input.value || '').length < 12) input.value = String(input.value || '') + digit; announce.textContent = pick(COPY.digits(String(input.value).length), lang()); };
      const keys = digits.map(digit => { const key = el(doc, 'md-outlined-button', {class: 'parity-key', text: digit}); key.addEventListener('click', () => press(digit)); return key; });
      const back = el(doc, 'md-text-button', {class: 'parity-key', text: '⌫', 'aria-label': pick(COPY.backspace, lang())});
      back.addEventListener('click', () => { input.value = String(input.value || '').slice(0, -1); announce.textContent = pick(COPY.digits(String(input.value).length), lang()); });
      const clear = el(doc, 'md-text-button', {class: 'parity-key', text: pick(COPY.clear, lang())});
      clear.addEventListener('click', () => { input.value = ''; announce.textContent = pick(COPY.digits(0), lang()); });
      const shuffle = el(doc, 'md-text-button', {text: pick(COPY.shuffle, lang())});
      shuffle.addEventListener('click', () => { shuffled = !shuffled; render(); });
      return el(doc, 'div', {class: 'parity-keypad', role: 'group', 'aria-label': pick(COPY.keypad, lang())}, [...keys, back, clear, shuffle, announce]);
    }
    render();
  }

  function relock(record) { unlocked.delete(record.id); paint(); }
  function remove(ids) {
    const removed = [], skipped = [];
    for (const id of ids) { const record = records.find(row => row.id === id); if (!record) continue; if (!open(record)) { skipped.push(record); continue; } removed.push(record); }
    records = records.filter(row => !removed.includes(row));
    save(); for (const record of removed) appendJournal(storage, lockHistoryEntry('lock-removed', record)); paint();
    return {removed, skipped};
  }

  /** The list of locks: searchable through its own mfe-search, individually removable, bulk removal of unlocked ones. */
  function mountList(host) {
    if (!host) return null;
    const search = el(doc, 'mfe-search', {label: pick(COPY.filter, lang())});
    const list = el(doc, 'div', {class: 'parity-list', role: 'list'});
    const status = el(doc, 'p', {role: 'status', 'aria-live': 'polite'});
    const bulk = el(doc, 'md-text-button', {text: pick(COPY.removeSelected, lang())});
    const selected = new Set();
    host.replaceChildren(el(doc, 'h3', {text: pick(COPY.listTitle, lang())}), search, list, bulk, status);
    async function render() {
      records = readLocks(storage);
      const rows = records.map(record => ({id: record.id, text: [record.name, pick(POLICY_NAMES[record.policy], 'bilingual')].join(' ')}));
      const shown = typeof search.filter === 'function' ? (await search.filter(rows)) || rows : rows;
      const ids = new Set(shown.map(row => row.id));
      list.replaceChildren(...(records.length ? records.filter(record => ids.has(record.id)).map(record => {
        const box = el(doc, 'md-checkbox', {checked: selected.has(record.id), 'aria-label': record.name});
        box.addEventListener('change', () => { if (box.checked) selected.add(record.id); else selected.delete(record.id); });
        const state = open(record) ? COPY.unlocked(record.name) : COPY.locked(record.name);
        const again = el(doc, 'md-text-button', {text: pick(COPY.lockAgain, lang()), disabled: !open(record)});
        again.addEventListener('click', () => { relock(record); void render(); });
        const del = el(doc, 'md-text-button', {text: pick(COPY.remove, lang()), title: open(record) ? '' : pick(COPY.removeLocked, lang())});
        del.addEventListener('click', () => { const result = remove([record.id]); status.textContent = pick(result.removed.length ? COPY.removed : COPY.removeLocked, lang()); void render(); });
        return el(doc, 'article', {class: 'parity-row', role: 'listitem'}, [box, el(doc, 'div', {}, [el(doc, 'strong', {text: record.name}), el(doc, 'p', {text: pick(POLICY_NAMES[record.policy], lang()) + ' · ' + pick(state, lang())})]), again, del]);
      }) : [el(doc, 'p', {text: pick(COPY.listEmpty, lang())})]));
    }
    search.addEventListener('search-change', () => void render());
    bulk.addEventListener('click', () => { const result = remove([...selected]); selected.clear(); status.textContent = pick(COPY.removed, lang()) + ' ' + (result.skipped.length ? pick(COPY.skipped(result.skipped.length), lang()) : ''); void render(); });
    void render();
    return {render};
  }

  paint();
  if (typeof doc.defaultView?.MutationObserver === 'function') new doc.defaultView.MutationObserver(() => { if (records.length) paint(); }).observe(doc.body, {childList: true, subtree: true});
  return {isLocked, openWizard, openUnlock, mountList, records: () => readLocks(storage), paint};
}
