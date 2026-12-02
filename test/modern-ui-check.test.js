import {createHistorySelection} from '../src/renderer/features/shell/history-selection.js';
import {createAccessDocument} from './helpers/local-access-dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {modernNativeObservation,modernBuildBinding} from '../scripts/local-headless-desktop-check.mjs';
import {matrix,workspaceStates,makeWorkspacePlan,makeDialogPlan,makeClearPlan,makeRestorePlan,assertMeasurement,makeProbeReceipt,runModernPhase,layoutExpression,settledMotionExpression,observedRuntime} from '../scripts/modern-ui-check.mjs';

const launch={outputRoot:path.resolve('evidence-owned/output'),cdp:{port:9333,expectedUrl:'file:///C:/owned/resources/app.asar/src/renderer/index.html'}};
const probeEvidence={observe:async()=>({}),persist:async({measurements})=>measurements.length};
const receipt=path.resolve('evidence-owned/lifecycle.json');
test('matrix explicitly covers all 48 renderer tuples and each workspace state',()=>{
 assert.equal(matrix.length,48);assert.equal(new Set(matrix.map(JSON.stringify)).size,48);
 for(const tuple of matrix){const plan=makeWorkspacePlan({launch,receipt,tuple});assert.equal(plan.startupOwnershipAttempts,3);assert.ok(plan.steps.length<=100);assert.equal(plan.steps.filter(step=>step.op==='capture').length,workspaceStates.length);assert.equal(plan.steps[0].op,'poll');assert.ok(plan.steps.some(step=>step.op==='poll'&&step.expression.includes('devicePixelRatio')));assert.deepEqual(plan.steps.find(step=>step.op==='emulate'),{id:plan.steps.find(step=>step.op==='emulate').id,op:'emulate',width:tuple.width,height:tuple.height,scale:tuple.scale,mobile:false,touch:false});}
});
test('generated plans have unique preparation and measured-state step identifiers',()=>{
 const unique=plan=>assert.equal(new Set(plan.steps.map(step=>step.id)).size,plan.steps.length,'Every step identifier must be unique');
 for(const tuple of [matrix[0],matrix.at(-1)]) {
  const plans=[makeWorkspacePlan({launch,receipt,tuple}),makeDialogPlan({launch,receipt,tuple}),...['workspace','dialog'].map(phase=>makeClearPlan({launch,receipt,phase,tuple}))];
  for(const plan of plans)unique(plan);
  const workspace=plans[0],original=structuredClone(workspace);
  const preparation=workspace.steps.filter(step=>step.id.includes('-prepare-settings'));
  assert.equal(preparation.length,2);
  for(const step of preparation)step.id=step.id.replace('-prepare-settings','-settings');
  assert.throws(()=>unique(workspace));
  unique(original);
  assert.deepEqual(original.steps.filter(step=>step.op==='capture'),workspace.steps.filter(step=>step.op==='capture'));
 }
});

test('dialog plans require a real locked state and never submit or inject a bridge',()=>{
 for(const tuple of matrix){const plan=makeDialogPlan({launch,receipt,tuple});assert.ok(plan.steps[0].expression.includes('locked-state'));assert.equal(plan.steps.filter(step=>step.op==='capture').length,3);assert.equal(plan.steps.at(-2).selector,'#dialog-cancel');assert.ok(plan.steps.every(step=>step.selector!=='#dialog-submit'));assert.doesNotMatch(JSON.stringify(plan),/window[.]drive\s*=/);}
});
test('clear plans cover 13 current fields with real input and focus assertions',()=>{
 const plans=['workspace','dialog'].map(phase=>makeClearPlan({launch,receipt,phase,tuple:matrix[0]}));
 const clears=plans.flatMap(plan=>plan.steps.filter(step=>step.op==='click'&&step.selector.endsWith('> .field-clear')));
 assert.equal(clears.length,13);assert.equal(new Set(clears.map(step=>step.selector)).size,13);
 for(const plan of plans){assert.ok(plan.steps.length<=100);assert.ok(plan.steps.every(step=>step.selector!=='#dialog-submit'));assert.equal(plan.steps.filter(step=>step.id.endsWith('-empty-focused')).length,plan.steps.filter(step=>step.op==='click'&&step.selector.endsWith('> .field-clear')).length);}
});
test('each clear plan establishes its explicit tuple before field mutations and captures',()=>{
 for(const phase of ['workspace','dialog']) {
  for(const tuple of [undefined,null,{...matrix[0],height:752},{...matrix[0],scale:3}])assert.throws(()=>makeClearPlan({launch,receipt,phase,tuple}));
  for(const tuple of [matrix[0],matrix.at(-1)]) {
   const plan=makeClearPlan({launch,receipt,phase,tuple});
   const emulate=plan.steps.findIndex(step=>step.op==='emulate');
   const ready=plan.steps.findIndex(step=>step.id===`clear-${phase}-tuple`);
   assert.equal(emulate,0);assert.ok(ready>emulate);
   assert.deepEqual({...plan.steps[emulate],id:null},{id:null,op:'emulate',width:tuple.width,height:tuple.height,scale:tuple.scale,mobile:false,touch:false});
   const expression=plan.steps[ready].expression;
   assert.equal(vm.runInNewContext(expression,{innerWidth:tuple.width,innerHeight:tuple.height,devicePixelRatio:tuple.scale,document:{documentElement:{dataset:{theme:tuple.theme}},querySelector:()=>({value:tuple.language})}}),true);
   assert.equal(vm.runInNewContext(expression,{innerWidth:tuple.width,innerHeight:752,devicePixelRatio:1.5,document:{documentElement:{dataset:{theme:tuple.theme}},querySelector:()=>({value:tuple.language})}}),false);
   for(const [index,step] of plan.steps.entries())if(step.id.endsWith('-enter')||step.op==='capture')assert.ok(index>ready);
   if(phase==='dialog') {
    const locked=plan.steps.findIndex(step=>step.id==='clear-dialog-ready');
    const opened=plan.steps.findIndex(step=>step.id==='clear-dialog-open');
    const field=plan.steps.findIndex(step=>step.id==='clear-storage-enter');
    assert.ok(ready<locked&&locked<opened&&opened<field);assert.match(plan.steps[locked].expression,/locked-state/);
   } else assert.ok(plan.steps.findIndex(step=>step.id==='clear-mounted')<plan.steps.findIndex(step=>step.id==='clear-file-search-enter'));
  }
 }
});
function measurement(){return {matchedCount:1,chosenIndex:0,viewport:{width:1180,height:850,scale:1},pageOverflow:false,fields:[{buttonCount:1,buttonType:'button',hasLabel:true,width:44,height:44,insideField:true}],elements:[{rect:{width:500,height:400}}]};}
test('layout checks reject undersized clear targets, overflow and mismatched scale',()=>{
 assert.equal(assertMeasurement(measurement(),matrix[0]),true);
 for(const mutate of [value=>value.fields[0].width=43,value=>value.fields[0].insideField=false,value=>value.fields[0].hasLabel=false,value=>value.pageOverflow=true,value=>value.viewport.scale=1.25,value=>value.matchedCount=0]){const value=measurement();mutate(value);assert.throws(()=>assertMeasurement(value,matrix[0]));}
});
test('probe receipt refuses missing independently observed ownership before file access',async()=>{
 await assert.rejects(makeProbeReceipt({binding:{sourceCommit:'a'.repeat(40)},observation:{sourceStartCommit:'a'.repeat(40),sourceEndCommit:'a'.repeat(40)},measurement:measurement(),tuple:matrix[0]}));
});

test('opt-in runner records every tuple, restores defaults and retains exact evidence limits',async()=>{
 const records=[],events=[],plans=[];let viewport={width:1180,height:850,scale:1};
 const executePlan=async plan=>{plans.push(plan);const metrics=plan.steps.find(step=>step.op==='emulate');if(metrics)viewport={width:metrics.width,height:metrics.height,scale:metrics.scale};return {results:plan.steps.map(step=>({...step,value:step.id?.endsWith('-measure')?{...measurement(),viewport}:null}))};};
 for(const phase of ['workspace','dialog']){
  const result=await runModernPhase({launch,receipt,phase,executePlan,probeEvidence,report:event=>events.push(event),record:async event=>records.push(event)});
  assert.equal(result.tuplesVerified,48);assert.equal(result.clearControlsVerified,true);assert.equal(result.physicalWindowsDisplayScaleVerified,false);assert.equal(result.probeReceiptsVerified,true);
  assert.deepEqual(viewport,{width:1180,height:850,scale:1});
 }
 assert.equal(events.filter(event=>event.state==='modern-ui-verified'&&event.kind==='matrix').length,96);
 assert.equal(records.filter(event=>event.kind==='matrix').length,96);
 assert.equal(Object.hasOwn(plans.at(-1),'startupOwnershipAttempts'),false);
 for(const p of plans.filter(p=>p.steps.some(step=>step.id==='modern-recovery-dialog')))assert.equal(Object.hasOwn(p,'startupOwnershipAttempts'),false);
 assert.ok(plans.at(-1).steps.some(step=>step.selector==='#language-setting'&&step.text==='en'));
});

test('first geometry failure preserves measurements and stops before later tuples while restoring',async()=>{
 const records=[],plans=[];let viewport={width:1180,height:850,scale:1};
 const executePlan=async plan=>{plans.push(plan);const metrics=plan.steps.find(step=>step.op==='emulate');if(metrics)viewport={width:metrics.width,height:metrics.height,scale:metrics.scale};return {results:plan.steps.map(step=>({...step,value:step.id?.endsWith('-measure')?{...measurement(),viewport,pageOverflow:true}:null}))};};
 await assert.rejects(runModernPhase({launch,receipt,phase:'workspace',executePlan,probeEvidence,report:()=>{},record:async event=>records.push(event)}));
 assert.equal(records[0].kind,'clear-controls');assert.ok(records[0].measurements.length>0);assert.equal(records[1].status,'failed');
 assert.equal(plans.length,3);assert.deepEqual(viewport,{width:1180,height:850,scale:1});
});

test('a 44 px clear control escaping only vertically is rejected by the actual measurement expression',()=>{
 const rect={x:0,y:0,left:0,top:0,right:200,bottom:48,width:200,height:48};
 const input={id:'sample',type:'text',getBoundingClientRect:()=>rect};
 const button={type:'button',getAttribute:()=> 'Clear',getBoundingClientRect:()=>({...rect,x:154,left:154,right:198,y:20,top:20,bottom:64,width:44,height:44})};
 const target={matches:()=>true,parentElement:null,getClientRects:()=>[rect],getBoundingClientRect:()=>rect,querySelector:selector=>selector==='.field-clear'?button:input,querySelectorAll:selector=>selector==='.field-clear'?[button]:[]};
 const result=vm.runInNewContext(layoutExpression('#sample'),{document:{querySelectorAll:()=>[target],documentElement:{scrollWidth:1180}},getComputedStyle:()=>({display:'flex'}),innerWidth:1180,innerHeight:850,devicePixelRatio:1});
 assert.equal(result.fields[0].width,44);assert.equal(result.fields[0].height,44);assert.equal(result.fields[0].insideField,false);
 assert.throws(()=>assertMeasurement(result,matrix[0]));
});

test('archive readiness stays loading until current rows and retention controls finish',async()=>{
 const source=await fs.readFile(new URL('../src/renderer/app.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('async function loadArchive(kind)'),source.indexOf('async function renderArchive(kind)'));
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,{dataset:{},replaceChildren(){},setAttribute(name,value){this[name]=value;}});return elements.get(id);};
 const requests=[];let finishRender;
 const historyDocument=createAccessDocument(),historySelection=createHistorySelection({host:historyDocument.body});
 const context={boardPanels:null,historySelection,historyRetentionDraft:false,archiveRequests:{history:0,recycle:0},archiveRows:{history:[],recycle:[]},state:{locked:false,preferences:{historyRetentionDays:90}},$:get,api:{history:()=>new Promise(resolve=>requests.push(resolve))},renderArchive:()=>new Promise(resolve=>{finishRender=resolve;}),setArchiveMessage(){},showError(){},t:value=>value,view:'drive',observeViewReady:async()=>{}};
 vm.createContext(context);vm.runInContext(body+';this.load=loadArchive',context);
 const first=context.load('history');assert.equal(get('view-history').dataset.archiveState,'loading');
 const second=context.load('history');requests[0]([]);await first;assert.equal(get('view-history').dataset.archiveState,'loading');
 requests[1]([]);await Promise.resolve();await Promise.resolve();assert.equal(get('view-history').dataset.archiveState,'loading');
 finishRender();await second;assert.equal(get('history-retention').value,'90');assert.equal(get('view-history').dataset.archiveState,'ready');
 assert.equal(get('view-history').dataset.archiveCompletedRequest,get('view-history').dataset.archiveRequest);
 const plan=makeWorkspacePlan({launch,receipt,tuple:matrix[0]});
 for(const view of ['history','recycle'])assert.ok(plan.steps.some(step=>step.op==='poll'&&step.id.endsWith(view+'-ready')&&step.expression.includes('archiveCompletedRequest')&&step.expression.includes('archiveRendered')));
});

function runtimeFixture(){return {ok:true,targetCount:1,exactUrl:launch.cdp.expectedUrl,runtimeObservation:{version:1,requested:true,enabled:true,complete:true,startedAt:'2026-10-09T20:00:00Z',endedAt:'2026-10-09T20:00:03Z',coverage:'cdp-plan-interval',startupHistoryObserved:false,mappingVersion:1,consoleErrorCount:0,unhandledExceptionCount:0,pageErrorCount:0,invalidEventCount:0,interruptionCode:null,binding:{helperSha256:'a'.repeat(64),launchReceiptSha256:'b'.repeat(64)}}};}
test('runtime acceptance rejects absent, partial, positive, wrong-bound and out-of-interval observations',()=>{
 const captures=[{startedAt:'2026-10-09T20:00:01Z',capturedAt:'2026-10-09T20:00:02Z'}],expected={exactUrl:launch.cdp.expectedUrl,helperSha256:'a'.repeat(64),launchReceiptSha256:'b'.repeat(64)};
 assert.equal(observedRuntime(runtimeFixture(),captures,expected).consoleErrorCount,0);
 for(const change of [value=>delete value.runtimeObservation,value=>value.runtimeObservation.enabled=false,value=>value.runtimeObservation.complete=false,value=>value.runtimeObservation.consoleErrorCount=null,value=>value.runtimeObservation.pageErrorCount=1,value=>value.runtimeObservation.unhandledExceptionCount=1,value=>value.runtimeObservation.invalidEventCount=1,value=>value.runtimeObservation.startupHistoryObserved=true,value=>value.runtimeObservation.binding.helperSha256='c'.repeat(64),value=>value.runtimeObservation.binding.launchReceiptSha256='c'.repeat(64),value=>value.runtimeObservation.startedAt='2026-10-09T20:00:02Z',value=>value.runtimeObservation.endedAt='2026-10-09T20:00:01Z',value=>value.targetCount=2]){const value=runtimeFixture();change(value);assert.throws(()=>observedRuntime(value,captures,expected));}
});
test('native observation rejects absent or different HWND owner and profile/target contamination',()=>{
 const runRoot=path.resolve('evidence-owned'),executable=path.resolve('owned/App.exe'),profile=path.join(runRoot,'profile');
 const args={launch:{executable,runRoot,arguments:[`--verification-profile=${profile}`],cdp:launch.cdp},sourceCommit:'a'.repeat(40),launchReceiptSha256:'b'.repeat(64),processSha256:'c'.repeat(64),profileResolved:profile,inspection:{ok:true,targetCount:1,exactUrl:launch.cdp.expectedUrl},state:{created:true,cleaned:false,desktop:'owned-hidden',hwnd:100,runRoot,cdp:launch.cdp},window:{client_ok:true,desktop:'owned-hidden',hwnd:100,width:1180,height:850,title:'Material File Encryptor',class:'Chrome_WidgetWin_1',observedAt:'2026-10-09T20:00:00Z',windowProcess:{pid:123,creationDate:'2026-10-09T19:00:00Z',executablePath:executable}}};
 args.native={client_ok:true,hwnd:100,desktop:'owned-hidden',process:args.window.windowProcess,processSha256:'c'.repeat(64),clientRect:{width:1164,height:812},dpi:96,scaleKind:'current-window-effective-dpi',physicalScaleMatrixVerified:false,observedAt:args.window.observedAt};
 assert.equal(modernNativeObservation(args).target.pid,123);
 for(const change of [value=>delete value.native,value=>value.native.processSha256='d'.repeat(64),value=>value.native.clientRect.width=0,value=>delete value.window.windowProcess,value=>value.window.hwnd=200,value=>value.window.windowProcess.executablePath=path.resolve('other.exe'),value=>value.profileResolved=path.resolve('unowned'),value=>value.inspection.targetCount=2,value=>value.state.cleaned=true,value=>value.window.observedAt=null]){const value=structuredClone(args);change(value);assert.throws(()=>modernNativeObservation(value));}
});

test('build binding rejects stale source, dirty or failed builds and wrong executable/archive hashes',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'modern-binding-test-'));
 try {
  const executable=path.join(root,'fixture.exe'),buildReceiptPath=path.join(root,'build.json');await fs.writeFile(executable,'test fixture, not an executable');
  const sha=createHash('sha256').update(await fs.readFile(executable)).digest('hex'),sourceCommit='a'.repeat(40),asar='b'.repeat(64);
  const build={sourceCommit,sourceEndCommit:sourceCommit,sourceClean:true,buildExitCode:0,installerExitCode:0,artifactPath:executable,artifactSha256:sha,asarSha256:asar};
  const bind=()=>modernBuildBinding({buildReceiptPath,sourceCommit,executable,resourceHashes:{asar}});
  await fs.writeFile(buildReceiptPath,JSON.stringify(build));assert.equal((await bind()).artifactSha256,sha);
  for(const patch of [{sourceCommit:'c'.repeat(40)},{sourceEndCommit:'c'.repeat(40)},{sourceClean:false},{buildExitCode:1},{installerExitCode:1},{artifactSha256:'d'.repeat(64)},{asarSha256:'d'.repeat(64)}]){await fs.writeFile(buildReceiptPath,JSON.stringify({...build,...patch}));await assert.rejects(bind());}
  await assert.rejects(modernBuildBinding({sourceCommit,executable,resourceHashes:{asar}}));
 } finally {await fs.rm(root,{recursive:true,force:true});}
});

test('modern dialog and clear attachments retry proof, restoration removes opt-in',()=>{
 for(const p of [makeDialogPlan({launch,receipt,tuple:matrix[0]}),makeClearPlan({launch,receipt,phase:'workspace',tuple:matrix[0]}),makeClearPlan({launch,receipt,phase:'dialog',tuple:matrix[0]}),makeRestorePlan({launch,receipt,phase:'start'})])assert.equal(p.startupOwnershipAttempts,3);
 assert.equal(Object.hasOwn(makeRestorePlan({launch,receipt,phase:'end',purpose:'recovery'}),'startupOwnershipAttempts'),false);
});

test('clear minimum allows only tiny floating arithmetic without changing raw rectangles',()=>{
 for(const size of [44,43.99998474121094,43.9999]){const value=measurement();value.fields[0].height=size;assert.equal(assertMeasurement(value,matrix[0]),true);assert.equal(value.fields[0].height,size);}
 for(const size of [43.999,43.99,43,0,NaN,Infinity,'44'])for(const axis of ['width','height']){const value=measurement();value.fields[0][axis]=size;assert.throws(()=>assertMeasurement(value,matrix[0]));}
});
function motionFixture(){
 const ancestor={getClientRects:()=>[{}],contains:element=>element===target},target={getClientRects:()=>[{}],contains:element=>element===descendant},descendant={getClientRects:()=>[{}],contains:()=>false},unrelated={getClientRects:()=>[{}],contains:()=>false};
 let animations=[];const context={document:{querySelectorAll:()=>[target],getAnimations:()=>animations}};
 return {context,ancestor,target,descendant,unrelated,setAnimations:value=>animations=value};
}
test('measurement readiness waits for visible ancestor and descendant motion including pending and paused effects',()=>{
 const fixture=motionFixture(),expression=settledMotionExpression('#owned');
 for(const element of [fixture.ancestor,fixture.target,fixture.descendant]){
  const animation={effect:{target:element},playState:'running',pending:false};fixture.setAnimations([animation]);assert.equal(vm.runInNewContext(expression,fixture.context),false);
  animation.playState='finished';animation.pending=true;assert.equal(vm.runInNewContext(expression,fixture.context),false);
  animation.pending=false;animation.playState='paused';assert.equal(vm.runInNewContext(expression,fixture.context),false);
  animation.playState='finished';assert.equal(vm.runInNewContext(expression,fixture.context),true);
 }
 fixture.setAnimations([{effect:{target:fixture.unrelated},playState:'running'}]);assert.equal(vm.runInNewContext(expression,fixture.context),true);
 delete fixture.context.document.getAnimations;assert.equal(vm.runInNewContext(expression,fixture.context),false);
});
test('every modern measurement and paired capture is preceded by bounded settled-motion polling',()=>{
 for(const p of [makeWorkspacePlan({launch,receipt,tuple:matrix[0]}),makeDialogPlan({launch,receipt,tuple:matrix[0]}),...['workspace','dialog'].map(phase=>makeClearPlan({launch,receipt,phase,tuple:matrix[0]}))]){
  assert.equal(p.timeoutMs,90000);
  for(const [index,step]of p.steps.entries())if(step.id.endsWith('-measure')){assert.equal(p.steps[index-1].op,'poll');assert.equal(p.steps[index-1].equals,true);assert.equal(p.steps[index-1].intervalMs,100);assert.ok(p.steps[index-1].id.endsWith('-motion-settled'));assert.equal(p.steps[index+1].op,'capture');}
 }
});
test('unsettled motion deadline stays unsuccessful before measurement or capture',async()=>{
 const records=[];let captured=0,measured=0;
 const fixture=motionFixture();fixture.setAnimations([{effect:{target:fixture.ancestor},playState:'running'}]);
 const executePlan=async p=>{for(const step of p.steps){if(step.id.endsWith('-motion-settled')){for(let i=0;i<3;i++)assert.equal(vm.runInNewContext(step.expression,fixture.context),false);throw Object.assign(new Error('PLAN_TIMEOUT'),{code:'PLAN_TIMEOUT'});}if(step.op==='capture')captured++;if(step.id.endsWith('-measure'))measured++;}return {results:[]};};
 await assert.rejects(runModernPhase({launch,receipt,phase:'workspace',executePlan,probeEvidence,report:()=>{},record:async event=>records.push(event)}),/PLAN_TIMEOUT/);assert.equal(captured,0);assert.equal(measured,0);assert.ok(records.some(row=>row.status==='failed'&&row.reason==='PLAN_EXECUTION_FAILED'));
});
