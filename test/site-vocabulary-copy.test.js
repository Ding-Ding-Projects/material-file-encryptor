import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseVocabulary} from '../docs/site/personal-vocabulary.js';
import {localized,messagePair} from '../docs/site/locales.js';

test('published format example loads through the canonical parser',()=>{
 const html=readFileSync(new URL('../docs/site/index.html',import.meta.url),'utf8');
 const example=html.match(/<pre><code>(\{[\s\S]*?\})<\/code><\/pre>/)[1];
 assert.deepEqual(parseVocabulary(example).replacements,[{from:'folder',to:'directory'}]);
 assert.match(example,/"schemaVersion": 1/);
 assert.match(html,/256 KiB/);assert.match(html,/1–160 Unicode code points/);assert.match(html,/1,000 Unicode code points/);assert.match(html,/Maximum JSON depth: 8/);
});

test('current documentation and translations remove obsolete size and persistence claims',()=>{
 for(const path of ['index.html','locales.js','README.md']){
  const text=readFileSync(new URL('../docs/site/'+path,import.meta.url),'utf8');
  assert.doesNotMatch(text,/128 KB|200 replacements|200 entries|1–120|up to 500|Nothing (?:was )?uploaded or saved/);
 }
 assert.notEqual(localized('Vocabulary JSON must be no larger than 256 KiB.','yue'),'Vocabulary JSON must be no larger than 256 KiB.');
});

test('preferences keep one local JSON picker, short translated field and readable reset',()=>{
 const read=name=>readFileSync(new URL('../docs/site/'+name,import.meta.url),'utf8');
 const html=read('index.html'),style=read('site.css'),script=read('site.js');
 assert.equal(html.match(/id="vocabulary-file"/g)?.length,1);
 assert.match(html,/<label [^>]*id="vocabulary-instruction" for="vocabulary-file">Choose a vocabulary JSON file<\/label>/);
 assert.match(html,/id="vocabulary-file" type="file" accept=".json,application\/json" aria-labelledby="vocabulary-instruction"/);
 assert.match(html,/<md-filled-tonal-button [^>]*id="vocabulary-reset"><span>Reset vocabulary<\/span><\/md-filled-tonal-button>/);
 assert.match(script,/vocabularyFile\.setAttribute\('label', localized\('File', activeLanguage\(\)\)\)/);
 assert.deepEqual(['en','yue','bilingual'].map(mode=>localized('File',mode)),['File','檔案','File / 檔案']);
 assert.equal(localized('Reset vocabulary','bilingual'),'Reset vocabulary / 重設用語');
 assert.match(style,/#vocabulary-file:not\(\[hidden\]\)[^{]*\{[^}]*repeat\(auto-fit, minmax\(min\(11rem, 100%\), 1fr\)\)/);
 assert.match(style,/#vocabulary-reset > span\s*\{[^}]*color: var\(--on-primary-container\)[^}]*overflow-wrap: anywhere/);
 assert.match(read('visitor-access.js'),/createElement\('h3'\),'Visitor local access'/);
});

test('invalid files allow retry and reset cancellation preserves the selected local file',async()=>{
 const script=readFileSync(new URL('../docs/site/site.js',import.meta.url),'utf8');
 const handlers=script.slice(script.indexOf("vocabularyFile.addEventListener('change'"),script.indexOf('const foundation = mountSiteFoundation'));
 let confirm=false,clears=0,syncs=0;
 const file={value:'test.json',files:[{size:2,text:async()=>'{}'}],sync(){syncs++;},addEventListener(name,fn){this[name]=fn;}};
 const reset={addEventListener(name,fn){this[name]=fn;}};
 const setup=new Function('vocabularyFile','document','parseVocabulary','confirmSiteDestructive','clearPrivateVocabulary',`
   let uploadVersion=0,privateWordingAvailable=false,pendingVocabularySource=null,vocabularyState;
   const activeLanguage=()=>'en',updateMessages=()=>{};
   ${handlers}
   return ()=>({pendingVocabularySource,vocabularyState});
 `);
 const state=setup(file,{querySelector:()=>reset},parseVocabulary,async()=>confirm,()=>clears++);
 await file.change();
 assert.equal(file.value,'');
 assert.equal(state().vocabularyState.kind,'error');
 file.value='test.json';
 file.files[0].text=async()=>JSON.stringify({schemaVersion:1,entries:{folder:'directory'}});
 await file.change();
 assert.equal(state().vocabularyState.kind,'pending');
 assert.equal(syncs,2);
 await reset.click();
 assert.equal(file.value,'test.json');
 assert.equal(clears,0);
 confirm=true;
 await reset.click();
 assert.equal(file.value,'');
 assert.equal(clears,1);
});
