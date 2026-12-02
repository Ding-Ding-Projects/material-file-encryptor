import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurfaceModel } from '../src/shared/surface/model.js';
import { createWorkspaceLayoutBook } from '../src/shared/surface/workspace-layouts.js';

function storageMock(){
  const map=new Map();
  return {map,getItem:key=>map.get(key)??null,setItem:(key,data)=>map.set(key,data)};
}
function setup(storage){
  const model=createSurfaceModel({storage,storageKey:'tabs',tabs:[{id:'home',label:'Home'}]});
  ['home','tools','settings','help'].forEach(id=>model.registerCanonicalTab(id,id));
  return model;
}

test('saved tab order, visibility and focus persist across restart, with no vault data',()=>{
  const storage=storageMock(), first=setup(storage);
  first.openTab({id:'tools',label:'untrusted label'});
  first.openTab({id:'settings',label:'Private vault filename NeverStore.pdf'});
  first.addToStrip(['tools']);
  assert.equal(first.saveWorkspaceLayout('Research'), 'ok');
  assert.equal(first.saveWorkspaceLayout('Research'), 'exists');
  const record=JSON.parse(storage.getItem('tabs:layouts')).records[0];
  assert.deepEqual(record,{name:'Research',snapshot:{order:['home','tools','settings'],active:'settings',visible:['tools']}});
  const second=setup(storage);
  second.openTab({id:'help',label:'Help'});
  second.moveTab('settings',0);
  second.addToStrip(['settings','help']);
  second.removeFromStrip('tools');
  assert.deepEqual(second.getWorkspaceLayouts(),['Research']);
  assert.equal(second.restoreWorkspaceLayout('Research'),true);
  assert.deepEqual(second.getState().tabs.map(tab=>tab.id),['home','tools','settings','help']);
  assert.deepEqual(second.getState().stripTabIds,['tools','help']);
  assert.equal(second.getState().activeTabId,'settings');
});

test('restore never opens closed or unregistered destinations, or changes groups and pinning',()=>{
  const storage=storageMock(),model=setup(storage);
  model.openTab({id:'tools',label:'Tools'});
  model.openTab({id:'unregistered',label:'untrusted'});
  model.saveWorkspaceLayout('Test');
  model.closeTab('tools');
  model.createGroup({id:'a',label:'Group'});
  model.groupTab('home','a');
  model.pinTab('home');
  const before=model.getState();
  assert.equal(model.restoreWorkspaceLayout('Test'),true);
  const after=model.getState();
  assert.deepEqual(after.closedTabs,before.closedTabs);
  assert.deepEqual(after.groups,before.groups);
  assert.equal(after.tabs.find(tab=>tab.id==='home').pinned,true);
  assert.deepEqual(after.tabs.map(t=>t.id),['home','unregistered']);
  assert.ok(!storage.getItem('tabs:layouts').includes('unregistered'));
  assert.equal(model.removeWorkspaceLayout('Test'),'ok');
  assert.equal(model.restoreWorkspaceLayout('Test'),false);
  assert.deepEqual(setup(storage).getWorkspaceLayouts(),[]);
});

test('only bounded valid records are accepted and failed persistence is not reported as success',()=>{
  const storage=storageMock();
  storage.setItem('layout',JSON.stringify({version:1,records:[
    {name:'Injected',snapshot:{order:[null,'<script>','tools','tools'],active:'<script>',visible:['settings','tools'],payload:'secret'}},
    {name:'broken',snapshot:{order:[]}},
    {name:'Injected',snapshot:{order:['home']}}
  ]}));
  const book=createWorkspaceLayoutBook({storage,key:'layout'});
  assert.deepEqual(book.names(),['Injected']);
  assert.deepEqual(book.read('Injected'),{order:['tools'],active:null,visible:['tools']});
  assert.equal(book.save('  ',{order:['home']}),'invalid');
  const broken=createWorkspaceLayoutBook({storage:{setItem(){throw new Error('quota');}},key:'layout'});
  assert.equal(broken.save('Example',{order:['home']}),'storage');
  assert.deepEqual(broken.names(),[]);
});
