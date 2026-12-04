#!/usr/bin/env node
// Source-side font proof. For every staged font output (font-assets/<identity>/<target>/), checks that:
//   1. every file the manifest names is present with the manifest's byte size and SHA-256,
//   2. each variable font's own fvar table has exactly the axes, ranges and defaults the manifest records, and
//   3. every @font-face range in the staged fonts.css (font-weight, font-stretch) stays inside the binary's axes.
// It writes a record with the result. It does not prove rendering: the built application must still confirm each
// family with document.fonts.check and the computed fontFamily at every weight the design uses, and the record says so.
//
// Usage: node scripts/check-font-proof.mjs [--record docs/evidence/<name>.json]
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Reads the fvar axes of a TrueType or OpenType font. Returns [] when the font has no fvar table. */
export function readFvarAxes(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables = view.getUint16(4);
  for (let index = 0; index < tables; index++) {
    const record = 12 + index * 16;
    if (String.fromCharCode(...bytes.subarray(record, record + 4)) !== 'fvar') continue;
    const offset = view.getUint32(record + 8);
    const axesOffset = view.getUint16(offset + 4), axisCount = view.getUint16(offset + 8), axisSize = view.getUint16(offset + 10);
    const fixed = at => view.getInt32(at) / 65536;
    return Array.from({ length: axisCount }, (_, axis) => {
      const at = offset + axesOffset + axis * axisSize;
      return { tag: String.fromCharCode(...bytes.subarray(at, at + 4)), min: fixed(at + 4), default: fixed(at + 8), max: fixed(at + 12) };
    });
  }
  return [];
}

/** Parses the @font-face rules of a staged stylesheet: family, file, weight range and stretch range. */
export function parseFontFaces(css) {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
    const value = name => new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(body)?.[1].trim();
    const range = text => (text || '').replace(/%/g, '').split(/\s+/).filter(Boolean).map(Number);
    return { family: value('font-family')?.replace(/^"|"$/g, ''), file: /url\("\.\/assets\/([^"]+)"\)/.exec(body)?.[1], weight: range(value('font-weight')), stretch: range(value('font-stretch')) };
  });
}

const near = (a, b) => Math.abs(a - b) < 0.01;

/** Checks one staged target directory against the manifest. Returns a list of problems. */
export function checkTarget(directory, manifest, read = file => readFileSync(file)) {
  const problems = [];
  const byName = new Map(manifest.assets.map(asset => [asset.name, asset]));
  for (const asset of manifest.assets) {
    const file = path.join(directory, 'assets', asset.name);
    let bytes; try { bytes = read(file); } catch { problems.push(`${asset.name}: missing.`); continue; }
    if (bytes.length !== asset.bytes) problems.push(`${asset.name}: ${bytes.length} bytes, manifest says ${asset.bytes}.`);
    if (createHash('sha256').update(bytes).digest('hex') !== asset.sha256) problems.push(`${asset.name}: SHA-256 differs from the manifest.`);
    if (!asset.face) continue;
    const axes = readFvarAxes(bytes);
    const expected = asset.face.axes || [];
    if (axes.length !== expected.length) problems.push(`${asset.name}: fvar has ${axes.length} axes, manifest records ${expected.length}.`);
    for (const axis of expected) {
      const actual = axes.find(item => item.tag === axis.tag);
      if (!actual) problems.push(`${asset.name}: fvar lacks the ${axis.tag} axis.`);
      else if (!near(actual.min, axis.min) || !near(actual.max, axis.max) || !near(actual.default, axis.default)) problems.push(`${asset.name}: ${axis.tag} axis is ${actual.min}..${actual.max} (default ${actual.default}) in the binary.`);
    }
  }
  let css = null; try { css = read(path.join(directory, 'fonts.css')).toString('utf8'); } catch { problems.push('fonts.css: missing.'); }
  if (css) for (const face of parseFontFaces(css)) {
    const asset = byName.get(face.file);
    if (!asset?.face) { problems.push(`${face.family}: declares ${face.file}, which the manifest does not list as a font.`); continue; }
    let fontBytes; try { fontBytes = read(path.join(directory, 'assets', face.file)); } catch { continue; }
    const axes = readFvarAxes(fontBytes);
    for (const [tag, values, scale] of [['wght', face.weight, 1], ['wdth', face.stretch, 1]]) {
      if (!values.length) continue;
      const axis = axes.find(item => item.tag === tag);
      const fixedValue = !axis && values.length === 1 && values[0] === (tag === 'wdth' ? 100 : 400);
      if (!axis && !fixedValue) { problems.push(`${face.family}: declares a ${tag} range the binary has no axis for.`); continue; }
      if (axis && values.some(value => value * scale < axis.min - 0.01 || value * scale > axis.max + 0.01)) problems.push(`${face.family}: ${tag} ${values.join(' ')} is outside the binary's ${axis.min}..${axis.max}.`);
    }
  }
  return problems;
}

export async function checkFontProof(base = root) {
  const { BUNDLED_FONT_MANIFEST } = await import(pathToFileURL(path.join(base, 'src/shared/fonts/manifest.js')).href);
  const outputs = existsSync(path.join(base, 'font-assets')) ? readdirSync(path.join(base, 'font-assets')) : [];
  const targets = [];
  for (const identity of outputs) for (const target of ['renderer', 'site']) {
    const directory = path.join(base, 'font-assets', identity, target);
    if (!existsSync(directory)) continue;
    targets.push({ identity, target, problems: checkTarget(directory, BUNDLED_FONT_MANIFEST) });
  }
  return {
    schemaVersion: 1,
    checkedAtUtc: new Date().toISOString(),
    command: 'node scripts/check-font-proof.mjs',
    manifest: 'src/shared/fonts/manifest.js',
    assets: BUNDLED_FONT_MANIFEST.assets.map(asset => ({ name: asset.name, bytes: asset.bytes, sha256: asset.sha256, axes: asset.face?.axes?.map(axis => axis.tag) ?? null })),
    targets,
    sourceVerdict: targets.length && targets.every(target => !target.problems.length) ? 'passed' : 'failed',
    builtApplicationVerdict: 'unverified',
    builtApplicationPending: 'Confirm "MFE Noto Sans Regular", "MFE Noto Sans Italic" and "MFE Noto Sans CJK HK" with document.fonts.check and the computed fontFamily in the packaged application and on the website at every weight the design uses (400, 500, 700 at least). The browser extension still has no Hong Kong Chinese face.',
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = await checkFontProof();
  const index = process.argv.indexOf('--record');
  if (index > 0 && process.argv[index + 1]) writeFileSync(process.argv[index + 1], JSON.stringify(result, null, 2) + '\n');
  for (const target of result.targets) console.log(`${target.identity.slice(0, 12)} ${target.target}: ${target.problems.length ? target.problems.join(' ') : 'passed'}`);
  console.log(`Source verdict: ${result.sourceVerdict}. Built application: ${result.builtApplicationVerdict}.`);
  if (result.sourceVerdict !== 'passed') process.exitCode = 1;
}
