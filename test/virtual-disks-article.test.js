import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {COMPACT_MODES, FILE_SYSTEMS} from '../src/features/virtual-disks/limits.js';

const english = await fs.readFile('docs/features/batch-j/virtual-disks.md', 'utf8');
const cantonese = await fs.readFile('docs/features/batch-j/virtual-disks.zh-HK.md', 'utf8');
const service = await fs.readFile('src/features/virtual-disks/service.js', 'utf8');
const page = await fs.readFile('src/renderer/features/virtual-disks/index.js', 'utf8');
const headings = text => [...text.matchAll(/^## (.+)$/gm)].map(match => match[1]);

test('the website publishes the virtual disk manager article in English and Cantonese', async () => {
 const catalog = JSON.parse(await fs.readFile('docs/site/content-catalog.json', 'utf8'));
 for (const source of ['docs/features/batch-j/virtual-disks.md', 'docs/features/batch-j/virtual-disks.zh-HK.md']) assert.ok(catalog.articles.includes(source), source);
});

test('the article covers every operation the desktop page offers and the Windows requirement', () => {
 for (const heading of ['Windows requirement', 'Attached disks', 'Creating a disk', 'Attaching and detaching', 'Growing and shrinking', 'Compacting', 'Converting', 'Differencing chains, VHD Sets and Dev Drive', 'Quick pack', 'Safety']) assert.ok(headings(english).includes(heading), heading);
 assert.equal(headings(cantonese).length, headings(english).length);
 // The quoted refusal is the one the host returns off Windows.
 const refusal = 'The virtual disk manager needs Windows.';
 assert.ok(service.includes(refusal) && english.includes(refusal) && cantonese.includes(refusal));
 for (const mode of COMPACT_MODES) assert.ok(english.includes(`| ${mode} |`) && cantonese.includes(`| ${mode} |`), mode);
 for (const system of FILE_SYSTEMS) assert.ok(english.includes(system), system);
 // Every button the article names exists on the desktop page.
 for (const label of ['Choose a disk file…', 'Choose an ISO…', 'Mount the ISO', 'Attach read-only', 'Attach', 'Detach', 'Inspect', 'Resize', 'Extend the last partition into new space', 'Compact', 'Choose the converted file…', 'Convert', 'Create', 'Choose where to save…', 'Initialize, partition and format', 'Refresh with administrator rights', 'Test chain', 'Check requirements']) {
  assert.ok(page.includes(`'${label}'`), 'desktop label ' + label);
  assert.ok(english.includes(`**${label}**`), 'article label ' + label);
 }
 assert.ok(!/In progress:/.test(english), 'shipped operations are not listed as in progress');
});
