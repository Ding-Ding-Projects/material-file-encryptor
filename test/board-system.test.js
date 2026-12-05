import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildBoardSystem, SHARED_CLASSES, TOKEN_NAMES, SYSTEM_COLOR_MAP} from '../scripts/build-board-system.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, 'scripts/build-board-system.mjs');
const boards = path.join(root, 'design/material-polish-2026-12/project');
const output = path.join(root, 'src/renderer/board-system.css');
const run = (...args) => spawnSync(process.execPath, [script, '--quiet', ...args], {cwd: root, encoding: 'utf8'});

test('the committed board system is current with the boards', () => {
  const result = run('--check');
  assert.equal(result.status, 0, result.stderr);
});

test('a changed board token makes the check fail', () => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'board-system-'));
  try {
    for (const name of fs.readdirSync(boards)) if (name.endsWith('.dc.html')) fs.copyFileSync(path.join(boards, name), path.join(copy, name));
    const result = run('--check', '--boards', copy);
    assert.equal(result.status, 0, `an unchanged copy of the boards must pass: ${result.stderr}`);
    // Change the dark surface token on every board, so the majority definition moves.
    for (const name of fs.readdirSync(copy)) {
      const file = path.join(copy, name);
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace("bg:'#111411'", "bg:'#101010'"));
    }
    const changed = run('--check', '--boards', copy);
    assert.equal(changed.status, 1);
    assert.match(changed.stderr, /board-system\.css is stale/);
  } finally {
    fs.rmSync(copy, {recursive: true, force: true});
  }
});

test('the output carries every promised class, token and system mapping', () => {
  const css = fs.readFileSync(output, 'utf8');
  assert.match(css, /^\/\* GENERATED FILE\. DO NOT EDIT\. \*\//);
  assert.match(css, /design\/material-polish-2026-12\/project/);
  const result = buildBoardSystem({boardsDir: boards});
  for (const board of result.boards) assert.ok(css.includes(`${board.hash} ${board.name}.dc.html`), `hash for ${board.name}`);
  for (const name of SHARED_CLASSES) assert.match(css, new RegExp(`(^|[,\\s])\\.board-${name}[{.:,\\s\\[]`, 'm'), `class .board-${name}`);
  assert.match(css, /^:focus-visible\{outline:3px solid var\(--board-sec\);outline-offset:2px\}$/m);
  assert.match(css, /^:root\{\n  --board-accent:#[0-9a-f]{6};/m);
  assert.match(css, /^:root\[data-theme=dark\]\{/m);
  assert.match(css, /^:root\[data-local-accent\]\{--board-accent:var\(--local-ux-accent-light-primary\)\}$/m);
  for (const token of TOKEN_NAMES) assert.equal(css.match(new RegExp(`^  --board-${token}:`, 'gm'))?.length, 2, `light and dark --board-${token}`);
  assert.match(css, /--board-p:color-mix\(in oklab,var\(--board-accent\) 48%,#fff\)/, 'the accent formula stays live in CSS');
  for (const [role, token] of Object.entries(SYSTEM_COLOR_MAP)) assert.ok(css.includes(`--md-sys-color-${role}:var(--board-${token});`), role);
  for (const name of ['board-focus-ring', 'board-focus-offset', 'board-shape-card', 'board-shape-control', 'board-size-control', 'board-ease-standard', 'board-ease-decelerate', 'board-ease-spring']) assert.match(css, new RegExp(`--${name}:`));
  for (const frame of ['up', 'fade', 'pop', 'spin', 'sx']) assert.match(css, new RegExp(`@keyframes board-${frame}\\{`));
  assert.match(css, /\[data-motion=reduced\] :is\(\.board-msr/);
  assert.match(css, /\[data-motion=off\] :is\(\.board-msr/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{:is\(\.board-msr/);
  // No unprefixed board class or token escapes into the app.
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /var\(--(p|on|sc|secc|ol|ov|onv|sec)\)/);
});

test('the renderer loads the board system before every other stylesheet', () => {
  const html = fs.readFileSync(path.join(root, 'src/renderer/index.html'), 'utf8');
  const links = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(links[0], 'board-system.css');
  assert.equal(links.filter(href => href === 'board-system.css').length, 1);
});
