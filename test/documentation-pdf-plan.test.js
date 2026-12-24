import test from 'node:test';
import assert from 'node:assert/strict';
import { PHONE_PAGE, categoryLabel, contentsGroups, destinationIndex, planDocuments, resolveArticleLink } from '../scripts/documentation-pdf-plan.mjs';
import { documentCategory } from '../src/features/documentation/catalog.mjs';

const origin = 'https://documentation-print.invalid';
const siteUrl = 'https://example.github.io/material-file-encryptor/';
const articles = [
  { url: 'articles/project/readme.html', title: 'Overview', source: 'README.md' },
  { url: 'articles/features/storage/drives.html', title: 'Drives', source: 'docs/features/storage/drives.md' },
  { url: 'articles/wiki/home.html', title: 'Wiki home', source: 'docs/site/wiki/Home.md' },
  { url: 'articles/features/storage/parts.html', title: 'Parts', source: 'docs/features/storage/parts.md' },
  { url: 'articles/old/page.html', title: 'Old page', source: 'docs/features/old.md', moved: true },
];

test('documents keep catalogue order and get stable keys', () => {
  const plan = planDocuments(articles, documentCategory);
  assert.deepEqual(plan.map(entry => entry.key), ['document-0', 'document-1', 'document-2', 'document-3', 'document-4']);
  assert.deepEqual(plan.map(entry => entry.title), articles.map(article => article.title));
  assert.deepEqual(plan.map(entry => entry.category), ['project', 'storage', 'wiki', 'storage', 'moved articles']);
});

test('table of contents groups by first appearance and links every document once', () => {
  const groups = contentsGroups(planDocuments(articles, documentCategory));
  assert.deepEqual(groups.map(group => group.label), ['project', 'storage', 'Wiki', 'moved articles']);
  assert.deepEqual(groups[1].entries, [{ href: '#document-1', title: 'Drives' }, { href: '#document-3', title: 'Parts' }]);
  assert.equal(groups.flatMap(group => group.entries).length, articles.length);
});

test('category labels read as words', () => {
  assert.equal(categoryLabel('wiki'), 'Wiki');
  assert.equal(categoryLabel('getting-started'), 'getting started');
});

test('links between articles become in-document links', () => {
  const plan = planDocuments(articles, documentCategory);
  const destinations = destinationIndex(plan, origin);
  destinations.get('/articles/features/storage/parts.html').anchors.set('part-size', 'document-3-section-2');
  const base = `${origin}/articles/features/storage/drives.html`;
  assert.deepEqual(resolveArticleLink('parts.html', base, destinations, siteUrl), { internal: true, href: '#document-3' });
  assert.deepEqual(resolveArticleLink('parts.html#part-size', base, destinations, siteUrl), { internal: true, href: '#document-3-section-2' });
  assert.deepEqual(resolveArticleLink('../../wiki/home.html', base, destinations, siteUrl), { internal: true, href: '#document-2' });
});

test('other website links point at the hosted website and outside links stay unchanged', () => {
  const destinations = destinationIndex(planDocuments(articles, documentCategory), origin);
  const base = `${origin}/articles/features/storage/drives.html`;
  assert.deepEqual(resolveArticleLink('../../../gallery.html#top', base, destinations, siteUrl), { internal: false, href: `${siteUrl}gallery.html#top` });
  assert.deepEqual(resolveArticleLink('parts.html#missing', base, destinations, siteUrl), { internal: false, href: `${siteUrl}articles/features/storage/parts.html#missing` });
  assert.equal(resolveArticleLink('https://github.com/', base, destinations, siteUrl), null);
  assert.equal(resolveArticleLink('http://[bad', base, destinations, siteUrl), null);
});

test('the page is phone sized', () => {
  assert.equal(Math.round(PHONE_PAGE.widthPt / 72 * 25.4), 106);
  assert.equal(Math.round(PHONE_PAGE.heightPt / 72 * 25.4), 188);
});
