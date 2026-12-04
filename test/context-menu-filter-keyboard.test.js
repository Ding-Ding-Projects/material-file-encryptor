import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeDocument,installSurfaceGlobals} from './helpers/menu-fake-dom.js';

const doc=installSurfaceGlobals(fakeDocument());
const {ContextMenu}=await import('../src/shared/surface/context-menu.js');

function menuWith(items,query=''){
 const input=doc.createElement('input');const search={query,input,cleared:0,filter:async rows=>rows.filter(row=>row.text.toLowerCase().includes(search.query.toLowerCase())),clear(){search.query='';search.cleared++;}};
 const host=doc.createElement('md-menu');host.append(search);search.parentNode=host;
 const menu=Object.assign(Object.create(ContextMenu.prototype),{epoch:1,language:'en',hidden:false,items,search,itemsHost:host,count:doc.createElement('div'),scope:undefined});
 menu.emit=()=>{};return {menu,search,input,host};
}
const rows=host=>host.children.filter(node=>node.localName==='md-menu-item'||node.classList?.contains('quick-row'));
const keyEvent=(key,path)=>({key,composedPath:()=>path,preventDefault(){this.prevented=true;},stopImmediatePropagation(){}});

test('Escape clears a filled filter first and closes only when the filter is empty',()=>{
 const {menu,search,input}=menuWith([]);let closed=null;menu.close=reason=>{closed=reason;};search.query='mount';
 menu.handleKey(keyEvent('Escape',[input,search,menu]));assert.equal(search.cleared,1);assert.equal(closed,null);
 menu.handleKey(keyEvent('Escape',[input,search,menu]));assert.equal(closed,'escape');
});

test('Enter in the filter activates the first surviving row',async()=>{
 const ran=[];const {menu,search,input,host}=menuWith([{id:'a',label:'Alpha',run:()=>ran.push('a')},{id:'b',label:'Beta',run:()=>ran.push('b')}],'bet');
 await menu.renderItems();const visible=rows(host);assert.equal(visible.length,1);
 let clicked=0;visible[0].click=()=>clicked++;menu.handleKey(keyEvent('Enter',[input,search,menu]));assert.equal(clicked,1);
});

test('the result count reaches screen readers and an empty result is an honest message',async()=>{
 const {menu,host,search}=menuWith([{id:'a',label:'Alpha'},{id:'b',label:'Beta'}]);
 await menu.renderItems();assert.equal(menu.count.textContent,'2 actions');
 search.query='zzz';await menu.renderItems();assert.equal(menu.count.textContent,'0 matching actions');
 assert.ok(host.children.some(node=>node.getAttribute?.('role')==='status'&&/No matching actions/.test(node.textContent)));
});

test('filtering never hides a destructive item whose shortcut stays live',async()=>{
 const items=[{id:'open',label:'Open'},{id:'delete',label:'Delete forever',danger:true,shortcut:'Ctrl+W'},{id:'trash',label:'Remove quietly',danger:true}];
 const {menu,host,search}=menuWith(items,'open');await menu.renderItems();
 const labels=rows(host).map(node=>node.getAttribute('aria-label'));
 assert.deepEqual(labels,['Open','Delete forever'],'the destructive shortcut row stays, in its own place; a destructive row with no shortcut may filter out');
 const kept=rows(host)[1];assert.ok(kept.classList.contains('filtered-keep'));assert.match(kept.getAttribute('aria-description'),/shortcut still works/);
 assert.equal(menu.count.textContent,'1 matching actions');
});

test('rows show the registered shortcut in platform notation and expose it once to assistive technology',async()=>{
 const {menu,host}=menuWith([{id:'palette',label:'Command palette',shortcutId:'palette.open'},{id:'tab',label:'New tab',shortcut:'Control+t'},{id:'none',label:'Nothing'}]);
 await menu.renderItems();const [palette,tab,none]=rows(host);
 const shown=node=>node.children.find(child=>child.classList?.contains('shortcut'));
 assert.equal(palette.getAttribute('aria-keyshortcuts'),'Control+Shift+F');assert.equal(shown(palette).getAttribute('aria-hidden'),'true');
 assert.match(shown(palette).textContent,/^(Ctrl\+Shift\+F|⌃⇧F)$/);
 assert.equal(tab.getAttribute('aria-keyshortcuts'),'Control+T');
 assert.equal(none.getAttribute('aria-keyshortcuts'),null);assert.equal(shown(none),undefined,'no placeholder for an item without a shortcut');
});

test('live control rows stay in the menu, step with arrows and keep the registered shortcut',async()=>{
 let level=2,on=false;const items=[{id:'level',label:'Level',control:{type:'stepper',min:0,max:3,get:()=>level,set:value=>{level=value;}}},{id:'sounds',label:'Sounds',shortcutId:'palette.open',control:{type:'switch',get:()=>on,set:value=>{on=value;}}}];
 const {menu,host}=menuWith(items);await menu.renderItems();const [stepper,toggle]=rows(host);
 assert.equal(stepper.getAttribute('role'),'spinbutton');assert.equal(stepper.getAttribute('aria-valuenow'),'2');
 let closed=false;menu.close=()=>{closed=true;};
 menu.handleKey(keyEvent('ArrowRight',[stepper,menu]));await new Promise(resolve=>setTimeout(resolve,0));assert.equal(level,3);
 menu.handleKey(keyEvent('ArrowRight',[stepper,menu]));await new Promise(resolve=>setTimeout(resolve,0));assert.equal(level,3,'the stepper stops at its maximum');
 menu.handleKey(keyEvent(' ',[toggle,menu]));await new Promise(resolve=>setTimeout(resolve,0));assert.equal(on,true);assert.equal(closed,false);
 assert.equal(toggle.getAttribute('aria-keyshortcuts'),'Control+Shift+F');
});

test('a colour row shows its swatch, steps through presets and opens the full picker on Enter',async()=>{
 let colour='#ff0000',opened=0;const items=[{id:'accent',label:'Accent',control:{type:'color',options:[{value:'#ff0000',label:'Red'},{value:'#00ff00',label:'Green'}],get:()=>colour,set:value=>{colour=value;},open:()=>opened++}}];
 const {menu,host}=menuWith(items);await menu.renderItems();const [row]=rows(host);
 assert.match(row.getAttribute('aria-label'),/Accent, Red/);
 menu.handleKey(keyEvent('ArrowRight',[row,menu]));await new Promise(resolve=>setTimeout(resolve,0));assert.equal(colour,'#00ff00');
 menu.handleKey(keyEvent('Enter',[row,menu]));assert.equal(opened,1);
});
