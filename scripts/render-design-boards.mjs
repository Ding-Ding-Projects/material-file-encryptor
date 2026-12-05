// Renders design canvas boards to PNG frames so the app can be compared against them.
//
// Usage: node scripts/render-design-boards.mjs --runtime <path to the canvas runtime script>
//          [--design design/material-polish-2026-12] [--out <folder>] [--only Main,Unlock] [--light]
//
// The boards load `./support.js`, the design canvas runtime. That runtime is not part of this repository and is never
// committed: pass the copy you downloaded from the design project with --runtime. The boards are served from loopback
// together with that runtime, each board is rendered once per value of its `stage` enum (or once when it has none), with
// the shared Tweaks at their defaults (dark on, motion on, comfortable density). --light adds a light-theme pass.
// Motion is captured after it settles; the board size comes from canvas.json.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright';

const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : fallback; };
const runtime = option('--runtime');
if (!runtime) throw new Error('Pass --runtime with the path to the design canvas runtime script.');
const design = path.resolve(option('--design', 'design/material-polish-2026-12'));
const project = path.join(design, 'project');
const out = path.resolve(option('--out', path.join(design, 'frames')));
const only = option('--only', '')?.split(',').filter(Boolean);
const themes = args.includes('--light') ? [true, false] : [true];
// Menu boards are also compared on the menu itself: the frame is cropped to every open element with role="menu"
// (the menu and any submenu it shows), so the app can be captured at its own window size and still compare.
export const MENU_BOARDS = new Set(['ContextFile', 'ContextWorkspace', 'ContextTab', 'TrayMenu']);
// Boards that show several menus are cropped once per menu instead: <Board>--menu-<name>--<theme>.png. Dropdowns shows
// all its menus at once, so each role="menu" element is cropped on its own and named from its aria-label. The Alt menu
// bar shows one menu at a time, so it is rendered once per value of its `open` enum.
export const PER_MENU_BOARDS = new Set(['Dropdowns', 'AltMenuBar']);
const slug = text => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const menuBoxes = page => page.evaluate(() => [...document.querySelectorAll('[role="menu"]')].map(node => {
  const box = node.getBoundingClientRect();
  return {label: node.getAttribute('aria-label') || '', x: Math.floor(box.left), y: Math.floor(box.top), width: Math.ceil(box.right) - Math.floor(box.left), height: Math.ceil(box.bottom) - Math.floor(box.top)};
}).filter(box => box.width && box.height));

const canvas = JSON.parse(await fs.readFile(path.join(project, 'canvas.json'), 'utf8'));
const runtimeBytes = await fs.readFile(runtime);

/** Reads the board's declared props from its data-props attribute. */
export function boardProps(source) {
  const match = source.match(/data-props='([^']*)'/);
  if (!match) return {};
  const decoded = match[1].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  return JSON.parse(decoded);
}

const server = http.createServer(async (request, response) => {
  const name = decodeURIComponent((request.url || '/').split(/[?#]/, 1)[0].slice(1));
  if (name === 'support.js') { response.setHeader('Content-Type', 'text/javascript'); response.end(runtimeBytes); return; }
  if (!/^[A-Za-z0-9_-]+\.dc\.html$/.test(name)) { response.writeHead(404).end(); return; }
  try { response.setHeader('Content-Type', 'text/html'); response.end(await fs.readFile(path.join(project, name))); }
  catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}/`;

await fs.mkdir(out, {recursive: true});
const browser = await chromium.launch();
const rows = [];
try {
  for (const [file, entry] of Object.entries(canvas.boards)) {
    const board = file.replace(/\.dc\.html$/, '');
    if (only?.length && !only.includes(board)) continue;
    const props = boardProps(await fs.readFile(path.join(project, file), 'utf8'));
    const stages = props.stage?.options ?? [null];
    for (const dark of themes) for (const stage of stages) {
      const page = await browser.newPage({viewport: {width: entry.w, height: entry.h}, deviceScaleFactor: 1});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin + file, {waitUntil: 'networkidle'});
      await page.waitForFunction(() => typeof window.__dcRootName === 'function' && window.__dcRootName());
      await page.evaluate(({dark, stage}) => {
        const next = {dark};
        if (stage) next.stage = stage;
        window.__dcSetProps(window.__dcRootName(), next);
      }, {dark, stage});
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2500);
      const name = `${board}${stage ? '--' + stage : ''}--${dark ? 'dark' : 'light'}.png`;
      await page.screenshot({path: path.join(out, name)});
      rows.push({board, stage, theme: dark ? 'dark' : 'light', file: name, width: entry.w, height: entry.h, page: entry.page, errors});
      if (MENU_BOARDS.has(board)) {
        const clip = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll('[role="menu"]')].map(node => node.getBoundingClientRect()).filter(box => box.width && box.height);
          if (!boxes.length) return null;
          const left = Math.floor(Math.min(...boxes.map(box => box.left))), top = Math.floor(Math.min(...boxes.map(box => box.top)));
          return {x: left, y: top, width: Math.ceil(Math.max(...boxes.map(box => box.right))) - left, height: Math.ceil(Math.max(...boxes.map(box => box.bottom))) - top};
        });
        if (clip) {
          const menuName = `${board}--menu--${dark ? 'dark' : 'light'}.png`;
          await page.screenshot({path: path.join(out, menuName), clip});
          rows.push({board, stage: 'menu', theme: dark ? 'dark' : 'light', file: menuName, width: clip.width, height: clip.height, page: entry.page, errors});
        }
      }
      if (PER_MENU_BOARDS.has(board)) {
        const shoot = async (name, box) => {
          const menuName = `${board}--menu-${name}--${dark ? 'dark' : 'light'}.png`;
          await page.screenshot({path: path.join(out, menuName), clip: {x: box.x, y: box.y, width: box.width, height: box.height}});
          rows.push({board, stage: 'menu-' + name, theme: dark ? 'dark' : 'light', file: menuName, width: box.width, height: box.height, page: entry.page, errors});
        };
        const opens = props.open?.options?.filter(value => value !== 'none');
        if (opens) for (const open of opens) {
          await page.evaluate(({dark, open}) => window.__dcSetProps(window.__dcRootName(), {dark, open}), {dark, open});
          await page.waitForTimeout(1500);
          for (const box of await menuBoxes(page)) await shoot(open, box);
        } else for (const box of await menuBoxes(page)) await shoot(slug(box.label), box);
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
await fs.writeFile(path.join(out, 'frames.json'), JSON.stringify({rendered: rows.length, rows}, null, 1) + '\n');
console.log(`Rendered ${rows.length} frames into ${out}; ${rows.filter(row => row.errors.length).length} with page errors.`);
