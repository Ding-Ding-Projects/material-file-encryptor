// The design gallery: the redesign boards hosted on the website itself, one board per page, so visitors never leave
// the site to see them. Board sources live in docs/site/design-boards (one HTML fragment each, with a small header
// comment) and docs/site/design-boards/order.json. Each board is staged twice: as a standalone document under
// design/ that keeps its own styles away from the site's, and as a site page that frames it with the site header,
// the board's note and previous and next links.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pageShell, escapeHtml as esc} from './publication.mjs';

export const DESIGN_INDEX_FILE = 'design.html';
const BOARD_DIR = 'docs/site/design-boards';
const FIELDS = ['board', 'title', 'page', 'width', 'height', 'note'];

/** Reads one board fragment: its header comment and the markup after it. */
export function parseBoard(source) {
  const text = String(source).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const match = /^<!--([\s\S]*?)-->\n/.exec(text);
  if (!match) throw new Error('Design board is missing its header.');
  const meta = {};
  for (const line of match[1].trim().split('\n')) {
    const at = line.indexOf(':'); if (at < 0) continue;
    const key = line.slice(0, at).trim(), value = line.slice(at + 1).trim();
    if (FIELDS.includes(key)) meta[key] = value;
  }
  if (!/^[a-z0-9-]+$/.test(meta.board || '') || !meta.title) throw new Error('Design board header needs a board id and a title.');
  const width = Number(meta.width) || 1440, height = Number(meta.height) || 900;
  return {id: meta.board, title: meta.title, page: meta.page || meta.title, note: meta.note || '', width, height, markup: text.slice(match[0].length)};
}

/** A standalone board document: its own styles and fonts, no site stylesheet, no scripts, no outside links. */
export function boardDocument(board) {
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${board.width}"><title>${esc(board.title)} · Design board</title><link rel="stylesheet" href="../fonts/fonts.css"><style>html,body{margin:0;background:#05070F}a[href="#"]{pointer-events:none}</style><link rel="stylesheet" href="board.css"></head><body>\n${board.markup}</body></html>\n`;
}

/** Shared board stylesheet: disclosures open with a short reveal, and reduced motion stops every board animation. */
export const BOARD_CSS = 'details[open]>:not(summary){animation:board-reveal .2s ease-out}\n@keyframes board-reveal{from{opacity:0;transform:translateY(-4px)}}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}\n';

const pageFile = board => `design-${board.id}.html`;

/** The site page that frames one board. */
export function boardPage(board, index, boards) {
  const previous = boards[index - 1], next = boards[index + 1];
  const nav = `<nav class="design-board-nav" aria-label="Design boards"><a href="${DESIGN_INDEX_FILE}">All design boards</a><span>Board ${index + 1} of ${boards.length}</span>${previous ? `<a href="${pageFile(previous)}" rel="prev">Previous: ${esc(previous.title)}</a>` : ''}${next ? `<a href="${pageFile(next)}" rel="next">Next: ${esc(next.title)}</a>` : ''}</nav>`;
  return `<section class="section container design-board" aria-labelledby="design-board-title"><p class="eyebrow">Design board · ${esc(board.page)}</p><h1 id="design-board-title">${esc(board.title)}</h1>${board.note ? `<p class="lede">${esc(board.note)}</p>` : ''}${nav}<div class="design-frame-wrap"><iframe class="design-frame" src="design/${board.id}.html" title="${esc(board.title)} design board" width="${board.width}" height="${board.height}" loading="lazy"></iframe></div><p class="small"><a href="design/${board.id}.html">Open this board on its own page</a></p></section>`;
}

/** The gallery index: one card per board, in board order. */
export function galleryPage(boards) {
  const cards = boards.map((board, index) => `<li><a class="task-card lift design-card" href="${pageFile(board)}"><span class="task-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><h3>${esc(board.title)}</h3><p>${esc(board.note || board.page)}</p></a></li>`).join('');
  return `<section class="section container" aria-labelledby="design-heading"><p class="eyebrow">Design gallery</p><h1 id="design-heading">The redesign, board by board.</h1><p class="lede">Every screen of the new look, one design per page, hosted here on this website. These are the design boards themselves, not screenshots of the app.</p><ul class="task-grid design-grid">${cards}</ul></section>`;
}

export async function readBoards(root) {
  const order = JSON.parse(await fs.readFile(path.join(root, BOARD_DIR, 'order.json'), 'utf8'));
  if (!Array.isArray(order) || !order.length) throw new Error('Design board order is empty.');
  const boards = [];
  for (const id of order) {
    const board = parseBoard(await fs.readFile(path.join(root, BOARD_DIR, `${id}.html`), 'utf8'));
    if (board.id !== id) throw new Error(`Design board ${id} has the wrong header id.`);
    boards.push(board);
  }
  return boards;
}

export async function buildDesignGallery(root, output, home) {
  const boards = await readBoards(root);
  await fs.mkdir(path.join(output, 'design'), {recursive: true});
  await fs.writeFile(path.join(output, 'design', 'board.css'), BOARD_CSS);
  for (const [index, board] of boards.entries()) {
    await fs.writeFile(path.join(output, 'design', `${board.id}.html`), boardDocument(board));
    await fs.writeFile(path.join(output, pageFile(board)), pageShell(home, board.title, boardPage(board, index, boards), {bodyClass: 'page-hub'}));
  }
  await fs.writeFile(path.join(output, DESIGN_INDEX_FILE), pageShell(home, 'Design gallery', galleryPage(boards), {bodyClass: 'page-hub'}));
  return boards.map(board => board.id);
}
