import {mountRowSearch} from './search.js';
import {pick, currentLanguage} from './i18n.js';
import {setPressed} from './dom.js';

export async function mountFaqPage() {
 const list = document.getElementById('faq-cards');
 if (!list) return;
 const cards = [...list.children].map(node => ({id: node.dataset.faqId, topic: node.dataset.topic, node, text: node.dataset.text}));
 const count = document.getElementById('faq-count'), empty = document.getElementById('faq-empty');
 const topics = document.getElementById('faq-topics'), paused = document.getElementById('faq-paused');
 const panels = [...document.querySelectorAll('[data-site-search-faq]')];
 const controls = new Map();
 let topic = '', generation = 0;

 function display(id, ids, {query, outcome}) {
  if (id !== topic) return;
  let shown = 0, total = 0;
  for (const card of cards) {
   const inScope = !id || card.topic === id;
   if (inScope) total++;
   card.node.hidden = !inScope || !ids.has(card.id);
   if (!card.node.hidden) {
    shown++;
    if (query) card.node.querySelector('details').open = true;
   }
  }
  const valid = outcome === 'ready';
  count.textContent = valid ? pick(`${shown} of ${total} questions shown.`, `顯示 ${shown} / ${total} 條問題。`) : '';
  empty.hidden = !valid || shown !== 0;
 }

 function activate(id) {
  topic = id;
  paused.hidden = !id;
  for (const panel of panels) panel.hidden = Boolean(panel.dataset.siteSearchFaq && panel.dataset.siteSearchFaq !== id);
  for (const chip of topics.querySelectorAll('[data-faq-topic]')) setPressed(chip, chip.dataset.faqTopic === id);
 }

 function control(id) {
  if (controls.has(id)) return controls.get(id);
  const panel = panels.find(node => node.dataset.siteSearchFaq === id);
  const {en, yue} = panel.querySelector('.site-search-title [data-en]').dataset;
  const rows = cards.filter(card => !id || card.topic === id);
  const ready = mountRowSearch(panel, {
   label: pick(en, yue), id: id ? 'faq-' + id : 'faq', rows: () => rows,
   apply: (ids, result) => display(id, ids, result)
  }).then(({search, run}) => {
   search.setAttribute('scope', id ? 'faq-' + id : 'faq');
   const localize = () => {
    const label = pick(en, yue);
    search.setAttribute('label', label);
    search.setLanguage(currentLanguage());
    // Keep the full scope in the visible caption and accessible name beside the short prompt.
    search.input.placeholder = pick('Search', '搜尋');
    panel.querySelector('[data-faq-clear]').setAttribute('aria-label', pick('Clear', '清除') + ' · ' + label);
   };
   localize();
   // Switch before the row search listener computes its result, including a synchronous clear.
   search.addEventListener('search-change', () => { generation++; activate(id); }, {capture: true});
   return {search, run, localize};
  });
  controls.set(id, ready);
  return ready;
 }

 async function select(id) {
  const mine = ++generation;
  activate(id);
  const {run} = await control(id);
  if (mine === generation) await run();
 }

 topics.addEventListener('click', event => {
  const chip = event.target.closest('[data-faq-topic]');
  if (chip) void select(chip.dataset.faqTopic);
 });
 for (const panel of panels) panel.addEventListener('click', async event => {
  if (!event.target.closest('[data-faq-clear]')) return;
  const {search} = await control(panel.dataset.siteSearchFaq);
  search.clear();
  search.input?.focus();
 });
 function localize() {
  topics.setAttribute('aria-label', pick('Topics', '主題'));
  for (const ready of controls.values()) ready.then(({localize}) => localize());
  return select(topic);
 }
 window.addEventListener('site-language', localize);
 async function openLinkedAnswer() {
  const target = cards.find(card => '#' + card.node.id === location.hash);
  if (!target) return;
  const {search} = await control('');
  search.clear();
  const details = target.node.querySelector('details');
  details.open = true;
  details.scrollIntoView({block: 'center'});
  details.querySelector('summary').focus({preventScroll: true});
 }
 window.addEventListener('hashchange', openLinkedAnswer);
 await localize();
 await openLinkedAnswer();
}
