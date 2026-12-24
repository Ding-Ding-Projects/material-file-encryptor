import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parseBoard, boardDocument, boardPage, galleryPage, readBoards } from '../docs/site/design-gallery.mjs';

test('every design board in the order list is hosted as its own page with its header', async () => {
  const boards = await readBoards(process.cwd());
  assert.ok(boards.length >= 15);
  assert.equal(new Set(boards.map(board => board.id)).size, boards.length);
  for (const [index, board] of boards.entries()) {
    const page = boardPage(board, index, boards);
    assert.match(page, new RegExp(`src="design/${board.id}\\.html"`));
    assert.match(page, /All design boards/);
    if (index > 0) assert.match(page, /rel="prev"/); if (index < boards.length - 1) assert.match(page, /rel="next"/);
  }
  const index = galleryPage(boards);
  for (const board of boards) assert.ok(index.includes(`href="design-${board.id}.html"`));
});

test('design boards stay on this website: no scripts, no outside fonts and no links that leave the site', async () => {
  for (const board of await readBoards(process.cwd())) {
    const html = boardDocument(board);
    assert.doesNotMatch(html, /<script/i, board.id);
    assert.doesNotMatch(html, /claude\.ai|claude\.site|anthropic\.com|fonts\.googleapis|fonts\.gstatic/i, board.id);
    assert.doesNotMatch(html, /href="https?:/i, board.id);
    assert.match(html, /href="\.\.\/fonts\/fonts\.css"/);
  }
});

test('a board without a header is refused', () => {
  assert.throws(() => parseBoard('<div>no header</div>'), /header/);
  assert.throws(() => parseBoard('<!--\ntitle: x\n-->\n<div></div>'), /board id/);
  assert.equal(parseBoard('<!--\nboard: a-b\ntitle: A\nwidth: 1440\nheight: 900\n-->\n<div>x</div>').markup, '<div>x</div>');
});

test('the Explore menu links the design gallery', async () => {
  assert.match(await fs.readFile('docs/site/index.html', 'utf8'), /<a href="design\.html">Design gallery<\/a>/);
});

test('board headers parse after a Windows line-ending checkout', async () => {
  const {parseBoard} = await import('../docs/site/design-gallery.mjs');
  const board = parseBoard('\uFEFF<!--\r\nboard: sample\r\ntitle: Sample\r\nwidth: 800\r\nheight: 600\r\n-->\r\n<div>Hi</div>\r\n');
  assert.equal(board.id, 'sample');
  assert.equal(board.width, 800);
  assert.match(board.markup, /<div>Hi<\/div>/);
});
