import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { PDFArray, PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { buildDocumentation, escapeHtml } from '../docs/site/publication.mjs';
import { SITE_URL } from '../docs/site/social-metadata.mjs';
import { documentCategory } from '../src/features/documentation/catalog.mjs';

const root = path.resolve(import.meta.dirname, '..');
const source = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const output = path.resolve(process.argv[2] ?? path.join(root, 'out', 'documentation', 'MaterialFileEncryptor-Documentation.pdf'));
const stage = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-documentation-pdf-'));
const origin = 'https://documentation-print.invalid';
const pageWidth = 300;
const pageHeight = 533;
const printOptions = { printBackground: true, preferCSSPageSize: true, outline: true, tagged: true };
let browser;

try {
  const home = await fs.readFile(path.join(root, 'docs', 'site', 'index.html'), 'utf8');
  const articles = await buildDocumentation(root, stage, home);
  const stylesheet = await fs.readFile(new URL('./documentation-pdf.css', import.meta.url), 'utf8');
  const pages = await Promise.all(articles.map(async article => ({
    url: article.url,
    title: article.title,
    category: article.moved ? 'moved articles' : documentCategory(article.source),
    html: await fs.readFile(path.join(stage, article.url), 'utf8'),
  })));
  const cover = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Material File Encryptor documentation</title>
    <style>@page { size: ${pageWidth}pt ${pageHeight}pt; } ${stylesheet}</style></head>
    <body><header class="cover"><h1>Material File Encryptor</h1><p>Documentation and wiki</p>
    <p>${articles.length} articles and wiki pages · Source <code>${escapeHtml(source)}</code></p></header>
    <nav id="contents" aria-label="Table of contents"><h2>Contents</h2></nav><main></main></body></html>`;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const assetErrors = [];
  await page.route('**/*', async request => {
    const url = new URL(request.request().url());
    if (url.origin !== origin) return request.abort();
    if (url.pathname === '/print.html') return request.fulfill({ contentType: 'text/html; charset=utf-8', body: cover });
    const asset = path.resolve(stage, '.' + decodeURIComponent(url.pathname));
    if (!asset.startsWith(stage + path.sep)) return request.abort();
    try {
      await fs.access(asset);
      await request.fulfill({ path: asset });
    } catch {
      assetErrors.push(url.pathname);
      await request.abort();
    }
  });
  await page.goto(`${origin}/print.html`);
  const inventory = await page.evaluate(({ pages, siteUrl }) => {
    const destinations = new Map(pages.map(({ url }, index) => [new URL(url, location.origin).pathname, { key: `document-${index}`, anchors: new Map() }]));
    const groups = new Map();
    const main = document.querySelector('main');
    const navigation = document.querySelector('nav');
    for (const article of pages) {
      const url = new URL(article.url, location.origin);
      const { key, anchors } = destinations.get(url.pathname);
      const parsed = new DOMParser().parseFromString(article.html, 'text/html');
      const body = parsed.querySelector('.documentation-article');
      if (!body) throw new Error(`Missing article content: ${article.url}`);
      const section = document.createElement('section');
      section.id = key;
      section.lang = parsed.documentElement.lang;
      const title = parsed.querySelector('.reading-title');
      const heading = document.createElement('h2');
      heading.textContent = article.title;
      if (title?.id) anchors.set(title.id, key);
      section.append(heading);
      for (const node of body.querySelectorAll('[id]')) {
        const original = node.id;
        node.id = `${key}-section-${anchors.size}`;
        anchors.set(original, node.id);
      }
      for (const node of body.querySelectorAll('details')) node.open = true;
      for (const image of body.querySelectorAll('img')) {
        image.src = new URL(image.getAttribute('src'), url).href;
        image.removeAttribute('loading');
      }
      const back = document.createElement('a');
      back.className = 'return';
      back.href = '#contents';
      back.textContent = section.lang === 'zh-HK' ? '返回目錄' : 'Back to contents';
      section.append(...body.childNodes, back);
      main.append(section);
      if (!groups.has(article.category)) {
        const label = document.createElement('h3');
        label.textContent = article.category === 'wiki' ? 'Wiki' : article.category.replaceAll('-', ' ');
        const list = document.createElement('ul');
        navigation.append(label, list);
        groups.set(article.category, list);
      }
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${key}`;
      link.textContent = article.title;
      item.append(link);
      groups.get(article.category).append(item);
    }
    let articleLinks = 0;
    for (const [index, article] of pages.entries()) {
      const base = new URL(article.url, location.origin);
      for (const link of main.children[index].querySelectorAll('a:not(.return, .heading-link)')) {
        const target = new URL(link.getAttribute('href'), base);
        if (target.origin !== location.origin) continue;
        const destination = destinations.get(target.pathname);
        const fragment = target.hash && decodeURIComponent(target.hash.slice(1));
        const anchor = fragment ? destination?.anchors.get(fragment) : destination?.key;
        if (anchor) {
          link.href = `#${anchor}`;
          articleLinks++;
        } else {
          link.href = new URL(target.pathname.slice(1) + target.hash, siteUrl).href;
        }
      }
    }
    return { documents: main.childElementCount, toc: navigation.querySelectorAll('a').length, articleLinks };
  }, { pages, siteUrl: SITE_URL });
  if (inventory.documents !== articles.length || inventory.toc !== articles.length) throw new Error('Incomplete PDF document inventory');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
  });
  if (assetErrors.length) throw new Error(`Missing print assets: ${[...new Set(assetErrors)].join(', ')}`);
  const pdf = await page.pdf(printOptions);
  const document = await PDFDocument.load(pdf);
  let internalLinks = 0;
  const namedTargets = new Set();
  for (const page of document.getPages()) {
    if (Math.abs(page.getWidth() - pageWidth) > 1 || Math.abs(page.getHeight() - pageHeight) > 1) throw new Error('Unexpected PDF page size');
    const annotations = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    for (const entry of annotations?.asArray() ?? []) {
      const annotation = document.context.lookup(entry, PDFDict);
      const destination = annotation.get(PDFName.of('Dest'));
      if (destination) internalLinks++;
      if (destination instanceof PDFName) namedTargets.add(destination.decodeText());
    }
  }
  if (internalLinks < 2 * articles.length + inventory.articleLinks) throw new Error(`Missing PDF internal links: ${internalLinks} for ${articles.length} documents and ${inventory.articleLinks} links between articles`);
  if (!namedTargets.has('contents') || articles.some((_, index) => !namedTargets.has(`document-${index}`))) throw new Error('Missing PDF table of contents destination');
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, pdf);
  console.log(`Built ${document.getPageCount()} phone-size pages, ${articles.length} articles and wiki pages, and ${internalLinks} internal links.`);
} finally {
  try { await browser?.close(); } finally { await fs.rm(stage, { recursive: true, force: true }); }
}
