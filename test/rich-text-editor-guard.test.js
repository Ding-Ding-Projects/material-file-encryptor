import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

// Rich text editing must use a self-hosted TinyMCE build. Today no box in the app formats
// text, so this guard fails as soon as a hand-rolled contenteditable editor or another
// rich-text library appears, which is the moment TinyMCE has to be added instead.
const root = new URL('..', import.meta.url).pathname;
const OTHER_LIBRARIES = ['quill', 'ckeditor', '@ckeditor', 'prosemirror', '@tiptap', 'slate', 'draft-js', 'lexical', 'trix', 'medium-editor', 'summernote', 'froala-editor', 'jodit'];

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name === 'vendor' || name === 'node_modules') continue;
    if (statSync(full).isDirectory()) files(full, out);
    else if (/\.(m?js|cjs|html)$/.test(name)) out.push(full);
  }
  return out;
}

test('no hand-rolled contenteditable editor in the app or the extension', () => {
  const offenders = [];
  for (const dir of ['src', 'browser-extension']) for (const file of files(path.join(root, dir))) {
    const text = readFileSync(file, 'utf8');
    // Reading the attribute (to skip key handling inside editable regions) is fine; making one is not.
    const makesEditable = /\.contentEditable\s*=(?!=)/.test(text) || /setAttribute\(\s*['"]contenteditable['"]/i.test(text) || /<[a-z][^>]*\scontenteditable(\s|=|>)/i.test(text);
    if (makesEditable) offenders.push(path.relative(root, file));
  }
  assert.deepEqual(offenders, []);
});

test('no rich-text library other than TinyMCE is a dependency', () => {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  assert.deepEqual(deps.filter(name => OTHER_LIBRARIES.some(lib => name === lib || name.startsWith(lib + '/'))), []);
});

test('no page loads TinyMCE from Tiny Cloud', () => {
  for (const dir of ['src', 'browser-extension']) for (const file of files(path.join(root, dir))) assert.doesNotMatch(readFileSync(file, 'utf8'), /cdn\.tiny\.cloud|tinymce\.cloud/, path.relative(root, file));
});
