import {mountSurfaceFoundation} from '../../src/renderer/features/shell/index.js';
import {mountDockWorkspace} from '../../src/renderer/features/shell/dock-workspace.js';
import {installSiteDisabledExplainer,createSiteActionQueue} from './site-assist.js';
import {mountDocumentation} from '../../src/renderer/features/documentation/index.js';
import {mountChangelog} from '../../src/renderer/features/documentation/changelog.js';
import {mountStatus} from '../../src/renderer/features/status/index.js';
import {documentationCantonese} from '../../src/renderer/features/documentation/localization.js';
import {mountPersonalization} from '../../src/renderer/features/personalization/index.js';
import {mountAccess} from '../../src/renderer/features/access/index.js';
import {mountConverter} from '../../src/renderer/features/converter/index.js';
import {mountOllama} from '../../src/renderer/features/ollama/index.js';
import {mountApiMachine} from '../../src/renderer/features/api-machine/index.js';
import {createBrowserApiHost,pollApiEvents} from '../../src/shared/api-machine/browser-host.js';
import {mountSiteBuilder} from '../../src/renderer/features/site-builder/index.js';
import {createBrowserSiteBuilderService,createIndexedDbStore} from '../../src/shared/site-builder/browser-service.js';
import {mountLocalAdapter,createCompanionPreferences,createCompanionSharedSettings} from './local-adapter.js';
import {createPrivateHistory} from '../../src/shared/local-ux/history.js';
import {resolveGuidanceArticle} from '../../src/shared/surface/control-guidance.js';
import {requestSuperConfirmation} from '../../src/shared/surface/workflow-confirm.js';
import {emptyVocabulary,parseVocabulary,replaceVocabulary,serializeVocabulary} from './personal-vocabulary.js';
import {createTranslator} from '../../src/shared/local-ux/language.js';
import {mountSiteBase64} from './features/base64.js';
import {mountSiteQuicktype} from './features/quicktype.js';
import {mountSiteLiveCharts} from './features/live-charts.js';

/** Refreshes copy in place without remounting controls or changing user data. */
export function createWorkspaceCopyBindings({translate,document}) {
 const sources=new Map(),textRecords=new WeakMap(),attributeRecords=new WeakMap();
 const excluded='script,style,code,pre,textarea,input,.workspace-file>span,.ollama-output,[role=log]';
 function record(source,rendered){if(typeof source==='string'&&source){sources.set(source,source);sources.set(rendered,source);}return rendered;}
 function translateCopy(source,options){return record(source,translate(source,options));}
 function valueFor(current,recorded){
  const source=recorded&&current===recorded.rendered?recorded.source:sources.get(current);
  if(source===undefined)return null;
  return {source,rendered:record(source,translate(source))};
 }
 function refresh(scope=document.body){
  const walker=document.createTreeWalker(scope,4);
  while(walker.nextNode()){
   const node=walker.currentNode;if(node.parentElement?.closest(excluded))continue;
   const next=valueFor(node.nodeValue,textRecords.get(node));if(!next)continue;
   textRecords.set(node,next);if(node.nodeValue!==next.rendered)node.nodeValue=next.rendered;
  }
  for(const node of scope.querySelectorAll('*')){
   if(!node.closest('script,style,code,pre,.ollama-output,[role=log]'))for(const name of ['aria-label','title','placeholder','label']){
    if(!node.hasAttribute(name))continue;let records=attributeRecords.get(node);if(!records){records=new Map();attributeRecords.set(node,records);}
    const next=valueFor(node.getAttribute(name),records.get(name));if(!next)continue;
    records.set(name,next);if(node.getAttribute(name)!==next.rendered)node.setAttribute(name,next.rendered);
   }
   if(node.shadowRoot)refresh(node.shadowRoot);
  }
 }
 return {translate:translateCopy,record,refresh};
}

export function createWorkspaceStorage(storage, defaultTabs) {
 return {getItem(key){
  const raw=storage.getItem(key);if(key!=='mfe.surface.tabs.v1'||!raw)return raw;
  try {const saved=JSON.parse(raw);if(saved.version!==1||!Array.isArray(saved.tabs))return raw;
   saved.tabs=saved.tabs.filter(tab=>tab?.id!=='files');
   if(!saved.tabs.length)saved.tabs=defaultTabs.slice(0,1).map(tab=>({...tab}));
   saved.closedTabs=Array.isArray(saved.closedTabs)?saved.closedTabs.filter(tab=>tab?.id!=='files'):[];
   saved.closedTabIds=Array.isArray(saved.closedTabIds)?saved.closedTabIds.filter(id=>id!=='files'):[];
   if(saved.activeTabId==='files')saved.activeTabId=saved.tabs.some(tab=>tab.id==='documentation')?'documentation':saved.tabs[0].id;
   return JSON.stringify(saved);
  } catch{return raw;}
 },setItem:(key,value)=>storage.setItem(key,value),removeItem:key=>storage.removeItem(key)};
}

/** Mounts the browser-only tools into their workspace views. One tool failing to start never stops the others. */
export function mountBrowserTools({roots,modules,doc,storage,getLanguage,subscribeLanguage,onError=()=>{},mounts={base64:mountSiteBase64,quicktype:mountSiteQuicktype,liveCharts:mountSiteLiveCharts}}){
 const run=(id,start)=>{const host=roots.get(id);if(!host)return;try{modules.set(id,start(host));}catch(error){onError(error);}};
 run('base64-tools',host=>mounts.base64(host,{doc,storage,getLanguage}));
 run('quicktype-studio',host=>mounts.quicktype(host,{doc,getLanguage,subscribeLanguage}));
 run('live-charts',host=>mounts.liveCharts(host,{doc,getLanguage}));
}

const root=document.querySelector('#workspace');
const modules=new Map(),roots=new Map(),canonicalTitles=new Map(),cleanup=[];let connectedFactory=null;
const PAIRED_TOOLS=['converter','ollama','api-machine'];
/** Tools that run entirely in this browser: they need no desktop pairing and nothing they handle is uploaded. */
export const BROWSER_TOOLS=Object.freeze(['base64-tools','quicktype-studio','live-charts']);
let apiQueue=null,siteQueue=null,apiEventPoll=null,siteBuilderLanguage=()=>{},foundation,adapter,access,settingsHistory,sharedSettings,paired=false,authenticated=false,schoolMode=false,language='en',vocabulary=emptyVocabulary(),wordingGeneration=0;
export function createConfirmationLifetime() {
 let controller=new AbortController();
 return {get signal(){return controller.signal;},cancel(){controller.abort();controller=new AbortController();}};
}
const confirmationLifetime=createConfirmationLifetime();
let connectionGeneration=0,eventCursor=0;
let workspaceSettings={language:'en',funnyEnglish:5,funnyCantonese:5,school:{enabled:false}};
const strings={...documentationCantonese,'Installed font names and saved schedule sources are available while paired. Configure Home Assistant credentials, native font metadata and the local-model runtime port in the installed application. Browser image editing uses its local worker.':'配對後可讀取已安裝字型名稱及已儲存的時間表來源。Home Assistant 憑證、原生字型詳細資料及本機模型連接埠須在已安裝程式設定。瀏覽器圖片編輯使用本機工作執行緒。','This documentation workspace supports preferences, status and local tools only. Use the installed application for encrypted-drive operations.':'此說明工作區只支援偏好設定、狀態及本機工具。加密磁碟操作請使用已安裝程式。',"Documentation, preferences and authorized local tools only. Encrypted-drive files, mounting, synchronization and locking belong in the installed application.":"此工作區只提供說明文件、偏好設定及獲授權本機工具。加密磁碟檔案、掛載、同步及鎖定請使用已安裝程式。",'Documentation and local tools':'說明文件及本機工具','Operate both keys, then move the slider fully right and choose Confirm.':'啟用兩個確認開關，再把滑桿移至最右，然後選擇確認。','The confirmation text must match exactly.':'確認文字必須完全相符。','Type the exact confirmation text':'輸入完整確認文字','Connect your desktop':'連接桌面程式','Start the local adapter in the desktop app, unlock your profile, and enter its address and one-use code. Approve the connection in the desktop app. This connection stays on this computer.':'請在桌面程式啟動本機連接服務，解鎖設定檔，再輸入地址及一次性代碼，並在桌面程式批准連線。連線只會留在這部電腦。','Local desktop address':'本機桌面地址','One-use pairing code':'一次性配對碼','Pair desktop':'配對桌面程式','Disconnect':'中斷連線','Not connected.':'尚未連線。','Connection ended. Unlock the desktop and pair again.':'連線已結束。請解鎖桌面程式並重新配對。','Enter the exact local address and current pairing code shown by the desktop.':'請輸入桌面程式顯示的完整本機地址及目前配對碼。','Waiting for desktop approval.':'等候桌面程式批准。','Connected to the authenticated local desktop.':'已連接通過驗證的本機桌面程式。','Pairing failed. Check the desktop address, code and approval, then try again.':'配對失敗。請檢查桌面地址、代碼及批准狀態，再試一次。','Disconnected.':'已中斷連線。','Private local wording':'私人本機用詞','Search files':'搜尋檔案','No matching files.':'沒有相符檔案。','Workspace':'工作區','Connection':'連線','Files':'檔案','Personalization':'個人化','Local access':'本機存取','Documentation':'說明文件','Changelog':'更新記錄','Converter':'轉換工具','Local models':'本機模型','Website builder':'網站建置器','Base64 toolkit':'Base64 工具','Type generator':'型別產生器','Live charts':'即時圖表','API machine':'API 機','Status':'狀態','Refresh':'重新整理','Open in Explorer':'在檔案總管開啟','Sync now':'立即同步','Lock drive':'鎖定磁碟','Import files':'匯入檔案','Open':'開啟','Export copy':'匯出副本','Keep offline':'保留離線副本','Upload vocabulary JSON':'上載個人用詞 JSON','Clear vocabulary':'清除個人用詞','Disconnected. Pair an unlocked desktop to use native actions.':'未連線。請配對已解鎖的桌面程式以使用本機操作。','Original wording is active.':'目前使用原有用詞。','Local wording is active.':'已啟用本機用詞。','Unlock the local profile and pair the desktop before applying private wording.':'請先解鎖本機設定檔並配對桌面程式，才套用私人用詞。'};
Object.assign(strings,{'Browser assistive-technology state is unknown. Automatic narration stays off; visual notifications remain available.':'瀏覽器的輔助技術狀態未知。自動旁白會保持關閉，視覺通知仍可使用。'});
const translateWorkspace=createTranslator(()=>workspaceSettings,{dictionary:strings});
const copyBindings=createWorkspaceCopyBindings({translate:translateWorkspace,document});
for(const source of Object.keys(translateWorkspace.dictionary))copyBindings.record(source,translateWorkspace(source));
function t(source,options){return copyBindings.translate(source,options);}
function refreshWorkspaceLanguage(){siteBuilderLanguage();apiQueue?.refresh();siteQueue?.refresh();for(const id of BROWSER_TOOLS)modules.get(id)?.refreshLanguage?.();refreshPrivateCopy(false);copyBindings.refresh();renderWordingStatus();refreshPrivateCopy();}
function element(tag,text,properties={}){const node=document.createElement(tag);if(text!==undefined)node.textContent=t(text);Object.assign(node,properties);return node;}
function button(label,action){const node=element('md-outlined-button',label);node.addEventListener('click',()=>Promise.resolve().then(action).catch(report));return node;}
function report(error){foundation?.notify({title:'Operation unavailable',message:error?.message||String(error),level:'error'});}
function exportText({name,mime,text,content}){const url=URL.createObjectURL(new Blob([text??content??''],{type:mime||'text/plain'}));element('a',undefined,{href:url,download:name}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function view(id,title){const section=element('section',undefined,{id:`workspace-${id}`,className:'workspace-view view',hidden:true});section.setAttribute('aria-label',title);root.append(section);roots.set(id,section);canonicalTitles.set(id,title);return section;}
// With the dock, panels decide which pages show (several at once in splits); without it one page shows at a time.
// Live charts keep sampling while their panel is on screen in a split, not only while they are the active tab.
function activate(id){if(id!=='live-charts'&&foundation?.dock?.shows?.('live-charts'))modules.get('live-charts')?.setActive(true);else modules.get('live-charts')?.setActive(id==='live-charts');if(foundation?.dock)return;for(const[key,node]of roots)node.hidden=key!==id;}
/** The same vendored dockview build and dock workspace the desktop uses, with the website's own pages and layout key. */
export function websiteDock(options,roots){return mountDockWorkspace({...options,person:'website-workspace',details:false,firstGroup:false,fallback:'documentation',viewFor:id=>roots.get(id)||options.viewFor(id)});}
function openView(id){foundation.model.openTab({id,label:canonicalTitles.get(id)||id});foundation.shell.activate(id);}
async function native(action,params={}){if(!paired)throw Error(t('Disconnected. Pair an unlocked desktop to use native actions.'));return adapter.featureRequest(action,params);}
async function feature(featureName,action,payload={}){return native('featureRequest',{feature:featureName,action,payload});}

/** Applies private wording only after both actual authentication boundaries succeed. */
export async function setAuthenticatedLocalSession(value){
 const generation=++wordingGeneration;authenticated=value===true&&paired===true&&access?.authenticated===true;vocabulary=emptyVocabulary();if(!authenticated){confirmationLifetime.cancel();settingsHistory?.lock();}
 if(authenticated){try{const raw=localStorage.getItem('mfe.workspace.private-wording.v1');if(raw){const clear=await access.decryptPrivateCache(JSON.parse(raw),'workspace-wording');if(generation===wordingGeneration)vocabulary=parseVocabulary(clear);}}catch{report(Error('Saved private wording could not be unlocked. Original wording remains active.'));}}
 if(generation!==wordingGeneration)return;renderWordingStatus();refreshPrivateCopy();modules.get('personalization')?.apply();
}
function renderWordingStatus(){const status=document.querySelector('#workspace-wording-status');if(status)status.textContent=t(authenticated?(vocabulary.replacements.length?'Local wording is active.':'Original wording is active.'):'Unlock the local profile and pair the desktop before applying private wording.');}
async function loadPrivateWording(file){if(!authenticated)throw Error(t('Unlock the local profile and pair the desktop before applying private wording.'));if(!file||file.size>256*1024)throw Error('Vocabulary JSON exceeds 256 KiB.');const generation=wordingGeneration;const next=parseVocabulary(await file.text());const sealed=await access.encryptPrivateCache(serializeVocabulary(next),'workspace-wording');if(generation!==wordingGeneration||!authenticated)throw Error('Authentication changed. Original wording remains active.');localStorage.setItem('mfe.workspace.private-wording.v1',JSON.stringify(sealed));vocabulary=next;renderWordingStatus();refreshPrivateCopy();modules.get('personalization')?.apply();}

const originalText=new WeakMap(),originalAttributes=new WeakMap(),observedRoots=new WeakSet();let copyQueued=false;
function refreshPrivateCopy(apply=true){
 const transform=value=>apply&&authenticated&&!schoolMode?replaceVocabulary(value,vocabulary):value;
 function scan(scope){
  if(!observedRoots.has(scope)){copyObserver.observe(scope,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder']});observedRoots.add(scope);}
  const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){const node=walker.currentNode;if(!node.textContent.trim()||node.parentElement?.closest('script,style,code,pre,textarea,input,.workspace-file,.ollama-output,[role=log]'))continue;let record=originalText.get(node);if(!record||node.textContent!==record.rendered)record={source:node.textContent};const rendered=transform(record.source);record.rendered=rendered;originalText.set(node,record);if(node.textContent!==rendered)node.textContent=rendered;}
  for(const node of scope.querySelectorAll('*')){for(const name of ['aria-label','title','placeholder']){if(!node.hasAttribute(name))continue;let map=originalAttributes.get(node);if(!map){map=new Map();originalAttributes.set(node,map);}let record=map.get(name);const current=node.getAttribute(name);if(!record||current!==record.rendered)record={source:current};record.rendered=transform(record.source);map.set(name,record);if(current!==record.rendered)node.setAttribute(name,record.rendered);}if(node.shadowRoot)scan(node.shadowRoot);}
 }
 scan(document.body);
}
const copyObserver=new MutationObserver(()=>{if(!copyQueued){copyQueued=true;queueMicrotask(()=>{copyQueued=false;refreshPrivateCopy();});}});

function localCredentialStore(){return{
 async get(key){const raw=localStorage.getItem(`mfe.workspace.credentials.${key}`);if(!raw)return null;const record=JSON.parse(raw);if(key==='local-profile:v1')return record;if(!access?.authenticated)return null;return access.decryptPrivateCache(record,`workspace-credential:${key}`);},
 async set(key,value){if(key==='local-profile:v1'){localStorage.setItem(`mfe.workspace.credentials.${key}`,JSON.stringify(value));return;}if(!access?.authenticated)throw Error('Unlock the local profile first.');const sealed=await access.encryptPrivateCache(value,`workspace-credential:${key}`);localStorage.setItem(`mfe.workspace.credentials.${key}`,JSON.stringify(sealed));},
 async delete(key){if(!access?.authenticated)throw Error('Unlock the local profile first.');localStorage.removeItem(`mfe.workspace.credentials.${key}`);}
};}
function attachSearch(input,area){const search=element('mfe-search');search.setAttribute('label',input.getAttribute('aria-label')||'Search settings');search.setAttribute('scope',`workspace-${area.id||input.id||input.parentElement.className||'settings'}`);search.language=language;input.hidden=true;input.before(search);let generation=0;const update=async()=>{const id=++generation;const nodes=[...area.querySelectorAll('.local-ux-field,.appearance-property,button')];const rows=await search.filter(nodes.map((node,index)=>({id:String(index),text:node.textContent})));if(id!==generation||rows===null)return;const visible=new Set(rows.map(row=>row.id));nodes.forEach((node,index)=>node.hidden=!visible.has(String(index)));};search.addEventListener('search-change',update);return()=>{generation++;search.remove();input.hidden=false;};}
export async function confirmWorkspaceAction(host,{title,message,requiredText,validate=()=>{},destructiveId},{requestConfirmation=requestSuperConfirmation,translate=value=>value,signal,getLanguage}={}) {
 const wrapper=host.ownerDocument.createElement('section');host.append(wrapper);
 let field;
 try {
  const pending=requestConfirmation(wrapper,{destructiveId,getLanguage,action:title,affected:message||'',translate,signal,confirmationOnly:true,validateConfirmation:()=>{
   validate();
   if(requiredText&&field?.value!==requiredText)throw Error(translate('The confirmation text must match exactly.'));
  }});
  if(requiredText){field=host.ownerDocument.createElement('md-outlined-text-field');field.label=translate('Type the exact confirmation text')+': '+requiredText;field.autocomplete='off';wrapper.querySelector('[slot="content"]')?.append(field);}
  const result=await pending;if(result.confirmed===true&&!signal?.aborted){validate();return true;}return false;
 } finally {wrapper.remove();}
}
function confirmAction(options){return confirmWorkspaceAction(root,options,{translate:t,signal:confirmationLifetime.signal,getLanguage:()=>language});}


async function start(){
 const[provenance,catalog]=await Promise.all([fetch('workspace-provenance.json').then(r=>{if(!r.ok)throw Error('Workspace provenance unavailable');return r.json();}).catch(()=>({})),fetch('workspace-catalog.json').then(r=>{if(!r.ok)throw Error('Bundled documentation unavailable');return r.json();})]);
 document.querySelector('#workspace-loading')?.remove();
 const definitions=[['documentation','Documentation'],['connection','Connection'],['personalization','Personalization'],['access','Local access'],['changelog','Changelog'],['converter','Converter'],['ollama','Local models'],['api-machine','API machine'],['site-builder','Website builder'],['base64-tools','Base64 toolkit'],['quicktype-studio','Type generator'],['live-charts','Live charts'],['status','Status']];
 definitions.forEach(([id,title])=>view(id,title));
 root.prepend(element('p',"Documentation, preferences and authorized local tools only. Encrypted-drive files, mounting, synchronization and locking belong in the installed application.",{className:'workspace-role-boundary',role:'note'}));
 const defaultTabs=definitions.map(([id,title])=>({id,label:title,labelYue:strings[title]}));
 foundation=mountSurfaceFoundation({host:root,navigationHost:document.querySelector('.sidebar'),before:root.firstChild,storage:createWorkspaceStorage(localStorage,defaultTabs),language,provenance,tabs:defaultTabs,onActivate:activate,onExport:exportText,dockWorkspace:options=>websiteDock({...options,getAppearance:()=>modules.get('personalization')?.appearance},roots)});
 sharedSettings=createCompanionSharedSettings({request:feature,isConnected:()=>paired,onError:report});cleanup.push(()=>sharedSettings.destroy());
 const connection=roots.get('connection');adapter=mountLocalAdapter(connection,{translate:t,onAuthenticatedChange:value=>{paired=value;connectionGeneration++;eventCursor=0;sharedSettings.invalidate();void setAuthenticatedLocalSession(value);if(value){connectedFactory?.();modules.get('status')?.refresh();const personalization=modules.get('personalization');if(personalization)void sharedSettings.refresh();}else{apiEventPoll?.stop();apiEventPoll=null;for(const id of PAIRED_TOOLS){modules.get(id)?.destroy();modules.delete(id);const host=roots.get(id);host?.replaceChildren(element('p','Disconnected. Pair an unlocked desktop to use native actions.'),button('Connection',()=>openView('connection')));}}}});
 const capabilities=element('p','Installed font names and saved schedule sources are available while paired. Configure Home Assistant credentials, native font metadata and the local-model runtime port in the installed application. Browser image editing uses its local worker.',{className:'workspace-capabilities',role:'note'});connection.append(capabilities,element('p','Browser assistive-technology state is unknown. Automatic narration stays off; visual notifications remain available.',{className:'workspace-capabilities',role:'note'}));
 const wording=element('section');wording.append(element('h3','Private local wording'));const upload=element('input',undefined,{type:'file',accept:'application/json,.json'});upload.setAttribute('aria-label','Upload vocabulary JSON');upload.addEventListener('change',async()=>{try{await loadPrivateWording(upload.files?.[0]);}catch(error){report(error);}finally{upload.value='';}});wording.append(upload,button('Clear vocabulary',async()=>{if(!await confirmAction({title:'Clear private wording',destructiveId:'site.clear-workspace-vocabulary'}))return;wordingGeneration++;vocabulary=emptyVocabulary();localStorage.removeItem('mfe.workspace.private-wording.v1');renderWordingStatus();refreshPrivateCopy();}),element('p',undefined,{id:'workspace-wording-status',className:'workspace-status'}));connection.append(wording);
 const credentials=localCredentialStore();
 access=mountAccess(roots.get('access'),{credentialStore:credentials,translate:t,schoolMode:()=>schoolMode,notify:message=>report(Error(message)),onAuthenticatedChange:()=>{void setAuthenticatedLocalSession(paired);if(access?.authenticated)access.loadAuthenticators().catch(report);},dataPath:'Browser-local encrypted profile storage',openDataFolder:()=>{openView('connection');return Promise.resolve();}});modules.set('access',access);
 const historyCredentials={get:key=>credentials.get(`history:${key}`),set:(key,value)=>credentials.set(`history:${key}`,value),delete:key=>credentials.delete(`history:${key}`)};
 settingsHistory=createPrivateHistory({storage:localStorage,credentialStore:historyCredentials});cleanup.push(()=>settingsHistory.destroy());
 let historyApproval=null;
 const validateHistory=signal=>{if(signal.aborted||!authenticated||!settingsHistory.unlocked)throw Error('Unlock the local profile and history before continuing.');};
 const prune=settingsHistory.prune.bind(settingsHistory);settingsHistory.prune=options=>{const signal=historyApproval;historyApproval=null;if(!signal)throw Error('Confirm history pruning before continuing.');validateHistory(signal);return prune({...options,signal,validate:()=>validateHistory(signal)});};
 const confirmDestructive=async({action,description,destructiveId})=>{const signal=confirmationLifetime.signal;validateHistory(signal);const confirmed=await confirmAction({title:action,message:description,destructiveId,validate:()=>validateHistory(signal)});if(confirmed){validateHistory(signal);if(destructiveId==='desktop.history-prune')historyApproval=signal;}return confirmed;};
 const preferences=createCompanionPreferences(feature);
 const openGuidanceHelp=descriptor=>{const row=resolveGuidanceArticle(catalog,descriptor,{language,restricted:schoolMode});const reader=modules.get('documentation');if(!reader)throw Error('Guidance documentation is unavailable.');openView('documentation');if(!reader.open(row.id,descriptor.concept))throw Error('Guidance documentation is unavailable.');};
 modules.set('personalization',mountPersonalization(roots.get('personalization'),{storage:localStorage,surfaceRoot:document.documentElement,historyCredentialStore:historyCredentials,historyManager:settingsHistory,isAuthenticated:()=>authenticated,isAllowed:target=>access?.isAllowed?.(target)===true,confirmDestructive,guidanceHelpBase:'../../docs/features/interface/settings-guidance.md',openGuidanceHelp,registerCommands:value=>foundation.registerCommands(value),bundledFontBaseURL:new URL('./fonts/',import.meta.url).href,...preferences,attachSearch,notify:message=>foundation.notify({title:'Update',message:String(message),level:'info'}),vocabulary:{isAuthenticated:()=>false,replace:value=>value},onChange:settings=>{workspaceSettings=settings;schoolMode=settings.school.enabled;language=schoolMode?'en':settings.language;foundation.setLanguage(language);refreshWorkspaceLanguage();},onLock:target=>{const id=target.id||`workspace-element-${crypto.randomUUID()}`;target.dataset.lockId=id;openView('access');access.openLockWizard(id,target);},sharedSettings}));
 access.bind(document.body);
 // Every greyed-out control in the workspace explains itself on hover, focus or a touch hold.
 const disabledExplainer=installSiteDisabledExplainer({doc:document,getLanguage:()=>language});cleanup.push(()=>disabledExplainer.stop());
 modules.set('documentation',mountDocumentation(roots.get('documentation'),{catalog,translate:t,onExport:exportText}));
 modules.set('changelog',mountChangelog(roots.get('changelog'),{entries:catalog.changelog,translate:t,onExport:exportText}));
 modules.set('status',mountStatus(roots.get('status'),{translate:t,getStatus:async()=>paired?feature('status','status'):{state:'unavailable'}}));
 const converterServices={getLanguage:()=>language,converter:Object.fromEntries(['catalog','inspect','enqueue','list','control'].map(action=>[action,payload=>feature('converter',action,payload)])),pickSources:()=>feature('converter','pickSources'),pickDestination:payload=>feature('converter','pickDestination',payload),pickDestinationDirectory:()=>feature('converter','pickDestinationDirectory'),confirmOverwrite:()=>confirmAction({title:'Replace output file?',message:'The source stays unchanged. The selected output will be replaced.'})};
 const listeners=new Set();connectedFactory=()=>{if(!paired)return;for(const id of PAIRED_TOOLS){modules.get(id)?.destroy();roots.get(id).replaceChildren();}modules.set('converter',mountConverter(roots.get('converter'),{translate:t,services:converterServices}));modules.set('ollama',mountOllama(roots.get('ollama'),{translate:t,confirm:confirmAction,services:{getLanguage:()=>language,ollama:{request:(action,payload)=>feature('ollama',action,payload),subscribe:callback=>{listeners.add(callback);return()=>listeners.delete(callback);}}}}));apiEventPoll?.stop();const apiRemote=(action,payload)=>feature('api-machine',action,payload);const apiListeners=new Set();apiEventPoll=pollApiEvents({remote:apiRemote,onEvent:data=>{for(const listener of apiListeners)listener(data);},onGap:()=>foundation.notify({title:t('API machine'),message:t('Some live updates expired. Refresh the session to read its saved content.'),level:'info'})});apiQueue?.destroy();apiQueue=createSiteActionQueue({host:roots.get('api-machine'),getLanguage:()=>language});modules.set('api-machine',mountApiMachine(roots.get('api-machine'),{browser:true,request:createBrowserApiHost({remote:apiRemote,files:siteFiles}),subscribe:listener=>{apiListeners.add(listener);return()=>apiListeners.delete(listener);},confirmDestructive:(id,message)=>confirmAction({title:t('Delete this?'),message}),getLanguage:()=>language,queue:apiQueue,subscribeLanguage:listener=>{languageListeners.add(listener);return()=>languageListeners.delete(listener);}}));};
 const siteFiles={pickText:({accept})=>new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept=accept;input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file){resolve(null);return;}if(file.size>5*1024*1024){report(Error('Choose a file under 5 MB.'));resolve(null);return;}resolve({name:file.name,text:await file.text()});},{once:true});input.addEventListener('cancel',()=>resolve(null),{once:true});input.click();}),download:(name,content,type)=>{const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}};
 cleanup.push(()=>apiEventPoll?.stop());
 const siteService=createBrowserSiteBuilderService({store:createIndexedDbStore(),files:siteFiles});
 const languageListeners=new Set();siteBuilderLanguage=()=>{for(const listener of languageListeners)listener(language);};
 siteQueue=createSiteActionQueue({host:roots.get('site-builder'),getLanguage:()=>language});
 modules.set('site-builder',mountSiteBuilder(roots.get('site-builder'),{queue:siteQueue,request:(action,payload)=>siteService.dispatch(action,payload),subscribe:()=>()=>{},confirmDestructive:(id,message)=>confirmAction({title:t(id==='desktop.site-delete'?'Delete this website?':'Restore this version?'),message}),getLanguage:()=>language,subscribeLanguage:listener=>{languageListeners.add(listener);return()=>languageListeners.delete(listener);}}));
 mountBrowserTools({roots,modules,doc:document,storage:localStorage,getLanguage:()=>language,subscribeLanguage:listener=>{languageListeners.add(listener);return()=>languageListeners.delete(listener);},onError:report});
 if(paired)connectedFactory();else for(const id of PAIRED_TOOLS)roots.get(id).replaceChildren(element('p','Disconnected. Pair an unlocked desktop to use native actions.'),button('Connection',()=>openView('connection')));
 const sharedPoll=setInterval(()=>{void sharedSettings.refresh();},5000);cleanup.push(()=>clearInterval(sharedPoll));
 let polling=false;const poll=setInterval(async()=>{if(!paired||polling)return;polling=true;const generation=connectionGeneration;try{const result=await feature('ollama','events',{after:eventCursor});if(!paired||generation!==connectionGeneration)return;if(result.gap)foundation.notify({title:t('Update'),message:t('Some live updates expired. Refresh the session to read its saved content.'),level:'info'});for(const event of result.events||[])for(const listener of listeners)listener(event.data);eventCursor=result.cursor;}catch{}finally{polling=false;}},1500);cleanup.push(()=>clearInterval(poll));
 foundation.registerCommands(definitions.map(([id,title])=>({id:`workspace:${id}`,label:{en:title,yue:strings[title]},run:()=>openView(id)})).concat(catalog.documents.map(document=>({id:`document:${document.id}`,label:document.title,description:document.category,run:()=>{openView('documentation');modules.get('documentation').open(document.id);}}))));
 foundation.registerViews(definitions.map(([id,title])=>({id,label:{en:title,yue:strings[title]},root:roots.get(id)})));
 activate(foundation.model.getState().activeTabId);renderWordingStatus();refreshWorkspaceLanguage();
 window.addEventListener('pagehide',event=>{wordingGeneration++;authenticated=false;vocabulary=emptyVocabulary();confirmationLifetime.cancel();refreshPrivateCopy();if(event.persisted)return;copyObserver.disconnect();for(const module of modules.values())module.destroy?.();adapter.dispose();foundation.destroy();for(const dispose of cleanup)dispose();});
}
start().catch(error=>{const loading=document.querySelector('#workspace-loading');if(loading)loading.textContent=`Workspace unavailable: ${error.message}. Reload to retry.`;});
