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
  const more = `<p class="faq-all"><a class="button button-outline button-small" href="${FAQ_PAGE_FILE}">${bi(`All ${items.length} questions`, `全部 ${items.length} 條問題`)}</a></p>`;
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
    return `<li class="faq-card" id="faq-${esc(entry.id)}" data-faq-id="${esc(entry.id)}" data-topic="${esc(entry.topic)}" data-text="${esc(faqSearchText(entry).toLowerCase())}" style="--i:${Math.min(index, 12)}"><details><summary><span class="faq-topic">${bi(topicEn, topicYue)}</span><span class="faq-question">${bi(entry.question.en, entry.question.yue)}</span><span class="faq-chevron" aria-hidden="true">+</span></summary><div class="faq-answer"><p>${bi(entry.answer.en, entry.answer.yue)}</p>${where || guide ? `<p class="faq-links">${where}${guide}</p>` : ''}</div></details></li>`;
  }).join('');
  return `<header class="hub-header"><h1 class="hub-title">${bi('Frequently asked questions', '常見問題')}</h1><p class="hub-lede">${bi('Short, true answers to what people ask most about the Windows app: unlocking, keys, folders, offline use, recovery and updates. The app has the same questions under Help, so the two always agree.', '大家最常問嘅 Windows 應用程式問題，簡短又真確嘅答案：解鎖、鎖匙、資料夾、離線使用、復原同更新。應用程式嘅說明入面有同樣嘅問題，兩邊永遠一致。')}</p></header><section class="site-search" data-site-search-faq aria-label="Search questions"><p class="site-search-title">${bi('Search questions', '搜尋問題')}</p><div data-search-host></div><p class="search-status" role="status" data-search-status></p></section><div class="filter-row" role="group" aria-label="Topics">${chips}</div><p class="small" id="faq-count" role="status" aria-live="polite"></p><ul class="faq-cards" id="faq-cards">${cards}</ul><p class="small faq-empty" id="faq-empty" hidden>${bi('No question matches. Clear the search or choose All topics.', '冇問題符合。清除搜尋或者揀「全部主題」。')}</p>`;
}
