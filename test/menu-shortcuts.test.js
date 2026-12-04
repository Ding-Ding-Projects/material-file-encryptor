import test from 'node:test';
import assert from 'node:assert/strict';
import {parseShortcut,canonicalShortcut,formatShortcut,eventMatchesShortcut,createShortcutRegistry,shortcutRegistry,CORE_SHORTCUTS,menuShortcut,auditMenuShortcuts,registerShortcuts} from '../src/shared/surface/menu-shortcuts.js';

const key=(k,mods={})=>({key:k,ctrlKey:!!mods.ctrl,altKey:!!mods.alt,shiftKey:!!mods.shift,metaKey:!!mods.meta,code:mods.code,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},composedPath:()=>mods.path||[]});

test('written shortcuts in every existing spelling parse to one canonical binding',()=>{
 for(const text of ['Ctrl+Shift+F','Control+Shift+f','ctrl+shift+F','Ctl+Shift+KeyF'])assert.equal(canonicalShortcut(text),'Control+Shift+F',text);
 assert.equal(canonicalShortcut('Alt+Shift+Page Down'),'Alt+Shift+PageDown');
 assert.equal(canonicalShortcut('Ctrl++'),'Control+Plus');
 assert.equal(canonicalShortcut('Shift+F10'),'Shift+F10');
 assert.equal(canonicalShortcut('Menu'),'ContextMenu');
 assert.equal(parseShortcut(''),null);
 assert.equal(parseShortcut('Ctrl+A+B'),null);
});

test('labels use the platform notation',()=>{
 assert.equal(formatShortcut('Control+Shift+t','windows'),'Ctrl+Shift+T');
 assert.equal(formatShortcut('Alt+Shift+Right','windows'),'Alt+Shift+Right');
 assert.equal(formatShortcut('Shift+Escape','windows'),'Shift+Esc');
 assert.equal(formatShortcut('Ctrl+Shift+F','mac'),'⌃⇧F');
 assert.equal(formatShortcut('Meta+Alt+ArrowUp','mac'),'⌥⌘↑');
});

test('events match by key, modifiers and physical code for punctuation',()=>{
 assert.ok(eventMatchesShortcut('Ctrl+Shift+F',key('F',{ctrl:true,shift:true})));
 assert.ok(!eventMatchesShortcut('Ctrl+Shift+F',key('f',{ctrl:true})));
 assert.ok(!eventMatchesShortcut('Ctrl+Shift+F',key('F',{ctrl:true,shift:true,alt:true})));
 assert.ok(eventMatchesShortcut('Alt+Shift+]',key('}',{alt:true,shift:true,code:'BracketRight'})));
 assert.ok(eventMatchesShortcut('Ctrl+T',key('†',{ctrl:true,code:'KeyT'})));
});

test('the registry refuses a second binding on the same keys in an overlapping scope',()=>{
 const registry=createShortcutRegistry({platform:'windows'});
 registry.register({id:'a',keys:'Ctrl+K'});
 assert.throws(()=>registry.register({id:'b',keys:'Control+k'}),/already used by a/);
 registry.register({id:'c',keys:'Ctrl+K',scope:'editor',allowShared:true});
 registry.register({id:'d',keys:'Ctrl+J',scope:'editor'});
 registry.register({id:'e',keys:'Ctrl+J',scope:'list'});
 assert.deepEqual(registry.conflicts(),[]);
});

test('the app registry has no conflicts and binds the palette to Ctrl+Shift+F with no Ctrl+K',()=>{
 assert.deepEqual(shortcutRegistry.conflicts(),[]);
 assert.equal(canonicalShortcut(shortcutRegistry.get('palette.open').keys[0]),'Control+Shift+F');
 assert.equal(shortcutRegistry.findByKeys('Ctrl+K'),null);
 for(const binding of CORE_SHORTCUTS)assert.ok(shortcutRegistry.get(binding.id),binding.id);
});

test('dispatch runs the bound code once, most specific scope first, and skips plain keys in text fields',async()=>{
 const registry=createShortcutRegistry({platform:'windows'});const ran=[];
 registry.register({id:'global.del',keys:'Delete',run:()=>ran.push('global')});
 registry.register({id:'list.del',keys:'Delete',scope:'list',allowShared:true,run:()=>ran.push('list')});
 const event=key('Delete');assert.equal(registry.dispatch(event,{scopes:['global','list']}),true);await Promise.resolve();await Promise.resolve();
 assert.deepEqual(ran,['list']);assert.equal(event.defaultPrevented,true);
 const field={nodeType:1,localName:'md-outlined-text-field',getAttribute:()=>null};
 assert.equal(registry.dispatch(key('Delete',{path:[field]}),{scopes:['global']}),false);
 const unbound=createShortcutRegistry();unbound.register({id:'x',keys:'Ctrl+E'});assert.equal(unbound.dispatch(key('e',{ctrl:true})),false);
 unbound.bind('x',()=>ran.push('x'));assert.equal(unbound.dispatch(key('e',{ctrl:true})),true);
});

test('menu rows show the registered binding, and nothing when an id is not registered or not active here',()=>{
 const registry=createShortcutRegistry({platform:'windows'});let editing=true;
 registry.register({id:'copy',keys:'Ctrl+C',scope:'text',when:()=>editing});
 assert.deepEqual(menuShortcut({shortcutId:'copy'},{registry,scope:'text'}),{label:'Ctrl+C',aria:'Control+C',source:'registry',id:'copy'});
 assert.equal(menuShortcut({shortcutId:'copy'},{registry,scope:'list'}),null,'a shortcut that only fires in another context is not shown');
 editing=false;assert.equal(menuShortcut({shortcutId:'copy'},{registry,scope:'text'}),null,'a binding that does not currently work is not shown');
 assert.equal(menuShortcut({shortcutId:'missing'},{registry}),null);
 assert.equal(menuShortcut({label:'No keys'},{registry}),null);
});

test('displayed and registered bindings are compared per context, and drift turns the audit red',()=>{
 const registry=createShortcutRegistry({platform:'windows'});
 const dispose=registerShortcuts([{id:'tab.new',keys:'Ctrl+T'},{id:'tab.restore',keys:'Ctrl+Shift+T'}],registry);
 const items=[{id:'new',label:'New tab',shortcut:'Control+t'},{id:'restore',label:'Restore',shortcutId:'tab.restore'},{id:'plain',label:'Plain'}];
 assert.deepEqual(auditMenuShortcuts(items,{registry}),[]);
 for(const item of items.filter(item=>item.shortcut||item.shortcutId)){const shown=menuShortcut(item,{registry});const bound=registry.findByKeys(shown.aria);assert.equal(bound&&canonicalShortcut(bound.keys[0]),shown.aria);}
 // A label written by hand that no handler binds is drift.
 assert.deepEqual(auditMenuShortcuts([...items,{id:'ghost',label:'Ghost',shortcut:'Ctrl+G'}],{registry}),[{id:'ghost',problem:'not-registered',shortcut:'Control+G'}]);
 dispose();assert.equal(auditMenuShortcuts(items,{registry}).length,2,'removing the bindings turns both rows red');
});
