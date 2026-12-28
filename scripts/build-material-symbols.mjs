// Regenerates src/renderer/material-symbols.js from the official Material Symbols Rounded SVGs at optical size 24
// (FILL 0 and 1, weight 400, grade 0; Apache License 2.0, Google LLC). That is the exact variant the design boards draw
// with the Material Symbols Rounded font ('FILL' 0 or 1, 'wght' 400, 'GRAD' 0, 'opsz' 24), so an app icon and a board
// icon at the same size are the same shape. Every icon in the desktop shell comes from this one map.
//
// Usage: node scripts/build-material-symbols.mjs [--fetch] [--check] [--board]
//
// The SVGs live in assets/material-symbols-rounded-24 beside a manifest that pins each file's source URL and SHA-256.
// The build reads only those files and refuses any whose bytes differ from the manifest, so it runs offline and cannot
// drift. --fetch downloads the files the map needs that are not there yet, from fonts.gstatic.com (where Google Fonts
// serves these icons), and records them in the manifest; it never replaces a pinned file. --check regenerates in memory
// and exits 1 when the committed module differs. --board prints the icon groups as the Icons design board lists them.
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';

const args=process.argv.slice(2);
const SOURCE=new URL('../assets/material-symbols-rounded-24/',import.meta.url);
const MANIFEST=new URL('manifest.json',SOURCE);
const OUTPUT=new URL('../src/renderer/material-symbols.js',import.meta.url);
const sourceUrl=(name,fill)=>`https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsrounded/${name}/${fill?'fill1':'default'}/24px.svg`;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

/** Application icon name -> Material Symbols name, in the groups the Icons design board shows. */
export const SYMBOL_GROUPS=[
 ["Navigation",{drive:'hard_drive',settings:'settings',help:'help',book:'menu_book',home:'home',notifications:'notifications',back:'arrow_back',next:'arrow_forward',left:'chevron_left',right:'chevron_right',down:'keyboard_arrow_down',expand:'keyboard_arrow_down',collapse:'keyboard_arrow_up',child:'subdirectory_arrow_right',menu:'more_horiz',more:'more_vert',panel:'right_panel_open',panelLeft:'left_panel_close',arrow_up:'arrow_upward',arrow_down:'arrow_downward',minimize:'minimize',maximize:'crop_square',close:'close',navigation:'menu',area_tools:'construction',area_build:'deployed_code',area_machines:'dns',area_learn:'school'}],
 ["Workspace and tabs",{newtab:'tab',pages:'tabs',page:'draft',pin:'keep',maximise:'open_in_full',float:'picture_in_picture',dock:'dock_to_right',dock_bottom:'dock_to_bottom',layouts:'dashboard_customize',split:'call_split',cellTop:'vertical_split',cellLeft:'view_sidebar',cellSame:'tab_group',cellRight:'dock_to_left',cellBottom:'bottom_panel_open',group:'tab_group',tab_lock:'lock',tab_close:'tab_close',tab_close_right:'tab_close_right',tab_search:'tab_search',workspaces:'workspaces',colour_fill:'format_color_fill'}],
 ["Files",{folder:'folder',file:'draft',image:'image',text:'text_fields',open:'open_in_new',export:'file_export',copy:'content_copy',download:'download',upload:'upload',save:'save',edit:'edit',movie:'movie',pdf:'picture_as_pdf',archive:'folder_zip',table:'table_chart',explorer:'folder_open',shared:'folder_shared',recycle:'delete',trash:'delete',delete:'delete'}],
 ["Security",{encrypted:'enhanced_encryption',encrypted_mark:'encrypted',shield:'shield_lock',shield_outline:'shield',lock:'lock',lock_open:'lock_open_right',key:'key',password:'password'}],
 ["Sync and cloud",{cloud:'cloud',cloud_upload:'cloud_upload',cloud_done:'cloud_done',backup:'cloud_upload',storage:'cloud_sync',sync:'sync',release:'bookmark_remove',offline:'offline_pin',restore:'settings_backup_restore',share:'share',link:'link',connection:'link',computer:'computer',update:'system_update_alt'}],
 ["Actions",{add:'add',search:'search',filter:'filter_list',sort:'sort',play:'play_arrow',pause:'pause',stop:'stop',cancel:'cancel',refresh:'refresh',send:'send',curve:'timeline',palette:'palette',language:'translate',tools:'handyman',undo:'undo',reset:'restart_alt',remove:'remove',clean:'cleaning_services',regex:'regular_expression',quit:'logout',startup:'rocket_launch',tour:'tour',extension:'extension',accessibility:'accessibility_new',changelog:'history_edu',vdisk:'hard_drive',vm:'computer'}],
 ["Settings and menus",{keyboard:'keyboard',contrast:'contrast',density:'density_medium',motion:'animation',volume:'volume_up',text_size:'format_size',dark_mode:'dark_mode',light_mode:'light_mode',tune:'tune',visibility:'visibility'}],
 ["Status",{info:'info',error:'error',warning:'warning',priority:'priority_high',check:'check',check_circle:'check_circle',circle:'circle',unchecked:'radio_button_unchecked',pending:'pending',progress:'progress_activity',star:'star',history:'history',schedule:'schedule',sort_up:'arrow_drop_up',sort_down:'arrow_drop_down'}]
];
export const SYMBOLS=Object.assign({},...SYMBOL_GROUPS.map(([,map])=>map));

const fileName=(name,fill)=>`${name}${fill?'-fill':''}.svg`;
const manifest=existsSync(MANIFEST)?JSON.parse(readFileSync(MANIFEST,'utf8')):{
 source:'Material Symbols Rounded, static SVG at optical size 24 (FILL 0 and 1, weight 400, grade 0), as Google Fonts serves it.',
 license:'Apache-2.0 (see LICENSE in this folder). Copyright Google LLC.',files:{}};

async function fetchMissing(){
 mkdirSync(SOURCE,{recursive:true});
 for(const name of new Set(Object.values(SYMBOLS)))for(const fill of [false,true]){
  const file=fileName(name,fill);if(manifest.files[file])continue;
  const response=await fetch(sourceUrl(name,fill));if(!response.ok)throw new Error(`${sourceUrl(name,fill)} answered ${response.status}.`);
  const bytes=Buffer.from(await response.arrayBuffer());if(!/^<svg[^>]*viewBox="0 -960 960 960"/.test(bytes.toString('utf8')))throw new Error(`${file} is not a Material Symbols SVG.`);
  writeFileSync(new URL(file,SOURCE),bytes);manifest.files[file]={url:sourceUrl(name,fill),sha256:sha256(bytes)};
 }
 manifest.files=Object.fromEntries(Object.entries(manifest.files).sort(([a],[b])=>a.localeCompare(b)));
 writeFileSync(MANIFEST,JSON.stringify(manifest,null,1)+'\n');
}

const read=(name,fill)=>{
 const file=fileName(name,fill),pin=manifest.files[file];
 if(!pin)throw new Error(`${file} is not in the manifest. Run with --fetch to add it.`);
 const bytes=readFileSync(new URL(file,SOURCE));
 if(sha256(bytes)!==pin.sha256)throw new Error(`${file} does not match its pinned SHA-256.`);
 const d=[...bytes.toString('utf8').matchAll(/ d="([^"]+)"/g)].map(m=>m[1]);if(!d.length)throw new Error('No path in '+file);return d.join(' ');
};

if(args.includes('--board')){console.log(SYMBOL_GROUPS.map(([group,map])=>`['${group}','${Object.entries(map).map(([app,sym])=>app+' '+sym).join('|')}']`).join(',\n'));process.exit(0);}
if(args.includes('--fetch'))await fetchMissing();
const outline={},filled={};
for(const [app,sym] of Object.entries(SYMBOLS)){outline[app]=read(sym,false);filled[app]=read(sym,true);}
const body=`// Generated by scripts/build-material-symbols.mjs from the pinned SVGs in assets/material-symbols-rounded-24 (Material
// Symbols Rounded, optical size 24, weight 400, grade 0, Apache License 2.0, Google LLC). Do not edit by hand. Path data
// uses the viewBox "0 -960 960 960".
export const SYMBOL_VIEWBOX='0 -960 960 960';
export const SYMBOL_NAMES=Object.freeze(${JSON.stringify(SYMBOLS)});
export const OUTLINE=Object.freeze(${JSON.stringify(outline)});
export const FILLED=Object.freeze(${JSON.stringify(filled)});
/** One Material Symbols Rounded icon as an SVG element. Unknown names draw the plain file symbol. */
export function symbol(name,{filled=false,className='icon',doc=globalThis.document}={}){
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox',SYMBOL_VIEWBOX);if(className)svg.setAttribute('class',className);svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 svg.dataset.symbol=SYMBOL_NAMES[name]?name:'file';
 const path=doc.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',(filled?FILLED:OUTLINE)[name]??OUTLINE.file);
 // Declared on the path so older outline rules on the svg (fill:none, stroke) cannot hollow the glyph.
 path.setAttribute('fill','currentColor');path.setAttribute('stroke','none');
 svg.append(path);return svg;
}
`;
if(args.includes('--check')){const current=existsSync(OUTPUT)?readFileSync(OUTPUT,'utf8'):'';if(current!==body){console.error('src/renderer/material-symbols.js is out of date. Run: node scripts/build-material-symbols.mjs');process.exit(1);}console.log('material-symbols.js is current.');process.exit(0);}
writeFileSync(OUTPUT,body);
console.log('Wrote',Object.keys(SYMBOLS).length,'symbols from',Object.keys(manifest.files).length,'pinned SVGs.');
