// FAQ page behaviour: topic chips combined with a searchable, regex-capable query over every question and answer.
import {mountRowSearch} from './search.js';
import {pick} from './i18n.js';
import {setPressed} from './dom.js';
export async function mountFaqPage() {
 const list = document.getElementById('faq-cards');
 if (!list) return;
 const cards = [...list.children].map(node => ({id: node.dataset.faqId, node, text: node.dataset.text}));
 const count = document.getElementById('faq-count'), empty = document.getElementById('faq-empty');
 const chips = [...document.querySelectorAll('[data-faq-topic]')];
 let topic = '', matching = null;
 const apply = () => {
  let shown = 0;
  for (const card of cards) { const ok = (!topic || card.node.dataset.topic === topic) && (!matching || matching.has(card.id)); card.node.hidden = !ok; if (ok) shown++; }
  for (const chip of chips) setPressed(chip, chip.getAttribute('data-faq-topic') === topic);
  count.textContent = pick(`${shown} of ${cards.length} questions shown.`, `顯示 ${shown} / ${cards.length} 條問題。`);
  if (empty) empty.hidden = shown !== 0;
 };
 for (const chip of chips) chip.addEventListener('click', () => { topic = chip.getAttribute('data-faq-topic') || ''; apply(); });
 // A link to faq.html#faq-<id> opens that question.
 const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
 if (target?.classList.contains('faq-card')) target.querySelector('details').open = true;
 apply();
 await mountRowSearch(document.querySelector('[data-site-search-faq]'), {label: pick('Search questions', '搜尋問題'), id: 'faq', rows: () => cards.map(({id, text}) => ({id, text})), apply: (ids, {query}) => {
  matching = query ? ids : null; apply();
  if (query) for (const card of cards) if (!card.node.hidden) card.node.querySelector('details').open = true;
 }});
}
