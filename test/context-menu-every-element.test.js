import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeDocument,installSurfaceGlobals} from './helpers/menu-fake-dom.js';

const doc=installSurfaceGlobals(fakeDocument());
const {elementContextActions,setElementServices,targetKind,resolveMenuTarget}=await import('../src/shared/surface/menu-targets.js');
const {getContextOverlay}=await import('../src/shared/surface/overlay.js');

const make=(tag,props={},attrs={})=>{const node=doc.createElement(tag);Object.assign(node,props);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);doc.body.append(node);return node;};
const ids=items=>items.map(item=>item.id);

test('every kind of element gets target-specific actions plus Edit appearance and Lock this element',()=>{
 const cases=[
  [make('md-filled-button',{textContent:'Save'}),['element.activate']],
  [make('md-outlined-text-field',{value:'hello',label:'Name'}),['text.cut','text.copy','text.paste','text.select-all','text.clear']],
  [make('a',{textContent:'Docs'},{href:'https://example.com/'}),['link.open','link.copy']],
  [make('md-switch',{selected:true},{'aria-label':'Sounds'}),['element.toggle']],
  [make('md-slider',{value:3,min:0,max:10},{'aria-label':'Level'}),['element.level']],
  [make('p',{textContent:'Plain words'}),['element.copy-text']],
  [make('span',{}),[]]
 ];
 for(const [node,expected] of cases){const list=ids(elementContextActions(node));for(const id of expected)assert.ok(list.includes(id),`${node.localName} lacks ${id}`);assert.ok(list.includes('appearance.edit'),node.localName);assert.ok(list.includes('appearance.lock'),node.localName);}
});

test('state elements carry live controls wired to the element itself',async()=>{
 const toggle=make('md-switch',{selected:false},{'aria-label':'Sounds'});let changes=0;toggle.addEventListener('change',()=>changes++);
 const row=elementContextActions(toggle).find(item=>item.id==='element.toggle');assert.equal(row.control.type,'switch');assert.equal(row.control.get(),false);
 row.control.set(true);assert.equal(toggle.selected,true);assert.equal(changes,1);
 const select=make('md-outlined-select',{value:'a'},{'aria-label':'Mode'});for(const value of ['a','b','c']){const option=make('md-select-option',{value,textContent:value.toUpperCase()});select.append(option);}
 const choice=elementContextActions(select).find(item=>item.id==='element.choice');assert.equal(choice.control.type,'choice');assert.deepEqual(choice.control.options.map(option=>option.value),['a','b','c']);choice.control.set('c');assert.equal(select.value,'c');
});

test('disabled and small elements still get a menu, with the reason shown instead of hiding the control',()=>{
 const off=make('md-switch',{selected:true,disabled:true},{'aria-label':'Locked switch','data-disabled-reason':'Unlock the drive first.'});
 const row=elementContextActions(off).find(item=>item.id==='element.toggle');assert.equal(row.control.disabledReason,'Unlock the drive first.');
 const button=make('md-icon-button',{disabled:true},{'aria-label':'x'});const activate=elementContextActions(button).find(item=>item.id==='element.activate');assert.equal(activate.disabled,true);
 const icon=make('svg');assert.ok(ids(elementContextActions(icon)).includes('appearance.edit'));
});

test('appearance and lock route through the registered services, and say why when none is registered',async()=>{
 const target=make('div',{textContent:'Card'});
 let items=elementContextActions(target);assert.equal(items.find(item=>item.id==='appearance.edit').disabled,true);assert.ok(items.find(item=>item.id==='appearance.lock').description.en.includes('not available'));
 const seen=[];const dispose=setElementServices({editAppearance:el=>{seen.push(['edit',el]);return true;},lockElement:el=>{seen.push(['lock',el]);return false;}});
 items=elementContextActions(target);assert.equal(items.find(item=>item.id==='appearance.edit').disabled,false);
 await items.find(item=>item.id==='appearance.edit').run(target);
 await assert.rejects(items.find(item=>item.id==='appearance.lock').run(target),/cannot be changed/);
 assert.deepEqual(seen.map(([kind,el])=>[kind,el===target]),[['edit',true],['lock',true]]);
 dispose();assert.equal(elementContextActions(target).find(item=>item.id==='appearance.edit').disabled,true);
});

test('passwords are never copied from a menu',()=>{const field=make('input',{type:'password',value:'secret'},{type:'password'});const copy=elementContextActions(field).find(item=>item.id==='text.copy');assert.equal(copy.disabled,true);});

test('kinds and targets resolve from the event path, skipping menu plumbing',()=>{
 assert.equal(targetKind(make('select')),'select');assert.equal(targetKind(make('textarea')),'text');assert.equal(targetKind(make('div',{},{role:'switch'})),'switch');
 const real=make('div');assert.equal(resolveMenuTarget([doc.createElement('md-menu-item'),real,doc.body]),real);
});

function overlayWithMenu(){const opened=[];const menu=doc.createElement('mfe-context-menu');menu.open=options=>opened.push(options);menu.close=()=>{};const original=doc.createElement;doc.createElement=tag=>tag==='mfe-context-menu'?menu:original(tag);const owner=getContextOverlay(doc);doc.createElement=original;return {owner,opened};}
const contextEvent=(path,extra={})=>({type:'contextmenu',clientX:5,clientY:5,defaultPrevented:false,composedPath:()=>path,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...extra});

test('right click on an element no provider registered still opens its own menu, after provider items',()=>{
 const {owner,opened}=overlayWithMenu();
 const bare=make('p',{textContent:'Unregistered text'});doc.fire('contextmenu',contextEvent([bare,doc.body,doc.documentElement]));
 assert.equal(opened.length,1);assert.equal(opened[0].target,bare);assert.ok(ids(opened[0].items).includes('element.copy-text'));assert.ok(ids(opened[0].items).includes('appearance.lock'));
 const host=make('section');const inner=doc.createElement('md-filled-button');host.append(inner);
 const remove=owner.providers.set(host,()=>({target:inner,items:[{id:'custom',label:'Custom'},{id:'appearance.edit',label:'Provider edit'}]}));
 doc.fire('contextmenu',contextEvent([inner,host,doc.body]));const items=opened[1].items;
 assert.deepEqual(ids(items).slice(0,2),['custom','appearance.edit']);assert.equal(items.filter(item=>item.id==='appearance.edit').length,1,'a provider id is never repeated');assert.equal(items[1].label,'Provider edit');
 owner.providers.delete(host);owner.destroy();
});

test('Shift+F10, the Menu key and a touch long press open the same menu',async()=>{
 const {owner,opened}=overlayWithMenu();const target=make('md-text-button',{textContent:'Go'});
 doc.fire('keydown',{key:'F10',shiftKey:true,ctrlKey:false,altKey:false,metaKey:false,defaultPrevented:false,composedPath:()=>[target,doc.body],preventDefault(){this.defaultPrevented=true;},stopPropagation(){}});
 doc.fire('keydown',{key:'ContextMenu',shiftKey:false,ctrlKey:false,altKey:false,metaKey:false,defaultPrevented:false,composedPath:()=>[target,doc.body],preventDefault(){this.defaultPrevented=true;},stopPropagation(){}});
 doc.fire('keydown',{key:'F10',shiftKey:false,ctrlKey:false,altKey:false,metaKey:false,defaultPrevented:false,composedPath:()=>[target,doc.body],preventDefault(){},stopPropagation(){}});
 assert.equal(opened.length,2);
 doc.fire('pointerdown',{pointerType:'touch',clientX:10,clientY:10,composedPath:()=>[target,doc.body]});
 await new Promise(resolve=>setTimeout(resolve,620));assert.equal(opened.length,3);assert.equal(opened[2].target,target);
 doc.fire('pointerdown',{pointerType:'touch',clientX:10,clientY:10,composedPath:()=>[target,doc.body]});doc.fire('pointermove',{clientX:40,clientY:10});
 await new Promise(resolve=>setTimeout(resolve,620));assert.equal(opened.length,3,'a moving finger scrolls instead of opening the menu');
 doc.fire('pointerdown',{pointerType:'mouse',clientX:10,clientY:10,composedPath:()=>[target,doc.body]});await new Promise(resolve=>setTimeout(resolve,620));assert.equal(opened.length,3);
 owner.destroy();
});
