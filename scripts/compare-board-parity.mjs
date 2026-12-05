// Compares design board frames with app captures of the same state and fails on any visible difference.
//
// Usage: node scripts/compare-board-parity.mjs [--boards design/material-polish-2026-12/frames]
//          [--app design/material-polish-2026-12/parity/app] [--out design/material-polish-2026-12/parity/report]
//          [--only Main,Unlock] [--tolerance 24]
//
// Every board frame needs an app capture with the same file name. A pixel counts as different when any channel differs by
// more than --tolerance (anti-aliasing noise only). A row passes only with zero differing pixels and identical sizes.
// For each row the report folder gets a diff image (differences in red over a dimmed board) and a side-by-side image,
// plus report.json with the differing-pixel count and the bounding boxes of the differing regions.
// Exits 1 when any row fails or any board frame has no capture.
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const design = 'design/material-polish-2026-12';
const boards = path.resolve(option('--boards', `${design}/frames`));
const app = path.resolve(option('--app', `${design}/parity/app`));
const out = path.resolve(option('--out', `${design}/parity/report`));
const only = option('--only', '')?.split(',').filter(Boolean);
const tolerance = Number(option('--tolerance', '24'));

let frames = (await fs.readdir(boards)).filter(name => name.endsWith('.png'))
  .filter(name => !only?.length || only.includes(name.split('--')[0]));
// A menu board is compared on its menu crop; the whole frame is left out when that crop exists.
const allFrames = new Set(frames);
const hasMenuCrop = name => { const [board, theme] = name.replace(/\.png$/, '').split('--'); return [...allFrames].some(other => other.startsWith(board + '--menu') && other.endsWith('--' + theme + '.png')); };
frames = frames.filter(name => !(/^[^-]+--(dark|light)\.png$/.test(name) && hasMenuCrop(name)));
await fs.mkdir(out, {recursive: true});

const browser = await chromium.launch();
const page = await browser.newPage();
const rows = [];
try {
  for (const name of frames) {
    const appFile = path.join(app, name);
    let appBytes;
    try { appBytes = await fs.readFile(appFile); } catch { rows.push({frame: name, status: 'missing-capture'}); continue; }
    const boardBytes = await fs.readFile(path.join(boards, name));
    const result = await page.evaluate(async ({board, shot, tolerance}) => {
      const load = async b64 => { const image = new Image(); image.src = 'data:image/png;base64,' + b64; await image.decode(); return image; };
      const [a, b] = await Promise.all([load(board), load(shot)]);
      const w = Math.max(a.width, b.width), h = Math.max(a.height, b.height);
      const read = image => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(image, 0, 0); return x.getImageData(0, 0, w, h).data; };
      const pa = read(a), pb = read(b);
      const diff = new OffscreenCanvas(w, h), dx = diff.getContext('2d');
      dx.globalAlpha = 0.25; dx.drawImage(a, 0, 0); dx.globalAlpha = 1;
      const marks = dx.getImageData(0, 0, w, h);
      const cell = 24, cols = Math.ceil(w / cell), hot = new Uint8Array(cols * Math.ceil(h / cell));
      let count = 0;
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.abs(pa[i] - pb[i]) > tolerance || Math.abs(pa[i + 1] - pb[i + 1]) > tolerance || Math.abs(pa[i + 2] - pb[i + 2]) > tolerance) {
          count++;
          marks.data[i] = 255; marks.data[i + 1] = 0; marks.data[i + 2] = 0; marks.data[i + 3] = 255;
          const p = i / 4, x = p % w, y = Math.floor(p / w);
          hot[Math.floor(y / cell) * cols + Math.floor(x / cell)] = 1;
        }
      }
      dx.putImageData(marks, 0, 0);
      // Merge differing cells into rectangular regions so the report names where the differences are.
      const regions = [], seen = new Uint8Array(hot.length);
      for (let i = 0; i < hot.length; i++) {
        if (!hot[i] || seen[i]) continue;
        let minX = i % cols, maxX = minX, minY = Math.floor(i / cols), maxY = minY;
        const stack = [i]; seen[i] = 1;
        while (stack.length) {
          const j = stack.pop(), x = j % cols, y = Math.floor(j / cols);
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
          for (const k of [j - 1, j + 1, j - cols, j + cols]) {
            if (k < 0 || k >= hot.length || seen[k] || !hot[k]) continue;
            if ((k === j - 1 && x === 0) || (k === j + 1 && x === cols - 1)) continue;
            seen[k] = 1; stack.push(k);
          }
        }
        regions.push({x: minX * cell, y: minY * cell, width: (maxX - minX + 1) * cell, height: (maxY - minY + 1) * cell});
      }
      const side = new OffscreenCanvas(w * 2 + 16, h), sx = side.getContext('2d');
      sx.fillStyle = '#ff00ff'; sx.fillRect(0, 0, side.width, h); sx.drawImage(a, 0, 0); sx.drawImage(b, w + 16, 0);
      const encode = async canvas => { const blob = await canvas.convertToBlob({type: 'image/png'}); const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
      return {width: w, height: h, sameSize: a.width === b.width && a.height === b.height, count, total: w * h, regions, diff: await encode(diff), side: await encode(side)};
    }, {board: boardBytes.toString('base64'), shot: appBytes.toString('base64'), tolerance});
    const stem = name.replace(/\.png$/, '');
    await fs.writeFile(path.join(out, `${stem}--diff.png`), Buffer.from(result.diff, 'base64'));
    await fs.writeFile(path.join(out, `${stem}--side.png`), Buffer.from(result.side, 'base64'));
    const status = result.sameSize && result.count === 0 ? 'match' : 'different';
    rows.push({frame: name, status, differingPixels: result.count, percent: Math.round(10000 * result.count / result.total) / 100, sameSize: result.sameSize, regions: result.regions.slice(0, 50), regionCount: result.regions.length});
  }
} finally { await browser.close(); }
const failing = rows.filter(row => row.status !== 'match');
await fs.writeFile(path.join(out, 'report.json'), JSON.stringify({tolerance, frames: rows.length, matching: rows.length - failing.length, rows}, null, 1) + '\n');
for (const row of rows) console.log(`${row.status.padEnd(15)} ${row.frame}${row.status === 'different' ? `  ${row.percent}% of pixels, ${row.regionCount} regions` : ''}`);
console.log(`${rows.length - failing.length} of ${rows.length} frames match.`);
process.exitCode = failing.length ? 1 : 0;
