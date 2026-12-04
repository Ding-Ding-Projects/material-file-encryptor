// Reconciles docs/site/content-catalog.json with the Markdown that actually exists.
//
// Feature articles live in docs/features/<category>/ and wiki pages in docs/site/wiki/. Whenever a feature adds an
// article the catalogue must list it, or the website omits the page and the publication check fails. This script
// keeps every listed non-feature entry (project pages such as README.md and DESIGN.md), replaces the docs/features
// entries with the files on disk, derives categories from the feature folders, and records the wiki file list with
// a SHA-256 per page. It does not invent wiki provenance: the source commit is left as it was.
//
// Usage: node scripts/refresh-content-catalog.mjs [--check]
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

async function markdownBelow(root, relative) {
  const out = [];
  async function walk(dir) {
    for (const entry of await fs.readdir(path.join(root, dir), { withFileTypes: true })) {
      const child = dir + '/' + entry.name;
      if (entry.isDirectory()) await walk(child);
      else if (entry.isFile() && entry.name.endsWith('.md')) out.push(child);
    }
  }
  await walk(relative);
  return out.sort();
}

/** Pure merge of the current catalogue with the files found on disk. */
export function reconcileContentCatalog(catalog, { featureFiles, wikiFiles, wikiHashes }) {
  if (!catalog || catalog.version !== 1 || !Array.isArray(catalog.articles)) throw new Error('Invalid content catalogue.');
  const keep = catalog.articles.filter(file => !file.startsWith('docs/features/'));
  const articles = [...keep, ...featureFiles].sort();
  const categories = [...new Set(featureFiles.map(file => file.split('/')).filter(parts => parts.length > 3).map(parts => parts[2]))].sort();
  const wiki = { ...catalog.wiki, files: [...wikiFiles].sort(), fileSha256: Object.fromEntries([...wikiFiles].sort().map(file => [file, wikiHashes[file]])) };
  return { ...catalog, articles, categories, wiki };
}

export async function refreshContentCatalog(root, { check = false } = {}) {
  const file = path.join(root, 'docs/site/content-catalog.json');
  const original = await fs.readFile(file, 'utf8');
  const featureFiles = await markdownBelow(root, 'docs/features');
  const wikiFiles = (await fs.readdir(path.join(root, 'docs/site/wiki'))).filter(name => name.endsWith('.md'));
  const wikiHashes = {};
  for (const name of wikiFiles) wikiHashes[name] = createHash('sha256').update(await fs.readFile(path.join(root, 'docs/site/wiki', name))).digest('hex');
  const result = reconcileContentCatalog(JSON.parse(original), { featureFiles, wikiFiles, wikiHashes });
  const text = JSON.stringify(result, null, 2) + '\n';
  const stale = original.replaceAll('\r\n', '\n') !== text;
  if (check && stale) throw new Error('Content catalogue is stale. Run node scripts/refresh-content-catalog.mjs.');
  if (!check && stale) await fs.writeFile(file, text);
  return { articles: result.articles.length, categories: result.categories.length, wiki: result.wiki.files.length, written: !check && stale };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  try { console.log(JSON.stringify(await refreshContentCatalog(root, { check: process.argv.includes('--check') }))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
