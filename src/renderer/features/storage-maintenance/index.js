import {SurfaceElement, element, register, localized} from '../../../shared/surface/registry.js';
import {BACKUP_ADVANCED_LOOK} from './backup-advanced-look.js';
import {partBytes, operationProgress, activePacking, humanBytes} from './model.js';
import './vault-image-panel.js';
import './registry-panel.js';
import './registry-conflicts-panel.js';
import {mountHubOverview} from './hub-overview.js';

const COPY = {
 title:['Storage maintenance','儲存空間維護'], advanced:['Advanced: destinations, one-off backups, restore and storage maintenance','進階：目的地、單次備份、還原同儲存空間維護'], advancedNote:['Automatic backup handles everyday backups. These tools set a drive’s destination by hand, make a separate copy, restore a snapshot, resolve conflicts or repack the encrypted parts.','日常備份由自動備份負責。呢度嘅工具可以自己設定磁碟嘅目的地、另外備份一份、還原快照、處理衝突，或者重新整理加密分段。'], splitOpen:['Split storage and mirrors','分散存放同鏡像備份'], sharesOpen:['Shared files','已分享嘅檔案'], size:['Physical part size','實體分段大小'], sizeHelp:['The largest size of each encrypted part file. Smaller parts upload in smaller pieces; larger parts mean fewer files. Up to 85.8 MB.','每個加密分段檔案嘅最大大小。分段細啲，上載時每份都細啲；分段大啲，檔案數目就少啲。上限 85.8 MB。'], pack:['Pack current files','整理目前檔案'], packHelp:['Rewrites the current files into parts of the size above. Older versions keep their parts until they expire.','將目前嘅檔案按上面嘅大小重新寫入分段。舊版本會保留佢哋嘅分段，直至到期。'], refresh:['Refresh storage','重新整理儲存狀態'], cancel:['Cancel and pause queued packing','取消並暫停排隊整理'], resume:['Resume packing','繼續整理'], paused:['Packing is paused. Queued files are retained. Resume packing to continue.','整理已暫停，排隊檔案會保留。請按繼續整理以恢復。'], unavailable:['Unlock the drive to inspect storage.','請解鎖磁碟以查看儲存狀態。'],
 current:['Current referenced parts','目前引用的分段'], history:['Parts retained only by history','僅由歷史版本保留的分段'], temporary:['Temporary files','暫存檔案'], pending:['Queued files','排隊中的檔案'], writers:['Active writers','正在寫入的檔案'], target:['Saved physical part target','已儲存的實體分段目標'], idle:['No packing operation is active.','目前沒有進行中的整理工作。'], busy:['Packing waits for active writers to release their files.','整理會等候寫入中的檔案釋放。'], note:['Packing updates current file references. Historical parts stay retained while versions reference them. Parts are not padded to the target size.','整理會更新目前檔案的引用。歷史版本仍然引用的分段會保留。分段不會填充至目標大小。'], repair:['Repair inherited drive history','修復沿用咗嘅舊磁碟歷史'],repairHelp:['Unmount this unlocked folder drive first. If the recorded history belongs to another drive, keep it in a separate folder and start fresh history here.','請先卸載已解鎖嘅資料夾磁碟。如果歷史屬於另一個磁碟，會另存原有歷史，再喺呢度記錄新歷史。'],repaired:['Previous drive history preserved in','舊磁碟歷史已保留喺'],noRepair:['No inherited drive history was found.','冇發現其他磁碟嘅歷史。'], queued:['Packing request accepted.','已接受整理要求。'], error:['Storage could not be read. Retry after unlocking the drive.','無法讀取儲存狀態。請解鎖磁碟後再試。'], invalid:['Enter a part size from 0.001 MB to 85.8 MB.','請輸入 0.001 MB 至 85.8 MB 之間嘅分段大小。'], files:['files','個檔案'], parts:['parts','個分段'], operation:['Packing operation','整理工作'], completed:['Completed','已完成'], cancelled:['Cancelled','已取消'], failed:['Failed','失敗'], running:['Running','進行中'], cancelling:['Cancelling','正在取消'], staging:['Staging','正在暫存'], packing:['Packing','正在整理'], publication:['Publishing references','正在發佈引用'], loading:['Reading storage…','正在讀取儲存狀態…']
};
Object.assign(COPY, {
 tab_signin:['Sign in','登入'], tab_schedule:['Schedule','排程'], tab_oneoff:['One-off backup','單次備份'], tab_maintenance:['Maintenance','維護'], tab_vault:['Vault image','保險庫映像'], tab_conflicts:['Conflicts','衝突'],
 clearCopies:['Clear unfinished copies','清除未完成副本'], clearHelp:['Shows the cache files that nothing uses, then deletes them only after you confirm. Saved versions are kept.','先列出冇任何嘢用緊嘅快取檔案，你確認之後先刪除。已儲存版本會保留。'],
 reviewDuplicates:['Review duplicate cache','檢視重複快取'],
 duplicateHelp:['Check older cached encrypted parts against the originals in storage. Only verified duplicates can be cleared. Originals, cache-only parts and protected copies stay in place.','將較舊嘅加密快取分段同儲存位置嘅原件核對。只可清除已核實嘅重複副本。原件、只喺快取入面嘅分段同受保護副本都會保留。'],
 duplicatePreview:['Checking cached parts against storage…','核對緊快取分段同儲存位置嘅原件…'],
 duplicateConfirm:['Waiting for confirmation…','等緊你確認…'],
 duplicateClear:['Clearing verified duplicate parts…','清除緊已核實嘅重複分段…'],
 duplicateNone:['No eligible duplicate parts found.','冇搵到可以清除嘅重複分段。'],
 duplicateCancel:['Cancelled. No cached parts were removed.','已取消。冇移除快取分段。'],
 duplicateRetry:['Could not verify the result. Refresh storage and review the duplicate cache again.','未能確認結果。請重新整理儲存狀態，再檢視重複快取。'],
 duplicatePart:['part','個分段'],
 duplicateRemoved:['Removed','已移除'],
 duplicateKept:['Kept after rechecking','重新核對後保留'],
 duplicateScope:['Permanently remove these cached encrypted parts from this device?','要永久移除呢部裝置上嘅加密快取分段嗎？'],
 noCopies:['No unfinished copies were found.','冇搵到未完成副本。'],
 historyOn:['Turn on file history','開啟檔案歷史'], historyOff:['Turn off file history','關閉檔案歷史'], historyHelp:['File history keeps automatic saved versions and activity records. The Recycle Bin works either way, and turning it off deletes nothing.','檔案歷史會保留自動儲存版本同活動紀錄。資源回收筒點都照用，關閉亦唔會刪除任何嘢。'], cleared:['Unfinished copies cleared:','已清除未完成副本：']
});
const STYLE = '.metrics{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 16px;margin:0}.metrics dt,.metrics dd{margin:0;overflow-wrap:anywhere}.metrics dd{font-variant-numeric:tabular-nums}.operations{max-height:32dvh;overflow:auto;overscroll-behavior:contain}.operations{display:grid;gap:4px}.operation{padding:12px 16px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container);animation:ba-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}h2,h3,p{overflow-wrap:anywhere}.maintenance{display:grid;gap:12px;margin-top:16px;padding:20px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-low)}.maintenance h3{margin:0;font-size:16px}.maintenance p{margin:0}.maintenance .note{color:var(--md-sys-color-on-surface-variant)}.settings{display:flex;flex-wrap:wrap;gap:12px;align-items:center}.settings md-outlined-text-field{flex:0 1 220px}details.advanced{margin:8px 0 16px;border:0;border-radius:var(--shape-corner-large,16px);padding:0 16px;background:var(--md-sys-color-surface-container);transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-medium,400ms) var(--motion-emphasized)}details.advanced[open]{border-radius:var(--shape-corner-extra-large,28px);padding-bottom:16px;background:var(--md-sys-color-surface-container-low)}details.advanced>summary{cursor:pointer;min-height:56px;display:flex;align-items:center;font-weight:500;list-style-position:inside;border-radius:var(--shape-corner-large,16px);transition:color var(--motion-control-duration,180ms) var(--motion-emphasized)}details.advanced>summary:hover{color:var(--md-sys-color-primary)}details.advanced>summary:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}@media(prefers-reduced-motion:reduce){.operation,details.advanced,details.advanced>summary{animation:none!important;transition:none!important}}:host-context([data-motion=off]) :is(.operation,details.advanced,details.advanced>summary),:host-context([data-motion=reduced]) :is(.operation,details.advanced,details.advanced>summary),:host-context([data-low-stimulation=true]) :is(.operation,details.advanced,details.advanced>summary){animation:none!important;transition:none!important}.advanced-note{margin:0 0 8px;color:var(--md-sys-color-on-surface-variant)}';
const help = (node, value) => { node.setAttribute('data-help-text', value); node.setAttribute('aria-description', value); };

export class StorageMaintenance extends SurfaceElement {
 constructor() {
  super();this.services={};this.translateText=value=>value;this.generation=0;this.disposed=false;this.pending=false;this.diagnostics=null;this.operations=[];
  this.style(STYLE+BACKUP_ADVANCED_LOOK+`
   .maintenance,.maintenance .settings{min-width:0}
   #review-duplicate-cache{max-width:100%;min-height:48px;--md-outlined-button-container-height:auto;white-space:normal;overflow-wrap:anywhere}
   #duplicate-cache-status:empty{display:none}
  `);
  this.heading=element('h3',{id:'storage-maintenance-title'});this.message=element('p',{role:'status','aria-live':'polite'});this.note=element('p',{class:'note'});this.metrics=element('dl',{class:'metrics'});this.rows={};
  for(const key of ['target','current','history','temporary','pending','writers']){const label=element('dt'),value=element('dd');this.rows[key]={label,value};this.metrics.append(label,value);}
  // A Material text field, so the value reads in megabytes with a suffix and no browser spinner track.
  this.size=element('md-outlined-text-field',{type:'number',value:'80',min:'0.0009765625',max:'85.8306884765625',step:'any','suffix-text':'MB','no-spinner':''});this.size.addEventListener('input',()=>{this.sizeEdited=true;});
  this.pack=element('md-filled-button');this.pack.addEventListener('click',()=>void this.start());this.reload=element('md-outlined-button');this.reload.addEventListener('click',()=>void this.refresh());
  this.clear=element('md-outlined-button');this.clear.addEventListener('click',()=>void this.clearCopies());
  this.duplicates=element('md-outlined-button',{id:'review-duplicate-cache','aria-describedby':'duplicate-cache-help'});
  this.duplicates.addEventListener('click',()=>void this.reviewDuplicates());
  this.duplicateHelp=element('p',{class:'note',id:'duplicate-cache-help'});
  this.duplicateStatus=element('p',{id:'duplicate-cache-status',role:'status','aria-live':'polite'});
  this.repair=element('md-outlined-button');this.repair.addEventListener('click',()=>void this.repairHistory());
  this.history=element('md-outlined-button');this.history.addEventListener('click',()=>{if(!this.history.disabled)void this.act(()=>this.services.setFileHistory(this.diagnostics.fileHistory===false));});
  this.conflictsPanel=element('mfe-registry-conflicts-panel');this.registryPanel=element('mfe-registry-storage-panel');this.imagePanel=element('mfe-vault-image-panel');this.operationList=element('div',{class:'operations'});this.splitLink=element('md-text-button');this.splitLink.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('mfe:open-split-storage')));this.sharesLink=element('md-text-button',{id:'storage-shared-files'});this.sharesLink.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('mfe:open-shared-files')));
  // Packing is a rare, technical task, so it lives at the end of the folded Advanced block instead of under the backup table.
  this.maintenance=element('section',{class:'maintenance','aria-labelledby':'storage-maintenance-title'},[this.heading,this.message,this.metrics,element('div',{class:'settings'},[this.size,this.pack,this.reload,this.clear,this.duplicates,this.history,this.repair]),this.duplicateHelp,this.duplicateStatus,this.note,this.operationList]);
  this.advancedLabel=element('h2',{class:'advanced-title'});this.advancedNote=element('p',{class:'advanced-note'});
  this.tabNames=['signin','schedule','oneoff','maintenance','vault','conflicts'];this.tabButtons={};this.tabList=element('div',{class:'tabs',role:'tablist'});
  this.tabNames.forEach((name,index)=>{const tab=element('div',{role:'tab',id:'advanced-tab-'+name,class:'tab'});tab.addEventListener('click',()=>this.showTab(name));
   tab.addEventListener('keydown',event=>{const keys={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};let to=null;if(event.key in keys)to=(index+keys[event.key]+this.tabNames.length)%this.tabNames.length;else if(event.key==='Home')to=0;else if(event.key==='End')to=this.tabNames.length-1;else if(event.key==='Enter'||event.key===' '){event.preventDefault();this.showTab(name);return;}if(to===null)return;event.preventDefault();this.showTab(this.tabNames[to],true);});
   this.tabButtons[name]=tab;this.tabList.append(tab);});
  this.advanced=element('section',{class:'advanced',id:'storage-advanced','aria-labelledby':'storage-advanced-title'},[this.advancedLabel,this.advancedNote,this.tabList,this.registryPanel,this.conflictsPanel,this.imagePanel,this.maintenance]);this.advancedLabel.id='storage-advanced-title';
  this.tab=this.storedTab();
  this.shadowRoot.append(this.splitLink,this.sharesLink,this.advanced);this.showTab(this.tab);this.render();
 }
 storedTab(){try{const name=globalThis.localStorage?.getItem('mfe.backupAdvancedTab');if(this.tabNames.includes(name))return name;}catch{/* storage may be unavailable */}return 'signin';}
 /** Shows one tab of the advanced backup area. The choice is remembered. Every panel stays mounted; only one is visible. */
 showTab(name,focus=false){if(!this.tabNames.includes(name))return;this.tab=name;try{globalThis.localStorage?.setItem('mfe.backupAdvancedTab',name);}catch{/* a missing store never blocks the tab */}
  const registry=['signin','schedule','oneoff'].includes(name);this.registryPanel.hidden=!registry;this.registryPanel.setTab?.(name);this.maintenance.hidden=name!=='maintenance';this.imagePanel.hidden=name!=='vault';this.conflictsPanel.hidden=name!=='conflicts';
  const panel=registry?this.registryPanel:name==='maintenance'?this.maintenance:name==='vault'?this.imagePanel:this.conflictsPanel;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','advanced-tab-'+name);
  for(const [key,tab] of Object.entries(this.tabButtons)){const on=key===name;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;}
  if(focus)this.tabButtons[name].focus?.();}
 t(key){const pair=COPY[key]||[key,key],external=this.translateText(pair[0]);return external!==pair[0]?external:localized({en:pair[0],yue:pair[1]},this.language);}
 configure({services={},translate=value=>value,language='en',getVaultState=()=>null}={}){this.services=services;this.translateText=translate;this.language=language;this.imagePanel.configure({services,translate,language,getVaultState});this.registryPanel.configure({services,translate,language,getVaultState});this.conflictsPanel.configure({services,translate,language,getVaultState});this.setVaultState(getVaultState());this.render();void this.refresh();return this;}
 setVaultState(state){
  const unlocked=Boolean(state?.sessionId)&&state.locked===false&&state.lockVerified!==false;
  const changed=this.vaultSessionId!==state?.sessionId||this.unlocked!==unlocked||
   this.duplicateStore!==state?.storageDir||this.duplicateCache!==state?.cacheDir;
  this.duplicateStore=state?.storageDir;
  this.duplicateCache=state?.cacheDir;
  this.unlocked=unlocked;
  if(changed)this.duplicateOutcome=null;
  this.vaultSessionId=state?.sessionId;this.imagePanel.setVaultState(state);this.registryPanel.setVaultState(state);this.conflictsPanel.setVaultState(state);if(changed){this.generation++;this.pending=false;this.diagnostics=null;this.operations=[];this.sizeEdited=false;this.render();void this.refresh();}}
 async refresh(){if(this.disposed||this.pending)return;const request=++this.generation;this.pending=true;this.message.textContent=this.t('loading');this.render();try{const [diagnostics,operations]=await Promise.all([this.services.storageDiagnostics(),this.services.operations()]);if(this.disposed||request!==this.generation)return;this.diagnostics=diagnostics;this.operations=Array.isArray(operations)?operations:[];if(!this.sizeEdited)this.size.value=String(diagnostics.targetPartSizeBytes/1048576);this.message.textContent=diagnostics.packingError|| (diagnostics.packingPaused?this.t('paused'):diagnostics.activeWriters>0&&diagnostics.pendingPackingFiles>0?this.t('busy'):'');}catch{if(!this.disposed&&request===this.generation){this.diagnostics=null;this.operations=[];this.message.textContent=this.t('error');}}finally{if(!this.disposed&&request===this.generation){this.pending=false;this.render();}}}
 async act(callback){if(this.pending||this.disposed)return;this.pending=true;const request=++this.generation;this.render();let success=false;try{await callback();success=true;}catch(error){if(!this.disposed&&request===this.generation)this.message.textContent=String(error?.message||this.t('error'));}finally{if(!this.disposed&&request===this.generation){this.pending=false;this.render();if(success)await this.refresh();}}}
 async repairHistory(){
  if(this.repair.disabled)return;
  const session=this.vaultSessionId;
  let result;
  await this.act(async()=>{result=await this.services.repairInheritedHistory();});
  if(result&&!this.disposed&&session===this.vaultSessionId)this.message.textContent=result.repaired?`${this.t('repaired')} ${result.archive}`:this.t('noRepair');
 }
 async start(){if(this.pack.disabled||!this.diagnostics)return;let size;try{size=partBytes(this.size.value);}catch{this.message.textContent=this.t('invalid');this.size.focus();return;}await this.act(()=>this.services.startPacking({partSizeBytes:size}));}
 duplicateReady(){
  return this.unlocked && !this.disposed && this.diagnostics && !this.diagnostics.packingRunning &&
   !this.operations.some(activePacking) && ['previewDuplicateCache','confirmDuplicateCache','clearDuplicateCache'].every(key=>typeof this.services[key]==='function');
 }
 describeParts({files,bytes}){
  const locale=['yue','zh-HK'].includes(this.language)?'zh-HK':'en';
  return `${files} ${this.t(files===1?'duplicatePart':'parts')} · ${humanBytes(bytes,locale)}`;
 }
 renderDuplicates(){
  this.duplicates.textContent=this.t('reviewDuplicates');
  this.duplicates.disabled=this.pending||!this.duplicateReady();
  this.duplicateHelp.textContent=this.t('duplicateHelp');
  const outcome=this.duplicateOutcome;
  this.duplicateStatus.textContent=!outcome?'':typeof outcome==='string'?this.t(outcome):
   `${this.t('duplicateRemoved')} ${this.describeParts(outcome)}. ${this.t('duplicateKept')} ${outcome.kept} ${this.t(outcome.kept===1?'duplicatePart':'parts')}.`;
 }
 async reviewDuplicates(){
  if(this.pending||!this.duplicateReady())return;
  const valid=count=>Number.isSafeInteger(count)&&count>=0;
  const counts=value=>valid(value?.files)&&valid(value?.bytes);
  const show=outcome=>{this.duplicateOutcome=outcome;this.renderDuplicates();};
  const session=this.vaultSessionId;
  await this.act(async()=>{
   const request=this.generation;
   const current=()=>request===this.generation&&this.duplicateReady();
   try{
    show('duplicatePreview');
    const preview=await this.services.previewDuplicateCache();
    if(!current())return;
    if(!counts(preview))return show('duplicateRetry');
    if(!preview.files)return show('duplicateNone');
    if(typeof preview.token!=='string'||!preview.token.trim())return show('duplicateRetry');
    const affected=[this.describeParts(preview),this.t('duplicateScope'),this.t('duplicateHelp')].join(' ');
    show('duplicateConfirm');
    const accepted=await this.services.confirmDuplicateCache(affected,this.duplicates);
    if(!current())return;
    if(accepted!==true)return show('duplicateCancel');
    show('duplicateClear');
    const result=await this.services.clearDuplicateCache(preview.token);
    if(current())show(counts(result)&&valid(result.kept)?result:'duplicateRetry');
   }catch{if(current())show('duplicateRetry');}
  });
  if(!this.disposed&&this.vaultSessionId===session&&!this.duplicates.disabled)this.duplicates.focus?.();
 }
 async clearCopies(){if(this.clear.disabled||!this.diagnostics)return;let outcome='';
  await this.act(async()=>{const preview=await this.services.previewUnfinishedCopies();const describe=value=>`${value.files} ${this.t('files')} · ${humanBytes(value.bytes,this.language==='yue'||this.language==='zh-HK'?'zh-HK':'en')}`;
   if(!preview.files){outcome=this.t('noCopies');return;}const result=await this.services.clearUnfinishedCopies({token:preview.token,affected:describe(preview)});if(result)outcome=`${this.t('cleared')} ${describe(result)}`;});
  if(outcome&&!this.disposed)this.message.textContent=outcome;}
 render(){const locale=this.language==='yue'||this.language==='zh-HK'?'zh-HK':'en',size=value=>humanBytes(value,locale);
  this.advancedLabel.textContent=this.t('advanced');for(const name of this.tabNames)this.tabButtons[name].textContent=this.t('tab_'+name);this.advancedNote.textContent=this.t('advancedNote');this.splitLink.textContent=this.t('splitOpen');this.sharesLink.textContent=this.t('sharesOpen');this.heading.textContent=this.t('title');this.note.textContent=this.t('note');this.size.label=this.t('size');this.size.setAttribute('aria-label',this.t('size'));help(this.size,this.t('sizeHelp'));this.pack.textContent=this.t(this.diagnostics?.packingPaused?'resume':'pack');help(this.pack,this.t('packHelp'));this.reload.textContent=this.t('refresh');this.reload.disabled=this.pending;this.clear.textContent=this.t('clearCopies');help(this.clear,this.t('clearHelp'));this.history.textContent=this.t(this.diagnostics?.fileHistory===false?'historyOn':'historyOff');help(this.history,this.t('historyHelp'));this.repair.textContent=this.t('repair');help(this.repair,this.t('repairHelp'));this.repair.disabled=this.pending||!this.diagnostics||!this.services.repairInheritedHistory;this.history.disabled=this.pending||typeof this.diagnostics?.fileHistory!=='boolean';this.clear.disabled=this.pending||!this.diagnostics||Boolean(this.diagnostics.packingRunning);this.pack.disabled=this.pending||!this.diagnostics||this.operations.some(activePacking);this.size.disabled=this.pending;const d=this.diagnostics;
  this.renderDuplicates();
  const counts=(parts,bytes,unit)=>`${parts} ${this.t(unit)} · ${size(bytes)}`;
  const values=d?{target:size(d.targetPartSizeBytes),current:counts(d.currentReferencedParts,d.currentReferencedBytes,'parts'),history:counts(d.historicalOnlyParts,d.historicalOnlyBytes,'parts'),temporary:counts(d.temporaryFiles,d.temporaryBytes,'files'),pending:String(d.pendingPackingFiles),writers:String(d.activeWriters)}:{};
  for(const [key,row]of Object.entries(this.rows)){row.label.textContent=this.t(key);row.value.textContent=values[key]??this.t('unavailable');}
  this.operationList.replaceChildren();const rows=this.operations.filter(row=>row.kind==='packing');
  for(const operation of rows){const progress=operationProgress(operation),bar=element('md-linear-progress',{indeterminate:progress===null,value:progress??0,'aria-label':this.t('operation')});const label=element('p',{text:`${this.t(operation.state)} · ${this.t(operation.phase||'packing')} · ${size(Number(operation.bytesCompleted)||0)} / ${size(Number(operation.totalBytes)||0)}`});const item=element('section',{class:'operation'},[label,bar]);if(operation.error)item.append(element('p',{text:String(operation.error)}));if(activePacking(operation)){const cancel=element('md-outlined-button',{text:this.t('cancel'),disabled:this.pending||operation.state==='cancelling'});cancel.addEventListener('click',()=>{if(!cancel.disabled)void this.act(()=>this.services.cancelOperation(operation.operationId));});item.append(cancel);}this.operationList.append(item);}
  if(!rows.length)this.operationList.append(element('p',{text:this.t('idle')}));
 }
 setLanguage(language){this.language=language;this.imagePanel.setLanguage(language);this.registryPanel.setLanguage(language);this.conflictsPanel.setLanguage(language);const d=this.diagnostics;this.message.textContent=this.pending?this.t('loading'):d?d.packingError||(d.packingPaused?this.t('paused'):d.activeWriters>0&&d.pendingPackingFiles>0?this.t('busy'):''):this.t('unavailable');this.render();}
 destroy(){this.disposed=true;this.generation++;this.imagePanel.destroy();this.registryPanel.destroy();this.conflictsPanel.destroy();this.remove();}
}
register('mfe-storage-maintenance',StorageMaintenance);
export function mountStorageMaintenance(root,options={}){const panel=element('mfe-storage-maintenance');root.replaceChildren(panel);panel.configure(options);
 // The overview table sits above the full panels; every existing control stays below it.
 const focusBackup=(auto=false)=>{panel.showTab('oneoff');return panel.registryPanel.backupPanel.focusStart(auto);};
 const overview=mountHubOverview(root,{services:options.services||{},getLanguage:()=>panel.language||options.language||'en',onBackupAll:()=>{panel.registryPanel.scrollIntoView?.({block:'start'});focusBackup(false);},onRestore:()=>options.onRestore?.(),onChangeRepository:()=>{panel.showTab('signin');panel.advanced.scrollIntoView?.({block:'start'});queueMicrotask(()=>panel.registryPanel.fields?.repository?.focus?.());},onShowDetails:()=>{panel.showTab(panel.tab);panel.advanced.scrollIntoView?.({block:'start'});},onOpenDrive:id=>options.onOpenDrive?.(id),onSettings:()=>options.onSettings?.()});
 return {overview,focusBackup,openAdvanced:()=>{panel.showTab(panel.tab);panel.advanced.scrollIntoView?.({block:'start'});},openMaintenance:()=>{panel.showTab('maintenance');panel.maintenance.scrollIntoView?.({block:'start'});},refresh:()=>Promise.all([overview.refresh(),panel.refresh(),panel.imagePanel.refresh(),panel.registryPanel.refresh(),panel.conflictsPanel.refresh()]),setVaultState:state=>panel.setVaultState(state),setLanguage:value=>{panel.setLanguage(value);overview.setLanguage();},refreshLabels:()=>{panel.render();panel.imagePanel.render();panel.registryPanel.render();panel.conflictsPanel.render();},destroy:()=>{overview.destroy();panel.destroy();}};}
