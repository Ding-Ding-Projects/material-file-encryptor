import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDock,partitionWorkspace,resolveDock,loadDock,saveDock} from '../src/shared/surface/workspace-dock-state.js';
import {createSurfaceModel} from '../src/shared/surface/model.js';

test('untrusted persisted layout cannot add a page or unbounded geometry',()=>{
 const v=normalizeDock({mode:'float',secondary:'vault-secret/path',ratio:42,x:-1,y:Infinity,max:'yes',vaultContents:'discard'});
 assert.deepEqual(v,{mode:'float',secondary:'help',group:'',ratio:.65,x:.04,y:.09,max:false,extra:[]});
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

test('independent panes tile without overlap and floating panes remain inside the workspace',()=>{
 const frames=partitionWorkspace({x:0,y:70,width:1200,height:800},[
  {mode:'right',secondary:'history',ratio:.3},{mode:'down',secondary:'recycle',ratio:.3},{mode:'float',secondary:'help',x:.9,y:.9}
 ]);
 assert.equal(frames.placed.length,3);
 const [first,second,float]=frames.placed.map(x=>x.rect);
 assert.ok(first.x>frames.primary.x+frames.primary.width);
 assert.ok(second.y>frames.primary.y+frames.primary.height);
 assert.ok(float.x>=0&&float.x+float.width<=1200&&float.y>=70&&float.y+float.height<=870);
 const small=partitionWorkspace({x:0,y:0,width:300,height:250},[{mode:'right',secondary:'history'}]);
 assert.equal(small.placed.length,0);
 assert.equal(normalizeDock({secondary:'help',extra:[{mode:'float',secondary:'help'},{mode:'down',secondary:'history'},{mode:'float',secondary:'history'}]}).extra.length,1);
});
