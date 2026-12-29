import test from 'node:test';
import assert from 'node:assert/strict';
class Node {
 constructor(tag){this.localName=tag;this.disabled=false;this.children=[];this.attributes={};this.listeners={};this.dataset={};}
 append(...values){this.children.push(...values);}replaceChildren(...values){this.children=values;}attachShadow(){return this.shadowRoot=new Node('shadow');}setAttribute(name,value){this.attributes[name]=value;}addEventListener(name,fn){this.listeners[name]=fn;}remove(){this.removed=true;}focus(){this.focused=true;}
}
globalThis.HTMLElement=Node;globalThis.CSSStyleSheet=class{replaceSync(){}};globalThis.customElements={map:new Map(),get(key){return this.map.get(key);},define(key,value){this.map.set(key,value);}};globalThis.document={createElement:tag=>customElements.get(tag)?new (customElements.get(tag))():new Node(tag)};
const {StorageMaintenance}=await import('../src/renderer/features/storage-maintenance/index.js');
const diagnostics={targetPartSizeBytes:83886080,pendingPackingFiles:2,activeWriters:1,packingRunning:false,packingError:null,currentReferencedParts:5,currentReferencedBytes:400,historicalOnlyParts:3,historicalOnlyBytes:200,temporaryFiles:0,temporaryBytes:0};
test('registry tools and storage maintenance stay reachable, folded once into Advanced even without an unlocked vault',()=>{
 const panel=new StorageMaintenance();
 const children=panel.shadowRoot.children;
 assert.ok(children.indexOf(panel.advanced)>=0);
 assert.equal(children.includes(panel.heading),false,'packing no longer sits under the backup table');
 assert.equal(panel.advanced.children.at(-1),panel.maintenance,'packing is the last folded section');
 assert.ok(panel.maintenance.children.includes(panel.heading));
 assert.equal(panel.size.localName,'md-outlined-text-field','a Material field, not a raw number input with a stray track');
 assert.equal(panel.advanced.localName,'section','the advanced tools are a tabbed area, no longer a folded block');
 const folded=panel.advanced.children;
 assert.equal(folded[0],panel.advancedLabel);assert.equal(panel.advancedLabel.localName,'h2');assert.match(panel.advancedLabel.textContent,/Advanced/);
 assert.deepEqual(panel.tabNames,['signin','schedule','oneoff','maintenance','vault','conflicts']);assert.equal(panel.tabList.attributes.role,'tablist');
 for(const name of panel.tabNames)assert.equal(panel.tabButtons[name].attributes.role,'tab');
 for(const child of [panel.registryPanel,panel.conflictsPanel,panel.imagePanel]){assert.equal(folded.filter(node=>node===child).length,1);assert.equal(children.includes(child),false);}
 assert.equal(panel.registryPanel.loginPanel.root.hidden,undefined);
 assert.ok(panel.registryPanel.fields.repository);
 assert.ok(panel.registryPanel.buttons.restore);
 assert.equal(panel.pack.disabled,true);
});
test('completed packing retains pending writer diagnostics and uses exact numeric target',async()=>{
 const panel=new StorageMaintenance();let submitted;
 panel.services={storageDiagnostics:async()=>diagnostics,operations:async()=>[{kind:'packing',operationId:'op',state:'completed',phase:'completed',bytesCompleted:100,totalBytes:100}],startPacking:async value=>{submitted=value;}};
 await panel.refresh();assert.equal(panel.rows.pending.value.textContent,'2');assert.equal(panel.rows.writers.value.textContent,'1');assert.match(panel.message.textContent,/active writers/);assert.equal(panel.pack.disabled,false);
 panel.size.value='80';await panel.start();assert.deepEqual(submitted,{partSizeBytes:83886080});
 panel.setLanguage('yue');assert.equal(panel.heading.textContent,'儲存空間維護');
});
test('pending admission blocks duplicates and destroyed panels ignore late diagnostics',async()=>{
 const panel=new StorageMaintenance();let finish,calls=0;
 panel.services={storageDiagnostics:()=>{calls++;return new Promise(resolve=>{finish=resolve;});},operations:async()=>[]};
 const read=panel.refresh();await panel.refresh();assert.equal(calls,1);assert.equal(panel.pack.disabled,true);panel.destroy();finish(diagnostics);await read;assert.equal(panel.diagnostics,null);
});
test('invalid target never invokes native packing and failed diagnostics clear stale admission',async()=>{
 const panel=new StorageMaintenance();panel.diagnostics=diagnostics;panel.render();let calls=0;panel.services={startPacking:async()=>calls++,storageDiagnostics:async()=>{throw Error('locked');},operations:async()=>[]};panel.size.value='86';await panel.start();assert.equal(calls,0);assert.equal(panel.size.focused,true);await panel.refresh();assert.equal(panel.diagnostics,null);assert.equal(panel.pack.disabled,true);
});
test('cancel targets only the displayed packing operation and stays disabled while cancelling',async()=>{
 const panel=new StorageMaintenance();panel.diagnostics=diagnostics;panel.operations=[{kind:'packing',operationId:'pack-1',state:'running',phase:'packing',bytesCompleted:10,totalBytes:20}];let id;
 panel.services={cancelOperation:async value=>{id=value;},storageDiagnostics:async()=>diagnostics,operations:async()=>[{kind:'packing',operationId:'pack-1',state:'cancelling'}]};panel.render();panel.operationList.children[0].children[2].listeners.click();await new Promise(resolve=>setImmediate(resolve));assert.equal(id,'pack-1');assert.equal(panel.operationList.children[0].children[2].disabled,true);
});
test('durable pause preserves queued counts and Resume clears it through a new packing request',async()=>{
 const panel=new StorageMaintenance();let resumed=false,submitted;
 panel.services={storageDiagnostics:async()=>({...diagnostics,packingPaused:!resumed}),operations:async()=>[{kind:'packing',operationId:'old',state:'cancelled',phase:'packing'}],startPacking:async value=>{submitted=value;resumed=true;}};
 await panel.refresh();assert.equal(panel.pack.textContent,'Resume packing');assert.match(panel.message.textContent,/Queued files are retained/);assert.equal(panel.rows.pending.value.textContent,'2');assert.equal(panel.pack.disabled,false);
 panel.setLanguage('yue');assert.equal(panel.pack.textContent,'繼續整理');assert.match(panel.message.textContent,/排隊檔案會保留/);await panel.start();assert.deepEqual(submitted,{partSizeBytes:83886080});assert.equal(panel.diagnostics.packingPaused,false);assert.equal(panel.pack.textContent,'整理目前檔案');
});

test('sizes read in human units in both languages and carry help text',async()=>{
 const panel=new StorageMaintenance();
 panel.services={storageDiagnostics:async()=>({...diagnostics,currentReferencedParts:2,currentReferencedBytes:131144}),operations:async()=>[]};
 await panel.refresh();
 assert.equal(panel.rows.target.value.textContent,'80 MB');
 assert.equal(panel.rows.current.value.textContent,'2 parts · 128 KB');
 assert.doesNotMatch(panel.rows.target.value.textContent,/bytes|MiB|83886080/);
 assert.match(panel.size.attributes['data-help-text'],/85\.8 MB/);assert.equal(panel.size.attributes['suffix-text'],'MB');
 panel.setLanguage('yue');assert.equal(panel.rows.current.value.textContent,'2 個分段 · 128 KB');assert.match(panel.pack.attributes['data-help-text'],/分段/);
 panel.setLanguage('bilingual');assert.match(panel.heading.textContent,/Storage maintenance · 儲存空間維護/);
});

test('clearing unfinished copies previews first and reports only what the confirmed call deleted',async()=>{
 const panel=new StorageMaintenance();const calls=[];let confirmed=false,found=2;
 panel.services={storageDiagnostics:async()=>diagnostics,operations:async()=>[],previewUnfinishedCopies:async()=>{calls.push('preview');return {token:'t1',files:found,bytes:found*1048576};},clearUnfinishedCopies:async request=>{calls.push(request);return confirmed?{files:2,bytes:2097152,kept:0}:null;}};
 await panel.refresh();assert.equal(panel.clear.disabled,false);assert.equal(panel.clear.textContent,'Clear unfinished copies');
 await panel.clearCopies();assert.deepEqual(calls,['preview',{token:'t1',affected:'2 files · 2 MB'}]);assert.doesNotMatch(panel.message.textContent,/cleared/,'a declined confirmation reports nothing');
 confirmed=true;await panel.clearCopies();assert.equal(panel.message.textContent,'Unfinished copies cleared: 2 files · 2 MB');
 found=0;calls.length=0;await panel.clearCopies();assert.deepEqual(calls,['preview'],'nothing found never asks to delete');assert.match(panel.message.textContent,/No unfinished copies/);
});

test('file history reads its state from the drive and flips it',async()=>{
 const panel=new StorageMaintenance();let enabled=false;const calls=[];
 panel.services={storageDiagnostics:async()=>({...diagnostics,fileHistory:enabled}),operations:async()=>[],setFileHistory:async value=>{calls.push(value);enabled=value;}};
 await panel.refresh();assert.equal(panel.history.textContent,'Turn on file history');
 panel.history.listeners.click();await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,[true]);assert.equal(panel.history.textContent,'Turn off file history');
});
test('the explicit inherited-history repair reports the preserved folder and leaves matching history alone', async () => {
 const panel=new StorageMaintenance();
 let calls=0;
 panel.services={storageDiagnostics:async()=>diagnostics,operations:async()=>[],
  repairInheritedHistory:async()=>++calls===1?{repaired:true,archive:'history.orphaned-test'}:{repaired:false}};
 await panel.refresh();
 assert.equal(calls,0);
 assert.equal(panel.repair.disabled,false);
 await panel.repairHistory();
 assert.match(panel.message.textContent,/history\.orphaned-test/);
 await panel.repairHistory();
 assert.equal(calls,2);
 assert.equal(panel.message.textContent,'No inherited drive history was found.');
});

test('the advanced tabs show one panel at a time, remember the choice and move with the arrow keys',()=>{
 const store=new Map();globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
 try{
  const panel=new StorageMaintenance();
  assert.equal(panel.tab,'signin');assert.equal(panel.registryPanel.hidden,false);assert.equal(panel.maintenance.hidden,true);assert.equal(panel.imagePanel.hidden,true);assert.equal(panel.conflictsPanel.hidden,true);
  assert.equal(panel.tabButtons.signin.attributes['aria-selected'],'true');assert.equal(panel.tabButtons.vault.attributes['aria-selected'],'false');
  panel.showTab('vault');assert.equal(panel.imagePanel.hidden,false);assert.equal(panel.registryPanel.hidden,true);assert.equal(store.get('mfe.backupAdvancedTab'),'vault');
  panel.showTab('oneoff');assert.equal(panel.registryPanel.hidden,false);assert.equal(panel.registryPanel.groups.oneoff.hidden,false);assert.equal(panel.registryPanel.groups.signin.hidden,true);assert.equal(panel.registryPanel.groups.schedule.hidden,true);
  panel.showTab('nonsense');assert.equal(panel.tab,'oneoff','an unknown tab changes nothing');
  let prevented=false;panel.tabButtons.oneoff.listeners.keydown({key:'ArrowRight',preventDefault:()=>{prevented=true;}});assert.equal(prevented,true);assert.equal(panel.tab,'maintenance');
  panel.tabButtons.maintenance.listeners.keydown({key:'Home',preventDefault(){}});assert.equal(panel.tab,'signin');
  panel.tabButtons.signin.listeners.keydown({key:'End',preventDefault(){}});assert.equal(panel.tab,'conflicts');
  assert.equal(new StorageMaintenance().tab,'conflicts','the remembered tab opens next time');
 }finally{delete globalThis.localStorage;}
});

async function duplicatePanel(overrides={}) {
 const panel=new StorageMaintenance();
 for(const child of [panel.imagePanel,panel.registryPanel,panel.conflictsPanel])child.setVaultState=()=>{};
 const calls=[];
 panel.services={
  storageDiagnostics:async()=>diagnostics, operations:async()=>[],
  previewDuplicateCache:async()=>{calls.push('review');return {token:'preview-1',files:4,bytes:4194304};},
  confirmDuplicateCache:async(affected,anchor)=>{calls.push(affected);assert.equal(anchor,panel.duplicates);return true;},
  clearDuplicateCache:async token=>{calls.push(token);return {files:3,bytes:3145728,kept:1};},
  ...overrides
 };
 panel.setVaultState({sessionId:'drive-a',locked:false});
 await new Promise(resolve=>setImmediate(resolve));
 return {panel,calls};
}

test('duplicate review uses its own confirmation and reports only the rechecked outcome',async()=>{
 const {panel,calls}=await duplicatePanel();
 assert.equal(panel.duplicates.disabled,false);
 assert.ok(panel.duplicates!==panel.clear);
 await panel.reviewDuplicates();
 assert.equal(calls[0],'review');
 assert.match(calls[1],/4 parts · 4 MB.*Permanently.*Originals, cache-only parts and protected copies/);
 assert.equal(calls[2],'preview-1');
 assert.equal(panel.duplicateStatus.textContent,'Removed 3 parts · 3 MB. Kept after rechecking 1 part.');
 assert.equal(panel.duplicates.focused,true);
 panel.setLanguage('yue');
 assert.equal(panel.duplicates.textContent,'檢視重複快取');
 assert.match(panel.duplicateStatus.textContent,/已移除/);
 panel.setLanguage('bilingual');
 assert.match(panel.duplicates.textContent,/Review duplicate cache · 檢視重複快取/);
});

test('empty, invalid, cancelled or expired duplicate reviews never report a deletion',async()=>{
 for(const [override,expected] of [
  [{previewDuplicateCache:async()=>({files:0,bytes:0})},/No eligible/],
  [{previewDuplicateCache:async()=>({files:3,bytes:1})},/review the duplicate cache again/],
  [{confirmDuplicateCache:async()=>false},/Cancelled/],
  [{clearDuplicateCache:async()=>{throw Error('stale preview');}},/review the duplicate cache again/]
 ]){
  const {panel,calls}=await duplicatePanel(override);
  await panel.reviewDuplicates();
  assert.match(panel.duplicateStatus.textContent,expected);
  assert.ok(!calls.includes('preview-1'));
 }
});

test('pending reviews cannot be repeated or used after a lock, session change or disposal',async()=>{
 for(const change of [p=>p.setVaultState({sessionId:'drive-a',locked:true}),p=>p.setVaultState({sessionId:'drive-b',locked:false}),p=>p.setVaultState({sessionId:'drive-a',locked:false,cacheDir:'other'}),p=>p.destroy()]){
  let answer;
  const {panel,calls}=await duplicatePanel({confirmDuplicateCache:()=>new Promise(resolve=>{answer=resolve;})});
  const reviewing=panel.reviewDuplicates();
  assert.match(panel.duplicateStatus.textContent,/Checking cached/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(panel.duplicateStatus.textContent,/Waiting for confirmation/);
  assert.equal(panel.duplicates.disabled,true);
  await panel.reviewDuplicates();
  change(panel);
  answer(true);
  await reviewing;
  assert.deepEqual(calls,['review']);
  if(!panel.unlocked)assert.equal(panel.duplicates.disabled,true);
 }
});

test('disabled during packing and while clearing, including a final all-retained result',async()=>{
 const {panel,calls}=await duplicatePanel({storageDiagnostics:async()=>({...diagnostics,packingRunning:true})});
 assert.equal(panel.duplicates.disabled,true);
 await panel.reviewDuplicates();
 assert.deepEqual(calls,[]);
 let finish;
 const {panel:active}=await duplicatePanel({clearDuplicateCache:()=>new Promise(resolve=>{finish=resolve;})});
 const clearing=active.reviewDuplicates();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(active.duplicates.disabled,true);
 assert.match(active.duplicateStatus.textContent,/Clearing verified/);
 finish({files:0,bytes:0,kept:4});
 await clearing;
 assert.match(active.duplicateStatus.textContent,/Removed 0 parts · 0 B.*Kept after rechecking 4 parts/);
});
