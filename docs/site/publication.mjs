import {renderReadmeFlowchart} from './readme-flowchart.mjs';
import {publicProofs,stagePublicProofs} from './public-proofs.mjs';
import {resolvePublicImage,stagePublicImages} from './public-images.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {SITE_URL} from './social-metadata.mjs';
import {tasksWithArticles,enrichArticles,articlePage,provenanceFooter,categoryPage,libraryPage,wikiPage,buildSearchIndex,diagram,diagramKindFor,searchPanel,bi} from './modern-pages.mjs';
const repository='https://github.com/Ding-Ding-Projects/material-file-encryptor';
export const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const slug=value=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
export const route=source=>`articles/${source.replace(/\.md$/i,'').replaceAll('/','--')}.html`;
// With documentTitle the first heading becomes the page h1 and later levels never skip a step; otherwise headings shift down one level under a page-owned h1.
export function renderMarkdown(markdown,source,routeMap,prefix='../',images=new Map(),{documentTitle=false}={}) {
 const headings=new Map();let diagramOrdinal=0,previousLevel=0;
 const inline=text=>{
  const tokens=[];
  const save=html=>`\u0000${tokens.push(html)-1}\u0000`;
  let value=text.replace(/`([^`]+)`/g,(_,code)=>save(`<code>${escapeHtml(code)}</code>`));
  value=value.replace(/(!?)\[([^\]]+)\]\(([^\s)]+)\)/g,(_,image,label,url)=>{
   if(image){const asset=resolvePublicImage(source,url,images);return save(`<img src="${escapeHtml(prefix+asset.route)}" alt="${escapeHtml(label)}" width="${asset.width}" height="${asset.height}" loading="lazy" decoding="async">`);}
   if(/^[a-z][a-z0-9+.-]*:/i.test(url)&&! /^(https?:|mailto:)/i.test(url))throw new Error('Unsupported documentation URL');
   let target=url;
   if(!/^(?:https?:|mailto:|#)/i.test(url)) {
    const [file,anchor]=url.split('#');const resolved=path.posix.normalize(path.posix.join(path.posix.dirname(source),file));
    target=routeMap.has(resolved)?prefix+routeMap.get(resolved)+(anchor?'#'+anchor:''):`${repository}/blob/main/${resolved}`;
   }
   if(!/^(?:https?:|mailto:|#|\.\.\/articles\/|articles\/|\.\.\/docs\/evidence\/)/i.test(target)) throw new Error('Unsupported documentation URL');
   return save(`<a href="${escapeHtml(target)}">${escapeHtml(label)}</a>`);
  });
  value=escapeHtml(value).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>');
  return value.replace(/\u0000(\d+)\u0000/g,(_,i)=>tokens[Number(i)]);
 };
 const lines=markdown.replaceAll('\r\n','\n').split('\n');let output='',paragraph=[],list=null;
 const flush=()=>{if(paragraph.length){output+=`<p>${inline(paragraph.join(' '))}</p>`;paragraph=[];}if(list){output+=`</${list}>`;list=null;}};
 for(let i=0;i<lines.length;i++) {
  const line=lines[i];
  if(line.startsWith('```')){flush();const language=line.slice(3).trim(),code=[];while(++i<lines.length&&!lines[i].startsWith('```'))code.push(lines[i]);if(i===lines.length)throw new Error('Unclosed documentation fence');const body=code.join('\n');output+=source==='README.md'&&language==='mermaid'?renderReadmeFlowchart(body,diagramOrdinal++):`<pre><code>${escapeHtml(body)}</code></pre>`;continue;}
  // Collapsible groups: only these exact standalone lines become real elements; any other raw HTML stays escaped text.
  if(line.trim()==='<details>'){flush();output+='<details>';continue;}
  if(line.trim()==='</details>'){flush();output+='</details>';continue;}
  const summary=/^<summary>([^<>]+)<\/summary>$/.exec(line.trim());
  if(summary){flush();output+=`<summary>${escapeHtml(summary[1])}</summary>`;continue;}
  const heading=/^(#{1,6})\s+(.+)$/.exec(line);
  if(heading){flush();const base=slug(heading[2]),count=headings.get(base)||0;headings.set(base,count+1);const id=base+(count?'-'+count:'');const raw=heading[1].length;const level=documentTitle?(previousLevel?Math.min(previousLevel+1,Math.max(2,raw),6):1):Math.min(6,raw+1);previousLevel=level;output+=`<h${level} id="${id}">${inline(heading[2])}<a class="heading-link" href="#${id}" aria-label="Link to this section">#</a></h${level}>`;continue;}
  if(line.includes('|')&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1]||'')) {
   flush();const cells=row=>row.trim().replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim());
   output+='<div class="table-scroll" tabindex="0" role="region" aria-label="Documentation table"><table><thead><tr>'+cells(line).map(cell=>`<th>${inline(cell)}</th>`).join('')+'</tr></thead><tbody>';i++;
   while(i+1<lines.length&&lines[i+1].includes('|'))output+='<tr>'+cells(lines[++i]).map(cell=>`<td>${inline(cell)}</td>`).join('')+'</tr>';
   output+='</tbody></table></div>';continue;
  }
  const item=/^\s*(?:([-*+])|\d+\.)\s+(.+)$/.exec(line);
  if(item){if(paragraph.length)flush();const kind=item[1]?'ul':'ol';if(list!==kind){flush();output+=`<${kind}>`;list=kind;}output+=`<li>${inline(item[2])}</li>`;continue;}
  if(!line.trim()){flush();continue;}
  if(list)flush();paragraph.push(line.replace(/^>\s?/,''));
 }
 flush();return output;
}
export const modernHead=prefix=>['tokens','layout','components','motion'].map(name=>`<link rel="stylesheet" href="${prefix}css/${name}.css">`).join('')+`<link rel="stylesheet" href="${prefix}css/print.css" media="print">`;
export function pageShell(home,title,body,{depth=0,search=true,head='',lang='en',bodyClass='',searchPanelOnPage=true}={}) {
 if(!Number.isInteger(depth)||depth<0||depth>8)throw Error('Unsupported publication route depth');
 const prefix=depth?'../'.repeat(depth):'./';
 const header=home.match(/<header\b[^>]*class="[^"]*\bsite-header\b[^"]*"[^>]*>[\s\S]*?<\/header>/)?.[0];
 if(!header)throw Error('Publication template is missing its site header');
 const footer=home.match(/<footer class="container site-footer">[\s\S]*?<\/footer>/)[0];
 const dialog=home.match(/<dialog id="preferences-dialog"[\s\S]*?<\/dialog>/)[0];
 const navigation=(header+footer).replace(/href="#([^\"]+)"/g,(_,anchor)=>`href="${prefix}index.html#${anchor}"`);
 const linkedNavigation=navigation.replace(/href="(library|wiki|gallery|workspace|features|settings|faq|design|diagrams)\.html"/g,(_,name)=>`href="${prefix}${name}.html"`);
 const split=linkedNavigation.indexOf('<footer');
 const searchBox=`<div class="search-wrap publication-search" ${search?'':'hidden'}><label for="doc-search">Find in this page</label><div class="search-field"><input id="doc-search" type="search" maxlength="160" autocomplete="off"><button id="search-clear" type="button" aria-label="Clear documentation search" hidden><svg class="glyph-symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false" data-symbol="close"><path fill="currentColor" d="M480-438 270-228q-9 9-21 9t-21-9q-9-9-9-21t9-21l210-210-210-210q-9-9-9-21t9-21q9-9 21-9t21 9l210 210 210-210q9-9 21-9t21 9q9 9 9 21t-9 21L522-480l210 210q9 9 9 21t-9 21q-9 9-21 9t-21-9L480-438Z"/></svg></button></div><p id="search-status" class="small" role="status"></p></div>`;
 return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${escapeHtml(title)} · Material File Encryptor</title><meta name="description" content="Complete product documentation and source-bound capture records.">${head}<link rel="icon" href="${prefix}favicon.svg"><link rel="stylesheet" href="${prefix}fonts/fonts.css"><link rel="stylesheet" href="${prefix}site.css">${modernHead(prefix)}<script src="${prefix}motion-boot.js"></script><script type="module" src="${prefix}site.js"></script><script type="module" src="${prefix}modern/entry.js"></script></head><body class="${bodyClass}"><a class="skip-link" href="#main">Skip to content</a>${linkedNavigation.slice(0,split)}<main id="main" class="container publication"><nav class="publication-nav" aria-label="Documentation navigation"><a href="${prefix}index.html">${bi('Home','首頁')}</a><a href="${prefix}library.html">${bi('Documentation library','文件資料庫')}</a><a href="${prefix}features.html">${bi('Features','功能')}</a><a href="${prefix}diagrams.html">${bi('Examples','示範')}</a><a href="${prefix}wiki.html">${bi('Wiki','維基')}</a><a href="${prefix}gallery.html">${bi('Capture gallery','畫面紀錄集')}</a><a href="${prefix}settings.html">${bi('Settings','設定')}</a></nav>${searchPanelOnPage&&!/data-site-search-(all|rows|settings)/.test(body)?searchPanel(prefix==='./'?'':prefix):''}${searchBox}${body}<p id="no-results" class="no-results" hidden>No entries match this search.</p></main>${linkedNavigation.slice(split)}${dialog}</body></html>`;
}
async function markdownFiles(directory) {
 const result=[];for(const entry of await fs.readdir(directory,{withFileTypes:true})){
  const file=path.join(directory,entry.name);if(entry.isDirectory())result.push(...await markdownFiles(file));else if(entry.name.endsWith('.md'))result.push(file);
 }return result;
}
export async function buildDocumentation(root,output,home) {
 const catalog=JSON.parse(await fs.readFile(path.join(root,'docs/site/content-catalog.json'),'utf8'));
 if(catalog.version!==1||!Array.isArray(catalog.articles)||new Set(catalog.articles).size!==catalog.articles.length||catalog.articles.some(file=>typeof file!=='string'||file.split('/').some(part=>part==='..')||(!/^docs\/(?:features|design)\/[a-z0-9/.-]+\.md$/i.test(file)&&file!=='DESIGN.md'&&file!=='README.md')))throw new Error('Invalid documentation catalogue');
 if(!/^[a-f0-9]{40}$/.test(catalog.wiki.sourceCommit)||catalog.wiki.source!==repository+'/wiki'||catalog.wiki.files.some(file=>!/^[-_a-z0-9]+\.md$/i.test(file)))throw new Error('Invalid wiki provenance');
 const wikiHashes=catalog.wiki.fileSha256;if(!wikiHashes||typeof wikiHashes!=='object'||Array.isArray(wikiHashes)||JSON.stringify(Object.keys(wikiHashes).sort())!==JSON.stringify([...catalog.wiki.files].sort())||Object.values(wikiHashes).some(value=>typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value)))throw new Error('Invalid wiki content hash inventory');
 const designFiles=await markdownFiles(path.join(root,'docs/design')).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
 const actual=[...await markdownFiles(path.join(root,'docs/features')),...designFiles].map(file=>path.relative(root,file).replaceAll('\\','/')).sort();
 const expected=catalog.articles.filter(file=>/^docs\/(?:features|design)\//.test(file)).sort();
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error('Documentation inventory differs from declared articles');
 const wikiFiles=(await markdownFiles(path.join(root,'docs/site/wiki'))).map(file=>path.basename(file)).sort();
 if(JSON.stringify(wikiFiles)!==JSON.stringify([...catalog.wiki.files].sort()))throw new Error('Wiki snapshot inventory differs');
 for(const file of wikiFiles){const expected=wikiHashes[file],actual=digest(await fs.readFile(path.join(root,'docs/site/wiki',file)));if(actual!==expected)throw new Error('Wiki snapshot content hash differs: '+file);}
 if(catalog.articles.includes('README.md'))await stagePublicProofs(root,output);
 const images=catalog.articles.includes('README.md')?await stagePublicImages(root,output):new Map();
 const routes=new Map(catalog.articles.map(source=>[source,route(source)]));
 if(catalog.articles.includes('README.md'))for(const proof of publicProofs)routes.set(proof.source,proof.route);
 for(const file of wikiFiles)routes.set('docs/site/wiki/'+file,route('wiki/'+file));
 const articles=[];
 for(const [source,url]of routes){if(publicProofs.some(proof=>proof.source===source))continue;const markdown=await fs.readFile(path.join(root,source),'utf8');articles.push({source,url,markdown,title:/^#\s+(.+)$/m.exec(markdown)?.[1]||path.basename(source,'.md'),sha256:digest(markdown),category:source.startsWith('docs/features/')?source.split('/')[2]:'reference'});}
 const MOVED=/^(?:This article has moved to \[|本文已移至 \[)/;
 for(const article of articles){
  const intro=article.markdown.replace(/^#[^\n]*\n/,'').trim().split(/\r?\n\r?\n/)[0]||'';
  const target=MOVED.test(intro)?/\]\(([^)\s#]+)\)/.exec(intro)?.[1]:null;
  const destination=target&&routes.get(path.posix.normalize(path.posix.join(path.posix.dirname(article.source),target)));
  if(destination){article.moved=destination;article.category='moved';}
 }
 await fs.mkdir(path.join(output,'articles'),{recursive:true});await fs.mkdir(path.join(output,'categories'),{recursive:true});
 const links=(list,prefix='')=>`<ul class="article-links">${list.map(a=>`<li><a href="${prefix}${a.url}">${escapeHtml(a.title)}</a></li>`).join('')}</ul>`;
 enrichArticles(articles);
 for(const article of articles){
  if(article.moved)continue;
  const inCategory=articles.filter(a=>a!==article&&!a.moved&&a.task===article.task&&a.cantonese===article.cantonese);
  const sameCategory=inCategory.filter(a=>a.category===article.category);
  const pool=sameCategory.length?sameCategory:inCategory.length?inCategory:articles.filter(a=>a!==article&&!a.moved&&!a.cantonese).slice(0,3);
  const position=sameCategory.length?pool.findIndex(a=>a.source>article.source):-1;
  const nextInCategory=position>=0?pool[position]:pool[0];
  const wiki=article.source.startsWith('docs/site/wiki/');
  const provenance=provenanceFooter({sourceUrl:wiki?catalog.wiki.source+'/'+path.basename(article.source,'.md'):repository+'/blob/main/'+article.source,sourceLabel:wiki?'Wiki '+path.basename(article.source,'.md'):article.source,sha256:article.sha256});
  const kind=diagramKindFor(article.source);
  const body=articlePage({article,body:renderMarkdown(article.markdown,article.source,routes,'../',images,{documentTitle:true}),related:pool.slice(0,4),nextInCategory,provenance,diagram:kind&&!article.cantonese?diagram(kind):''});
  await fs.writeFile(path.join(output,article.url),pageShell(home,article.title,body,{depth:1,lang:article.cantonese?'zh-HK':'en',bodyClass:'page-reading'}));
 }
 for(const article of articles.filter(a=>a.moved)){
  const target=article.moved.replace(/^articles\//,'');
  const body=`<article class="guide documentation-article" id="article" data-search="${escapeHtml(article.title)}"><p class="eyebrow">Moved article</p>${renderMarkdown(article.markdown,article.source,routes,'../',images,{documentTitle:true})}<p>This page redirects to <a href="${target}">its new location</a>.</p><p><a href="../library.html">All documentation categories</a></p></article>`;
  const head=`<meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${SITE_URL}${article.moved}">`;
  await fs.writeFile(path.join(output,article.url),pageShell(home,article.title,body,{depth:1,head}));
 }
 for(const category of catalog.categories){const list=articles.filter(a=>a.category===category);if(!list.length)throw new Error('Empty documentation category');const name=category.split('-').map(part=>part[0].toUpperCase()+part.slice(1)).join(' ');await fs.writeFile(path.join(output,'categories',category+'.html'),pageShell(home,name+' documentation',categoryPage(category,list),{depth:1,bodyClass:'page-hub'}));}
 const moved=articles.filter(a=>a.moved);
 await fs.writeFile(path.join(output,'library.html'),pageShell(home,'Documentation library',libraryPage(tasksWithArticles(articles),{wikiCount:wikiFiles.length,categories:catalog.categories})+(moved.length?`<section class="guide hub-quiet" id="moved"><h2>Moved articles</h2><p>Older addresses that now redirect to the current article.</p>${links(moved)}</section>`:''),{bodyClass:'page-hub'}));
 const wiki=articles.filter(a=>a.source.startsWith('docs/site/wiki/'));
 const wikiSections=wiki.map(a=>{const sectionId='wiki-'+path.basename(a.source,'.md');return `<section class="guide documentation-article" id="${sectionId}"><h2>${escapeHtml(a.title)}</h2>${renderMarkdown(a.markdown,a.source,routes,'',images).replace(/id="([^"]+)"/g,(_,id)=>`id="${sectionId}-${id}"`).replace(/href="#([^"]+)"/g,(_,id)=>`href="#${sectionId}-${id}"`)}<a href="${a.url}">Open this wiki article</a></section>`;}).join('');
 await fs.writeFile(path.join(output,'wiki.html'),pageShell(home,'Wiki',wikiPage(wiki.map(a=>({name:path.basename(a.source,'.md'),title:a.title})),{sourceCommit:catalog.wiki.sourceCommit,sections:wikiSections}),{bodyClass:'page-hub'}));
 await fs.writeFile(path.join(output,'search-index.json'),buildSearchIndex(articles));
 await fs.writeFile(path.join(output,'documentation-inventory.json'),JSON.stringify({version:1,articles:articles.map(({markdown,...a})=>a),wiki:catalog.wiki,categories:catalog.categories},null,2));
 return articles;
}
// Capture promotion may follow this application revision. Never derive it from
// the documentation checkout's moving HEAD.
export const INTENDED_CAPTURE_UI_SOURCE = '9394b351469d26c795c5ee48d8ebf1c2ddbe6618';
// A capture refreshed from a later packaged or installed build is admitted by listing its exact source here; every other source is refused.
export const ADDITIONAL_CAPTURE_UI_SOURCES = Object.freeze(['ca91b0209c3aa0bf0f378f62a60cefc778ef869a', '6ef15e86efc8ed4644e10d74131f7e562e7906f6', '5db936fc36a15530379071db52d88f0b4fb4608e', 'a3593fc45ab9bcc25c28b9e3d90f05dff9758d7f', 'b83449ed712d85ddf6043e8dd5c2777e5554b91c', '4a49919d44628f65e335f82f3321dbd9607bf3e7', 'b694994360801f4858402db3185c23694ceae817', 'fbee1bc9afc3cb471e567f6cdadb12d528de77e6']);
function canonicalPresentationAttributes(tag){
 const match=tag.match(/^<([a-z][a-z0-9-]*)([\s\S]*?)\/?\s*>$/);if(!match)throw Error('Noncanonical capture presentation tag');
 const attributes={};let rest=match[2];
 while(rest.trim()){
  const attribute=rest.match(/^\s+([a-z][a-z0-9-]*)="([^"<>]*)"/);
  if(!attribute||Object.hasOwn(attributes,attribute[1]))throw Error('Noncanonical capture presentation attribute');
  attributes[attribute[1]]=attribute[2];rest=rest.slice(attribute[0].length);
 }
 return attributes;
}
function presentationMeaning(text){
 // Project actual markup first. Escaped angle brackets remain literal text.
 const projected=text.replace(/<[^>]*>/g,'');
 if(/&(?!(?:#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);)[a-z0-9#]/i.test(projected))throw Error('Unsupported capture text entity');
 return projected.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,entity)=>{
  if(entity[0]==='#'){const value=entity[1].toLowerCase()==='x'?parseInt(entity.slice(2),16):Number(entity.slice(1));if(value<1||value>0x10ffff||value>=0xd800&&value<=0xdfff)throw Error('Invalid capture text entity');return String.fromCodePoint(value);}
  return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[entity.toLowerCase()];
 }).replace(/&[a-z0-9#]+;/gi,()=>{throw Error('Unsupported capture text entity');});
}
export function assertGalleryPresentation(home,records,{intendedSource=INTENDED_CAPTURE_UI_SOURCE,additionalSources=ADDITIONAL_CAPTURE_UI_SOURCES}={}) {
 if(!/^[a-f0-9]{40}$/.test(intendedSource))throw Error('Invalid intended capture source');
 const byPath=new Map(records.map(record=>[record.path,record]));
 let presented=0;
 // Deliberately require one canonical serialization. Alternate quoting, case or
 // whitespace must fail admission rather than disappear from the inventory.
 const captureImages=[];
 for(const match of home.matchAll(/<img\b[^>]*>/gi)){
  const attributes=canonicalPresentationAttributes(match[0]);
  if(presentationMeaning(attributes.src||'').startsWith('images/captures/'))captureImages.push(attributes.src);
 }
 for(const record of records)if(!record.historical&&(record.sourceCommit!==intendedSource&&!additionalSources.includes(record.sourceCommit)||!record.promotionReceiptSha256))throw Error('Current capture does not match intended UI source');
 for(const section of home.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)){
  if(!section[0].includes('src="images/captures/'))continue;
  for(const tag of section[0].matchAll(/<(?:h[1-6]|p|figcaption)\b[^>]*>/gi))canonicalPresentationAttributes(tag[0]);
  const headings=[...section[0].matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)].map(row=>row[0]);
  headings.push(...[...section[0].matchAll(/<p\b[^>]*class="[^"]*\beyebrow\b[^"]*"[^>]*>[\s\S]*?<\/p>/gi)].map(row=>row[0]));
  for(const heading of headings)canonicalPresentationAttributes(heading.match(/^<[^>]*>/)[0]);
  for(const figure of section[0].matchAll(/<figure\b([^>]*)>([\s\S]*?)<\/figure>/g)){
   const image=figure[2].match(/<img\b[^>]*src="(images\/captures\/[^\"]+)"/);if(!image)continue;
   presented++;
   const record=byPath.get(image[1]);if(!record)throw Error('Presentation image is absent from reviewed gallery');
   const imageAttributes=canonicalPresentationAttributes(figure[2].match(/<img\b[^>]*>/i)[0]);
   const relatedAttributes=[];
   for(const tag of figure[2].matchAll(/<(?:a|img)\b[^>]*>/gi))relatedAttributes.push(canonicalPresentationAttributes(tag[0]));
   const role=figure[1].match(/data-gallery-role="(historical|current)"/)?.[1];
   if(role!==(record.historical?'historical':'current'))throw Error('Presentation capture role differs from gallery');
   const labels=[...figure[2].matchAll(/aria-label="([^"]+)"/g)].map(row=>row[1]);
   const captionMatch=figure[2].match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
   if(captionMatch)canonicalPresentationAttributes(captionMatch[0].match(/^<[^>]*>/)[0]);
   const caption=captionMatch?.[1]||'';
   const accessible=[imageAttributes.alt||'',...relatedAttributes.flatMap(attributes=>[attributes.title||'',attributes['aria-label']||''])];
   if(record.historical&&[...headings,...labels,...accessible,caption].some(text=>/current/i.test(presentationMeaning(text))))throw Error('Historical capture has a current presentation label');
  }
 }
 if(presented!==captureImages.length)throw Error('Capture presentation is outside a reviewed section and figure');
 return true;
}
export async function galleryRecords(root) {
 const linux=JSON.parse(await fs.readFile(path.join(root,'docs/images/captures/provenance.json'),'utf8'));
 const windows=JSON.parse(await fs.readFile(path.join(root,'docs/images/captures/windows/provenance.json'),'utf8'));
 const preview=JSON.parse(await fs.readFile(path.join(root,'docs/images/captures/preview/inventory.json'),'utf8'));
 const extra=JSON.parse(await fs.readFile(path.join(root,'docs/site/gallery-additions.json'),'utf8'));
 const review=JSON.parse(await fs.readFile(path.join(root,'docs/site/gallery-review.json'),'utf8'));
 if(review.version!==1||!Array.isArray(review.approvedOriginals)||new Set(review.approvedOriginals).size!==review.approvedOriginals.length)throw new Error('Invalid gallery review');
 validateGalleryReview(review);
 if(extra.version!==1||!Array.isArray(extra.records))throw new Error('Invalid gallery additions');
 const approved=new Set(review.approvedOriginals);
 const records=[];
 for(const [inventory,folder,platform]of [[linux,'','Linux'],[windows,'windows/','Windows']])for(const image of inventory.images)records.push({id:platform.toLowerCase()+'-'+image.state,path:'images/captures/'+folder+image.file,sourceCommit:inventory.sourceCommit,sha256:image.sha256,width:image.width,height:image.height,state:image.state,theme:image.theme,scale:image.scale,capturedAt:null,timeZone:null,method:'Actual application renderer capture on '+platform,scope:platform==='Linux'?'Historical interface-only evidence; no Windows mount proof.':'Historical packaged renderer evidence; native drive and installer verdicts are separate.',historical:true});
 for(const image of preview.records)records.push({id:image.id,path:image.path.replace(/^docs\//,''),sourceCommit:image.sourceCommit,sha256:image.captureSha256,width:image.width,height:image.height,state:image.state,theme:image.theme,scale:image.scale,capturedAt:image.capturedAt,timeZone:image.timeZone,method:'Packaged Windows application, CDP renderer capture',scope:'Recorded renderer scale; physical Windows display scaling is not established by this image.',historical:true,viewportWidth:image.viewportWidth,viewportHeight:image.viewportHeight,artifactSha256:image.artifactSha256});
 for(const image of extra.records){if(image.approval!=='approved'||image.privacy!=='public-safe'||image.inspectionStatus!=='inspected')throw new Error('Unapproved gallery addition');if(!approved.has(image.path))throw new Error('Gallery addition absent from explicit approved inventory');records.push({...image,historical:false});}
 const selected=records.filter(record=>approved.has(record.path));
 if(selected.length!==approved.size)throw new Error('Approved gallery entry missing provenance');
 const ids=new Set();for(const record of selected){
  const binding=review.reviewedBindings?.[record.path];if(!binding||binding.sha256!==record.sha256||binding.sourceCommit!==record.sourceCommit)throw new Error('Gallery differs from reviewed source/image binding');
  record.workflow=binding.workflow;
  if(!review.workflows.some(workflow=>workflow.id===record.workflow))throw new Error('Missing reviewed workflow');
  if(ids.has(record.id)||!/^[a-z0-9-]+$/.test(record.id))throw new Error('Invalid gallery identity');ids.add(record.id);
  if(!/^images\/captures\/[A-Za-z0-9_./-]+\.png$/.test(record.path)||record.path.split('/').includes('..'))throw new Error('Invalid gallery asset');
  if(!/^[a-f0-9]{40}$/.test(record.sourceCommit)||!/^[a-f0-9]{64}$/.test(record.sha256))throw new Error('Missing gallery source/hash');
  if(typeof record.theme!=='string'||!record.theme||typeof record.state!=='string'||!record.state||typeof record.method!=='string'||!record.method||typeof record.scope!=='string'||!record.scope||!Number.isInteger(record.width)||record.width<1||!Number.isInteger(record.height)||record.height<1||!Number.isFinite(record.scale)||record.scale<=0)throw new Error('Missing gallery method/scope');
  if(record.capturedAt===null&&record.timeZone!==null)throw new Error('Capture timezone without timestamp');
  if(record.capturedAt!==null&&(!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(record.capturedAt)||!Number.isFinite(Date.parse(record.capturedAt))||!record.timeZone))throw new Error('Invalid capture time provenance');
  const bytes=await fs.readFile(path.join(root,'docs',record.path));if(digest(bytes)!==record.sha256)throw new Error('Gallery image hash mismatch');
  if(bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(16)!==record.width||bytes.readUInt32BE(20)!==record.height)throw new Error('Gallery image dimensions mismatch');
  const projected=projectGalleryRecord(record);
  if(!record.historical&&binding.metadataSha256!==digest(JSON.stringify(projected)))throw new Error('Gallery metadata differs from reviewed projection');
 }return selected.map(projectGalleryRecord);
}
// Publish only these fields. Raw receipts, process identities and local paths never pass through.
export function projectGalleryRecord(record) {
 for(const key of ['id','path','sourceCommit','sha256','state','theme','method','scope','workflow']) {
  if(typeof record[key]!=='string'||!record[key].trim()||record[key].length>2000||/[\u0000-\u001f\u007f]/u.test(record[key]))throw new Error('Invalid public gallery scalar');
 }
 for(const key of ['width','height'])if(!Number.isInteger(record[key])||record[key]<1)throw new Error('Invalid image dimensions');
 if(!Number.isFinite(record.scale)||record.scale<=0)throw new Error('Invalid renderer scale');
 if(record.capturedAt===null){if(record.timeZone!==null)throw new Error('Invalid capture time provenance');}
 else {
  if(typeof record.capturedAt!=='string'||record.capturedAt.length>40||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(record.capturedAt)||!Number.isFinite(Date.parse(record.capturedAt))||typeof record.timeZone!=='string'||!record.timeZone||record.timeZone.length>100)throw new Error('Invalid capture time provenance');
  try{new Intl.DateTimeFormat('en',{timeZone:record.timeZone});}catch{throw new Error('Invalid capture timezone');}
 }

 const fields=['id','path','sourceCommit','sha256','width','height','state','theme','scale','capturedAt','timeZone','method','scope','historical','workflow'];
 const result=Object.fromEntries(fields.map(key=>[key,record[key]]));
 for(const key of ['artifactSha256','promotionReceiptSha256']) {
  if(record[key]!==undefined){if(typeof record[key]!=='string'||!/^[a-f0-9]{64}$/.test(record[key]))throw new Error('Invalid public provenance hash');result[key]=record[key];}
 }
 if(record.viewportWidth!==undefined||record.viewportHeight!==undefined){
  if(!Number.isInteger(record.viewportWidth)||record.viewportWidth<1||!Number.isInteger(record.viewportHeight)||record.viewportHeight<1)throw new Error('Invalid recorded viewport');
  result.viewportWidth=record.viewportWidth;result.viewportHeight=record.viewportHeight;
 }
 if(typeof record.historical!=='boolean')throw new Error('Missing historical boundary');
 if(!record.historical&&!result.promotionReceiptSha256)throw new Error('Missing reviewed promotion receipt');
 return result;
}
export function validateGalleryReview(review) {
 if(review.version!==1||!Array.isArray(review.approvedOriginals)||!review.approvedOriginals.length||new Set(review.approvedOriginals).size!==review.approvedOriginals.length)throw new Error('Invalid explicit gallery inventory');
 if(!Array.isArray(review.workflows)||!review.workflows.length||new Set(review.workflows.map(w=>w.id)).size!==review.workflows.length||review.workflows.some(w=>!/^[-a-z0-9]+$/.test(w.id)||typeof w.title!=='string'||!w.title.trim()))throw new Error('Invalid gallery workflows');
 if(!Array.isArray(review.withheld)||typeof review.historicalBoundary!=='string')throw new Error('Invalid gallery exclusions');
 const excluded=new Set();for(const item of review.withheld){
  if(typeof item.path!=='string'||!/^images\/captures\/[A-Za-z0-9_./-]+\.png$/.test(item.path)||item.path.split('/').includes('..')||excluded.has(item.path)||review.approvedOriginals.includes(item.path)||!/^[a-f0-9]{64}$/.test(item.sha256)||typeof item.reason!=='string'||!item.reason.trim())throw new Error('Invalid gallery exclusion');
  excluded.add(item.path);
 }
 if(JSON.stringify(Object.keys(review.reviewedBindings||{}).sort())!==JSON.stringify([...review.approvedOriginals].sort()))throw new Error('Reviewed bindings differ from explicit inventory');
}
export function groupGalleryRecords(records,workflows) {
 const images=new Map();
 for(const record of records){
  const existing=images.get(record.sha256);
  if(existing){if(existing.original.width!==record.width||existing.original.height!==record.height)throw new Error('Duplicate image dimensions differ');existing.occurrences.push(record);}
  else images.set(record.sha256,{original:record,occurrences:[record]});
 }
 // A unique image belongs to its first approved workflow; every occurrence retains its own workflow.
 return workflows.map(workflow=>({...workflow,images:[...images.values()].filter(image=>image.original.workflow===workflow.id)})).filter(group=>group.images.length);
}
export function renderGallery(records,review) {
 const groups=groupGalleryRecords(records,review.workflows);
 const labels=new Map(review.workflows.map(w=>[w.id,w.title]));
 const provenance=r=>`<section class="capture-occurrence" id="occurrence-${r.id}"><h4>${escapeHtml(r.state.replaceAll('-',' '))}</h4><p>${escapeHtml(r.method)}</p><p>${escapeHtml(r.scope)}</p><dl><dt>Workflow</dt><dd>${escapeHtml(labels.get(r.workflow))}</dd><dt>Source revision</dt><dd><a href="${repository}/commit/${r.sourceCommit}"><code>${r.sourceCommit}</code></a></dd><dt>Image dimensions</dt><dd>${r.width} × ${r.height} pixels</dd><dt>Theme / recorded scale</dt><dd>${escapeHtml(r.theme)} / ${r.scale}</dd><dt>Recorded viewport</dt><dd>${r.viewportWidth?`${r.viewportWidth} × ${r.viewportHeight} CSS pixels`:'Unavailable in the original per-image provenance.'}</dd><dt>Actual capture time</dt><dd>${r.capturedAt?`<time datetime="${escapeHtml(r.capturedAt)}">${escapeHtml(r.capturedAt)} (${escapeHtml(r.timeZone)})</time>`:'Unavailable in the original per-image provenance.'}</dd>${r.artifactSha256?`<dt>Built artifact SHA-256</dt><dd><code>${r.artifactSha256}</code></dd>`:''}${r.promotionReceiptSha256?`<dt>Promotion receipt SHA-256</dt><dd><code>${r.promotionReceiptSha256}</code></dd>`:''}</dl><p class="small">${r.historical?'Historical source-bound image; not proof of a later build.':'Reviewed source-bound image; verification scope is stated above.'}</p><a href="${r.path}">Open original image</a></section>`;
 const figures=group=>group.images.map(({original:r,occurrences})=>`<figure class="guide" id="capture-${r.id}" data-search="${escapeHtml(occurrences.map(o=>[labels.get(o.workflow),o.state,o.theme,o.method,o.sourceCommit].join(' ')).join(' '))}"><a href="${r.path}"><img src="${r.path}" alt="${escapeHtml(r.state+'  /  '+r.method)}" width="${r.width}" height="${r.height}" loading="lazy" decoding="async"></a><figcaption><h3>${escapeHtml(r.state.replaceAll('-',' '))}</h3><p><span>Recorded occurrences</span>: ${occurrences.length}</p><details><summary>Image provenance and originals</summary><dl><dt>Original image SHA-256</dt><dd><code>${r.sha256}</code></dd></dl>${occurrences.map(provenance).join('')}</details></figcaption></figure>`).join('');
 return `<h1>Capture gallery</h1><p>Original application images with exact source, dimensions, method and recorded time provenance. Native operation, renderer emulation and physical display scaling are different claims. Missing timestamps stay unavailable.</p><p class="development-note">New candidate images remain pending review and approval. They are not silently added to this historical catalogue.</p><p><span>Unique original images</span>: ${groups.reduce((n,g)=>n+g.images.length,0)}  /  <span>Recorded occurrences</span>: ${records.length}</p><nav class="publication-nav gallery-workflow-nav" aria-label="Capture workflows">${groups.map(g=>`<a href="#workflow-${g.id}" data-gallery-group-link="workflow-${g.id}">${escapeHtml(g.title)}</a>`).join('')}<a href="#withheld">Withheld originals</a></nav>${groups.map(g=>`<section class="gallery-workflow" id="workflow-${g.id}" data-gallery-group><h2>${escapeHtml(g.title)}</h2><div class="capture-gallery publication-gallery">${figures(g)}</div></section>`).join('')}<section id="withheld"><h2>Withheld originals</h2><p>${escapeHtml(review.historicalBoundary)}</p><ul>${review.withheld.map(item=>`<li>${escapeHtml(item.reason)} SHA-256 <code>${item.sha256}</code></li>`).join('')}</ul></section>`;
}
// Browser extension captures are a separate reviewed inventory. They never take a desktop gallery role and
// are published only when every file, hash, dimension and source binding checks out.
const EXTENSION_KEYS=['capturedAt','height','id','inspectionStatus','language','method','path','privacy','scale','scope','sha256','sourceCommit','surface','theme','timeZone','width'];
export async function extensionGalleryRecords(root) {
 const inventory=JSON.parse(await fs.readFile(path.join(root,'docs/site/extension-gallery.json'),'utf8'));
 if(inventory.version!==1||!Array.isArray(inventory.records)||typeof inventory.boundary!=='string'||!inventory.boundary.trim())throw new Error('Invalid extension gallery inventory');
 const ids=new Set(),paths=new Set();
 for(const record of inventory.records){
  if(!record||typeof record!=='object'||JSON.stringify(Object.keys(record).sort())!==JSON.stringify(EXTENSION_KEYS))throw new Error('Extension gallery record fields differ');
  if(!/^extension-[a-z0-9-]+$/.test(record.id)||ids.has(record.id))throw new Error('Invalid extension gallery identity');ids.add(record.id);
  if(!/^images\/captures\/(?:extension-[A-Za-z0-9_.-]+|refresh-[a-f0-9]{7,40}\/extension)\/[A-Za-z0-9_./-]+\.png$/.test(record.path)||record.path.split('/').includes('..')||paths.has(record.path))throw new Error('Invalid extension gallery asset');paths.add(record.path);
  if(!/^[a-f0-9]{40}$/.test(record.sourceCommit)||!/^[a-f0-9]{64}$/.test(record.sha256))throw new Error('Missing extension gallery source/hash');
  if(record.privacy!=='public-safe'||record.inspectionStatus!=='inspected')throw new Error('Unreviewed extension gallery record');
  if(!['light','dark'].includes(record.theme)||!['en','yue','bilingual'].includes(record.language)||!Number.isFinite(record.scale)||record.scale<=0)throw new Error('Invalid extension gallery tuple');
  if(record.capturedAt!==null||record.timeZone!==null)throw new Error('Extension capture time requires validated provenance');
  for(const key of ['surface','method','scope'])if(typeof record[key]!=='string'||!record[key].trim()||record[key].length>600||/[\u0000-\u001f\u007f]/u.test(record[key]))throw new Error('Invalid extension gallery text');
  const bytes=await fs.readFile(path.join(root,'docs',record.path));
  if(digest(bytes)!==record.sha256)throw new Error('Extension gallery image hash mismatch');
  if(bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(16)!==record.width||bytes.readUInt32BE(20)!==record.height)throw new Error('Extension gallery image dimensions mismatch');
 }
 return {boundary:inventory.boundary,records:inventory.records};
}
const LANGUAGE_NAMES={en:'English',yue:'Cantonese',bilingual:'Bilingual'};
export function renderExtensionGallery({boundary,records}) {
 if(!records.length)return '';
 const items=records.map(r=>`<figure class="guide" id="capture-${r.id}" data-search="${escapeHtml(['browser extension',r.surface,r.theme,LANGUAGE_NAMES[r.language],r.sourceCommit].join(' '))}"><a href="${r.path}"><img src="${r.path}" alt="${escapeHtml('Browser extension, '+r.surface+', '+r.theme+' theme, '+LANGUAGE_NAMES[r.language])}" width="${r.width}" height="${r.height}" loading="lazy" decoding="async"></a><figcaption><h3>${escapeHtml(r.surface)}</h3><p>${escapeHtml(r.scope)}</p><details><summary>Image provenance</summary><dl><dt>Method</dt><dd>${escapeHtml(r.method)}</dd><dt>Source revision</dt><dd><a href="${repository}/commit/${r.sourceCommit}"><code>${r.sourceCommit}</code></a></dd><dt>Theme / language / recorded scale</dt><dd>${escapeHtml(r.theme)} / ${escapeHtml(LANGUAGE_NAMES[r.language])} / ${r.scale}</dd><dt>Image dimensions</dt><dd>${r.width} × ${r.height} pixels</dd><dt>SHA-256</dt><dd><code>${r.sha256}</code></dd><dt>Capture time</dt><dd>Unavailable</dd></dl></details></figcaption></figure>`).join('');
 return `<section class="extension-gallery" id="browser-extension-captures" aria-labelledby="browser-extension-captures-title"><h2 id="browser-extension-captures-title">Browser extension captures</h2><p>${escapeHtml(boundary)}</p>${items}</section>`;
}
export async function buildGallery(root,output,home) {
 const records=await galleryRecords(root);
 assertGalleryPresentation(home,records);
 const extension=await extensionGalleryRecords(root);
 const review=JSON.parse(await fs.readFile(path.join(root,'docs/site/gallery-review.json'),'utf8'));
 const withheld=review.withheld.map(({path,sha256,reason})=>({path,sha256,reason}));
 await fs.writeFile(path.join(output,'gallery.html'),pageShell(home,'Capture gallery',renderGallery(records,review)+renderExtensionGallery(extension)));
 await fs.writeFile(path.join(output,'gallery-inventory.json'),JSON.stringify({version:1,records,workflows:review.workflows.map(({id,title})=>({id,title})),withheld,historicalBoundary:review.historicalBoundary,extension:{boundary:extension.boundary,records:extension.records.map(({privacy,inspectionStatus,...rest})=>rest)}},null,2));
 return [...records,...extension.records.map(({path})=>({path}))];
}
