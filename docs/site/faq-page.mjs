// Website frequently asked questions: the short home-page list and the dedicated faq.html page, both rendered at build
// time from src/shared/faq.js, the same source the desktop app and README use.
import {FAQ_ITEMS, FAQ_TOPICS, FAQ_PAGE_LABELS, faqArticleRoute, faqSearchText} from '../../src/shared/faq.js';
import {esc, bi} from './modern-pages.mjs';

export const FAQ_PAGE_FILE = 'faq.html';
const HOME_LIST = /<div class="faq-list">[\s\S]*?<\/div><\/section>/;

/** The home page's "Before you begin" list: the questions marked home, then a link to every question. */
export function homeFaqMarkup(items = FAQ_ITEMS) {
  const entries = items.filter(entry => entry.home).map(entry => {
    const guide = entry.article ? `<a class="faq-guide" href="${esc(faqArticleRoute(entry.article))}">${bi('Read the guide', '睇說明')}</a>` : '';
    return `<details data-faq-id="${esc(entry.id)}"><summary>${bi(entry.question.en, entry.question.yue)}<span aria-hidden="true">+</span></summary><p>${bi(entry.answer.en, entry.answer.yue)}${guide ? ' ' + guide : ''}</p></details>`;
  }).join('');
  const more = `<p class="faq-all"><a class="button button-outline button-small" href="${FAQ_PAGE_FILE}">${bi(`Frequently asked questions (${items.length})`, `常見問題（${items.length}）`)}</a></p>`;
  return `<div class="faq-list">${entries}${more}</div>`;
}

/** Replaces the home page FAQ list with the generated one. Throws when the section is missing, so an edit cannot drop it. */
export function injectHomeFaq(html, items = FAQ_ITEMS) {
  if (!/id="faq"/.test(html) || !HOME_LIST.test(html)) throw new Error('Home template is missing the FAQ section');
  return html.replace(HOME_LIST, () => `${homeFaqMarkup(items)}</section>`);
}

/** The body of faq.html: a search box with the regex builder, topic filters and one expandable card per question. */
export function faqPage(items = FAQ_ITEMS) {
  const topics = Object.entries(FAQ_TOPICS).filter(([id]) => items.some(entry => entry.topic === id));
  const chips = [`<button class="chip" type="button" data-faq-topic="" aria-pressed="true">${bi('All topics', '全部主題')}</button>`, ...topics.map(([id, [en, yue]]) => `<button class="chip" type="button" data-faq-topic="${esc(id)}" aria-pressed="false">${bi(en, yue)}</button>`)].join('');
  const cards = items.map((entry, index) => {
    const [topicEn, topicYue] = FAQ_TOPICS[entry.topic];
    const where = entry.page ? `<span class="chip faq-where">${bi(`In the app: ${FAQ_PAGE_LABELS[entry.page][0]}`, `喺應用程式：${FAQ_PAGE_LABELS[entry.page][1]}`)}</span>` : '';
    const guide = entry.article ? `<a class="btn" href="${esc(faqArticleRoute(entry.article))}">${bi('Read the guide', '睇說明')}</a>` : '';
    return `<li class="faq-card" id="faq-${esc(entry.id)}" data-faq-id="${esc(entry.id)}" data-topic="${esc(entry.topic)}" data-text="${esc([faqSearchText(entry), topicEn, topicYue].join(' '))}" style="--i:${Math.min(index, 12)}"><details><summary><span class="faq-topic">${bi(topicEn, topicYue)}</span><span class="faq-question">${bi(entry.question.en, entry.question.yue)}</span><span class="faq-chevron" aria-hidden="true">+</span></summary><div class="faq-answer"><p>${bi(entry.answer.en, entry.answer.yue)}</p>${where || guide ? `<p class="faq-links">${where}${guide}</p>` : ''}</div></details></li>`;
  }).join('');
  const panel = (id, en, yue) => `<section class="site-search faq-search" data-site-search-faq="${esc(id)}" aria-labelledby="faq-search-${esc(id)}" ${id ? 'hidden' : ''}>
    <p class="site-search-title" id="faq-search-${esc(id)}">${bi(en, yue)}</p>
    ${id ? '' : `<p id="faq-paused" hidden>${bi('All topics paused. Edit or clear this search to resume.', '已暫停搜尋全部主題。修改或清除呢項搜尋就會繼續。')}</p>`}
    <div class="faq-search-row"><div data-search-host></div><button type="button" data-faq-clear>${bi('Clear', '清除')}</button></div>
    <p class="search-status" role="status" data-search-status></p>
  </section>`;
  return `<header class="hub-header"><h1 class="hub-title">${bi('Frequently asked questions', '常見問題')}</h1>
    <p class="hub-lede">${bi('Search every answer or choose a topic to search it separately. Each topic remembers your search while this page is open.', '你可以搜尋全部答案，或者揀一個主題單獨搜尋。只要呢頁仲開住，每個主題都會記住你嘅搜尋。')}</p></header>
    ${panel('', 'Search all topics', '搜尋全部主題')}
    <div class="filter-row" id="faq-topics" role="group" aria-label="Topics">${chips}</div>
    ${topics.map(([id, [en, yue]]) => panel(id, 'Search in ' + en, '搜尋「' + yue + '」')).join('')}
    <p class="small" id="faq-count" role="status" aria-live="polite"></p>
    <ul class="faq-cards" id="faq-cards">${cards}</ul>
    <p class="small faq-empty" id="faq-empty" hidden>${bi('No matches. Try another search or clear this field.', '搵唔到符合嘅問題。請試吓其他字眼，或者清除搜尋。')}</p>`;
}
