import '../shared/surface/material.js';
import {symbol} from './material-symbols.js';
import {installShadowReducedMotion} from '../shared/surface/reduced-motion.js';
if(typeof document!=='undefined')installShadowReducedMotion(document);

// Filled Material Symbols, the same family as the main window.
const ICONS = { info: 'info', question: 'help', warning: 'error', error: 'cancel' };

/** Renders a main-process prompt with Material components and reports one choice. */
async function start() {
  const api = window.materialDialog;
  const view = await api.view();
  document.documentElement.dataset.theme = view.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.lang = view.language === 'yue' ? 'yue-Hant' : 'en';
  document.title = view.title || view.message;
  const title = document.getElementById('dialog-title');
  title.textContent = view.title;
  title.hidden = !view.title;
  document.body.dataset.type = view.type;
  document.getElementById('dialog-message').textContent = view.message;
  const detail = document.getElementById('dialog-detail');
  detail.textContent = view.detail;
  detail.hidden = !view.detail;
  const iconHost = document.getElementById('dialog-icon');
  if (ICONS[view.type]) {
    iconHost.append(symbol(ICONS[view.type], { filled: true, className: 'icon' }));
  } else iconHost.hidden = true;
  let answered = false;
  const answer = index => { if (answered) return; answered = true; api.respond(view.nonce, index); };
  const actions = document.getElementById('dialog-actions');
  const buttons = view.buttons.map((label, index) => {
    const tag = index === view.defaultId && index !== view.cancelId ? 'md-filled-button' : index === view.cancelId ? 'md-text-button' : 'md-outlined-button';
    const button = document.createElement(tag);
    button.textContent = label;
    button.type = 'button';
    button.addEventListener('click', () => answer(index));
    actions.append(button);
    return button;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); answer(view.cancelId); }
  });
  requestAnimationFrame(() => {
    buttons[view.defaultId]?.focus();
    api.resize(document.querySelector('.material-dialog').scrollHeight + 8);
  });
}

start().catch(() => document.body.classList.add('material-dialog-failed'));
