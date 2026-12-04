#!/usr/bin/env node
// The packaged layout clipping matrix: which tuples must be captured, and whether a results receipt covers them.
//
// A tuple is one surface page in one theme, language, display scale and window size. The matrix is accepted only when
// a receipt from the packaged application (and the built website) names the exact source commit and artifact hash and
// records every tuple once with its verdict and the SHA-256 of its capture. A development-mode run never counts.
//
// Usage:
//   node scripts/layout-matrix.mjs --plan [--record <file>]      list the tuples and write the pending record
//   node scripts/layout-matrix.mjs --check <receipt.json>         fail unless the receipt covers every tuple
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THEMES = Object.freeze(['light', 'dark']);
export const LANGUAGES = Object.freeze(['en', 'yue', 'bilingual']);
export const SCALES = Object.freeze([100, 125, 150, 200]);
export const VIEWPORTS = Object.freeze([{ id: 'minimum', width: 360, height: 640 }, { id: 'wide', width: 1280, height: 800 }]);
/** Pages that are not views in the desktop markup but must be captured: the website's own routes. */
export const SITE_PAGES = Object.freeze(['index.html', 'library.html', 'wiki.html', 'gallery.html', 'workspace.html']);
export const VERDICTS = Object.freeze(['pass', 'clipped', 'overflow', 'unreadable']);

/** Desktop pages are the view sections in the renderer markup, so a new page joins the matrix by existing. */
export function desktopPages(markup) {
  return [...new Set([...markup.matchAll(/<section\b[^>]*\bid="(view-[a-z0-9-]+)"/g)].map(match => match[1]))].sort();
}

export function plan(pages) {
  const tuples = [];
  for (const [surface, list] of Object.entries(pages)) for (const page of list) for (const theme of THEMES) for (const language of LANGUAGES) for (const scale of SCALES) for (const viewport of VIEWPORTS)
    tuples.push(`${surface}|${page}|${theme}|${language}|${scale}|${viewport.id}`);
  return tuples;
}

/** Problems with a receipt against the planned tuples. An empty list means the matrix is covered. */
export function receiptProblems(receipt, tuples) {
  const problems = [];
  if (!receipt || typeof receipt !== 'object') return ['The receipt is not an object.'];
  if (!/^[0-9a-f]{40}$/.test(receipt.sourceCommit || '')) problems.push('The receipt names no exact source commit.');
  if (!/^[0-9a-f]{64}$/.test(receipt.artifactSha256 || '')) problems.push('The receipt names no built artifact hash.');
  if (receipt.mode !== 'packaged') problems.push('Only a packaged run counts; development-mode runs are excluded.');
  const rows = Array.isArray(receipt.results) ? receipt.results : [];
  const seen = new Map();
  for (const row of rows) {
    const key = [row?.surface, row?.page, row?.theme, row?.language, row?.scale, row?.viewport].join('|');
    seen.set(key, (seen.get(key) || 0) + 1);
    if (!VERDICTS.includes(row?.verdict)) problems.push(`${key}: unknown verdict.`);
    if (!/^[0-9a-f]{64}$/.test(row?.captureSha256 || '')) problems.push(`${key}: no capture hash.`);
  }
  const wanted = new Set(tuples);
  for (const key of tuples) if (seen.get(key) !== 1) problems.push(`${key}: ${seen.has(key) ? 'recorded more than once' : 'missing'}.`);
  for (const key of seen.keys()) if (!wanted.has(key)) problems.push(`${key}: not a planned tuple.`);
  return problems;
}

export function currentPlan(base = root) {
  const markup = readFileSync(path.join(base, 'src/renderer/index.html'), 'utf8');
  const pages = { desktop: desktopPages(markup), site: [...SITE_PAGES] };
  return { pages, tuples: plan(pages) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const { pages, tuples } = currentPlan();
  if (args.includes('--check')) {
    const file = args[args.indexOf('--check') + 1];
    const problems = receiptProblems(JSON.parse(readFileSync(file, 'utf8')), tuples);
    console.log(problems.length ? problems.slice(0, 50).join('\n') + (problems.length > 50 ? `\n... ${problems.length - 50} more` : '') : `Covered: ${tuples.length} tuples.`);
    if (problems.length) process.exitCode = 1;
  } else {
    const record = {
      schemaVersion: 1,
      plannedAtUtc: new Date().toISOString(),
      command: 'node scripts/layout-matrix.mjs --plan',
      dimensions: { themes: THEMES, languages: LANGUAGES, scales: SCALES, viewports: VIEWPORTS },
      pages,
      tupleCount: tuples.length,
      status: 'not-run',
      receipt: null,
      reason: 'A development-mode probe over 15 pages, 4 window sizes, English and bilingual exists (scripts/gui-acceptance-layout.mjs). No packaged run bound to a source commit and artifact hash has covered these tuples yet; it needs the Windows packaged application on a hidden desktop.',
    };
    const index = args.indexOf('--record');
    if (index >= 0) writeFileSync(args[index + 1], JSON.stringify(record, null, 2) + '\n');
    console.log(`${tuples.length} tuples over ${pages.desktop.length} desktop pages and ${pages.site.length} website pages.`);
  }
}
