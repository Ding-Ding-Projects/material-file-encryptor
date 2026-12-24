import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium, _electron } from 'playwright';
import { PDFArray, PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { PHONE_PAGE, contentsGroups, destinationIndex, planDocuments, resolveArticleLink } from './documentation-pdf-plan.mjs';
import { buildDocumentation, escapeHtml } from '../docs/site/publication.mjs';
import { SITE_URL } from '../docs/site/social-metadata.mjs';
import { documentCategory } from '../src/features/documentation/catalog.mjs';

const root = path.resolve(import.meta.dirname, '..');
const source = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const output = path.resolve(process.argv[2] ?? path.join(root, 'out', 'documentation', 'MaterialFileEncryptor-Documentation.pdf'));
const stage = await fs.mkdtemp(path.join(os.tmpdir(), 'mfe-documentation-pdf-'));
const origin = 'https://documentation-print.invalid';
const pageWidth = PHONE_PAGE.widthPt;
const pageHeight = PHONE_PAGE.heightPt;
const printOptions = { printBackground: true, preferCSSPageSize: true, outline: true, tagged: true };
// Windows release builds print with Microsoft Edge. Elsewhere, or when DOCUMENTATION_PDF_BROWSER=electron, the
// project's own Electron prints the same page, so the PDF can be built and checked without another browser download.
const useElectron = process.env.DOCUMENTATION_PDF_BROWSER === 'electron' || (process.platform !== 'win32' && process.env.DOCUMENTATION_PDF_BROWSER !== 'chromium');
let browser;

async function openPrintPage() {
  if (!useElectron) {
    browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
    const page = await browser.newPage({ serviceWorkers: 'block' });
    return { page, print: () => page.pdf(printOptions) };
  }
  const { default: electronPath } = await import('electron');
  const main = path.join(stage, 'print-main.cjs');
  await fs.writeFile(main, "const { app, BrowserWindow } = require('electron');\napp.whenReady().then(() => new BrowserWindow({ show: false, width: 400, height: 711, webPreferences: { sandbox: true, contextIsolation: true } }).loadURL('about:blank'));\n");
  browser = await _electron.launch({ executablePath: electronPath, args: ['--no-sandbox', main] });
  const page = await browser.firstWindow();
  const print = async () => Buffer.from(await browser.evaluate(async ({ BrowserWindow }, options) => {
    const data = await BrowserWindow.getAllWindows()[0].webContents.printToPDF(options);
    return data.toString('base64');
  }, { printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true, generateDocumentOutline: true, pageSize: { width: PHONE_PAGE.widthIn, height: PHONE_PAGE.heightIn } }), 'base64');
  return { page, print };
}

try {
  const home = await fs.readFile(path.join(root, 'docs', 'site', 'index.html'), 'utf8');
  const articles = await buildDocumentation(root, stage, home);
  const stylesheet = await fs.readFile(new URL('./documentation-pdf.css', import.meta.url), 'utf8');
  const plan = planDocuments(articles, documentCategory);
  const pages = await Promise.all(plan.map(async entry => ({ ...entry, html: await fs.readFile(path.join(stage, entry.url), 'utf8') })));
  const groups = contentsGroups(plan);
  const cover = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Material File Encryptor documentation</title>
    <style>@page { size: ${pageWidth}pt ${pageHeight}pt; } ${stylesheet}</style></head>
    <body><header class="cover"><h1>Material File Encryptor</h1><p>Documentation and wiki</p>
    <p>${articles.length} articles and wiki pages · Source <code>${escapeHtml(source)}</code></p></header>
    <nav id="contents" aria-label="Table of contents"><h2>Contents</h2></nav><main></main></body></html>`;
  const { page, print } = await openPrintPage();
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
  const inventory = await page.evaluate(({ pages, groups }) => {
    const main = document.querySelector('main');
    const navigation = document.querySelector('nav');
    const anchorsByDocument = [];
    const linksByDocument = [];
    for (const article of pages) {
      const url = new URL(article.url, location.origin);
      const anchors = [];
      const parsed = new DOMParser().parseFromString(article.html, 'text/html');
      const body = parsed.querySelector('.documentation-article');
      if (!body) throw new Error(`Missing article content: ${article.url}`);
      const section = document.createElement('section');
      section.id = article.key;
      section.lang = parsed.documentElement.lang;
      const title = parsed.querySelector('.reading-title');
      const heading = document.createElement('h2');
      heading.textContent = article.title;
      if (title?.id) anchors.push([title.id, article.key]);
      section.append(heading);
      for (const node of body.querySelectorAll('[id]')) {
        const original = node.id;
        node.id = `${article.key}-section-${anchors.length}`;
        anchors.push([original, node.id]);
      }
      for (const node of body.querySelectorAll('details')) node.open = true;
      for (const image of body.querySelectorAll('img')) {
        image.src = new URL(image.getAttribute('src'), url).href;
        image.removeAttribute('loading');
      }
      linksByDocument.push([...body.querySelectorAll('a:not(.return, .heading-link)')].map(link => link.getAttribute('href') ?? ''));
      const back = document.createElement('a');
      back.className = 'return';
      back.href = '#contents';
      back.textContent = section.lang === 'zh-HK' ? '返回目錄' : 'Back to contents';
      section.append(...body.childNodes, back);
      main.append(section);
      anchorsByDocument.push(anchors);
    }
    for (const group of groups) {
      const label = document.createElement('h3');
      label.textContent = group.label;
      const list = document.createElement('ul');
      for (const entry of group.entries) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = entry.href;
        link.textContent = entry.title;
        item.append(link);
        list.append(item);
      }
      navigation.append(label, list);
    }
    return { documents: main.childElementCount, toc: navigation.querySelectorAll('a').length, anchorsByDocument, linksByDocument };
  }, { pages, groups });
  const destinations = destinationIndex(plan, origin);
  for (const [index, entry] of plan.entries()) {
    const { anchors } = destinations.get(new URL(entry.url, origin).pathname);
    for (const [original, id] of inventory.anchorsByDocument[index]) anchors.set(original, id);
  }
  inventory.articleLinks = 0;
  const rewrites = inventory.linksByDocument.map((links, index) => links.map(href => {
    const resolved = resolveArticleLink(href, new URL(plan[index].url, origin).href, destinations, SITE_URL);
    if (resolved?.internal) inventory.articleLinks++;
    return resolved?.href ?? null;
  }));
  await page.evaluate(rewrites => {
    const sections = document.querySelector('main').children;
    for (const [index, hrefs] of rewrites.entries()) {
      const links = sections[index].querySelectorAll('a:not(.return, .heading-link)');
      if (links.length !== hrefs.length) throw new Error('Article links changed while printing');
      hrefs.forEach((href, position) => { if (href !== null) links[position].href = href; });
    }
  }, rewrites);
  if (inventory.documents !== articles.length || inventory.toc !== articles.length) throw new Error('Incomplete PDF document inventory');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
  });
  if (assetErrors.length) throw new Error(`Missing print assets: ${[...new Set(assetErrors)].join(', ')}`);
  const pdf = await print();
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
