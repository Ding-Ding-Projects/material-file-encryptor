import {adoptPageSheet, PAGE_SHEET_BASE, iconTile} from '../status/page-sheet.js';
import {withIcon} from '../../icons.js';
import {FAQ_ITEMS, FAQ_TOPICS, FAQ_PAGE_LABELS, faqText, faqSearchText, faqArticleId} from '../../../shared/faq.js';

export const FAQ_LABEL = Object.freeze({en: 'Frequently asked questions', yue: '常見問題'});

const COPY = Object.freeze({
  title: ['Frequently asked questions', '常見問題'],
  lede: ['Search every answer or choose a topic to search it separately. Each topic remembers your search while this page is open.', '你可以搜尋全部答案，或者揀一個主題單獨搜尋。只要呢頁仲開住，每個主題都會記住你嘅搜尋。'],
  search: ['Search all topics', '搜尋全部主題'],
  paused: ['All topics paused. Edit or clear this search to resume.', '已暫停搜尋全部主題。修改或清除呢項搜尋就會繼續。'],
  clear: ['Clear', '清除'],
  all: ['All topics', '全部主題'],
  topics: ['Topics', '主題'],
  shown: ['{shown} of {total} questions', '{total} 條問題之中顯示 {shown} 條'],
  none: ['No matches. Try another search or clear this field.', '搵唔到符合嘅問題。請試吓其他字眼，或者清除搜尋。'],
  invalid: ['The expression could not be used.', '表達式用唔到。'],
  expand: ['Expand all', '全部展開'],
  collapse: ['Collapse all', '全部收埋'],
  open: ['Open {page}', '打開{page}'],
  guide: ['Read the guide', '睇說明'],
  guideUnavailable: ['That guide is not in this copy of the documentation.', '呢份說明文件入面冇呢篇說明。'],
});

const SHEET = PAGE_SHEET_BASE + `
.faq-page{max-inline-size:1040px;container-type:inline-size}
.faq-page :is(.faq-tools,.faq-list,.faq-card,.faq-body,.faq-field){min-inline-size:0;overflow-wrap:anywhere}
.faq-field{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:8px}
.faq-field>strong{grid-column:1/-1;font-size:14px}
.faq-field[hidden]{display:none}
.faq-chips md-filter-chip{max-inline-size:100%;--md-filter-chip-container-height:48px}
.faq-field md-text-button{--md-text-button-container-height:48px}
@container(max-width:540px){
 .faq-page .faq-card summary{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}
 .faq-page .faq-topic{grid-column:1/-1;justify-self:start;max-inline-size:100%}
 .faq-page .faq-field{grid-template-columns:minmax(0,1fr)}
 /* Reserve room for the regex button touch target. */
 .faq-field mfe-search{margin-inline-end:8px}
 .faq-field md-text-button{justify-self:end}
}
.faq-hero{background:var(--md-sys-color-surface-container-low)}
.faq-hero h2{font-size:32px;line-height:40px}
.faq-tools{display:grid;gap:12px;padding:16px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low)}
.faq-tools mfe-search{display:block;min-inline-size:0}
.faq-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between}
.faq-chips{display:flex;flex-wrap:wrap;gap:8px}
.m3-page .faq-count,.m3-page .faq-count[role=status]:not(:empty){margin:0;padding:0 4px;background:none;font-size:13px;color:var(--md-sys-color-on-surface-variant);font-variant-numeric:tabular-nums;animation:none}
.faq-list{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.faq-card{border-radius:var(--shape-corner-extra-large,28px);background:color-mix(in srgb,var(--md-sys-color-surface-container-low) 88%,transparent);border:1px solid color-mix(in srgb,var(--md-sys-color-outline-variant) 45%,transparent);box-shadow:0 1px 2px color-mix(in srgb,var(--md-sys-color-shadow,#000) 10%,transparent);transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized),border-radius var(--motion-medium,400ms) var(--motion-spring),box-shadow var(--motion-medium,400ms) var(--motion-emphasized);animation:m3-page-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both;animation-delay:calc(var(--faq-i,0) * 24ms)}
.faq-card[open]{border-radius:var(--shape-corner-large,20px);background:color-mix(in srgb,var(--md-sys-color-secondary-container) 38%,var(--md-sys-color-surface-container-low));box-shadow:0 6px 18px color-mix(in srgb,var(--md-sys-color-shadow,#000) 14%,transparent)}
.faq-card[hidden]{display:none}
.faq-card summary{display:flex;align-items:center;gap:14px;min-block-size:56px;padding:12px 18px;cursor:pointer;list-style:none;border-radius:inherit;font-size:16px;line-height:24px;font-weight:600;color:var(--md-sys-color-on-surface)}
.faq-card summary::-webkit-details-marker{display:none}
.faq-card>summary::after{content:none;display:none}
.faq-card summary:hover{background:color-mix(in srgb,var(--md-sys-color-on-surface) 6%,transparent)}
.faq-card summary:focus-visible{outline:3px solid var(--md-sys-color-primary);outline-offset:2px}
.faq-topic{flex:none;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;line-height:20px;background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container)}
.faq-question{flex:1;min-inline-size:0;overflow-wrap:anywhere}
.faq-chevron{flex:none;display:grid;place-items:center;inline-size:32px;block-size:32px;border-radius:50%;background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface-variant);transition:transform var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms)}
.faq-chevron svg{inline-size:20px;block-size:20px;fill:currentColor}
.faq-card[open] .faq-chevron{transform:rotate(180deg);background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary)}
.faq-body{display:grid;gap:14px;padding:0 18px 18px 18px}
.faq-body p{font-size:15px;line-height:24px;color:var(--md-sys-color-on-surface)}
.faq-body mark{background:color-mix(in srgb,var(--md-sys-color-tertiary) 30%,transparent);color:inherit;border-radius:4px}
.faq-empty{padding:24px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container);text-align:center}
@media(forced-colors:active){.faq-card,.faq-tools{border:1px solid CanvasText}}`;

/**
 * The in-app frequently asked questions page. Questions come from src/shared/faq.js, the same source the website and
 * README use, so the three never disagree. The page has its own search box with the shared regex builder, topic
 * chips, expandable question cards, and on each answer a button to the page it talks about and one to its guide.
 * Nothing is fetched: it works offline.
 */
export function mountFaq(host, {language = () => 'en', openPage = null, openArticle = null, notify = null, items = FAQ_ITEMS} = {}) {
  host.replaceChildren();
  adoptPageSheet(host, 'faq', SHEET);
  const lang = typeof language === 'function' ? language : () => language;
  const t = (key, values = {}) => { let out = faqText(COPY[key], lang()); for (const [k, v] of Object.entries(values)) out = out.replaceAll(`{${k}}`, String(v)); return out; };
  const el = (tag, cls, content) => { const node = document.createElement(tag); if (cls) node.className = cls; if (content !== undefined) node.textContent = content; return node; };
  let topic = '', generation = 0, disposed = false;

  const page = el('div', 'm3-page faq-page');
  const hero = el('section', 'm3-page-hero faq-hero');
  const copy = el('div', 'm3-page-copy'); const heading = el('h2'); const lede = el('p');
  copy.append(heading, lede); hero.append(iconTile('help'), copy);

  const tools = el('section', 'faq-tools');
  const fields = new Map();
  function field(id) {
    if (fields.has(id)) return fields.get(id);
    const panel = el('div', 'faq-field'), caption = el('strong');
    const search = document.createElement('mfe-search');
    search.setAttribute('scope', id ? 'faq-' + id : 'faq');
    const clear = el('md-text-button');
    clear.addEventListener('click', () => { search.clear(); search.input?.focus(); });
    search.addEventListener('search-change', () => { void select(id); });
    panel.append(caption, search, clear);
    const state = {panel, caption, search, clear};
    fields.set(id, state);
    if (id) chips.after(panel);
    return state;
  }
  function labelField(id, {caption, search, clear}) {
    const [en, yue] = FAQ_TOPICS[id] || [];
    const label = id ? faqText(['Search in ' + en, '搜尋「' + yue + '」'], lang()) : t('search');
    caption.textContent = !id && topic ? t('paused') : label;
    const changed = search.getAttribute('label') !== label;
    search.setAttribute('label', label);
    setLabel(clear, t('clear'));
    clear.setAttribute('aria-label', t('clear') + ' · ' + label);
    if (search.language !== lang() || changed) search.setLanguage?.(lang());
    // Keep the full scope in the visible caption and accessible name beside the short prompt.
    if (search.input) search.input.placeholder = faqText(['Search', '搜尋'], lang());
  }
  const toolbar = el('div', 'faq-toolbar');
  const chips = el('div', 'faq-chips'); chips.setAttribute('role', 'group');
  const actions = el('div', 'actions');
  const expand = withIcon(el('md-text-button'), 'expand'); expand.dataset.action = 'faq-expand-all';
  const collapse = withIcon(el('md-text-button'), 'collapse'); collapse.dataset.action = 'faq-collapse-all';
  actions.append(expand, collapse); toolbar.append(actions);
  const count = el('p', 'faq-count'); count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
  tools.append(field('').panel, chips, toolbar); toolbar.prepend(count);

  const list = el('div', 'faq-list');
  const empty = el('p', 'faq-empty'); empty.hidden = true;
  page.append(hero, tools, list, empty);
  host.append(page);

  const cards = items.map((entry, index) => {
    const card = el('details', 'faq-card'); card.id = `faq-${entry.id}`; card.dataset.faqId = entry.id; card.dataset.topic = entry.topic; card.style.setProperty('--faq-i', String(Math.min(index, 12)));
    const summary = el('summary'); const badge = el('span', 'faq-topic'); const question = el('span', 'faq-question');
    const chevron = iconTile('down', 'faq-chevron');
    summary.append(badge, question, chevron);
    const body = el('div', 'faq-body'); const answer = el('p'); const links = el('div', 'actions');
    let pageButton = null, guideButton = null;
    if (entry.page && typeof openPage === 'function') { pageButton = withIcon(el('md-filled-tonal-button'), 'open'); pageButton.dataset.faqPage = entry.page; pageButton.addEventListener('click', () => openPage(entry.page)); links.append(pageButton); }
    if (entry.article && typeof openArticle === 'function') {
      guideButton = withIcon(el('md-outlined-button'), 'book'); guideButton.dataset.faqArticle = faqArticleId(entry.article);
      guideButton.addEventListener('click', async () => { let shown = false; try { shown = await openArticle(faqArticleId(entry.article), lang()); } catch { shown = false; } if (!shown) notify?.({title: t('guide'), message: t('guideUnavailable'), level: 'warning'}); });
      links.append(guideButton);
    }
    body.append(answer); if (links.childElementCount) body.append(links);
    card.append(summary, body); list.append(card);
    return {entry, card, badge, question, answer, pageButton, guideButton};
  });

  const topicChips = [['', COPY.all], ...Object.entries(FAQ_TOPICS).filter(([id]) => items.some(entry => entry.topic === id))].map(([id, label]) => {
    const chip = el('md-filter-chip'); chip.dataset.topic = id; chip.addEventListener('click', () => { void select(id); });
    chips.append(chip); return {id, label, chip};
  });

  const rows = cards.map(({entry}) => ({id: entry.id, topic: entry.topic, text: faqSearchText(entry) + ' ' + FAQ_TOPICS[entry.topic].join(' ')}));

  function apply(matches, total, invalid = false) {
    let shown = 0;
    for (const {entry, card} of cards) {
      card.hidden = Boolean((topic && entry.topic !== topic) || (matches && !matches.has(entry.id)));
      if (!card.hidden) { shown++; if (matches) card.open = true; }
    }
    count.textContent = invalid ? t('invalid') : t('shown', {shown, total});
    empty.hidden = invalid || shown !== 0;
  }

  async function select(id) {
    topic = id;
    const mine = ++generation;
    const {search} = field(id);
    for (const [key, state] of fields) {
      state.panel.hidden = Boolean(key && key !== id);
      if (!state.panel.hidden) labelField(key, state);
    }
    for (const {id, chip} of topicChips) chip.selected = id === topic;
    const scoped = id ? rows.filter(row => row.topic === id) : rows;
    if (!search.query) { apply(null, scoped.length); return; }
    const result = await search.filter(scoped, {reportOutcome: true});
    if (disposed || mine !== generation || !result.rows) return;
    apply(new Set(result.rows.map(row => row.id)), scoped.length, result.outcome !== 'ready');
  }
  expand.addEventListener('click', () => { for (const {card} of cards) if (!card.hidden) card.open = true; });
  collapse.addEventListener('click', () => { for (const {card} of cards) card.open = false; });

  function render() {
    const language = lang();
    heading.textContent = t('title'); lede.textContent = t('lede');
    chips.setAttribute('aria-label', t('topics'));
    setLabel(expand, t('expand')); setLabel(collapse, t('collapse'));
    for (const {id, label, chip} of topicChips) { chip.label = faqText(label, language); chip.setAttribute('aria-label', chip.label); void id; }
    for (const {entry, badge, question, answer, pageButton, guideButton} of cards) {
      badge.textContent = faqText(FAQ_TOPICS[entry.topic] || ['', ''], language);
      question.textContent = faqText(entry.question, language);
      answer.textContent = faqText(entry.answer, language);
      if (pageButton) setLabel(pageButton, t('open', {page: faqText(FAQ_PAGE_LABELS[entry.page] || [entry.page, entry.page], language)}));
      if (guideButton) setLabel(guideButton, t('guide'));
    }
    empty.textContent = t('none');
    void select(topic);
  }
  function setLabel(button, label) {
    let span = button.querySelector(':scope > .faq-label');
    if (!span) { for (const node of [...button.childNodes]) if (node.nodeType === 3) node.remove(); span = el('span', 'faq-label'); button.append(span); }
    span.textContent = label; button.setAttribute('aria-label', label);
  }
  render();

  return {
    render, setLanguage: render,
    /** Opens one question by id, scrolls it into view and focuses it; false when it is not listed. */
    open(id) { const hit = cards.find(({entry}) => entry.id === id); if (!hit) return false; field('').search.clear(); hit.card.open = true; hit.card.scrollIntoView?.({block: 'center'}); hit.card.querySelector('summary')?.focus?.(); return true; },
    destroy() { disposed = true; generation++; host.replaceChildren(); },
  };
}
