import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDock,resolveDock,loadDock,saveDock} from '../src/shared/surface/workspace-dock-state.js';
import {createSurfaceModel} from '../src/shared/surface/model.js';

test('untrusted persisted layout cannot add a page or unbounded geometry',()=>{
 const v=normalizeDock({mode:'float',secondary:'vault-secret/path',ratio:42,x:-1,y:Infinity,max:'yes',vaultContents:'discard'});
 assert.deepEqual(v,{mode:'float',secondary:'help',group:'',ratio:.65,x:.04,y:.09,max:false});
});
test('layout retains narrow intent, refuses aliased duplicate drive and hides protected secondary views while locked',()=>{
 const input={mode:'right',secondary:'drive'};
 assert.equal(resolveDock(input,{primary:'offline',wide:true,unlocked:true}),null);
 assert.equal(resolveDock(input,{primary:'history',wide:true,unlocked:false}),null);
 assert.equal(resolveDock(input,{primary:'help',wide:false,unlocked:true}),null);
 assert.equal(resolveDock(input,{primary:'help',wide:true,unlocked:true}).secondary,'drive');
 assert.equal(resolveDock({mode:'float',secondary:'help'},{primary:'drive',wide:true,unlocked:false}).mode,'float');
});
test('named arrangement can restore bounded dock coordinates without storing vault state',()=>{
 const recs=new Map(),storage={getItem:k=>recs.get(k),setItem:(k,v)=>recs.set(k,v)};
 const model=createSurfaceModel({storage,tabs:[{id:'drive',label:'Drive'},{id:'help',label:'Help'}]});
 model.registerCanonicalTab('drive','Drive');model.registerCanonicalTab('help','Help');
 let config=saveDock(storage,'dock',{mode:'float',secondary:'help',ratio:.38,x:.5,y:.3,vault:'excluded'});
 model.setWorkspaceDock(()=>config,value=>config=value);
 assert.equal(model.saveWorkspaceLayout('Reading'), 'ok');
 config=normalizeDock({mode:'single'});
 assert.equal(model.restoreWorkspaceLayout('Reading'),true);
 assert.equal(config.mode,'float');assert.equal(config.x,.5);
 assert.equal(loadDock(storage,'dock').secondary,'help');
 assert.ok(!String([...recs.values()]).includes('excluded'));
});
