import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {FAQ_ITEMS, FAQ_TOPICS, FAQ_PAGE_LABELS, faqArticleRoute, faqArticleId, faqMarkdown, faqText, FAQ_README_HEADING} from '../src/shared/faq.js';
import {homeFaqMarkup, injectHomeFaq, faqPage, FAQ_PAGE_FILE} from '../docs/site/faq-page.mjs';
import {withReadmeFaq} from '../scripts/refresh-faq.mjs';
import {route} from '../docs/site/publication.mjs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const app = read('src/renderer/app.js');
const decode = value => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>');

test('every question has an English and a Cantonese question and answer, a topic and a known page', () => {
  const ids = new Set();
  for (const entry of FAQ_ITEMS) {
    assert.ok(!ids.has(entry.id), `duplicate id ${entry.id}`); ids.add(entry.id);
    assert.match(entry.id, /^[a-z0-9-]+$/);
    for (const field of ['question', 'answer']) {
      assert.ok(entry[field].en.trim() && entry[field].yue.trim(), `${entry.id} ${field}`);
      assert.match(entry[field].yue, /[\u3400-\u9fff]/, `${entry.id} ${field} Cantonese`);
      assert.doesNotMatch(entry[field].en, /[<>]/, `${entry.id} ${field} must stay plain text`);
    }
    assert.ok(entry.question.en.endsWith('?'), entry.id);
    assert.ok(FAQ_TOPICS[entry.topic], `${entry.id} topic`);
    assert.ok(entry.page || entry.article, `${entry.id} needs a way to the place it talks about`);
    if (entry.page) assert.ok(FAQ_PAGE_LABELS[entry.page], `${entry.id} page label`);
  }
  assert.ok(FAQ_ITEMS.length >= 16);
});

test('the questions cover what people ask about the encrypted drive', () => {
  const all = FAQ_ITEMS.map(entry => `${entry.question.en} ${entry.answer.en}`).join('\n');
  for (const pattern of [/unlock a drive/i, /key file/i, /automatic unlock/i, /offline/i, /part size/i, /storage and cache/i, /cloud sync folder/i, /while the drive is locked/i, /lose my password/i, /older version/i, /Recycle Bin/i, /updates work/i, /unknown publisher/i])
    assert.match(all, pattern);
});

test('every app page an answer opens is a page the app mounts, and every guide is a bundled article', () => {
  const labels = /const canonicalViewLabels=\{([^;]+)\};/.exec(app)[1];
  const timing = read('src/renderer/performance-timing.js');
  const catalog = JSON.parse(read('docs/site/content-catalog.json')).articles;
  for (const entry of FAQ_ITEMS) {
    if (entry.page) {
      assert.ok(new RegExp(`(?:^|[,{])'?${entry.page}'?:'`).test(labels), `${entry.page} is a canonical tab`);
      assert.ok(timing.includes(`'${entry.page}'`), `${entry.page} is a measured view`);
    }
    if (entry.article) {
      assert.ok(existsSync(new URL(`../${entry.article}`, import.meta.url)), entry.article);
      assert.ok(catalog.includes(entry.article), `${entry.article} is published`);
      assert.equal(faqArticleRoute(entry.article), route(entry.article));
      assert.equal(faqArticleId(entry.article), entry.article.replace(/\.md$/, ''));
    }
  }
});

test('the README FAQ section is generated from the shared source and holds every question', () => {
  const readme = read('README.md');
  assert.equal(withReadmeFaq(readme), readme, 'README FAQ differs from src/shared/faq.js; run node scripts/refresh-faq.mjs');
  assert.ok(readme.replaceAll('\r\n', '\n').includes(`${FAQ_README_HEADING}\n\n${faqMarkdown()}\n\n## `));
  for (const entry of FAQ_ITEMS) {
    assert.ok(readme.includes(`<summary>${entry.question.en}</summary>`), entry.id);
    assert.ok(readme.includes(entry.answer.en), entry.id);
  }
  assert.match(readme, /\[Frequently asked questions\]\(#frequently-asked-questions\)/);
});

test('the website home FAQ list is generated from the shared source and links to the FAQ page', () => {
  const home = read('docs/site/index.html');
  assert.equal(injectHomeFaq(home), home, 'Home FAQ differs from src/shared/faq.js; run node scripts/refresh-faq.mjs');
  assert.ok(home.includes(homeFaqMarkup()));
  assert.match(home, /id="faq"/);
  const shown = FAQ_ITEMS.filter(entry => entry.home);
  assert.ok(shown.length >= 3);
  for (const entry of shown) assert.ok(decode(home).includes(entry.question.en), entry.id);
  assert.ok(home.includes(`href="${FAQ_PAGE_FILE}"`));
});

test('the website FAQ page holds every question and answer in both languages, with its guide link', () => {
  const page = decode(faqPage());
  for (const entry of FAQ_ITEMS) {
    for (const value of [entry.question.en, entry.question.yue, entry.answer.en, entry.answer.yue]) assert.ok(page.includes(value), entry.id);
    if (entry.article) assert.ok(page.includes(`href="${faqArticleRoute(entry.article)}"`), entry.id);
  }
  const scopes = [...page.matchAll(/data-site-search-faq="([^"]*)"/g)].map(match => match[1]);
  assert.deepEqual(scopes, ['', ...Object.keys(FAQ_TOPICS).filter(id => FAQ_ITEMS.some(item => item.topic === id))]);
  assert.equal((page.match(/data-faq-clear/g) || []).length, scopes.length);
  assert.match(page, /Search all topics/);
  for (const id of scopes.slice(1)) {
    const [en, yue] = FAQ_TOPICS[id];
    assert.ok(page.includes('Search in ' + en));
    assert.ok(page.includes('搜尋「' + yue + '」'));
  }
  assert.match(read('docs/site/extra-pages.mjs'), /FAQ_PAGE_FILE/);
  assert.match(read('scripts/build-site.mjs'), /injectHomeFaq\(/);
  assert.match(read('docs/site/modern/entry.js'), /mountFaqPage/);
});

test('the app FAQ page reads the shared source, has its own regex-capable search and opens pages and guides', () => {
  const source = read('src/renderer/features/faq/index.js');
  assert.match(source, /from '..\/..\/..\/shared\/faq\.js'/);
  assert.match(source, /createElement\('mfe-search'\)/);
  assert.match(source, /search\.filter\(/);
  assert.match(source, /openPage\(entry\.page\)/);
  assert.match(source, /openArticle\(faqArticleId\(entry\.article\)/);
  assert.match(app, /mountFeature\('faq','Frequently asked questions','常見問題',\(\)=>import\('\.\/features\/faq\/index\.js'\)/);
  assert.match(app, /openPage:openFaqPage,openArticle:openFaqArticle/);
  assert.match(read('src/renderer/performance-timing.js'), /'faq'/);
  assert.match(read('src/renderer/features/shell/navigation.js'), /help:\['help','onboarding','faq',/);
});

test('language selection picks English, Cantonese or both', () => {
  const pair = FAQ_ITEMS[0].question;
  assert.equal(faqText(pair, 'en'), pair.en);
  assert.equal(faqText(pair, 'yue'), pair.yue);
  assert.equal(faqText(pair, 'bilingual'), `${pair.en} · ${pair.yue}`);
  assert.equal(faqText(['a', 'b'], 'yue'), 'b');
});

test('compact search prompts keep the full topic label for assistive technology', () => {
  for (const file of ['src/renderer/features/faq/index.js', 'docs/site/modern/faq-page.js']) {
    const source = read(file);
    assert.match(source, /search\.setAttribute\('label', label\)/);
    assert.match(source, /search\.input\.placeholder = .*'Search', '搜尋'/);
  }
});
