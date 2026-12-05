// Compares every app icon with the glyph the design boards draw for it, at the sizes the app uses.
//
// Usage: node scripts/compare-icon-glyphs.mjs [--sizes 20,24] [--out design/material-polish-2026-12/parity/icons]
//          [--before <path to an older generated material-symbols.js>] [--tolerance 24]
//
// The boards draw icons with the Material Symbols Rounded variable font ('FILL' 0 or 1, 'wght' 400, 'GRAD' 0,
// 'opsz' 24) loaded from Google Fonts. The app draws the same names as SVG paths from src/renderer/material-symbols.js.
// This script renders both, outlined and filled, in the boards' dark colours at each size, and counts differing pixels
// with the same per-channel tolerance compare-board-parity.mjs uses. --before also measures an older generated module,
// so a change to the icon source can be shown as a before and after. The font is fetched only by this proof page; the
// app never loads a font from the network. Writes report.json and a contact sheet (board, app, difference) per size.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const sizes = option('--sizes', '20,24').split(',').map(Number);
const out = path.resolve(option('--out', 'design/material-polish-2026-12/parity/icons'));
const tolerance = Number(option('--tolerance', '24'));
const load = async file => { const module = await import(pathToFileURL(path.resolve(file)).href + '?' + Date.now()); return {names: module.SYMBOL_NAMES, outline: module.OUTLINE, filled: module.FILLED}; };
const current = await load('src/renderer/material-symbols.js');
const before = option('--before') ? await load(option('--before')) : null;

await fs.mkdir(out, {recursive: true});
const browser = await chromium.launch();
const page = await browser.newPage({deviceScaleFactor: 1});
// The font glyph is rasterised by the browser itself: each icon is a span positioned in a grid and screenshotted, and the
// app SVGs are drawn into the same grid on a second page. Both sheets are then compared cell by cell.
const names = Object.keys(current.names);
const columns = 16;
async function sheet(kind, size, fill, source) {
  const cell = size + 8;
  const rows = Math.ceil(names.length / columns);
  const html = names.map((name, index) => {
    const x = (index % columns) * cell + 4, y = Math.floor(index / columns) * cell + 4;
    const style = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;color:#e1e4dc`;
    if (kind === 'font') return `<span style="${style};font-family:'Material Symbols Rounded';font-size:${size}px;line-height:1;font-variation-settings:'FILL' ${fill ? 1 : 0},'wght' 400,'GRAD' 0,'opsz' 24;overflow:hidden;white-space:nowrap;-webkit-font-smoothing:antialiased">${source.names[name]}</span>`;
    const d = (fill ? source.filled : source.outline)[name] ?? '';
    return `<svg style="${style}" viewBox="0 -960 960 960"><path fill="currentColor" d="${d}"/></svg>`;
  }).join('');
  await page.setContent(`<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"><body style="margin:0;background:#111411;width:${columns * cell}px;height:${rows * cell}px;position:relative">${html}</body>`);
  await page.evaluate(async () => { await document.fonts.load("24px 'Material Symbols Rounded'"); await document.fonts.ready; });
  await page.waitForTimeout(300);
  return {buffer: await page.screenshot({clip: {x: 0, y: 0, width: columns * cell, height: rows * cell}}), cell, rows};
}

const report = {tolerance, sizes, icons: names.length, rows: []};
for (const size of sizes) for (const fill of [false, true]) {
  const board = await sheet('font', size, fill, current);
  const app = await sheet('svg', size, fill, current);
  const old = before ? await sheet('svg', size, fill, before) : null;
  const measured = await page.evaluate(async ({board, app, old, names, columns, cell, size, tolerance}) => {
    const decode = async b64 => { const image = new Image(); image.src = 'data:image/png;base64,' + b64; await image.decode(); return image; };
    const pixels = image => { const c = new OffscreenCanvas(image.width, image.height), x = c.getContext('2d'); x.drawImage(image, 0, 0); return x.getImageData(0, 0, image.width, image.height); };
    const [a, b, o] = await Promise.all([decode(board), decode(app), old ? decode(old) : null]);
    const pa = pixels(a), pb = pixels(b), po = o ? pixels(o) : null;
    const differs = (p, q, i) => Math.abs(p.data[i] - q.data[i]) > tolerance || Math.abs(p.data[i + 1] - q.data[i + 1]) > tolerance || Math.abs(p.data[i + 2] - q.data[i + 2]) > tolerance;
    const per = names.map((name, index) => {
      const x0 = (index % columns) * cell + 4, y0 = Math.floor(index / columns) * cell + 4;
      let now = 0, then = 0, inkBoard = 0, inkApp = 0, inkBefore = 0;
      for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) { const i = (y * pa.width + x) * 4; if (differs(pa, pb, i)) now++; if (po && differs(pa, po, i)) then++; inkBoard += pa.data[i + 1] - 20; inkApp += pb.data[i + 1] - 20; if (po) inkBefore += po.data[i + 1] - 20; }
      return {name, now, then: po ? then : null, inkBoard, inkApp, inkBefore};
    });
    // Contact sheet: board, app and a red difference map side by side.
    const w = a.width, h = a.height, side = new OffscreenCanvas(w * 3 + 32, h), sx = side.getContext('2d');
    sx.fillStyle = '#ff00ff'; sx.fillRect(0, 0, side.width, h); sx.drawImage(a, 0, 0); sx.drawImage(b, w + 16, 0);
    const diff = sx.getImageData(0, 0, w, h); for (let i = 0; i < diff.data.length; i += 4) { const hit = differs(pa, pb, i); diff.data[i] = hit ? 255 : pa.data[i] / 4; diff.data[i + 1] = hit ? 0 : pa.data[i + 1] / 4; diff.data[i + 2] = hit ? 0 : pa.data[i + 2] / 4; diff.data[i + 3] = 255; }
    sx.putImageData(diff, w * 2 + 32, 0);
    const blob = await side.convertToBlob({type: 'image/png'}); const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return {per, sheet: btoa(s)};
  }, {board: board.buffer.toString('base64'), app: app.buffer.toString('base64'), old: old ? old.buffer.toString('base64') : null, names, columns, cell: board.cell, size, tolerance});
  const area = size * size * names.length;
  const total = measured.per.reduce((sum, row) => sum + row.now, 0);
  const totalBefore = before ? measured.per.reduce((sum, row) => sum + row.then, 0) : null;
  const variant = `${size}px-${fill ? 'filled' : 'outlined'}`;
  await fs.writeFile(path.join(out, `icons-${variant}.png`), Buffer.from(measured.sheet, 'base64'));
  // Ink: how much of the glyph colour each side lays down, relative to the board. 100% means equally heavy strokes.
  const ink = key => Math.round(1000 * measured.per.reduce((sum, row) => sum + row[key], 0) / measured.per.reduce((sum, row) => sum + row.inkBoard, 0)) / 10;
  const worst = [...measured.per].sort((x, y) => y.now - x.now).slice(0, 5);
  report.rows.push({variant, percent: Math.round(10000 * total / area) / 100, percentBefore: before ? Math.round(10000 * totalBefore / area) / 100 : null,
    inkPercent: ink('inkApp'), inkPercentBefore: before ? ink('inkBefore') : null, identical: measured.per.filter(row => row.now === 0).length, worst});
}
await browser.close();
await fs.writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 1) + '\n');
for (const row of report.rows) console.log(`${row.variant.padEnd(16)} ${row.percent}% of icon pixels differ${row.percentBefore !== null ? ` (before: ${row.percentBefore}%)` : ''}; ink ${row.inkPercent}% of the board's${row.inkPercentBefore !== null ? ` (before: ${row.inkPercentBefore}%)` : ''}; ${row.identical} of ${names.length} icons identical; worst ${row.worst.map(w => w.name + ' ' + w.now).join(', ')}`);
