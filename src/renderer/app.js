import {openDriveFolderMenu} from './features/shell/drive-folders.js';
import {installPathDropHelpers} from './features/shell/path-drop-helper.js';
import {installImportantButtons} from './features/shell/important-button.js';
import {createReasonRegistry,installDisabledExplainer} from './features/shell/disabled-explainer.js';
import {createDrumroll} from './features/shell/drumroll.js';
import {createStartupSurprise,observeStartupInteraction} from '../shared/local-ux/surprise.js';
import {plainErrorMessage} from '../shared/ipc-error.js';
import {isBackupBusyRefusal,BACKUP_BUSY_HOLD_MS,BACKUP_BUSY_RETRY_MS} from '../shared/backup-busy.js';
import {patchRows,fileRowFromPath} from './file-rows.js';
import {createMotionController} from './motion/motion-controller.js';
import {createUnlockChoreography} from './motion/unlock-choreography.js';
import {createMomentStage} from './features/moments/moment-stage.js';
import {createMomentsPreference} from './features/moments/preference.js';
import {createMomentWiring} from './features/moments/wiring.js';
import {createAlarmGate,createProtectWatcher,damageFailures} from './features/moments/protect-alarms.js';
import {normalizeSplitStatus} from './features/split-storage/model.js';
import { GithubSignInPanel } from './features/split-storage/github-sign-in-panel.js';
import { GITHUB_SIGN_IN_STYLE } from './features/split-storage/github-sign-in-style.js';
import './features/split-storage/github-repository-browser.js';
import {createInstallationTakeover,createTakeoverPreference} from './features/installation/takeover.js';
import {TAKEOVER_COPY} from './features/installation/takeover-copy.js';
import {mountCleanMessReminder,CLEAN_MESS_COPY} from './features/clean-mess-reminder/index.js';
import {mountQuickAdd,QUICK_ADD_COPY} from './features/settings-quick-add/index.js';
import {mountHistoryTimeline} from './features/living-vault/timeline.js';
import {formatAdded} from './features/shell/drive-added.js';
import {splitFilePath,shortWhen,listWhen,fileKindIcon} from './features/shell/file-row-text.js';
import {mountCreateWizard} from './features/shell/create-wizard.js';
import {workspaceQuickToggles} from './features/shell/quick-toggles.js';
import {applyLook,lookOf} from './features/shell/plain-mode.js';
import {mountMenuBar} from './features/shell/menu-bar.js';
import {LIVING_COPY} from './features/living-vault/copy.js';
import {createSettingWriters} from './features/settings-quick-add/writers.js';
import {DEFAULT_DRIVE_NAME,DRIVE_NAME_MAX_LENGTH,normalizeDriveName} from '../shared/drive-name.js';
import {createStartupPresentation} from './features/shell/startup-surprise.js';
import {createNotificationNarration} from './features/shell/notification-narration.js';
import {control,prepareControl,controlKind,CONTROL_SELECTOR,setControlLanguage} from '../shared/surface/controls.js';
import {resolveGuidanceArticle,GUIDANCE_COPY} from '../shared/surface/control-guidance.js';
import {createShellInfoIcons,INFO_ICON_COPY} from './features/shell/info-icons.js';
import {installHelpTooltip,createHelpMode} from '../shared/surface/help-hints.js';
import {createCollapsibleSection,renderStatistics,activeFilterText,COLLAPSE_COPY} from '../shared/surface/collapsible-section.js';
import {createBulkSelection,runBulk,summarizeBulk,mountBulkBar,bulkLabels,BULK_COPY} from '../shared/surface/bulk-actions.js';
import {personalizationSettingCommands} from './features/personalization/settings-index.js';
import {DIMSUM_COPY} from './features/dimsum/copy.js';
import {createOnboardingSession} from './features/onboarding/model.js';
import {ONBOARDING_COPY} from './features/onboarding/copy.js';
import { installClearFields } from './clear-fields.js';
import { deletedDescendantCandidates } from './recycle-selection.js';
import { createScopedSearch } from './scoped-search.js';
import { preferenceChangeScope } from './preference-scope.js';
import { createFileSelection, bulkAvailability, runForEach } from './file-selection.js';
import { createLabelProjection, workspaceLabels } from './wording-labels.js';
import { wordingGate } from './wording-gate.js';
import { parsePartSize, displayPartSize, parseVocabulary, loadSettings } from './preferences.js';
import { serializeVocabulary } from '../shared/personal-vocabulary.js';
import { icon, initializeIcons, withIcon } from './icons.js';
import { cantonese } from './i18n.js';
import { mountSurfaceFoundation } from './features/shell/index.js';
import { mountDockWorkspace } from './features/shell/dock-workspace.js';
import { areaOf } from './features/shell/areas.js';
import { mountDrivesPane } from './features/shell/drives-pane.js';
import { mountShellAssistance } from './features/shell/assistance.js';
import { driverNotice, driverText, installBundledDriver } from './features/shell/driver-install.js';
import { playInstallMoment } from './features/moments/install-moment.js';
import { mountFileDetails } from './features/file-details/index.js';
import { createTranslator } from '../shared/local-ux/language.js';
import { DEFAULTS as LOCAL_DEFAULTS } from '../shared/local-ux/store.js';
import {createDesktopSettingsIntegrity,createSettingsConfirmationLifetime} from '../shared/local-ux/settings-integrity.js';
import {createRendererAccessBridge} from './features/shell/access-bridge.js';
import {createHistorySelection} from './features/shell/history-selection.js';
import {createPrivateHistory} from '../shared/local-ux/history.js';
import {requestSuperConfirmation,confirmDestructiveAction} from '../shared/surface/workflow-confirm.js';
import { createPrivateWordingView } from '../shared/surface/private-wording-view.js';
import { operationNotification, operationLabel } from './operation-notifications.js';
import { installWordingDrop, createCelebration } from './wording-drop.js';
import { createActionSounds, ACTION_CUE_EVENT } from '../shared/surface/action-sounds.js';
import {mountUnlockDrivePicker,startupDrives} from './features/settings-layout/unlock-drive.js';
import {vaultSessionChoices,vaultSessionAvailability} from './vault-sessions.js';
import { onPageDiscard } from './page-lifecycle.js';
import { TOOLBOX_DESTINATIONS, TOOLBOX_VIEW_LABELS } from '../shared/surface/toolbox-destinations.js';
import {createRendererTiming,observeTaskPresentation} from './performance-timing.js';
import {mountWorkspaceChrome} from './features/shell/workspace-chrome.js';
import {mountUnlockCard} from './features/shell/unlock-card.js';
import {mountDriveList} from './features/shell/drive-list.js';
import {mountBoardWorkspace} from './features/shell/board-workspace.js';
import {mountBoardPanels} from './features/shell/board-panels.js';
import {DRIVE_FOLDERS} from './features/shell/drive-folders.js';
import {mountHomeDashboard} from './features/home-dashboard/index.js';
import {createQuickAccess} from './features/quick-access/store.js';
// Files pinned from the file row menu; kept on this computer and listed on Home.
let quickAccessStore=null;const quickAccess=()=>quickAccessStore??=createQuickAccess({storage:globalThis.localStorage});
import {mountSettingsLayout} from './features/settings-layout/index.js';
import {SHELL_COPY} from './features/shell/copy.js';
import {decorateToolPages} from './features/toolbox/board-tools.js';
import {SHARE_UI_COPY} from './features/share/copy.js';
import {registerContextActions, openContextMenu} from '../shared/surface/overlay.js';
import {createActionQueue, QUEUE_COPY} from './features/shell/action-queue.js';
import {loadShellPreferences,saveShellPreferences,applyShellPreferences,normalizeShellPreferences} from './features/shell/shell-preferences.js';
import {installBandwidthLimiter} from './features/bandwidth/limiter-dialog.js';
const rendererTiming=createRendererTiming(),timingLifetime=new AbortController();
rendererTiming.finish(rendererTiming.begin('renderer-entry'),'settled');
Object.defineProperty(window,'mfePerformance',{value:Object.freeze({snapshot:()=>rendererTiming.snapshot()}),writable:false,configurable:false});
let navigationTiming=null,lockedTiming=null,lockedTimingRecorded=false,statusTimingRecorded=false;
for(const node of document.querySelectorAll(CONTROL_SELECTOR))prepareControl(node);
const $ = id => document.getElementById(id);
const api = window.drive;
let preferences = loadSettings(localStorage);
let vocabularyPersisted = true;
// Short action cues. A cue that cannot play never changes what an action did, so every call is fire and forget.
const reducedMotionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const sounds = createActionSounds({ settings: { enabled: preferences.soundEffects, volume: preferences.soundVolume }, prefersReducedSound: () => reducedMotionQuery?.matches === true });
function playCue(name) { try { return sounds.play(name); } catch { return { played: false, reason: 'failed' }; } }
const OPERATION_CUES = Object.freeze({ 'Locking drive…': 'lock', 'Mounting drive…': 'unlock', 'Importing files…': 'upload', 'Syncing encrypted files…': 'sync', 'Deleting files…': 'delete', 'Saving preference…': 'toggle' });
document.addEventListener(ACTION_CUE_EVENT, event => playCue(String(event.detail?.cue ?? '')));
// Cues ride on the existing result surfaces by wrapping them once, so none of those functions changes behaviour.
let pendingOperationCue = null;
const withCue = (fn, cue) => function (...args) { playCue(typeof cue === 'function' ? cue(...args) : cue); return fn.apply(this, args); };
showError = withCue(showError, 'error');
showTransientError = withCue(showTransientError, 'error');
toast = withCue(toast, () => { const cue = pendingOperationCue || 'success'; pendingOperationCue = null; return cue; });
run = (baseRun => async function (label, ...rest) { pendingOperationCue = OPERATION_CUES[label] || null; try { return await baseRun.call(this, label, ...rest); } finally { pendingOperationCue = null; } })(run);
// A sync that finishes on its own (not one the person started and is waiting on) sounds once when it stops.
acceptVaultState = (baseAccept => function (next) { const wasRunning = state?.sync?.running === true, sessionBefore = state?.sessionId; const result = baseAccept.call(this, next); if (wasRunning && !next?.sync?.running && !next?.sync?.error && !busy && sessionBefore === next?.sessionId) playCue('sync'); return result; })(acceptVaultState);
// An operation that reaches a finished state sounds once, so reopening the page never replays an old result.
const operationCueStates = new Map();
renderOperations = (baseRender => function () {
 const operations = state?.operations || [], rows = Array.isArray(operations) ? operations : Object.values(operations);
 for (const operation of rows) {
  const id = operation.operationId || operation.id, status = operation.state || operation.status, previous = operationCueStates.get(id);
  operationCueStates.set(id, status);
  if (previous === undefined || previous === status) continue;
  if (status === 'completed') playCue(/import|upload/i.test(String(operation.type || operation.label || '')) ? 'upload' : 'success');
  else if (status === 'failed') playCue('error');
 }
 for (const id of operationCueStates.keys()) if (!rows.some(row => (row.operationId || row.id) === id)) operationCueStates.delete(id);
 return baseRender.call(this);
})(renderOperations);
// Settings controls for the cues follow every preference refresh, including a language change.
applyPreferences = (baseApply => function (...args) { const result = baseApply.apply(this, args); applySoundSettings(); return result; })(applyPreferences);
let vocabularyUploadVersion = 0;
const fileSelection = createFileSelection();
let state = null, selected = null, view = 'drive', busy = false, dialogMode = 'create', snackbarTimer, currentJobLabel = '', actionQueue = null, queueRestored = false;
// After an unlock from the drive's own card, the card stays as an "is open" summary until Open drive or Lock is chosen.
let unlockOpenFor = null;
let vaultConfirmationLifetime=new AbortController();
let createWizard=null;
let archiveRows = {history:[],recycle:[]}, archiveRequests={history:0,recycle:0};
const archiveFilters={},archiveStats={};
const archiveRenders={history:0,recycle:0};
const historyBulk=createBulkSelection(),recycleBulk=createBulkSelection(),vaultBulk=createBulkSelection(),archiveBulk={};
// The Recycle Bin selection keeps the Set interface its restore code uses while sharing the bulk selection model.
const recycledSelection={add:id=>recycleBulk.toggle(id,true),delete:id=>recycleBulk.toggle(id,false),has:id=>recycleBulk.has(id),clear:()=>recycleBulk.clear(),get size(){return recycleBulk.size;},[Symbol.iterator]:()=>recycleBulk.ids()[Symbol.iterator]()};
let historySearch, recycleSearch, historySelection;let historyRetentionDraft=false,historyRetentionRevision=0;
let driveLetterEdited = false, activeDriveLetter = '';
// Motion tokens apply from the first paint; the Settings editor edits this same controller.
const motionController=createMotionController({doc:document,storage:localStorage,onError:error=>console.error(error)});
const takeoverPreference=createTakeoverPreference({storage:localStorage});
// Dramatic moments: the stage plays only after a real outcome is known; the plain results are never replaced or delayed.
const momentsPreference=createMomentsPreference({storage:localStorage});
const moments=createMomentWiring({stage:createMomentStage({doc:document,motion:motionController,translate:(source,options)=>t(source,options),playCue:kind=>foundation?.playCue?.(kind),enabled:()=>momentsPreference.get()}),getDrive:()=>({driveId:state?.sessionId||state?.driveLetter||'',driveName:state?.driveName||''})});
// Real protection failures (a failed Cheap LFS sync, a missing split disk, a damaged part) raise the alarm once each. With the Dramatic moments switch off the same words go to the notification centre instead, so a failure is never hidden.
const protectGate=createAlarmGate({language:()=>preferences.language==='zh-HK'?'yue':preferences.language,play:description=>moments.alarm(description.reason,{title:description.title,details:description.details,actions:description.actions.map(action=>({label:action.label,run:()=>window.dispatchEvent(new CustomEvent('mfe:open-split-storage'))}))}),fallback:description=>foundation?.notify({title:description.title,message:[description.reason,...description.details.map(row=>row.value)].join(' '),level:'error'})});
const protectWatcher=createProtectWatcher({gate:protectGate,normalize:normalizeSplitStatus,isHidden:()=>document.hidden,getStatus:async()=>{if(state?.locked!==false||typeof api?.splitStorageStatus!=='function')throw new Error('not ready');return api.splitStorageStatus();}});
protectWatcher.start();
const unlockMotion=createUnlockChoreography({controller:motionController,getBadge:()=>document.getElementById('vault-badge'),getForm:()=>document.getElementById('vault-form')});
let installTakeover=null;
let driverInstall=null,driverInstalling=false;
// A WinFsp install started here is reported as finished once the driver is actually available.
function reportDriverInstalled(){if(!driverInstall||state?.driver?.available!==true)return;const done=driverInstall;driverInstall=null;getInstallTakeover().success({what:'WinFsp driver',where:t('Windows driver service'),durationMs:sinceMs(done.startedAt)});}
// Every render first checks whether a driver install started in this session has finished.
render = (baseRender => function (...args) { if (state) { reportDriverInstalled(); maybeInstallMoment(); } return baseRender.apply(this, args); })(render);
// The first start of a newly installed or updated version plays the installation moment once (see install-moment.js).
function maybeInstallMoment(){if(installMomentDone||!startupReady||!state?.build?.version)return;installMomentDone=true;playInstallMoment({storage:localStorage,version:state.build.version,firstLaunch,takeover:getInstallTakeover(),notify:input=>foundation?.notify(input),calm:effectiveLocalSettings.school?.enabled===true||effectiveLocalSettings.attention?.lowStimulation===true,translate:source=>t(source)});}
let cleanMess=null,quickAdd=null;
const getInstallTakeover=()=>installTakeover??=createInstallationTakeover({doc:document,translate:(source,options)=>t(source,options),preference:takeoverPreference,notify:input=>foundation?.notify(input),playCue:kind=>foundation?.playCue?.(kind)});
const sinceMs=started=>started>0?Math.max(0,Date.now()-started):undefined;
let chrome=null,unlockCard=null,driveList=null,boardWorkspace=null,drivesPane=null,boardPanels=null,shellPreferences=loadShellPreferences(localStorage),shellPersisted=true;
let settingsLayoutHandle=null;
/** Opens Settings on its Updates category, the one place that checks for and installs updates. */
function openUpdatesSettings(){if(!foundation)return false;foundation.model.openTab({id:'settings',label:canonicalViewLabels.settings||'Settings'});const shown=foundation.shell.activate('settings');settingsLayoutHandle?.select('updates');document.querySelector('.settings-category[data-category="updates"]')?.focus?.();return shown;}
let shellAssistance=null,installMomentDone=false;const pageLabels=new Map([['drive',{en:'My drive',yue:'我嘅磁碟'}],['offline',{en:'Available offline',yue:'可離線使用'}],['history',{en:'History',yue:'歷史記錄'}],['recycle',{en:'Recycle Bin',yue:'資源回收筒'}],['settings',{en:'Settings',yue:'設定'}],['help',{en:'How it works',yue:'使用方法'}]]);
let foundation=null,bandwidthLimiter=null,fileDetails=null,fileSearch=null,renderedFilesKey='',pagedFiles=null,fileNextCursor=null,filePageRevision=null,filePageRequest=0;
const featureMounts=new Map(),featureRoots=new Map(),workspaceDisposers=[];
const operationNotifications=new Map();
const canonicalViewLabels={shared:'Shared files','file-hosting':'File hosting',drive:'My drive',offline:'Available offline',history:'History',recycle:'Recycle Bin',settings:'Settings',help:'How it works',details:'File details',converter:'Converter',ollama:'Local models',access:'Local access',personalization:'Personalization',documentation:'Documentation',changelog:'Changelog',status:'Status',dimsum:'Dim sum',workflow:'Documents and downloads',updates:'Updates',storage:'Docker Hub storage','split-storage':'Split storage',tools:'Local tools',onboarding:'Setup guide',quicktype:'Type generator','virtual-disks':'Virtual disks',extensions:'Extensions','vm-manager':'Virtual machines','installer-builder':'Installer builder','api-machine':'API machine','site-builder':'Website builder','problem-log':'Private problem log',faq:'Frequently asked questions',...TOOLBOX_VIEW_LABELS};
const settingsIntegrity=createDesktopSettingsIntegrity({storage:localStorage,isAuthenticated:()=>featureMounts.get('access')?.authenticated===true,onError:message=>foundation?.notify({title:t('Private history unavailable'),message:String(message),level:'warning'}),verifyCredential:password=>featureRequest('personalization','verifySharedCredential',{password}),setCredential:password=>featureRequest('personalization','setSharedCredential',{password}),writeSharedMode:value=>featureRequest('personalization','sharedWrite',{value})});
const localSettings=settingsIntegrity.store;
if(localSettings.provenance==='default')try{localSettings.update({...LOCAL_DEFAULTS,...preferences,vocabulary:undefined},'existing preferences migrated');}catch{}
let effectiveLocalSettings=localSettings.get();
// Apply the stored look before the first paint so plain mode never flashes the modern glass look.
applyLook(document.documentElement,lookOf(effectiveLocalSettings),{glass:preferences?.glass!==false});
let screenReaderActive=null;
let startupReady=false,statusReady=false,startupStarted=false,startupInteracted=false,updateSnapshot=null;
let firstLaunch=true;try{firstLaunch=localStorage.getItem('mfe.startup.completed.v1')!=='1';}catch{}
const startupState=()=>{const operations=state?.operations||[],rows=Array.isArray(operations)?operations:Object.values(operations);return{school:effectiveLocalSettings.school,firstRun:firstLaunch,interacted:startupInteracted,modalOpen:!!document.querySelector('mfe-dialog[open],md-dialog[open],dialog[open]'),updateChecking:updateSnapshot?.state==='checking',busy:busy||rows.some(row=>!['completed','cancelled','failed'].includes(row.state||row.status)),error:!$('main-error')?.hidden||rows.some(row=>(row.state||row.status)==='failed'),updating:!updateSnapshot||!['idle','current','unavailable'].includes(updateSnapshot.state),quiet:effectiveLocalSettings.attention?.lowStimulation===true||Number(effectiveLocalSettings.attention?.snoozedUntil)>Date.now(),reducedMotion:effectiveLocalSettings.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches};};
const startupPresentation=createStartupPresentation({getState:startupState});
const startupSurprise=createStartupSurprise({getState:startupState,show:details=>startupPresentation.show(details),resolvePublishedDish:()=>featureRequest('surprise','resolvePublishedDish',{})});
const stopStartupInteraction=observeStartupInteraction(document,()=>{startupInteracted=true;startupPresentation.dismiss();});
onPageDiscard(window,()=>{stopStartupInteraction();startupPresentation.destroy();});
function attemptStartup(){if(startupStarted||!startupReady||!statusReady||!updateSnapshot)return;try{localStorage.setItem('mfe.startup.completed.v1','1');}catch{}void startupSurprise.attempt().then(result=>{if(!result.deferred)startupStarted=true;}).catch(()=>{startupStarted=true;});}
let updateTransition={state:null,startedAt:0};
function reportUpdateTransition(snapshot){
 const next=snapshot?.state;if(!next||next===updateTransition.state)return;const previous=updateTransition.state;updateTransition.state=next;
 if(next==='downloading'||next==='installing'||next==='checking')updateTransition.startedAt=Date.now();
 const version=snapshot?.update?.version||'';const reopen=[{label:t('Open Updates'),run:()=>openUpdatesSettings()}];
 if(next==='ready'&&previous==='downloading')getInstallTakeover().success({title:'Update ready',what:version?'Application update '+version:'Application update',where:t('Application update'),durationMs:sinceMs(updateTransition.startedAt)});
 else if(next==='manual-restart-required'&&previous==='installing')getInstallTakeover().success({title:'Update installed',what:version?'Application update '+version:'Application update',where:t('Application update'),durationMs:sinceMs(updateTransition.startedAt)});
 else if(next==='failed')getInstallTakeover().failure({title:'Update failed',what:version?'Application update '+version:'Application update',command:previous==='installing'?'update install':previous==='downloading'?'update download':'update check',reason:String(snapshot.reason||''),output:snapshot.reason?[String(snapshot.reason)]:[],durationMs:sinceMs(updateTransition.startedAt),recovery:reopen});
}
function acceptUpdateSnapshot(value){updateSnapshot=value?.snapshot||value;const s=startupState();if(s.updating||s.error||s.busy||s.quiet||s.school?.enabled)startupPresentation.dismiss();attemptStartup();return value;}

const narrationEvents=createNotificationNarration({getNarrator:()=>featureMounts.get('personalization')?.narrator,getSettings:()=>effectiveLocalSettings,translate:(source,options)=>t(source,options),isScreenReaderActive:()=>screenReaderActive!==false,onUnavailable:()=>foundation?.notify({title:'Narration unavailable',message:'Open Settings, Personalization, then Language to select an installed voice. Visual notifications remain available.',level:'warning',narration:false,recovery:[{id:'quick-add:narration-voice',label:'Choose a voice'}]})});
function forceLockOptions(){const language=effectiveLocalSettings.school.enabled?'en':preferences.language;return {language:language==='zh-HK'?'yue':language};}
const enhancedLabels={'Version activity':'版本活動','Choose a saved version to see its details.':'揀一個已儲存嘅版本，睇佢嘅詳細資料。','File history':'檔案歷史','Every save is a version you can restore.':'每次儲存都會留低一個可以還原嘅版本。','Docker Hub storage':'Docker Hub 儲存','Notification history reset':'通知記錄已重設','Previous notification text was cleared because its original wording could not be verified.':'舊有通知文字已清除，因為無法確認原有用詞。','Export queued. Cancel unfinished work from Operations.':'匯出已加入佇列。可以在操作面板取消未完成工作。','File details':'檔案詳情','Converter':'轉換工具','Local models':'本機模型','Personalization':'個人化','Local access':'本機存取','Documentation':'說明文件','Changelog':'更新記錄','Status':'狀態','Load more files':'載入更多檔案','Retry loading files':'重試載入檔案','Cancel operation':'取消操作','Operations':'操作','Force lock':'強制鎖定','Quit application':'結束程式','Feature unavailable':'功能無法使用','Refresh':'重新整理','Search settings':'搜尋設定'};
Object.assign(enhancedLabels,{'Pinned file selection':'釘選檔案選取','Search offline files':'搜尋離線檔案','Kept on this PC':'留喺呢部電腦','They open without the storage folder.':'冇儲存資料夾都開得到。','Pinned files':'釘選檔案','File size':'檔案大小','Loaded files':'已載入檔案','Still encrypted on disk':'喺磁碟仍然加密','Offline copies stay encrypted.':'離線副本會保持加密。'});
Object.assign(enhancedLabels,{'Delete':'刪除','Delete selected files':'刪除所選檔案','Deleting files…':'正在刪除檔案…','Files moved to the Recycle Bin.':'檔案已移至資源回收筒。','file':'個檔案','files':'個檔案','{count} files selected':'已選取 {count} 個檔案','Select all visible files':'選取所有可見檔案','Export decrypted copies?':'要匯出已解密副本嗎？','The destination folder will contain ordinary readable files. Choose a location you trust.':'目的地資料夾會包含一般可讀取嘅檔案，請揀選你信任嘅位置。','Remove these offline copies?':'要移除呢啲離線副本嗎？','Release unneeded encrypted cache for the selected files. The encrypted storage copies remain. You may need your storage connection to open them again.':'會釋放所選檔案不需要嘅加密快取，加密儲存副本會保留。再開啟時可能需要儲存連線。','Remove copies':'移除副本','Offline pins removed. Protected data is retained.':'已移除離線釘選，受保護資料會保留。'});
Object.assign(enhancedLabels,TAKEOVER_COPY);Object.assign(enhancedLabels,CLEAN_MESS_COPY);Object.assign(enhancedLabels,QUICK_ADD_COPY);
Object.assign(enhancedLabels,{'Skip Recycle Bin':'略過資源回收筒','Files deleted without entering the Recycle Bin. Earlier saved versions remain in History.':'檔案已刪除，無需經資源回收筒。較早儲存嘅版本仍會保留喺歷史記錄。','Deleted {done} of {total} files; {failed} could not be deleted.':'已刪除 {total} 個檔案中嘅 {done} 個；另有 {failed} 個未能刪除。','The selected files will be removed from the drive without a Recycle Bin entry. Earlier saved versions stay in History under the existing retention settings. This does not securely erase encrypted parts.':'所選檔案會直接從磁碟移除，唔會新增資源回收筒項目。較早儲存嘅版本仍會按現有保留設定留喺歷史記錄。加密分段唔會因此安全抹除。'});
Object.assign(enhancedLabels,{'The search could not finish':'搜尋未能完成','The file list is not filtered. Simplify the expression or switch off regular expressions, then search again.':'檔案清單未有篩選。請簡化表達式或關閉正則表達式，然後再搜尋。'});
Object.assign(enhancedLabels,{'Transfer responsiveness':'傳輸回應速度','Background work priority':'背景工作優先順序','Responsive mode lowers background encryption and synchronization priority. Throughput mode uses normal priority. Both keep bounded transfer buffers.':'快速回應模式會降低背景加密及同步的優先順序。高吞吐量模式使用正常優先順序。兩種模式都保留傳輸緩衝上限。','Responsive (recommended)':'快速回應（建議）','Throughput':'高吞吐量'});
Object.assign(enhancedLabels,{'The protected display name is unavailable. The existing local name is unchanged. Update the desktop host and retry.':'受保護顯示名稱暫時無法取得，原有本機名稱保持不變。請更新桌面主程式再試。','Selected version':'已選版本','Version ID':'版本識別碼','Entry ID':'項目識別碼','Selecting a version does not restore it.':'選取版本唔會還原檔案。','The selected version is outside the current filter.':'已選版本唔喺目前篩選結果內。','Private history unavailable':'私人歷史無法使用','Unlock the local profile before accessing private history.':'存取私人歷史前，請先解鎖本機設定檔。','Reset website or application preferences':'重設網站或程式偏好設定','All local appearance, language, attention and schedule preferences':'所有本機外觀、語言、注意力及排程偏好設定'});
Object.assign(enhancedLabels,{'Pair a browser':'配對瀏覽器','Show a one-time code here, then type it or scan it in the browser extension. You still approve the pairing on this desktop.':'喺度顯示一次性代碼，然後喺瀏覽器擴充功能輸入或掃描。配對仍然要喺呢部桌面批准。','Show pairing code':'顯示配對代碼','Hide pairing code':'隱藏配對代碼','The code expired. Show a new one.':'代碼已過期，請重新顯示一個。','Valid for':'有效時間','seconds':'秒','Browser pairing QR code':'瀏覽器配對二維碼','Enter this code in the extension, or scan it. Approve the request when this desktop asks.':'喺擴充功能輸入呢個代碼，或者掃描。桌面詢問時請批准要求。','Pairing code unavailable':'暫時無法提供配對代碼','Pairing code hidden and cleared.':'配對代碼已隱藏並清除。','Unlock the drive before pairing a browser.':'配對瀏覽器之前請先解鎖磁碟。','The browser receiver is not running on this desktop.':'呢部桌面未有執行瀏覽器接收程式。'});
const dictionary = new Map();
document.querySelectorAll('[data-i18n]').forEach(el => dictionary.set(el, el.textContent));
initializeIcons();
const scrollTimers = new WeakMap();
document.addEventListener('scroll', event => {
 const surface = event.target === document ? document.documentElement : event.target;
 if (!(surface instanceof Element)) return;
 surface.classList.add('is-scrolling');
 clearTimeout(scrollTimers.get(surface));
 scrollTimers.set(surface, setTimeout(() => { surface.classList.remove('is-scrolling'); scrollTimers.delete(surface); }, 900));
}, {capture:true,passive:true});
$('view-drive').prepend($('operation'));
const translateWorkspace=createTranslator(()=>({...effectiveLocalSettings,...preferences,school:effectiveLocalSettings.school}),{dictionary:{...SHELL_COPY,...SHARE_UI_COPY,...GUIDANCE_COPY,...INFO_ICON_COPY,...COLLAPSE_COPY,...BULK_COPY,...DIMSUM_COPY,...ONBOARDING_COPY,...LIVING_COPY,...cantonese,...enhancedLabels}});
const projectLabel = createLabelProjection({getVocabulary:()=>preferences.vocabulary,dictionary:translateWorkspace.dictionary});
function t(source,options) { return translateWorkspace(source,options); }
/** Quits the whole application (not just the window). Ctrl+Q, the Help and Settings menus, the New tab menu and the command palette all use this. */
async function quitApplication() { if (shellAssistance && !await shellAssistance.beforeQuit()) return false; return api.quit ? api.quit() : api.windowControl('close'); }
// Private wording shows after authentication, or at once when no local profile was ever set up (see wording-gate.js).
let profileExists, profileCheck = 0;
const wordingGateNow=()=>wordingGate({school:effectiveLocalSettings.school.enabled,authenticated:featureMounts.get('access')?.authenticated===true,profileExists,hasWording:preferences.vocabulary.replacements.length>0});
const wordingActive=()=>wordingGateNow().active;
/** Asks whether a local profile exists; unknown (a failed read) keeps the wording hidden. */
async function refreshProfileExists() {
 const check = ++profileCheck;
 let exists;
 try { exists = Boolean(await featureRequest('access','credentialGet',{key:'local-profile:v1'})); } catch { exists = undefined; }
 if (check !== profileCheck) return;
 profileExists = exists;
 privateWordingView.refresh(); updateVocabularySummary();
 if (state) renderAvailability();
}
/** A loaded file waiting behind a locked profile is explained where it was loaded, without blocking anything. */
function noticeWordingWaiting() { if (wordingGateNow().state === 'waiting') toast('Unlock your local profile to show your wording'); }
const privateWordingView=createPrivateWordingView({root:document.body,replace:projectLabel,isActive:wordingActive,priorityLabels:()=>workspaceLabels(document),ignore:".archive-name,.file-name,[data-symbol],.wording-celebration"});
/** Personal wording for text that is not DOM text, such as native form validation messages. Same rule as the page projection. */
function displayWording(value) { return wordingActive() ? projectLabel(value) : value; }
function setText(id, source) { $(id).textContent = t(source); }
function savePreferences() { try { localStorage.setItem('material-drive.preferences.v1', JSON.stringify({...preferences, vocabulary: JSON.parse(serializeVocabulary(preferences.vocabulary))})); return true; } catch { showError('Your device could not save these preferences.'); return false; } }
const clearFields = installClearFields(document.body, t);
const colorQuery = window.matchMedia('(prefers-color-scheme: dark)');
/** Views that cache their text at mount subscribe here. Listeners run after the preferences hold the new language, so a label never lags one change behind. */
const languageListeners = new Set();
function subscribeLanguage(listener) { languageListeners.add(listener); return () => languageListeners.delete(listener); }
function notifyLanguageListeners() { for (const listener of [...languageListeners]) { try { listener(preferences.language); } catch (error) { console.error(error); } } }
/** Theme, density, accent and font changes only touch attributes and custom properties on the root, so no view is re-labelled or re-rendered. */
function applyThemeOnly() {
 document.documentElement.dataset.theme = preferences.theme === 'system' ? colorQuery.matches ? 'dark' : 'light' : preferences.theme;
 const theme=$('theme-setting');
 if (theme && theme.value !== preferences.theme) theme.value = preferences.theme;
}
/** Plain mode only touches attributes on the root and the Settings switch, so nothing is re-rendered. */
function applyLookOnly() {
 const look=lookOf(effectiveLocalSettings);
 applyLook(document.documentElement,look,{glass:preferences.glass!==false});
 const field=$('look-setting');if(field&&field.selected!==(look==='plain'))field.selected=look==='plain';
}
/** Turns plain mode on or off through the local personalization store, so it persists and schedules still apply. */
function setPlainMode(on) {
 const before=effectiveLocalSettings;
 localSettings.update({look:on?'plain':'modern'},'look changed');
 // Personalization resolves schedules and replaces the effective record; before it is mounted, use the stored value.
 if(effectiveLocalSettings===before)effectiveLocalSettings={...before,look:on?'plain':'modern'};
 applyLookOnly();
}
/** Shell presentation controls: row density, text size and high contrast. They are device-local and never part of vault data. */
function syncShellControls() {
 const density=$('density-setting'),scale=$('text-scale-setting'),contrast=$('high-contrast-setting');
 if(density&&density.value!==shellPreferences.density)density.value=shellPreferences.density;
 if(scale){if(Number(scale.value)!==shellPreferences.textScale)scale.value=shellPreferences.textScale;$('text-scale-output').textContent=shellPreferences.textScale+'%';scale.style.setProperty('--range-progress',((shellPreferences.textScale-90)/110*100)+'%');}
 if(contrast&&contrast.checked!==shellPreferences.highContrast)contrast.checked=shellPreferences.highContrast;
}
function setShellPreference(key,value) {
 shellPreferences=normalizeShellPreferences({...shellPreferences,[key]:value});
 shellPersisted=saveShellPreferences(localStorage,shellPreferences);
 applyShellPreferences(document.documentElement,shellPreferences);syncShellControls();chrome?.refreshViewport();
 if(!shellPersisted)toast('Active for this session only. Saving failed.');
 renderedFilesKey='';if(state)renderFiles();
}
function updateChrome() {
 if(!chrome||!state)return;
 const files=currentFiles();
 chrome.update({state,files,selected:files.find(file=>file.id===selected)||null,selectedCount:fileSelection.list(visibleFileIds()).length,busy,hasMore:Boolean(fileNextCursor)});
 unlockCard?.update(state);driveList?.update(state);
}
let shellInfoIcons=null;
/** The Settings status line for the personal wording file, including the waiting-for-unlock state. */
function updateVocabularySummary() {
 const el = $('vocabulary-summary'); if (!el) return;
 const yue = preferences.language === 'yue';
 let text = preferences.language === 'yue' ? `${preferences.vocabulary.replacements.length} 個替換詞已啟用（${vocabularyPersisted ? '已儲存喺呢部裝置' : '只限今次使用，儲存失敗'}）。` : `${preferences.vocabulary.replacements.length} label replacements active (${vocabularyPersisted ? 'saved on this device' : 'this session only; saving failed'}).`;
 const gate = wordingGateNow();
 if (preferences.vocabulary.replacements.length && !gate.active) {
  const saved = vocabularyPersisted ? (yue ? '已儲存喺呢部裝置。' : 'Saved on this device.') : (yue ? '只限今次使用。' : 'This session only.');
  const reason = gate.state === 'waiting' ? (yue ? '已載入，等緊解鎖。' : 'Loaded, waiting for unlock.')
    : effectiveLocalSettings.school.enabled ? (yue ? '學校模式暫停咗個人用詞。' : 'School mode pauses personal wording.')
    : (yue ? '未能確認本機個人檔案狀態，暫時顯示原文。' : 'Original labels are shown until the local profile check completes.');
  text = saved + ' ' + reason;
 }
 el.textContent = text;
}
/** How much glass shows, where the drives are listed and what a tab strip holds, as attributes the stylesheet and the dock read. */
function applyShellLayout() {
 const root=document.documentElement;
 root.style.setProperty('--glass-solid',`${96-(preferences.glassAmount??2)*4}%`);
 root.toggleAttribute('data-drive-tabs',preferences.driveTabs===true);
 root.dataset.tabScope=preferences.tabScope==='all'?'all':'area';
 const amount=$('glassAmount-setting');if(amount){amount.value=preferences.glassAmount??2;amount.disabled=preferences.glass===false;}
 if($('driveTabs-setting'))$('driveTabs-setting').selected=preferences.driveTabs===true;
 if($('tabScope-setting'))$('tabScope-setting').selected=preferences.tabScope==='all';
}
function applyPreferences() {
 narrationEvents.changed();
 document.documentElement.dataset.theme = preferences.theme === 'system' ? colorQuery.matches ? 'dark' : 'light' : preferences.theme;
 document.documentElement.lang = preferences.language === 'yue' ? 'yue-Hant' : 'en';setControlLanguage(document,preferences.language);
 // Plain mode forces glass off; the modern look restores the stored glass preference.
 applyLook(document.documentElement,lookOf(effectiveLocalSettings),{glass:preferences.glass!==false});applyShellLayout();
 for (const [el, source] of dictionary) el.textContent = t(source);
 for (const el of document.querySelectorAll('[data-view]')) { const label = t(({drive:'My drive',offline:'Available offline',history:'History',recycle:'Recycle Bin',settings:'Settings',help:'How it works'})[el.dataset.view]); el.setAttribute('aria-label',label); el.title = label; }
 $('file-search').placeholder = t(view==='offline'?'Search offline files':'Search files');
 $('file-search').setAttribute('aria-label',t(view==='offline'?'Search offline files':'Search files'));
 fileSearch?.setAttribute('label',t(view==='offline'?'Search offline files':'Search files'));
 // Settings controls may not be mounted during an asynchronous access refresh.
 for (const [id,property,value] of [['theme-setting','value',preferences.theme],['language-setting','value',preferences.language],['emoji-setting','checked',preferences.emoji],['glass-setting','selected',preferences.glass!==false],['look-setting','selected',lookOf(effectiveLocalSettings)==='plain']]) {
  const field=$(id); if(field) field[property]=value;
 }
 for (const key of ['funnyEnglish','funnyCantonese']) {
  const field=$(`${key}-setting`), output=$(`${key}-output`);
  if(field){field.value=preferences[key];field.style.setProperty('--range-progress', `${(preferences[key]-1)*25}%`);}
  if(output)output.textContent=preferences[key];
 }
 updateVocabularySummary();
 historySearch?.refresh(); recycleSearch?.refresh();historySelection?.refresh();archiveBulk.history?.refresh();archiveBulk.recycle?.refresh();
 if($('history-retention'))$('history-retention').label=t('Show history');$('history-retention')?.setAttribute('aria-label',t('Show history'));
 $('history-days')?.setAttribute('aria-label',t('Custom days'));
 clearFields.refresh();
 foundation?.setLanguage(preferences.language);shellAssistance?.setLanguage();shellInfoIcons?.setLanguage(preferences.language);fileSearch?.setAttribute('label',t('Search files'));fileSearch?.setLanguage(preferences.language);fileDetails?.setLanguage?.(preferences.language);renderedFilesKey='';
 for(const module of featureMounts.values()){module.setLanguage?.(preferences.language);module.refresh?.();}
 if (state) { render(); changeView(view); }
 if ($('vault-dialog').open) updateDialog();
 if (!wordingActive()) wordingDrop?.celebration.dismiss();
 privateWordingView.refresh();
 notifyLanguageListeners();
}
colorQuery.addEventListener('change', applyThemeOnly);
// A backup preparing its snapshot is normal work: the status bar says "Backing up…" for a moment instead of an error.
let backupBusyUntil=0;
function noteBackupBusy(){backupBusyUntil=Date.now()+BACKUP_BUSY_HOLD_MS;foundation?.updateChrome?.();setTimeout(()=>foundation?.updateChrome?.(),BACKUP_BUSY_HOLD_MS+50);}
function clearMainError() { const banner = $('main-error'); if (banner) banner.hidden = true; }
// A refused personal-wording file changed nothing, so it is reported as a transient, non-blocking notification
// (status message plus notification centre entry) and never as a banner that outlives the action.
function showTransientError(error) {
 const message = plainErrorMessage(error);
 clearTimeout(snackbarTimer);
 $('snackbar').textContent = t(message,{message:true});
 $('snackbar').hidden = false;
 snackbarTimer = setTimeout(() => { $('snackbar').hidden = true; }, 5500);
 foundation?.notify({title:'Operation could not complete',message,level:'error'});
}
function showError(error, inDialog = false) {
 const message = plainErrorMessage(error);
 if(typeof featureMounts!=='undefined')featureMounts.get('confusion')?.report?.({id:`error:${message}`,title:message});
 // The private problem log gets only a safe category and code, never the message. Its own failures are never logged.
 if(typeof api!=='undefined'&&api&&typeof featureRequest==='function'){const raw=String(error?.code||error?.name||'');const code=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}$/.test(raw)?raw:'unknown';void Promise.resolve().then(()=>featureRequest('problem-log','record',{category:'app-error',code})).catch(()=>{});}
 // Never a red banner, a funny suffix or an error notification for a backup that is simply busy.
 if (isBackupBusyRefusal(message)) {
  noteBackupBusy();
  const note = t('The drive is backing up. Your files are safe; try again in a moment.',{factual:true});
  if (inDialog) { $('dialog-error').textContent = note; $('dialog-error').hidden = false; return; }
  clearTimeout(snackbarTimer); $('snackbar').textContent = note; $('snackbar').hidden = false;
  snackbarTimer = setTimeout(() => { $('snackbar').hidden = true; }, 5500);
  return;
 }
 // A dialog error tells the person what to correct (a wrong password, a missing folder), so it stays exactly as
 // written, without the humour line, and is scrolled into view because the dialog body is often scrolled away from it.
 const target = $(inDialog ? 'dialog-error' : 'main-error-text'); target.textContent = t(message,inDialog?{factual:true}:{message:true});
 $(inDialog ? 'dialog-error' : 'main-error').hidden = false;
 if (!inDialog) $('main-error').scrollIntoView({block:'nearest'}); else target.scrollIntoView?.({block:'nearest'});
 if(!inDialog)foundation?.notify({title:'Operation could not complete',message,level:'error'});
}
function toast(source, values = {}) {
 clearTimeout(snackbarTimer);
 const message = t(source,{message:true,values});
 $('snackbar').textContent = message;
 $('snackbar').hidden = false;
 snackbarTimer = setTimeout(() => { $('snackbar').hidden = true; }, 5500);
 const original=String(source).replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g,(match,key)=>Object.hasOwn(values,key)?String(values[key]):match);
 foundation?.notify({title:'Update',message:original,level:'success'});
}
function operation(label) {
 label = ({ saveVersion:'Saving a version…', restoreVersion:'Restoring a version…', restoreDeleted:'Restoring deleted entries…', emptyRecycleBin:'Emptying the Recycle Bin…', upgrading:'Creating and verifying an upgraded copy…' })[label] || label;
 label = ({ importing:'Importing files…', resplit:'Re-splitting encrypted files…', syncing:'Syncing encrypted files…', sync:'Syncing encrypted files…', setPartSize:'Applying part size…', unmounting:'Locking drive…', mounting:'Mounting drive…', locking:'Locking drive…', keepOffline:'Keeping encrypted parts offline…', releaseOffline:'Removing offline copy…', creating:'Mounting drive…', unlocking:'Mounting drive…' })[label] || label;
 $('operation').hidden = !label;
 if (label) $('operation-text').textContent = t(label,{message:true});
}
function resetVaultPresentation(keepCreateDialog) {
 vaultConfirmationLifetime.abort();vaultConfirmationLifetime=new AbortController();
 // Invalidate requests before clearing their presentation, including same-revision vaults.
 filePageRequest++; filePageRevision=null; fileNextCursor=null; pagedFiles=null; renderedFilesKey='';
 selected=null; fileSelection.clear(); fileDetails?.selectEntry(null,{resetFilters:true}); historySelection?.clear();historyBulk.clear(); recycledSelection.clear();
 $('file-list').replaceChildren(); $('file-search').value='';
 for(const search of [fileSearch,historySearch?.input,recycleSearch?.input])if(search){search.query='';search.regex=false;search.flags='iu';search.render();}
 for(const kind of ['history','recycle']) { archiveRequests[kind]++;archiveRenders[kind]++;archiveRows[kind]=[];boardPanels?.updateArchive(kind,[]);$(kind+'-list').replaceChildren();$('view-'+kind).setAttribute('aria-busy','false');setArchiveMessage(kind,''); }
 historyRetentionDraft=false;historyRetentionRevision++;
 $('history-retention').value='forever';$('history-days').value='';$('history-days').hidden=true;
 for(const dialog of document.querySelectorAll('mfe-dialog[open],md-dialog[open],dialog[open]')) {
  if (!keepCreateDialog || dialog.id !== 'vault-dialog') dialog.close('cancel');
 }
 if (!keepCreateDialog) {
  closeDrivePicker();$('vault-form').reset();
  for(const id of ['password-input','confirm-password','key-path','storage-input','cache-input','remote-repository'])$(id).value='';
  $('password-input').type='password';$('show-password').setAttribute('aria-pressed','false');setText('show-password','Show');
  $('drive-name').value='';$('drive-letter').value='';$('transport-mode').value='folder';$('private-git-fields').hidden=true;
  driveLetterEdited=false;activeDriveLetter='';
 }
 operationNotifications.clear();clearMainError();
 foundation?.closeContextMenu('vault-switch',{restoreFocus:false});
}
function acceptVaultState(next) {
 const changed=state && state.sessionId!==next.sessionId;
 if(changed)resetVaultPresentation(busy && dialogMode === 'create' && $('vault-dialog').open);
 state=next;render();
 if(changed)for(const kind of ['history','recycle'])if(view===kind||foundation?.dock?.shows(kind))void loadArchive(kind);
}
function renderVaultSessions() {
 updateUnlockPicker(state,preferences.language,busy||Boolean(state?.operation)||!api);
 const picker=$('vault-session'),choices=vaultSessionChoices(state,t),signature=JSON.stringify(choices);
 if(picker.dataset.choices!==signature){picker.replaceChildren(...choices.map(choice=>control('option',{value:choice.id},[choice.label])));picker.dataset.choices=signature;}
 picker.value=state?.sessionId||'';picker.setAttribute('aria-label',t('Selected vault'));
 document.querySelector('.vault-session-bar').setAttribute('aria-label',t('Vault sessions'));
 const can=vaultSessionAvailability(state,busy);
 picker.disabled=!can.switch||!api?.selectSession;
 $('add-vault-session').disabled=!can.add||!api?.addSession;
 $('remove-vault-session').disabled=!can.remove||!api?.removeSession;
 renderVaultBulkList();
}
const updateUnlockPicker = mountUnlockDrivePicker(document, t, id => void changeVaultSession('switch', id));
async function changeVaultSession(action,id) {
 if(busy||fileDetails?.busy)return;
 const can=vaultSessionAvailability(state,busy,action==='remove'?id:state?.sessionId);
 if(!can[action])return renderVaultSessions();
 // Do not switch the target of a visible confirmation or credential form.
 if(document.querySelector('mfe-dialog[open],md-dialog[open],dialog[open],[data-super-confirmation]'))return renderVaultSessions();
 const result=await run('Working…',()=>action==='add'?api.addSession():action==='remove'?api.removeSession(id):api.selectSession(id));
 if(result?.ok&&action==='add'){foundation?.shell.activate('drive');changeView('drive');$('unlock-button').focus();}
}
async function refresh() { acceptVaultState(await api.status());statusReady=true;if(!statusTimingRecorded){statusTimingRecorded=true;rendererTiming.finish(rendererTiming.begin('status-rendered'),'settled');}if(state.locked&&view==='drive')void observeViewReady('drive');attemptStartup(); }
async function run(label, task, success, inDialog = false) {
 if (busy) return;
 busy = true; currentJobLabel = label; $('main-error').hidden = true; $('dialog-error').hidden = true; operation(label); renderAvailability();
 let failed = false;
 try { const result = await task(); await refresh(); if (success) toast(success); return { ok: true, result }; }
 catch (error) { failed = true; showError(error, inDialog); try { await refresh(); } catch { /* Keep the last authentic state on transport failure. */ } return { ok:false }; }
 finally { busy = false; currentJobLabel = ''; if (failed) actionQueue?.blockerFailed(); operation(state?.operation || (state?.sync?.running ? 'Syncing encrypted files…' : '')); renderAvailability(); if (!failed) setTimeout(() => void actionQueue?.drain(), 0); }
}
function mountState() {
 if (!state || state.driver?.checking) return 'Checking drive…';
 if (state.unmountbusy || state.unmountBusy || state.mountState === 'unmountbusy' || state.phase === 'unmountbusy') return 'Waiting for open files';
 if (state.operation === 'mounting' || state.mounting || state.mountState === 'mounting' || state.phase === 'mounting') return 'Mounting…';
 return state.locked ? 'Locked' : state.mounted ? 'Mounted' : 'Unlocked · not mounted';
}
function renderAvailability() {
 renderVaultSessions();
 featureMounts.get('storage')?.setVaultState?.(state);featureMounts.get('split-storage')?.setVaultState?.(state);if(typeof refreshDriveAppearances==='function')void refreshDriveAppearances();
 historySelection?.refresh();
 $('upgrade-vault').hidden = state?.locked !== false || state?.storageFormat !== 1; $('upgrade-vault').disabled=busy;
 const unlocked = state && !state.locked, mounted = unlocked && state.mounted;
 const file = currentFiles().find(file => file.id === selected);
 for (const id of ['create-button','unlock-button']) $(id).disabled = busy || !api || !state;
 $('lock-button').disabled = busy; $('mount-button').disabled = busy || !unlocked || state?.driver?.available === false; $('explorer-button').disabled = busy || !mounted;
 if($('force-lock-button')){ $('force-lock-button').hidden=!unlocked; $('force-lock-button').disabled=busy||!api?.forceLock; $('force-lock-button').textContent=t('Force lock'); }
 for (const id of ['import-button','empty-import-button','sync-button']) $(id).disabled = busy || !unlocked;
 for (const id of ['split-apply','resplit-button']) { const control=$(id); if(control)control.disabled=busy||!unlocked; }
 const can = bulkAvailability(selectedFiles(),{busy,unlocked:Boolean(unlocked),mounted:Boolean(mounted)});
 $('open-button').disabled = !can.open;
 $('export-button').disabled = !can.export;
 $('offline-export').disabled = !can.export;
 $('offline-button').disabled = !can.keepOffline;
  $('release-button').disabled = !can.releaseOffline;
  $('delete-button').disabled = !can.delete;
  $('delete-without-recycle-button').disabled = !can.delete;
 applyQueueModes({lock:true,mount:Boolean(unlocked)&&state?.driver?.available!==false,sync:Boolean(unlocked),explorer:Boolean(mounted),import:Boolean(unlocked)});
 document.documentElement.dataset.appBusy = String(Boolean(busy || state?.sync?.running));
 $('copy-path-button').disabled = !file;$('share-button').disabled = busy || !mounted || selectedFiles().length !== 1 || !api?.shareCreate;$('backup-now-button').disabled = !unlocked; /* Back up now only opens the backup page, so a running drive job never greys it out; that page queues busy drives. */$('new-button').disabled = busy || !api || !state;
 const startupSetting=$('startup-setting');
 if(startupSetting)startupSetting.disabled=busy||!state;
 for(const el of document.querySelectorAll('[data-archive-restore]')) el.disabled=busy||!unlocked||el.dataset.available!=='true';
 for (const el of $('vault-form').querySelectorAll(CONTROL_SELECTOR)) el.disabled = busy;
 const letter = normalizedDriveLetter($('drive-letter').value);
 const available = (state?.availableDriveLetters || []).map(normalizedDriveLetter);
 // Copy upgrade closes the owned original before mounting its verified replacement.
 const upgradingOwnedLetter = dialogMode === 'upgrade' && state?.storageFormat === 1 && state?.locked === false && state?.mounted === true && letter === normalizedDriveLetter(state.driveLetter);
 const validLetter = /^[D-Z]$/.test(letter) && !state?.driver?.checking && (!available.length || available.includes(letter) || upgradingOwnedLetter);
 $('drive-letter').setCustomValidity(validLetter ? '' : displayWording(t('Choose an available drive letter')));
 const validName = normalizeDriveName($('drive-name').value) !== null;
 $('drive-name').setCustomValidity(validName ? '' : displayWording(t(DRIVE_NAME_ERROR)));
 // The name rule shows once the person has typed in or left the field, or tried to create; never on a fresh empty form.
 $('drive-name-error').hidden = validName || $('drive-name').dataset.touched !== 'true'; setText('drive-name-error',DRIVE_NAME_ERROR);
 $('drive-name-count').textContent = `${$('drive-name').value.trim().length} / ${DRIVE_NAME_MAX_LENGTH}`;
 $('dialog-submit').disabled = busy || !validLetter || !validName;
 for (const id of ['save-version','empty-recycle','restore-recycled','history-retention-apply']) if ($(id)) $(id).disabled = busy || !unlocked;
 if ($('restore-recycled')) $('restore-recycled').disabled ||= !recycledSelection.size;
 if ($('empty-recycle')) $('empty-recycle').disabled ||= !archiveRows.recycle.length;
 for(const action of $('recycle-list').querySelectorAll('[data-recycle-restore]'))action.disabled=busy||!unlocked||action.dataset.available!=='true';
}
function currentFiles(){return pagedFiles??state?.files??[];}
function render() {
 if(!queueRestored&&state&&api&&actionQueue){queueRestored=true;renderActionQueue();setTimeout(()=>void actionQueue.drain(),0);}
 if (!state) return;
 if(state.locked) {historySelection?.clear();historyBulk.clear();filePageRequest++;pagedFiles=null;filePageRevision=null;selected=null;fileSelection.clear();fileDetails?.selectEntry(null);for(const kind of ['history','recycle']) {archiveRequests[kind]++;archiveRenders[kind]++;archiveRows[kind]=[];boardPanels?.updateArchive(kind,[]);$(kind+'-list').replaceChildren();setArchiveMessage(kind,'Unlock a drive to view its history and recycle bin.');}recycledSelection.clear();}
 const status = mountState(); setText('vault-badge',state.mounted&&!state.locked&&status==='Mounted'?'Unlocked':status); $('vault-badge').dataset.state = state.mounted ? 'mounted' : 'locked';
 if (state.locked || unlockOpenFor !== state.sessionId) unlockOpenFor = null; const opening = unlockOpenFor !== null;
 $('locked-state').hidden = !state.locked && !opening; $('drive-content').hidden = state.locked || opening; if (opening) $('locked-state').dataset.unlock = 'done'; else if ($('locked-state').dataset.unlock === 'done') delete $('locked-state').dataset.unlock; $('lock-button').hidden = state.locked;
 $('driver-notice').hidden = state.driver?.checking || state.driver?.available !== false;
 const driverInfo = driverNotice({driver: state.driver, windows: /Windows/i.test(navigator.userAgent), canInstall: Boolean(api.installDriver), installing: driverInstalling});
 $('install-driver').hidden = !driverInfo.action;
 $('mount-button').hidden = state.locked || state.mounted;
 if (driverInfo.show) { const notice = $('driver-notice'), heading = notice.querySelector('strong'); if (heading) heading.textContent = driverText(driverInfo.title, preferences.language); $('driver-error').textContent = driverText(driverInfo.text, preferences.language); if (driverInfo.action) { const label = $('install-driver').querySelector('span:not([data-icon])'); if (label) label.textContent = driverText(driverInfo.action, preferences.language); } }
 $('storage-path').textContent = state.storageDir || ''; $('storage-path').title = state.storageDir || '';
 $('vault-storage-status').hidden = state.locked;
 const transfer = t(state.transport?.mode === 'privateGit' ? 'Private repository' : 'Synchronized folder');
 const pending = Boolean(state.transport?.pendingSynchronization || state.sync?.pendingCommits || state.history?.pendingVersionCount);
 $('vault-storage-status').textContent = `${transfer} · ${t('Versions')}: ${state.history?.versionCount ?? 0} · ${t('Pending versions')}: ${state.history?.pendingVersionCount ?? 0} · ${t(pending ? 'Synchronization pending' : state.transport?.available === false ? 'Source connection unavailable' : 'No pending synchronization')}`;
 $('cache-path').textContent = state.cacheDir || ''; $('cache-path').title = state.cacheDir || '';
 const letter = state.driveLetter?.replace(/[:\\]+$/,'');
 $('mounted-path').textContent = state.mounted && letter ? t('Mounted as {letter}',{values:{letter:`${letter}:`}}) : t('Not mounted');
 foundation?.setOfflineCount(state.offlineCount??currentFiles().filter(file => file.offline).length);foundation?.refreshHome?.();
 const startupSetting=$('startup-setting'), performanceSetting=$('performance-mode-setting');
 if(startupSetting)startupSetting.checked=state.startup??state.preferences?.startup??true;
 if(performanceSetting)performanceSetting.value=state.preferences?.performanceMode||state.performanceMode||'responsive';
 if (!['split-value','split-unit'].includes(document.activeElement?.id)) {
  const size=displayPartSize(state.partSizeBytes||80*1024**2), value=$('split-value'), unit=$('split-unit');
  if(value)value.value=size.value;
  if(unit)unit.value=size.unit;
 }
 if (!busy) operation(state.operation || (state.sync?.running ? 'Syncing encrypted files…' : ''));
 if (state.sync?.error) $('sync-detail').textContent = state.sync.error;
 else if (state.sync?.running) setText('sync-detail','Syncing encrypted files…');
 else if (state.sync?.lastSync) $('sync-detail').textContent = `${preferences.language === 'yue' ? '加密儲存已更新' : 'Encrypted storage updated'} · ${formatDate(state.sync.lastSync)}`;
 else setText('sync-detail','Not synced yet');
 if ($('vault-dialog').open) updateDriveLetters();
 if(!state.locked&&api.listFiles&&filePageRevision!==(state.filesRevision??state.revision??'initial'))void loadFilePage();
 foundation?.setProvenance(state.build||state.provenance||{});
 renderOperations();renderFiles(); renderAvailability();updateDetailsListing();foundation?.updateChrome?.();
}
function formatDate(date) { const d = new Date(date); return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(preferences.language === 'yue' ? 'zh-HK' : 'en', { month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23' }).format(d); }
// File sizes use decimal units (1 MB = 1,000,000 bytes), as the design shows them: an 812,000,000-byte file reads "812 MB". Part sizes are chosen in binary units and use displayPartSize.
function formatBytes(bytes) { if (!Number.isFinite(bytes)) return ''; if (bytes < 1000) return `${bytes} B`; for (const [unit, size] of [['GB',1e9],['MB',1e6],['KB',1e3]]) if (bytes >= size) return `${new Intl.NumberFormat('en',{maximumFractionDigits:1}).format(bytes/size)} ${unit}`; }
function formatPartSize(bytes) { const size = displayPartSize(bytes); return `${size.value} ${size.unit}`; }
/**
 * The rows the file table shows for the current folder. Files in the folder are their own rows; each folder below it
 * is one row that stands for every file inside it, as File Explorer and the app window design show a folder. A search,
 * an availability filter and the Available offline view list the matching files themselves.
 */
function fileTableEntries(files,{scope,grouped}){
 if(!grouped||!scope)return files.map(file=>({kind:'file',key:file.id,file}));
 const base=scope.getScope().folder||'',folders=new Map(),rows=[];
 for(const file of files){const relative=String(scope.nameFor(file));const cut=relative.search(/[\\/]/);if(cut<0){rows.push({kind:'file',key:file.id,file});continue;}const name=relative.slice(0,cut);let folder=folders.get(name);if(!folder){folder={kind:'folder',key:'folder:'+(base?base+'/':'')+name,path:(base?base+'/':'')+name,name,files:[]};folders.set(name,folder);}folder.files.push(file);}
 const collator=new Intl.Collator(preferences.language==='yue'?'zh-HK':'en',{numeric:true,sensitivity:'base'});
 return [...[...folders.values()].sort((a,b)=>collator.compare(a.name,b.name)),...rows];
}
async function renderFiles() {
 const files = currentFiles(), query = $('file-search').value.toLocaleLowerCase();
 const shellScope=foundation?.chrome||null;
 const key=JSON.stringify([state?.sessionId,filePageRevision,view,query,shellScope?.scopeKey(),fileSearch?.regex,fileSearch?.flags,fileSearch?.query,preferences.language,files.map(f=>[f.id,f.path,f.size,f.offline,f.modified,f.addedUtc])]);
 if(key===renderedFilesKey){updateSelectedFileRows();return;}
 renderedFilesKey=key;
 const candidates=(shellScope?shellScope.sortFiles(shellScope.scopeFiles(files)):files).filter(file=>fileView()!=='offline'||file.offline);const searched=fileSearch?await fileSearch.filter(candidates.map(file=>({id:file.id,text:String(file.path)})),{reportOutcome:true}):null;
 const searchFailed=searched!==null&&(searched.outcome==='failed'||searched.outcome==='unavailable');
 const rows=fileSearch?(searched.outcome==='superseded'?null:searched.rows):candidates.filter(file=>String(file.path).toLocaleLowerCase().includes(query)).map(file=>({id:file.id}));
 if(rows===null||key!==renderedFilesKey)return;
 if(searchFailed)renderedFilesKey='';const visible=new Set(rows.map(row=>row.id));const filtered=candidates.filter(file=>visible.has(file.id));
 const selectedBefore = selected; fileSelection.prune(filtered.map(file => file.id)); selected = fileSelection.primary; if (selectedBefore && !selected) fileDetails?.selectEntry(null);
 const entries=fileTableEntries(filtered,{scope:shellScope,grouped:!query&&!fileSearch?.query&&fileView()!=='offline'&&(shellScope?.getScope?.().availability??'all')==='all'});
 const entryByKey=new Map(entries.map(entry=>[entry.key,entry]));
 const signature=entry=>entry.kind==='folder'?JSON.stringify(['folder',entry.path,entry.files.map(file=>[file.id,file.size,file.offline,file.modified]),preferences.language]):JSON.stringify([entry.file.path,entry.file.size,entry.file.offline,entry.file.modified,entry.file.addedUtc,entry.file.partCount,entry.file.partSizeBytes,state?.partSizeBytes,shellScope?shellScope.nameFor(entry.file):entry.file.path,preferences.language,fileView()]);
 const availabilityCell=(row,cell,offline)=>{ const availability = cell(); availability.className = 'availability'; const av = document.createElement('span'); av.className = 'availability-content'; const label = document.createElement('span'); label.textContent = t(offline ? 'Offline' : 'Online'); const availabilityHelp = t(offline ? 'An encrypted copy is kept on this PC, so it opens without a connection.' : 'Kept only in encrypted storage. Opening it reads the storage folder.'); av.title = availabilityHelp; av.setAttribute('data-help-text',availabilityHelp); av.setAttribute('aria-description',availabilityHelp); av.append(icon(offline ? 'offline' : 'cloud',{filled:offline}),label); availability.append(av); };
 const nameCell=(cell,glyph,text,folderText,title)=>{ const name = document.createElement('div'); name.className = 'file-name'; const nameText = document.createElement('span'); nameText.className = 'file-name-text'; const filename = document.createElement('span'); filename.className = 'file-name-main'; filename.textContent = text; nameText.append(filename); if (folderText) { const folder = document.createElement('span'); folder.className = 'file-name-folder'; folder.textContent = folderText; nameText.append(folder); } const mark = icon(glyph); mark.dataset.symbol = glyph; name.append(mark,nameText); const td = cell(); td.setAttribute('data-private-wording-ignore',''); td.append(name); td.title = title; };
 const columns=['','Name','Availability','Size','Modified','Added to drive','Parts'];
 const labelCells=row=>[...row.cells].forEach((td,index) => { td.dataset.label = columns[index] ? t(columns[index]) : ''; });
 const addedCell=(cell,stamp)=>{
  const td=cell();
  td.className='added';
  td.textContent=formatAdded(stamp) ?? t('Unknown');
 };
 patchRows($('file-list'),entries.map(entry=>({key:entry.key,signature:signature(entry)})),({key})=>{const entry=entryByKey.get(key);
  const row = document.createElement('tr');
  const cell = () => { const td = document.createElement('td'); row.append(td); return td; };
  if(entry.kind==='folder'){
   // A folder row selects every file inside it with its box, and opens the folder with a click, double-click or Enter.
   const ids=entry.files.map(file=>file.id);row.dataset.folder=entry.path;row.fileIds=ids;row.classList.add('folder-row');
   const select = control('input',{type:'checkbox'}); select.type = 'checkbox'; select.className = 'file-selection'; select.setAttribute('data-private-wording-ignore',''); select.setAttribute('aria-label',`${t('Select')} ${entry.path}`);
   select.addEventListener('change',() => { for(const id of ids)fileSelection.toggle(id,select.checked); syncSelection(); });
   select.addEventListener('keydown',event => { if (event.key === 'Enter') { event.preventDefault(); shellScope?.openFolder?.(entry.path); } });
   cell().append(select);
   nameCell(cell,'folder',entry.name,'',entry.path);
   availabilityCell(row,cell,entry.files.every(file=>file.offline));
   const sizeCell = cell(); sizeCell.className = 'numeric'; sizeCell.textContent = formatBytes(entry.files.reduce((sum,file)=>sum+(Number(file.size)||0),0));
   const latest=entry.files.map(file=>file.modified).filter(value=>!Number.isNaN(Date.parse(value))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
   const dateCell = cell(); dateCell.className = 'modified'; dateCell.textContent = latest?listWhen(latest,{language:preferences.language}):''; dateCell.title = latest?formatDate(latest):'';
   addedCell(cell,null);
   const partsCell = cell(); partsCell.className = 'parts'; partsCell.textContent = ids.length===1?t('1 item'):t('{count} items',{values:{count:ids.length}});
   labelCells(row);
   row.addEventListener('click',event => { if (event.target === select || event.composedPath().includes(select)) return; shellScope?.openFolder?.(entry.path); });
   return row;
  }
  const file=entry.file;
  row.dataset.fileId=file.id;row.classList.toggle('selected',fileSelection.has(file.id));row.setAttribute('aria-selected',String(fileSelection.has(file.id)));
  const select = control('input',{type:'checkbox'}); select.type = 'checkbox'; select.className = 'file-selection'; select.setAttribute('data-private-wording-ignore',''); select.checked = fileSelection.has(file.id); select.setAttribute('aria-label',`${t('Select')} ${file.path}`);
  select.addEventListener('click',event => { if (event.shiftKey) { event.preventDefault(); fileSelection.range(visibleFileIds(),file.id,{additive:event.ctrlKey||event.metaKey}); syncSelection(); } });
  select.addEventListener('change',() => { fileSelection.toggle(file.id,select.checked); syncSelection(); }); cell().append(select);
  const shown = splitFilePath(shellScope?shellScope.nameFor(file):file.path);
  nameCell(cell,fileKindIcon(shown.name),shown.name,shown.folder,file.path);
  availabilityCell(row,cell,file.offline);
  const sizeCell = cell(); sizeCell.className = 'numeric'; sizeCell.textContent = formatBytes(file.size); sizeCell.title = `${file.partCount ?? '?'} encrypted parts · ${formatPartSize(file.partSizeBytes || state.partSizeBytes)} maximum`;
  const dateCell = cell(); dateCell.className = 'modified'; dateCell.textContent = listWhen(file.modified,{language:preferences.language}); dateCell.title = formatDate(file.modified);
  addedCell(cell,file.addedUtc);
  const partsCell = cell(); partsCell.className = 'parts'; partsCell.textContent = Number.isFinite(file.partCount) ? (file.partCount===1?t('1 part'):t('{count} parts',{values:{count:file.partCount}})) : '';
  // Available offline, as its board draws it: each kept file has its own Remove offline copy button, using the same confirmed route.
  if (fileView() === 'offline' && file.offline) { const release = control('button'); release.type = 'button'; release.className = 'row-release'; release.textContent = t('Remove offline copy');
   const fileLabel = document.createElement('span'); fileLabel.className = 'sr-only';
   fileLabel.setAttribute('data-private-wording-ignore', ''); fileLabel.textContent = ': ' + file.path;
   release.append(fileLabel);
   release.disabled = busy; release.addEventListener('click', event => { event.stopPropagation(); fileSelection.only(file.id); syncSelection(); releaseOfflineCopies([file]).catch(error => showError(error)); }); partsCell.replaceChildren(release); partsCell.classList.add('has-release'); }
  labelCells(row);
  row.addEventListener('click',event => { if (event.target === select || event.composedPath().includes(select)) return; if (event.shiftKey) fileSelection.range(visibleFileIds(),file.id,{additive:event.ctrlKey||event.metaKey}); else if (event.ctrlKey||event.metaKey) fileSelection.toggle(file.id); else fileSelection.only(file.id); syncSelection(); });
  row.addEventListener('dblclick',() => { if (!busy && state.mounted) openSelected(); });
  select.addEventListener('keydown',event => { if (event.key === 'Enter') { event.preventDefault(); openSelected(); } });
  return row;
 });
 $('file-count').textContent = entries.length===1?t('1 item'):t('{count} items',{values:{count:entries.length}});
 boardPanels?.updateOffline({view,files,space:driveSpaces[state?.sessionId]||null,...offlineFacts()});
 updateSelectedFileRows();
 $('empty-files').hidden = filtered.length > 0; $('empty-import-button').hidden = Boolean(query) || view === 'offline';
 setText('empty-title',searchFailed ? 'The search could not finish' : query ? 'No matching files' : fileView() === 'offline' ? 'No offline files yet' : 'Room for your first file');
 setText('empty-description',searchFailed ? 'The file list is not filtered. Simplify the expression or switch off regular expressions, then search again.' : query ? 'Try a different search.' : fileView() === 'offline' ? 'Select a file in My drive and choose Keep offline.' : 'Add files in Explorer or import them here.');
}
/** What the Offline panel may say: hidden while locked, the drive's own count when it reports one, and whether the loaded page is the whole list. */
function offlineFacts(){return {locked:!state||state.locked!==false,reported:Number.isSafeInteger(state?.offlineCount)&&state.offlineCount>=0?state.offlineCount:null,complete:!fileNextCursor};}
function visibleFileIds(){return [...$('file-list').rows].flatMap(row=>row.dataset.fileId?[row.dataset.fileId]:row.fileIds||[]);}
function selectedFiles(){const byId=new Map(currentFiles().map(file=>[file.id,file]));return fileSelection.list(visibleFileIds()).map(id=>byId.get(id)).filter(Boolean);}
function updateSelectedFileRows(){
 const ids=visibleFileIds();
 for(const row of $('file-list').rows){const ids=row.dataset.fileId?[row.dataset.fileId]:row.fileIds||[];const active=ids.length>0&&ids.every(id=>fileSelection.has(id));row.classList.toggle('selected',active);row.setAttribute('aria-selected',String(active));const input=row.querySelector('.file-selection');if(input&&input.checked!==active)input.checked=active;}
 const all=$('select-all-files');if(all){const coverage=fileSelection.coverage(ids);all.checked=coverage==='all';all.indeterminate=coverage==='some';all.setAttribute('aria-label',t('Select all visible files'));}
 const chosen=selectedFiles();
 $('offline-select-all').disabled = !ids.length || chosen.length === ids.length;
 $('offline-invert').disabled = !ids.length;
 $('offline-clear').disabled = !chosen.length;
 $('selection-label').textContent=t('{count} selected',{values:{count:chosen.length}});
}
/** Applies the selection model to the rows, the action buttons and the details panel. */
function syncSelection(){selected=fileSelection.primary;updateSelectedFileRows();renderAvailability();foundation?.updateChrome?.();fileDetails?.selectEntry(currentFiles().find(file=>file.id===selected)||null);}
function selectFile(file){fileSelection.only(file.id);syncSelection();}
function updateDetailsListing(){if(view==='details'||state?.locked!==false)fileDetails?.setFiles(state?.locked===false?currentFiles():[],{locked:state?.locked!==false});}
async function loadFilePage(append=false){if(!api?.listFiles||state?.locked)return;const revision=state.filesRevision??state.revision??'initial';if(!append&&filePageRevision===revision)return;const request=++filePageRequest;filePageRevision=revision;const lastKnown=pagedFiles;/* A refresh keeps the rows, the selection, focus and any open menu; renderFiles patches only what changed. */try{const page=await api.listFiles({cursor:append?fileNextCursor:null,limit:100,revision:revision==='initial'?undefined:revision});if(request!==filePageRequest||state?.locked)return;const items=Array.isArray(page)?page:page.items||page.files||[];pagedFiles=append?[...(pagedFiles||[]),...items]:items;fileNextCursor=page.nextCursor??null;const more=$('load-more-files');if(more)more.hidden=!fileNextCursor;renderedFilesKey='';renderFiles();foundation?.updateChrome?.();}catch(error){if(request!==filePageRequest)return;
 // While a backup holds the drive the last known listing stays on screen and is refreshed shortly after.
 if(isBackupBusyRefusal(error)){if(!append){pagedFiles=lastKnown;renderedFilesKey='';renderFiles();}filePageRevision=null;noteBackupBusy();setTimeout(()=>{if(request===filePageRequest)void loadFilePage();},BACKUP_BUSY_RETRY_MS);return;}
 showError(error);}}
// The drive page can stay on screen beside another page; it then keeps the list its own tab names.
function fileView(){return foundation?.dock?.fileView(view)??view;}
document.addEventListener('mfe:dock-reveal',event=>{const id=event.detail?.id;if(['history','recycle'].includes(id))void loadArchive(id);else if(state&&['drive','offline'].includes(id))renderFiles();});
function changeView(next) {
 queueMicrotask(privateWordingView.refreshLabels);
 try{navigationTiming=rendererTiming.begin('navigation',next);}catch{navigationTiming=null;}
 foundation?.closeContextMenu('navigation',{restoreFocus:false});
 view = next; clearMainError(); drivesPane?.update(next);
 const offline=next==='offline';
 document.querySelector('.offline-list-actions').hidden=!offline;
 const searchLabel=t(offline?'Search offline files':'Search files');
 if(fileSearch){fileSearch.setAttribute('label',searchLabel);if(fileSearch.input)fileSearch.input.label=searchLabel;}
 $('file-search').setAttribute('placeholder',searchLabel);
 $('file-search').setAttribute('aria-label',searchLabel);
 if(!foundation?.dock?.place())document.querySelectorAll('.view').forEach(el => { el.hidden = el.id !== `view-${next === 'offline' ? 'drive' : next}`; });
 document.querySelectorAll('[data-view]').forEach(el => { const active = el.dataset.view === next; el.classList.toggle('active',active); active ? el.setAttribute('aria-current','page') : el.removeAttribute('aria-current'); });
 setText('files-heading',next === 'offline' ? 'Available offline' : 'All files');
 if (state) { renderFiles(); renderAvailability(); }
 if(next==='details')updateDetailsListing();
 if (['history','recycle'].includes(next)) loadArchive(next);
 else if(next==='drive'&&state?.locked)void observeViewReady(next);
 else if(next==='documentation'&&featureMounts.get(next)?.ready)void featureMounts.get(next).ready.then(outcome=>observeViewReady(next,outcome));
 else if(next==='drive'&&!state?.locked||!['drive','documentation','history','recycle'].includes(next))rendererTiming.finish(navigationTiming,'unmeasured');
}
async function observeViewReady(next,outcome='ready',current=()=>true) {
 const navigation=navigationTiming?.view===next?navigationTiming:null;
 if(next==='drive'&&state?.locked&&!busy&&api&&foundation&&!$('create-button').disabled&&!$('unlock-button').disabled&&!lockedTiming&&!lockedTimingRecorded)lockedTiming=rendererTiming.begin('locked-drive-ready','drive');
 const locked=next==='drive'?lockedTiming:null;
 const root=featureRoots.get(next)||$('view-'+next);
 if(outcome==='ready')outcome=await observeTaskPresentation(root,{signal:timingLifetime.signal});
 if(next==='drive'&&(!state?.locked||busy||!api||!foundation||$('create-button').disabled||$('unlock-button').disabled))outcome='unavailable';
 if(view!==next||!current())return;
 if(navigation&&rendererTiming.isCurrent(navigation))rendererTiming.finish(navigation,outcome);
 if(locked&&rendererTiming.isCurrent(locked)){rendererTiming.finish(locked,outcome);lockedTimingRecorded=outcome==='ready';lockedTiming=null;}
}
function updateDialog() {
 const upgrading = dialogMode === 'upgrade';
 const creating = dialogMode !== 'unlock';
 $('dialog-title').textContent = `${preferences.emoji ? '🔐 ' : ''}${t(upgrading ? 'Upgrade by creating a copy' : creating ? 'Create a drive' : 'Unlock existing drive')}`;
 setText('dialog-description',upgrading ? 'Choose separate destination storage and cache folders. The original vault is preserved. Choose credentials for the upgraded copy. No conversion happens when opening a vault.' : creating ? 'Choose the encrypted storage and local encrypted cache, then set your unlock method.' : 'Choose your existing encrypted storage and enter its password or key file.');
 setText('dialog-submit',upgrading ? 'Create upgraded copy' : creating ? 'Create & mount' : 'Unlock & mount');
 $('cheap-lfs-fields').hidden = dialogMode !== 'create'; if (dialogMode !== 'create') $('cheap-lfs-enable').checked = false; showCheapLfsDetail();
 $('confirm-password-fields').hidden = !creating; $('generate-key').hidden = !creating; $('create-split').hidden = !creating;
 const isKey = [...document.querySelectorAll('[name="credential-mode"]')].find(node=>node.checked).value === 'keyFile';
 $('password-fields').hidden = isKey; $('key-fields').hidden = !isKey;
 $('password-input').required = !isKey; $('confirm-password').required = creating && !isKey; $('key-path').required = isKey;
 $('password-input').autocomplete = creating ? 'new-password' : 'current-password';
 const place = $('vault-place'); place.hidden = upgrading || !api?.hubDriveFolders; $('vault-place-pc').label = t('On this computer'); $('vault-place-pc').selected = true; $('vault-place-hub').selected = false; $('vault-place-hub').label = t(creating ? 'Docker Hub, no folders' : 'Docker Hub');
}
const DRIVE_NAME_ERROR = 'Use 1 to 32 characters. Slashes, colons, asterisks, question marks, quotes, angle brackets, vertical bars and control characters are not allowed.';
const normalizedDriveLetter = value => /^[A-Z]:?$/i.test(String(value || '')) ? String(value)[0].toUpperCase() : '';
function closeDrivePicker() {
 $('drive-letter-options').hidden = true;
 for (const id of ['drive-letter','drive-letter-toggle']) $(id).setAttribute('aria-expanded','false');
 $('drive-letter').removeAttribute('aria-activedescendant');
}
function markDriveOption() {
 const selectedLetter = normalizedDriveLetter($('drive-letter').value);
 for (const option of $('drive-letter-options').children) {
  option.setAttribute('aria-selected',String(option.dataset.letter === selectedLetter));
  option.classList.toggle('active-option',option.dataset.letter === activeDriveLetter);
 }
 const active = document.getElementById(`drive-option-${activeDriveLetter}`);
 if (!$('drive-letter-options').hidden && active) $('drive-letter').setAttribute('aria-activedescendant',active.id);
 else $('drive-letter').removeAttribute('aria-activedescendant');
}
function openDrivePicker() {
 if (busy) return;
 $('drive-letter-options').hidden = false;
 for (const id of ['drive-letter','drive-letter-toggle']) $(id).setAttribute('aria-expanded','true');
 const options = [...$('drive-letter-options').children];
 activeDriveLetter = options.find(option => option.dataset.letter === normalizedDriveLetter($('drive-letter').value))?.dataset.letter || options[0]?.dataset.letter || '';
 markDriveOption(); $('drive-letter').focus();
}
function chooseDriveLetter(letter) {
 if (busy || !normalizedDriveLetter(letter)) return;
 $('drive-letter').value = `${normalizedDriveLetter(letter)}:`; driveLetterEdited = true;
 markDriveOption(); closeDrivePicker(); renderAvailability(); $('drive-letter').focus();
}
function updateDriveLetters(preserveSelection = true) {
 const checking = state?.driver?.checking === true;
 const letters = checking ? [] : [...new Set((state?.availableDriveLetters || state?.defaults?.availableDriveLetters || []).map(normalizedDriveLetter).filter(Boolean))].sort();
 const input = $('drive-letter'), list = $('drive-letter-options');
 const status = checking ? 'Checking available drive letters…' : letters.length ? 'Available drive letters' : 'No available letters reported. You can still enter one manually.';
 setText('drive-letter-status',status); $('drive-letter-toggle').setAttribute('aria-label',t('Choose an available drive letter'));
 if (!preserveSelection || !driveLetterEdited) {
  const preferred = normalizedDriveLetter(state?.driveLetter || state?.defaults?.driveLetter) || 'M';
  input.value = `${letters.includes(preferred) || !letters.length ? preferred : letters[0]}:`;
 }
 const signature = JSON.stringify(letters);
 if (list.dataset.choices !== signature) {
  const fragment = document.createDocumentFragment();
  for (const letter of letters) {
   const option = control('button'); option.type = 'button'; option.tabIndex = -1;
   option.id = `drive-option-${letter}`; option.dataset.letter = letter; option.setAttribute('role','option'); option.textContent = `${letter}:`;
   fragment.append(option);
  }
  list.replaceChildren(fragment); list.dataset.choices = signature;
  if (!letters.includes(activeDriveLetter)) activeDriveLetter = letters[0] || '';
 }
 list.setAttribute('aria-busy',String(checking)); markDriveOption();
}

function prepareVaultForm(mode) {
 dialogMode = mode; driveLetterEdited = false; closeDrivePicker(); $('vault-form').reset(); $('dialog-error').hidden = true;
 $('cheap-lfs-repository').value = ''; cheapLfsVisibility = 'private'; $('cheap-lfs-browser')?.resetSelection?.();
 $('storage-input').value = mode === 'upgrade' ? '' : state?.storageDir || ''; $('cache-input').value = mode === 'upgrade' ? '' : state?.cacheDir || state?.defaults?.cacheDir || '';
 $('transport-mode').value=state?.transport?.mode || 'folder'; $('remote-repository').value=state?.transport?.remoteRepository || ''; $('private-git-fields').hidden=$('transport-mode').value!=='privateGit';
 $('password-input').type = 'password'; $('show-password').setAttribute('aria-pressed','false'); setText('show-password','Show');
 updateDriveLetters(false);
 // A new drive starts unnamed, so it is named on purpose instead of every drive becoming the default name.
 $('drive-name').value = mode === 'create' ? '' : normalizeDriveName(state?.driveName) || normalizeDriveName(state?.defaults?.driveName) || DEFAULT_DRIVE_NAME;
 delete $('drive-name').dataset.touched;
 updateDialog(); renderAvailability();
 // Every route into the form (create, unlock, upgrade) sets the wizard: steps for create, the plain form otherwise.
 createWizard?.setMode(mode);
}
let hubDriveView = null;
/** The Docker Hub drive dialog is loaded the first time it is needed. It owns no folder choice: the host allocates the folders. */
// The New drive button in the navigation drawer opens the same choices as the drive list's New menu, anchored to itself.
function openNewDriveMenu(anchor,event){const pick=(en)=>({en,yue:SHELL_COPY[en]||en});const language=preferences.language==='zh-HK'?'yue':preferences.language;openContextMenu({anchor,event,target:anchor,language,items:[
 {id:'new:pc',section:0,icon:'computer',label:pick('New drive on this PC'),description:pick('Encrypted folder on this computer.'),run:()=>openVaultDialog('create')},
 {id:'new:cheap-lfs',section:0,icon:'cloud_upload',label:pick('New drive with Cheap LFS'),description:pick('Encrypted folder here, backed up to GitHub releases.'),run:()=>openVaultDialog('create',{cheapLfs:true})},
 {id:'new:hub',section:0,icon:'cloud',label:pick('New Docker Hub drive'),description:pick('No folder to choose; backed up to Docker Hub.'),run:()=>openHubDrive('create-direct')},
 {id:'new:open',section:1,icon:'download',label:pick('Open drive from Docker Hub'),description:pick('Restore a drive that is already on Docker Hub.'),run:()=>openHubDrive('open')},
 {id:'new:existing',section:1,icon:'lock_open',label:{en:'Unlock existing drive',yue:SHELL_COPY['Unlock existing drive']||'解鎖現有磁碟'},description:pick('Choose the encrypted storage folder of a drive made earlier.'),run:()=>$('unlock-button')?.click()}
]});}
async function openHubDrive(mode) {
 if (!api?.hubDriveFolders) { showError(t('Docker Hub drives need the Windows desktop app.'),true); return; }
 if (!hubDriveView) {
  const module = await import('./features/docker-hub-drive/index.js');
  hubDriveView = module.mountHubDriveDialog(document.body, { api, translate: t, language: preferences.language, getVaultState: () => state });
  hubDriveView.onUseThisComputer(() => openVaultDialog('create'));
  workspaceDisposers.push(subscribeLanguage(() => hubDriveView?.setLanguage(preferences.language)), () => { hubDriveView?.destroy(); hubDriveView = null; });
 }
 if (mode === 'open') hubDriveView.openExisting(); else if (mode === 'create-direct') hubDriveView.openCreateDirect(); else hubDriveView.openCreate();
}
let shareView = null;
/** The share dialog is loaded the first time it is needed: share the selected file, receive one, or list shares. */
// Each drive's icon and banner as small data: URLs, refreshed when the drive set changes or an image is chosen.
let driveAppearances = {}, driveSpaces = {}, appearanceVersion = 0, appearanceSessions = '';
/** Real disk numbers for each drive's storage folder, from the main process; a drive it cannot read has none. */
async function refreshDriveSpaces() {
 if (!api?.driveStorageSpace) return;
 const next = {};
 for (const session of state?.sessions || []) { try { const value = await api.driveStorageSpace(session.sessionId); next[session.sessionId] = value?.available ? value : null; } catch { next[session.sessionId] = null; } }
 driveSpaces = next;
 boardPanels?.updateOffline({view,files:currentFiles(),space:driveSpaces[state?.sessionId]||null,...offlineFacts()});
}
async function refreshDriveAppearances(force = false) {
 if (!api?.driveAppearanceList) return;
 const key = JSON.stringify([Math.floor(Date.now() / 60000), (state?.sessions || []).map(session => [session.sessionId, session.locked])]);
 if (!force && key === appearanceSessions) return;
 appearanceSessions = key;
 try { driveAppearances = await api.driveAppearanceList() || {}; await refreshDriveSpaces(); appearanceVersion++; foundation?.updateChrome?.(); driveList?.update(state); } catch { /* images are optional */ }
}
let appearanceView = null;
async function openDriveAppearance(sessionId = state?.sessionId) {
 if (!api?.driveAppearanceChoose || !sessionId) return;
 if (!appearanceView) {
  const module = await import('./features/drive-appearance/index.js');
  appearanceView = module.mountDriveAppearanceDialog(document.body, { api, translate: t, language: preferences.language, onChanged: () => void refreshDriveAppearances(true) });
  workspaceDisposers.push(subscribeLanguage(() => appearanceView?.setLanguage(preferences.language)), () => { appearanceView?.destroy(); appearanceView = null; });
 }
 const session = (state?.sessions || []).find(item => item.sessionId === sessionId);
 appearanceView.open({ sessionId, name: session?.driveName || state?.driveName || '', images: driveAppearances[sessionId] || {} });
}
async function openStorageFolder(sessionId = state?.sessionId, which) {
 if (!api?.openStorageFolder || !sessionId) return;
 try { await api.openStorageFolder(sessionId, which); } catch (error) { showError(error); }
}
window.addEventListener('mfe:open-drive-appearance', event => void openDriveAppearance(event.detail?.sessionId));
let hostingView = null;
async function openFileHosting(mode = 'manage', detail = {}) {
 if (!api?.hostingInstances) { showError(t('File hosting needs the Windows desktop app.'),true); return; }
 // The list of instances is a docked page; the dialog stays the route when the page is not there.
 if (mode === 'manage' && featureMounts.get('file-hosting') && foundation) { foundation.model.openTab({id:'file-hosting',label:canonicalViewLabels['file-hosting']});foundation.shell.activate('file-hosting');void featureMounts.get('file-hosting').refresh();return; }
 if (!hostingView) {
  const module = await import('./features/file-hosting/index.js');
  hostingView = module.mountFileHostingDialog(document.body, { api, translate: t, language: preferences.language, clipboard: () => navigator.clipboard, confirm: text => confirmAction(t('File hosting'), text, t('Continue')) });
  workspaceDisposers.push(subscribeLanguage(() => hostingView?.setLanguage(preferences.language)), () => { hostingView?.destroy(); hostingView = null; });
 }
 if (mode === 'setup') hostingView.setup(); else if (mode === 'link') void hostingView.link(detail); else void hostingView.manage();
}
async function openShare(mode, detail) {
 if (!api?.shareList) { showError(t('Docker Hub drives need the Windows desktop app.'),true); return; }
 // The shared files list is a docked page; the dialog stays the route when the page is not there.
 if (mode === 'list' && featureMounts.get('shared') && foundation) { foundation.model.openTab({id:'shared',label:canonicalViewLabels.shared});foundation.shell.activate('shared');featureMounts.get('shared').refresh();return; }
 if (!shareView) {
  const module = await import('./features/share/index.js');
  shareView = module.mountShareDialog(document.body, { api, translate: t, language: preferences.language, getVaultState: () => state, clipboard: () => navigator.clipboard, confirm: text => confirmAction(t('Revoke'), text, t('Revoke')) });
  workspaceDisposers.push(subscribeLanguage(() => shareView?.setLanguage(preferences.language)), () => { shareView?.destroy(); shareView = null; });
 }
 if (mode === 'share') { const files = selectedFiles(); if (files.length !== 1) { toast(t('Select one file to share.')); return; } shareView.share(files[0]); }
 else if (mode === 'receive') shareView.receive(detail);
 else shareView.list();
}
// Decorative only: a preflight validation or skipped run must not look like a host credential refusal.
function playUnlockOutcome(result, dialogFallback = false) {
 if (!result) return;
 const played = result.ok ? moments.unlock() : moments.unlockRefused();
 if (!played && dialogFallback) unlockMotion.play(result.ok ? 'success' : 'failure');
}
const CHEAP_LFS_REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
let cheapLfsSignInPanel = null, cheapLfsVisibility = 'private';
function updateCheapLfsBrowser(status = cheapLfsSignInPanel?.view) {
 const browser = $('cheap-lfs-browser'); if (!browser) return;
 const account = status?.state === 'signed-in' ? status.account : null;
 browser.configure({ services: api, account, language: preferences.language, translate: t,
  selectedRepository: $('cheap-lfs-repository')?.value || '', visibility: cheapLfsVisibility, mirror: true });
 if (account) setText('cheap-lfs-status', t('Choose a repository or create one below. Only encrypted data is uploaded, in files up to 1.5 GB each.'));
 else setText('cheap-lfs-status', t('Sign in with the GitHub CLI here, then choose or create a repository. Only encrypted data is uploaded.'));
}
function ensureCheapLfsBrowser() {
 if (cheapLfsSignInPanel) return;
 cheapLfsSignInPanel = new GithubSignInPanel();
 const signInHost = $('cheap-lfs-github-signin'), signInShadow = signInHost.shadowRoot ?? signInHost.attachShadow({mode:'open'});
 const signInStyle = new CSSStyleSheet();
 signInStyle.replaceSync(':host{display:block;min-width:0}.actions{display:flex;flex-wrap:wrap;gap:8px}[hidden]{display:none!important}' + GITHUB_SIGN_IN_STYLE + '.github-card{padding:12px;gap:8px;justify-items:start;text-align:start}.github-card .gh-scene{display:none}.github-card .actions{justify-content:flex-start}.gh-intro{margin:0}');
 signInShadow.adoptedStyleSheets = [signInStyle]; signInShadow.replaceChildren(cheapLfsSignInPanel.root);
 const browser = $('cheap-lfs-browser');
 browser.addEventListener('github-repository-select', event => {
  const repository = event.detail;
  if (!repository || typeof repository.fullName !== 'string' || !['public', 'private'].includes(repository.visibility)) return;
  $('cheap-lfs-repository').value = repository.fullName; cheapLfsVisibility = repository.visibility;
  updateCheapLfsBrowser(cheapLfsSignInPanel.view);
 });
 cheapLfsSignInPanel.onChange = status => updateCheapLfsBrowser(status);
  workspaceDisposers.push(subscribeLanguage(() => {
   cheapLfsSignInPanel?.setLanguage(preferences.language); $('cheap-lfs-browser')?.setLanguage?.(preferences.language); updateCheapLfsBrowser();
  }), () => { cheapLfsSignInPanel?.destroy(); $('cheap-lfs-github-signin')?.shadowRoot?.replaceChildren(); cheapLfsSignInPanel = null; });
 cheapLfsSignInPanel.configure(api, preferences.language);
}
/** Shows the in-app GitHub CLI login and repository browser when Cheap LFS is selected. */
function showCheapLfsDetail() {
 const on = $('cheap-lfs-enable').checked;
 $('cheap-lfs-detail').hidden = !on;
 $('cheap-lfs-repository').readOnly = true;
 if (!on) return;
 ensureCheapLfsBrowser(); updateCheapLfsBrowser();
}
/** After a drive is created, adds a real-time Cheap LFS mirror for it; the drive stays usable if this step fails. */
async function addCheapLfsMirror(repository, visibility = 'private') {
 try {
  // Without a signed-in GitHub account the mirror cannot upload anything, and saving it only raises a failed-sync
  // alarm a moment later. Leave Split storage untouched and say the backup was not set up.
  const signIn = api.githubSignInStatus ? await Promise.resolve(api.githubSignInStatus()).catch(() => null) : null;
  if (!(signIn?.account || signIn?.status?.account)) return false;
  const status = await api.splitStorageStatus();
  const rows = Array.isArray(status?.locations) ? status.locations.filter(row => row.id !== 'main' && !(row.kind === 'cheaplfs' && row.repository === repository)) : [];
  const keep = rows.map(row => ({id:row.id,role:row.role,kind:row.kind,label:row.label,weight:row.weight,capacityBytes:row.capacityBytes,enabled:row.enabled,...(row.kind==='cheaplfs'?{repository:row.repository,visibility:row.visibility??'private',...(row.tag?{tag:row.tag}:{}),realtime:row.realtime!==false}:row.kind==='registry'?{repository:row.repository,visibility:row.visibility??'public'}:{path:row.path})}));
  const result = await api.saveSplitStorage({enabled:Boolean(status?.enabled),copies:status?.copies||1,safetyBackup:status?.safetyBackup!==false,locations:[{id:'main',kind:'main',role:'share',label:'Main storage',weight:1,capacityBytes:0,enabled:true},...keep,{kind:'cheaplfs',role:'mirror',label:'Cheap LFS',repository,visibility,realtime:true,enabled:true,weight:1,capacityBytes:0}],rules:(status?.rules||[]).map(rule=>({match:rule.match,location:rule.location}))});
  return result?.ok !== false;
 } catch { return false; }
}
function openVaultDialog(mode,options={}) { prepareVaultForm(mode); if(mode==='create'&&options.cheapLfs){$('cheap-lfs-enable').checked=true;showCheapLfsDetail();} const first = 'storage-input'; const shown = $('vault-dialog').showModal(); $(first).focus(); /* The dialog moves focus to its first control once it has opened, which is an information icon. Put it on the first field instead: the storage folder, the first field of the first wizard step when creating. */ Promise.resolve(shown).then(() => { if ($('vault-dialog').open) $(first).focus(); }, () => {}); }
/** Unlocks from the in-tab card: the saved folders and letter fill the same form the dialog uses, so both paths send identical requests. */
async function unlockInline({mode,password,keyFilePath,autoUnlock}) {
 if (busy || !state || !api) return {ok:false,error:''};
 prepareVaultForm('unlock');
 const letter = normalizedDriveLetter($('drive-letter').value), driveName = normalizeDriveName($('drive-name').value);
 const options = {transport:$('transport-mode').value,storageDir:$('storage-input').value,cacheDir:$('cache-input').value,driveLetter:`${letter}:`};
 if (!options.storageDir || !options.cacheDir || !letter || driveName === null) return {ok:false,error:'Choose the encrypted storage and a drive letter first.'};
 options.driveName = driveName;
 if (options.transport === 'privateGit') { options.remoteRepository = $('remote-repository').value.trim(); if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(options.remoteRepository)) return {ok:false,error:'Enter owner/repository.'}; }
 if (mode === 'keyFile') options.keyFilePath = keyFilePath; else options.password = password;
 const result = await run('Mounting drive…',() => api.unlock(options),'Drive unlocked.',true);
 const failure = $('dialog-error'), error = failure.hidden ? '' : failure.textContent; failure.hidden = true; failure.textContent = '';
 if (result?.ok && autoUnlock) { const auto = $('auto-unlock-setting'); if (auto && !auto.disabled) { auto.checked = true; auto.dispatchEvent(new Event('change')); } }
 if (result?.ok && state && !state.locked) { unlockOpenFor = state.sessionId; render(); }
 playUnlockOutcome(result);
 return {ok:Boolean(result?.ok),error};
}
function closeVaultDialog() { if (busy) return; closeDrivePicker(); $('vault-dialog').close(); $('password-input').value = ''; $('confirm-password').value = ''; $('key-path').value = ''; }
let confirmationGeneration=0;
async function confirmAction(title, description, action, values) {
 $('confirm-title').textContent = t(title,{values}); setText('confirm-description',description); setText('confirm-action',action);
 const dialog = $('confirm-dialog'), generation=++confirmationGeneration; dialog.returnValue = '';
 return new Promise((resolve,reject)=>{
  let settled=false;
  const closed=()=>{settled=true;resolve(dialog.returnValue==='confirm');};
  const failed=error=>{dialog.removeEventListener('close',closed);if(!settled){settled=true;reject(error);}};
  dialog.addEventListener('close',closed,{once:true});
  try {Promise.resolve(dialog.showModal()).then(()=>{
   if(!settled&&generation===confirmationGeneration&&dialog.isConnected&&dialog.open&&dialog.shadowRoot.querySelector('md-dialog').open)dialog.querySelector('[value=cancel]').focus();
  }).catch(failed);}catch(error){failed(error);}
 });
}
/** Two-key confirmation for a registered destructive action; resolves true only after both keys and the full slider. */
const superConfirm=(id,affected,anchor)=>confirmDestructiveAction(document.body,id,{affected,translate:t,getLanguage:()=>preferences.language,anchor,signal:vaultConfirmationLifetime.signal});
async function importFiles() { const paths = await api.chooseFiles(); if (paths?.length) await importPaths(paths); }
function importPaths(paths) { return run('Importing files…',() => api.startImport?api.startImport(paths):api.importFiles(paths),api.startImport?'Import queued.':'Files imported.'); }
async function openSelected() { if (selected && state.mounted) await run('Working…',() => api.open(selected)); }
function listen(id, event, callback) { $(id).addEventListener(event,async (...args) => { try { await callback(...args); } catch (error) { showError(error,$('vault-dialog').open); } }); }
for (const nav of document.querySelectorAll('[data-view]')) nav.addEventListener('click',() => changeView(nav.dataset.view));
for (const button of document.querySelectorAll('[data-window]')) button.addEventListener('click',() => api?.windowControl(button.dataset.window));
listen('vault-session','change',event=>changeVaultSession('switch',event.target.value));
listen('add-vault-session','click',()=>changeVaultSession('add'));
listen('remove-vault-session','click',()=>changeVaultSession('remove',state?.sessionId));
listen('dismiss-error','click',() => { $('main-error').hidden = true; });
// Queue instead of wait: these drive actions are never greyed out only because another job runs. Pressed while a job
// runs, each one joins the queue, names the job it waits for and starts by itself when that job ends.
const QUEUEABLE={lock:['lock-button','Lock drive'],mount:['mount-button','Mount drive'],sync:['sync-button','Sync encrypted files'],explorer:['explorer-button','Open in File Explorer'],import:['import-button','Import files'],importEmpty:['empty-import-button','Import files']};
// Import asks for its files when it is queued, so it never opens a file picker later by itself.
const QUEUE_KIND={importEmpty:'import'};
const QUEUE_PREPARE={import:async()=>{const paths=await api.chooseFiles();return paths?.length?{paths:[...paths]}:null;}};
function queueText(key,values={}){let out=t(QUEUE_COPY[key][0]);for(const [name,value]of Object.entries(values))out=out.replaceAll(`{${name}}`,String(value));return out;}
function applyQueueModes(allowed){
 for(const [key,[id]]of Object.entries(QUEUEABLE)){const kind=QUEUE_KIND[key]||key,control=$(id);if(!control)continue;
  if(busy&&allowed[kind]&&actionQueue){control.disabled=false;control.dataset.queueMode='true';control.dataset.queueText=queueText('queue');control.dataset.queued=String(actionQueue.has(kind));control.title=queueText('queueHint',{job:t(currentJobLabel||'Working…')});}
  else if(control.dataset.queueMode){delete control.dataset.queueMode;delete control.dataset.queueText;delete control.dataset.queued;control.removeAttribute('title');}}
}
function renderActionQueue(list=actionQueue?.list()||[]){
 let strip=$('action-queue');
 if(!strip){strip=document.createElement('section');strip.id='action-queue';strip.className='action-queue';strip.setAttribute('aria-live','polite');document.body.append(strip);}
 strip.hidden=!list.length;strip.setAttribute('aria-label',queueText('title'));
 const button=(tag,label,onClick)=>{const node=document.createElement(tag);node.type='button';node.textContent=label;node.addEventListener('click',onClick);return node;};
 strip.replaceChildren(...list.filter(item=>item.state!=='running').map(item=>{const row=document.createElement('div');row.className='action-queue-item';row.dataset.state=item.state;
  const name=document.createElement('strong');name.textContent=t(item.label);const line=document.createElement('span');line.className='action-queue-line';
  line.textContent=item.state==='paused'?queueText('paused',{job:t(item.blocker||'Working…')}):queueText('runsAfter',{job:t(item.blocker||'Working…'),place:item.place});
  const actions=document.createElement('span');actions.className='action-queue-actions';
  if(item.state==='paused')actions.append(button('md-filled-tonal-button',queueText('tryAgain'),()=>actionQueue.tryAgain(item.id)),button('md-outlined-button',queueText('runNow'),()=>void actionQueue.runNow(item.id)));
  actions.append(button('md-text-button',queueText('cancel'),()=>actionQueue.cancel(item.id)),button('md-text-button',queueText('openQueue'),()=>{foundation?.model.openTab({id:'confusion',label:'🐤'});foundation?.shell.activate('confusion');}));
  row.append(name,line,actions);return row;}));
 featureMounts.get('confusion')?.refresh?.();
}
actionQueue=createActionQueue({runners:{lock:lockDriveQueued,mount:()=>mountDrive(),sync:()=>syncDrive(),explorer:()=>openExplorerNow(),import:payload=>Array.isArray(payload?.paths)&&payload.paths.length?importPaths(payload.paths):undefined},isBusy:()=>busy,onChange:list=>{renderActionQueue(list);if(state)renderAvailability();}});
function lockDriveQueued(){return lockDrive();}
for(const [key,[id,label]]of Object.entries(QUEUEABLE)){const kind=QUEUE_KIND[key]||key,control=$(id);control?.addEventListener('click',async event=>{if(!busy||control.dataset.queueMode!=='true')return;event.stopImmediatePropagation();event.preventDefault();const blocker=currentJobLabel;try{const prepare=QUEUE_PREPARE[kind];if(prepare){const payload=await prepare();if(!payload)return;actionQueue.enqueue(kind,label,blocker,payload);}else actionQueue.enqueue(kind,label,blocker);}catch(error){showError(error);}},{capture:true});}
listen('create-button','click',() => openVaultDialog('create')); listen('unlock-button','click',() => openVaultDialog('unlock'));
listen('dialog-close','click',closeVaultDialog); listen('dialog-cancel','click',closeVaultDialog);
$('vault-dialog').addEventListener('cancel',event => { if (busy) event.preventDefault(); });
$('vault-dialog').addEventListener('close',() => { $('password-input').value = ''; $('confirm-password').value = ''; $('key-path').value = ''; });
for (const el of document.querySelectorAll('[data-browse]')) el.addEventListener('click',async () => { try { const path = await api.chooseFolder(el.dataset.browse === 'cache-input' ? 'cache' : 'storage'); if (path) $(el.dataset.browse).value = path; } catch (error) { showError(error,true); } });
for (const el of document.querySelectorAll('[name=credential-mode]')) el.addEventListener('change',updateDialog);
listen('drive-letter','input',() => {
 driveLetterEdited = true; $('drive-letter').value = $('drive-letter').value.toUpperCase();
 activeDriveLetter = normalizedDriveLetter($('drive-letter').value); markDriveOption(); renderAvailability();
});
listen('drive-name','input',() => { $('drive-name').dataset.touched = 'true'; renderAvailability(); });
listen('drive-name','blur',() => { $('drive-name').dataset.touched = 'true'; renderAvailability(); });
listen('drive-letter-toggle','click',() => { if ($('drive-letter-options').hidden) openDrivePicker(); else { closeDrivePicker(); $('drive-letter').focus(); } });
$('drive-letter-options').addEventListener('mousedown',event => event.preventDefault());
listen('drive-letter-options','click',event => { const option = event.target.closest('[data-letter]'); if (option) chooseDriveLetter(option.dataset.letter); });
$('drive-letter').addEventListener('keydown',event => {
 const open = !$('drive-letter-options').hidden;
 if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); closeDrivePicker(); return; }
 if (event.key === 'Tab') { closeDrivePicker(); return; }
 if (event.key === 'Enter' && open) { if (document.getElementById(`drive-option-${activeDriveLetter}`)) { event.preventDefault(); chooseDriveLetter(activeDriveLetter); } else closeDrivePicker(); return; }
 if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key) || (!open && ['Home','End'].includes(event.key))) return;
 event.preventDefault(); if (!open) { openDrivePicker(); return; }
 const letters = [...$('drive-letter-options').children].map(option => option.dataset.letter); if (!letters.length) return;
 const current = letters.indexOf(activeDriveLetter);
 activeDriveLetter = event.key === 'Home' ? letters[0] : event.key === 'End' ? letters.at(-1) : letters[(current + (event.key === 'ArrowDown' ? 1 : -1) + letters.length) % letters.length];
 markDriveOption(); document.getElementById(`drive-option-${activeDriveLetter}`)?.scrollIntoView({block:'nearest'});
});
document.addEventListener('pointerdown',event => { if (!$('drive-picker').contains(event.target)) closeDrivePicker(); });
listen('show-password','click',() => { const showing = $('password-input').type === 'password'; $('password-input').type = showing ? 'text' : 'password'; $('show-password').setAttribute('aria-pressed',String(showing)); setText('show-password',showing ? 'Hide' : 'Show'); });
listen('choose-key','click',async () => { const path = await api.chooseKeyFile(); if (path) $('key-path').value = path; });
listen('generate-key','click',async () => { const path = await api.generateKeyFile({storageDir:$('storage-input').value,cacheDir:$('cache-input').value}); if (path) $('key-path').value = path; });
listen('vault-form','submit',async event => {
 event.preventDefault(); if (busy) return;
 const isKey = [...document.querySelectorAll('[name=credential-mode]')].find(node=>node.checked).value === 'keyFile';
 if (!isKey && dialogMode !== 'unlock' && $('password-input').value !== $('confirm-password').value) return showError('The passwords do not match.',true);
 const options = {transport:$('transport-mode').value,storageDir:$('storage-input').value,cacheDir:$('cache-input').value,driveLetter:`${normalizedDriveLetter($('drive-letter').value)}:`};
 const driveName = normalizeDriveName($('drive-name').value);
 if (driveName === null) { $('drive-name').dataset.touched = 'true'; renderAvailability(); return showError(t(DRIVE_NAME_ERROR),true); }
 options.driveName = driveName;
 if (options.transport === 'privateGit') { options.remoteRepository = $('remote-repository').value.trim(); if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(options.remoteRepository)) return showError(t('Enter owner/repository.'),true); }
 const cheapLfsRepository = dialogMode === 'create' && $('cheap-lfs-enable').checked ? $('cheap-lfs-repository').value.trim() : '';
 const cheapLfsSelectedVisibility = cheapLfsVisibility;
 if (cheapLfsRepository && !CHEAP_LFS_REPOSITORY.test(cheapLfsRepository)) return showError(t('Enter owner/repository.'),true);
 if (isKey) options.keyFilePath = $('key-path').value; else options.password = $('password-input').value;
 if (dialogMode !== 'unlock') { try { options.partSizeBytes = parsePartSize($('create-split-value').value,$('create-split-unit').value); } catch(error) { return showError(error,true); } }
 if(dialogMode === 'upgrade') {const normalize=value=>value.replace(/[\\/]+$/,'').toLowerCase();const destinations=[options.storageDir,options.cacheDir].map(normalize);const originals=[state?.storageDir,state?.cacheDir].filter(Boolean).map(normalize);if(destinations[0]===destinations[1]||destinations.some(path=>originals.some(original=>path===original||path.startsWith(original+'\\')||path.startsWith(original+'/')||original.startsWith(path+'\\')||original.startsWith(path+'/'))))return showError(t('Choose separate destination folders outside the original vault.'),true);}
 let backupConfigured = false;
 const result = await run('Mounting drive…', async () => {
  const mounted = await api[dialogMode](options);
   if (cheapLfsRepository) backupConfigured = await addCheapLfsMirror(cheapLfsRepository, cheapLfsSelectedVisibility);
  return mounted;
 },dialogMode === 'upgrade' ? 'Upgraded copy created. Original vault preserved.' : dialogMode === 'create' ? 'Drive created.' : 'Drive unlocked.',true);
 const unlocking=dialogMode === 'unlock';
 if (result?.ok && cheapLfsRepository) toast(backupConfigured ? 'Cheap LFS backup is queued for this drive.' : 'The drive was created, but Cheap LFS could not be set up. Sign in from Split storage and add it there.');
 if (result?.ok) { const created=dialogMode === 'create'; closeVaultDialog(); if(created)moments.create(); }
 if (unlocking) playUnlockOutcome(result, true);
});
// Create a drive on this PC as the Drive wizard board's five steps. The submit handler above stays the only place
// that builds and sends the create request; each step is checked here with the same rules before moving on.
createWizard=mountCreateWizard({form:$('vault-form'),translate:source=>t(source),showError:message=>showError(t(message),true),
 validateStep:step=>{
  if(step==='where'){if(!$('storage-input').value.trim())return 'Choose the encrypted storage folder.';if(!$('cache-input').value.trim())return 'Choose the encrypted cache folder.';if($('transport-mode').value==='privateGit'&&!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test($('remote-repository').value.trim()))return 'Enter owner/repository.';return '';}
  if(step==='backup'){if($('cheap-lfs-enable').checked&&!CHEAP_LFS_REPOSITORY.test($('cheap-lfs-repository').value.trim()))return 'Enter owner/repository.';return '';}
  if(step==='details'){renderAvailability();if($('drive-letter').validationMessage)return 'Choose an available drive letter';if(normalizeDriveName($('drive-name').value)===null){$('drive-name').dataset.touched='true';renderAvailability();return DRIVE_NAME_ERROR;}try{parsePartSize($('create-split-value').value,$('create-split-unit').value);}catch(error){return plainErrorMessage(error);}return '';}
  if(step==='unlock'){const isKey=[...document.querySelectorAll('[name=credential-mode]')].find(node=>node.checked).value==='keyFile';if(isKey)return $('key-path').value.trim()?'':'Choose a key file.';if(!$('password-input').value)return 'Enter a password.';if($('password-input').value!==$('confirm-password').value)return 'The passwords do not match.';return '';}
  return '';},
  describe:()=>{const isKey=[...document.querySelectorAll('[name=credential-mode]')].find(node=>node.checked).value==='keyFile';const repo=$('cheap-lfs-repository').value.trim();
   return [[t('Encrypted storage folder'),$('storage-input').value],[t('Encrypted cache folder'),$('cache-input').value],[t('Back up with Cheap LFS (GitHub releases)'),$('cheap-lfs-enable').checked?`${repo} (${cheapLfsVisibility})`:t('Off')],[t('Drive letter'),`${normalizedDriveLetter($('drive-letter').value)}:`],[t('Drive name'),normalizeDriveName($('drive-name').value)||''],[t('Maximum encrypted part size'),`${$('create-split-value').value} ${$('create-split-unit').value==='KB'?'KiB':$('create-split-unit').value==='GB'?'GiB':'MiB'}`],[t('Unlock with'),isKey?`${t('Key file')}: ${$('key-path').value}`:t('Password')]];}});
listen('vault-place-hub','click',() => { const unlocking = dialogMode === 'unlock'; closeVaultDialog(); void openHubDrive(unlocking ? 'open' : 'create'); });
listen('vault-place-pc','click',() => { $('vault-place-pc').selected = true; $('vault-place-hub').selected = false; });
listen('open-folder-button','click',event=>{if(!api?.openStorageFolder||!state?.sessionId)return;openDriveFolderMenu({anchor:$('open-folder-button'),event,language:preferences.language,sessionId:state.sessionId,open:(id,which)=>void openStorageFolder(id,which)});});
async function lockDrive(){ const result=await run('Locking drive…',() => api.lock(),'Drive locked.'); if(result?.ok)moments.lock(); return result; }
listen('lock-button','click',lockDrive);
listen('share-button','click',() => void openShare('share'));
window.addEventListener('mfe:open-shared-files',() => void openShare('list'));
window.addEventListener('mfe:open-file-hosting',event => void openFileHosting(event.detail?.mode || 'manage', event.detail || {}));
window.addEventListener('mfe:open-view',event => { const id=event.detail?.id; const label=typeof id==='string'?canonicalViewLabels[id]||featureRoots.get(id)?.getAttribute('aria-label'):null; if(!foundation||!label)return; foundation.model.openTab({id,label}); foundation.shell.activate(id); });
window.addEventListener('mfe:open-split-storage',() => { if(!foundation)return; foundation.model.openTab({id:'split-storage',label:canonicalViewLabels['split-storage']}); foundation.shell.activate('split-storage'); });
window.addEventListener('mfe:open-cloud-backup',() => { if(!foundation)return; const title=canonicalViewLabels.storage||'Docker Hub storage'; foundation.model.openTab({id:'storage',label:title}); foundation.shell.activate('storage'); requestAnimationFrame(()=>featureMounts.get('storage')?.focusBackup?.(false)); });
function mountDrive(){ return run('Mounting drive…',() => api.mount({driveLetter:state.driveLetter || state.defaults?.driveLetter,...(normalizeDriveName(state.driveName) ? {driveName:normalizeDriveName(state.driveName)} : {})}),'Drive unlocked.'); }
listen('mount-button','click',mountDrive);
listen('project-website-link','click',() => api.openExternal('https://ding-ding-projects.github.io/material-file-encryptor/'));
listen('winfsp-link','click',() => api.openExternal('https://winfsp.dev/'));
// The bundled WinFsp installs in place: the main process runs the hash-checked MSI and returns its exit code.
listen('install-driver','click',() => run('Working…',async () => {
 const startedAt=Date.now();driverInstalling=true;render();
 let result;
 try{result=await installBundledDriver({run:()=>api.installDriver(),refresh:()=>refresh(),isAvailable:()=>state?.driver?.available===true});}
 finally{driverInstalling=false;}
 const language=preferences.language;
 if(result.outcome==='installed'){driverInstall=null;getInstallTakeover().success({what:'WinFsp driver',where:t('Windows driver service'),durationMs:sinceMs(startedAt)});if(result.restart)foundation?.notify({title:driverText('WinFsp installed',language),message:driverText('WinFsp installed. Restart Windows to finish, then mount the drive.',language),level:'info'});}
 else if(result.outcome==='started'){driverInstall={startedAt};foundation?.notify({title:driverText('Installing the bundled WinFsp driver',language),message:driverText('The WinFsp installer is open. Finish it there; the drive page updates by itself.',language),level:'info'});}
 else if(result.outcome==='cancelled'){driverInstall=null;foundation?.notify({title:driverText('WinFsp is not installed yet',language),message:driverText('WinFsp installation cancelled. Nothing was changed.',language),level:'warning'});}
 else{driverInstall=null;getInstallTakeover().failure({title:'Installation failed',what:'WinFsp driver',command:'installDriver',reason:result.reason,output:[String(result.reason||'')],durationMs:sinceMs(startedAt),recovery:[{label:t('Retry'),run:()=>$('install-driver').click(),dismiss:true}]});}
 render();
}));
function openExplorerNow(){ return run('Opening File Explorer…',() => api.openExplorer()); }
listen('explorer-button','click',openExplorerNow);
listen('import-button','click',importFiles); listen('empty-import-button','click',importFiles); listen('open-button','click',openSelected);
listen('file-search','input',() => { renderFiles(); renderAvailability(); });
listen('export-button','click',async () => {
 const files = selectedFiles(); if (!files.length) return;
 const many = files.length > 1;
 if (!await confirmAction(many ? 'Export decrypted copies?' : 'Export a decrypted copy?', many ? 'The destination folder will contain ordinary readable files. Choose a location you trust.' : 'The destination will contain an ordinary readable file. Choose a location you trust.','Continue')) return;
 if (!many) {
  const file = files[0];
  const destination = await api.chooseExport(file.path.split(/[\\/]/).at(-1));
  if (destination) await run('Exporting copy…',() => api.exportFile({id:file.id,destination}),'Export queued. Cancel unfinished work from Operations.');
  return;
 }
 const folder = await api.chooseExportFolder(); if (!folder) return;
 const base = folder.replace(/[\\/]+$/,'');
 await run('Exporting copy…',() => runForEach(files,file => api.exportFile({id:file.id,destination:base + '\\' + file.path.split(/[\\/]/).at(-1)})),'Export queued. Cancel unfinished work from Operations.');
});
listen('offline-button','click',() => { const files = selectedFiles().filter(file => !file.offline); if (!files.length) return; return run('Keeping encrypted parts offline…',() => runForEach(files,file => api.keepOffline(file.id)),'Offline copy retained.'); });
listen('release-button','click',() => releaseOfflineCopies(selectedFiles().filter(file => file.offline)));
/** Removes the offline copy of the given kept files after the registered two-key confirmation. Used by the toolbar and by each Offline row. */
async function releaseOfflineCopies(chosen) {
 if (chosen.length > 1) {
  if (!await superConfirm('desktop.release-offline-copy',chosen.map(file => file.name||file.path).join(', '))) return;
  const bulk = await run('Removing offline copy…',() => runForEach(chosen,file => api.releaseOffline(file.id)));
  if (bulk?.ok) toast('Offline pins removed. Protected data is retained.');
  return;
 }
 const file = chosen[0]; if (!file) return;
 if (!await superConfirm('desktop.release-offline-copy',file.name||file.path)) return;
 const outcome = await run('Removing offline copy…',() => api.releaseOffline(file.id));
 if (!outcome?.ok) return;
 const release = outcome.result?.lastOfflineRelease || state.lastOfflineRelease;
 if (release?.path !== file.path || !Number.isFinite(release.bytesFreed) || release.bytesFreed < 0) {
  toast('Offline pin removed. Cache release details are unavailable.');
 } else if (release.bytesFreed > 0) {
  toast('Offline pin removed. Released {size} of encrypted cache. Protected data is retained.', {size:formatBytes(release.bytesFreed)});
 } else {
  toast('Offline pin removed. No encrypted cache was released. Cache needed for safe or offline access stays encrypted.');
 }
}
async function deleteSelectedFiles(skipRecycleBin) {
  const files = selectedFiles(); if (!files.length) return;
  const shown = files.slice(0,5).map(file => file.path).join(', ');
  const affected = `${files.length} ${t(files.length === 1 ? 'file' : 'files')}: ${shown}${files.length > 5 ? ', +' + (files.length - 5) : ''}`;
  const confirmed = skipRecycleBin
    ? await superConfirm('desktop.delete-files-without-recycle-bin',affected)
    : await superConfirm('desktop.delete-files',affected);
  if (!confirmed) return;
  const removed=await run('Deleting files…',() => api.deleteFiles(files.map(file => file.id),skipRecycleBin));
  if(!removed?.ok)return;
  const result=removed.result||{},done=Number(result.deletedCount)||0,total=Number(result.requestedCount)||files.length,failed=Array.isArray(result.failedIds)?result.failedIds.length:Math.max(0,total-done);
  if(failed)toast('Deleted {done} of {total} files; {failed} could not be deleted.',{done,total,failed});
  else toast(skipRecycleBin?'Files deleted without entering the Recycle Bin. Earlier saved versions remain in History.':'Files moved to the Recycle Bin.');
  if(done>0)moments.remove();
}
listen('delete-button','click',()=>deleteSelectedFiles(false));
listen('delete-without-recycle-button','click',()=>deleteSelectedFiles(true));
listen('offline-select-all','click',() => {fileSelection.selectAll(visibleFileIds());syncSelection();});
listen('offline-invert','click',() => {for(const id of visibleFileIds())fileSelection.toggle(id,!fileSelection.has(id));syncSelection();});
listen('offline-clear','click',() => {fileSelection.clear();syncSelection();});
listen('offline-export','click',() => $('export-button').click());
listen('select-all-files','change',event => { if (event.target.checked) fileSelection.selectAll(visibleFileIds()); else fileSelection.clear(); syncSelection(); });
$('file-list').addEventListener('keydown',event => {
 const row = event.target.closest?.('tr'); if (!row) return;
 const ids = visibleFileIds(), id = row.dataset.fileId;
 if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') { event.preventDefault(); fileSelection.selectAll(ids); syncSelection(); return; }
 if (event.key === ' ' && event.shiftKey) { event.preventDefault(); fileSelection.range(ids,id,{additive:event.ctrlKey||event.metaKey}); syncSelection(); return; }
 if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
  const next = ids[ids.indexOf(id) + (event.key === 'ArrowDown' ? 1 : -1)]; if (!next) return;
  event.preventDefault();
  if (event.shiftKey) { fileSelection.range(ids,next,{additive:true}); syncSelection(); }
  $('file-list').querySelector(`tr[data-file-id="${CSS.escape(next)}"] .file-selection`)?.focus();
 }
});
function syncDrive(){ return run('Syncing encrypted files…',() => api.sync(),'Encrypted parts updated.'); }
listen('sync-button','click',syncDrive);
listen('split-form','submit',async event => { event.preventDefault(); let bytes; try { bytes = parsePartSize($('split-value').value,$('split-unit').value); } catch(error) { return showError(error); } await run('Applying part size…',() => api.setPartSize(bytes),'Part size saved for new and edited files.'); });
listen('resplit-button','click',async () => { if (await superConfirm('desktop.resplit-files')) await run('Re-splitting encrypted files…',() => api.resplit(),'Encrypted parts updated.'); });
listen('startup-setting','change',event => run('Saving preference…',() => api.setStartup(event.target.checked),'Saved.'));
listen('performance-mode-setting','change',event => run('Saving preference…',() => api.setPerformanceMode(event.target.value),'Saved.'));
async function changeStartupUnlock(enabled, forget = false) {
 const before = startupDrives(state,t);
 const allowed = drive => drive.primary && !busy && !state.operation && (forget ? drive.saved : drive.canEnable && enabled !== drive.saved);
 if (!allowed(before)) return render();
 const confirmed = enabled
   ? await confirmAction('Automatically unlock {drive}?','This Windows user will be able to unlock this drive without its password or key file. A protected drive key will be saved on this device.','Enable automatic unlock',{drive:before.name})
   : forget
     ? await superConfirm('desktop.forget-saved-credential',before.name,$('forget-credential'))
     : await superConfirm('desktop.forget-saved-credential',before.name,$('auto-unlock-setting'));
 const after = startupDrives(state,t);
 if (!confirmed || !allowed(after) || before.identity !== after.identity || before.name !== after.name) return render();
 await run('Saving preference…',() => forget ? api.forgetSavedCredential() : api.setAutoUnlock(enabled),forget ? 'Saved credential forgotten.' : 'Saved.');
}
listen('auto-unlock-setting','change',event => changeStartupUnlock(event.target.checked));
listen('forget-credential','click',() => changeStartupUnlock(false,true));
for (const key of ['theme','language','emoji','funnyEnglish','funnyCantonese']) listen(`${key}-setting`, ['funnyEnglish','funnyCantonese'].includes(key) ? 'input' : 'change',event => {
 preferences[key] = key === 'emoji' ? event.target.checked : ['funnyEnglish','funnyCantonese'].includes(key) ? Number(event.target.value) : event.target.value;
 localSettings.update({[key]:preferences[key]},'preference changed');
 savePreferences(); applyPreferences();
});
listen('density-setting','change',event => setShellPreference('density',event.target.value));
listen('text-scale-setting','input',event => setShellPreference('textScale',Number(event.target.value)));
listen('high-contrast-setting','change',event => setShellPreference('highContrast',Boolean(event.target.checked)));
// Dropping a wording file anywhere on the window takes the same path as the Settings upload, then celebrates.
const wordingDrop = installWordingDrop({
 doc: document, maxBytes: 256 * 1024,
 celebration: createCelebration({ doc: document, neutral: () => displayWording(t('Personal wording applied', { message: true })), reducedMotion: () => matchMedia('(prefers-reduced-motion: reduce)').matches, calm: () => effectiveLocalSettings.attention?.lowStimulation === true }),
 overlayText: () => t('Drop your wording file to apply it', { message: true }),
 cues: { applied: () => playCue('celebration'), refused: () => playCue('error') },
 apply: source => {
  const version = ++vocabularyUploadVersion, next = parseVocabulary(source);
  preferences.vocabulary = next; vocabularyPersisted = savePreferences();
  if (!vocabularyPersisted) { try { localStorage.removeItem('material-drive.preferences.v1'); } catch {} }
  applyPreferences();
  clearMainError();
  toast(vocabularyPersisted ? 'Saved.' : 'Active for this session only. Saving failed.');
  noticeWordingWaiting();
  return version === vocabularyUploadVersion ? { name: wordingActive() ? next.displayName : undefined } : null;
 },
 refuse: (code, error) => showTransientError(code === 'invalid' ? error : ({ count: 'Drop one wording file at a time. Nothing was changed.', type: 'Only a .json wording file can be dropped. Nothing was changed.', size: 'Vocabulary JSON must be no larger than 256 KiB.', unreadable: 'The wording file could not be read. Nothing was changed.' })[code]),
});
function celebrateWording(name) { wordingDrop.celebration.show(wordingActive() ? name : undefined); playCue('celebration'); }
// Sound effects: a switch, a volume and a reset, saved with the other preferences.
function applySoundSettings() {
 sounds.configure({ enabled: preferences.soundEffects, volume: preferences.soundVolume });
 const toggle = $('soundEffects-setting'), slider = $('soundVolume-setting');
 if (toggle && toggle.selected !== preferences.soundEffects) toggle.selected = preferences.soundEffects;
 if (slider) { slider.value = preferences.soundVolume; slider.disabled = !preferences.soundEffects; slider.style.setProperty('--range-progress', `${preferences.soundVolume}%`); }
 if ($('soundVolume-output')) $('soundVolume-output').textContent = String(preferences.soundVolume);
 $('sound-test')?.toggleAttribute('disabled', !preferences.soundEffects);
}
listen('look-setting', 'change', event => setPlainMode(event.target.selected === true || event.target.checked === true));
listen('glass-setting', 'change', event => { preferences.glass = event.target.selected === true || event.target.checked === true; savePreferences(); applyPreferences(); });
listen('glassAmount-setting', 'input', event => { preferences.glassAmount = Math.max(1, Math.min(5, Math.round(Number(event.target.value) || 2))); savePreferences(); applyShellLayout(); });
listen('driveTabs-setting', 'change', event => { preferences.driveTabs = event.target.selected === true || event.target.checked === true; savePreferences(); applyShellLayout(); });
listen('tabScope-setting', 'change', event => { preferences.tabScope = event.target.selected === true || event.target.checked === true ? 'all' : 'area'; savePreferences(); applyShellLayout(); foundation?.dock?.sync?.(); foundation?.shell?.dock?.sync?.(); });
listen('soundEffects-setting', 'change', event => { preferences.soundEffects = event.target.selected === true || event.target.checked === true; localSettings.update({ soundEffects: preferences.soundEffects }, 'preference changed'); savePreferences(); applySoundSettings(); if (preferences.soundEffects) playCue('toggle'); });
listen('soundVolume-setting', 'input', event => { preferences.soundVolume = Math.max(0, Math.min(100, Math.round(Number(event.target.value) || 0))); applySoundSettings(); });
listen('soundVolume-setting', 'change', () => { savePreferences(); playCue('toggle'); });
listen('sound-test', 'click', () => playCue('celebration'));
listen('sound-reset', 'click', () => { preferences.soundEffects = true; preferences.soundVolume = 60; savePreferences(); applySoundSettings(); toast('Sound effects reset.', {}, 'toggle'); });
// The setup guide applies a preference through the same path as the Settings controls above.
function setPreference(key,value){preferences[key]=value;localSettings.update({[key]:value},'preference changed');savePreferences();applyPreferences();}
let openSetupGuide=()=>{};
listen('open-setup-guide','click',()=>openSetupGuide());
listen('vocabulary-label','click',event=>{event.preventDefault();$('vocabulary-file').click();});
listen('vocabulary-label','keydown',event => { if (['Enter',' '].includes(event.key)) { event.preventDefault(); $('vocabulary-file').click(); } });
listen('vocabulary-file','change',async event => { const version = ++vocabularyUploadVersion; try { const file = event.target.files[0]; if (!file) return; if (file.size > 256 * 1024) throw new Error('Vocabulary JSON must be no larger than 256 KiB.'); const next = parseVocabulary(await file.text()); if (version !== vocabularyUploadVersion) return; if (preferences.vocabulary?.replacements?.length && !await superConfirm('desktop.import-vocabulary', file.name)) return; if (version !== vocabularyUploadVersion) return; preferences.vocabulary = next; vocabularyPersisted = savePreferences(); if (!vocabularyPersisted) { try { localStorage.removeItem('material-drive.preferences.v1'); } catch {} } applyPreferences(); clearMainError(); toast(vocabularyPersisted ? 'Saved.' : 'Active for this session only. Saving failed.'); if (typeof celebrateWording === 'function') celebrateWording(next.displayName); noticeWordingWaiting(); } catch(error) { if (version === vocabularyUploadVersion) showTransientError(error); } finally { if (version === vocabularyUploadVersion) event.target.value = ''; } });
// Personal mappings are intentionally excluded from all download and export routes.
$('export-vocabulary')?.remove();
listen('reset-vocabulary','click',async () => { if (!await superConfirm('desktop.reset-vocabulary')) return; vocabularyUploadVersion++; preferences.vocabulary = parseVocabulary('{"schemaVersion":1,"entries":{}}'); vocabularyPersisted = savePreferences(); if (!vocabularyPersisted) { try { localStorage.removeItem('material-drive.preferences.v1'); vocabularyPersisted = true; } catch {} } applyPreferences(); clearMainError(); toast(vocabularyPersisted ? 'Original wording restored.' : 'Original wording restored for this session. Stored settings could not be removed.'); });
for (const dialog of document.querySelectorAll('mfe-dialog')) dialog.addEventListener('keydown', event => {
 if (event.key !== 'Tab') return;
 const controls = [...dialog.querySelectorAll(CONTROL_SELECTOR+', [tabindex]')].filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length > 0);
 const first = controls[0], last = controls.at(-1);
 if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
 else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
});
listen('upgrade-vault','click',()=>openVaultDialog('upgrade'));
initializeArchive();
setupEnhancedWorkspace();
applyPreferences(); renderAvailability();
if (!api) { setText('vault-badge','Not mounted'); showError('The desktop bridge is unavailable. Open this interface through Material File Encryptor.'); }
else {
 const unsubscribe = api.onStatus(next => { acceptVaultState(next); const startup=startupState();if(startup.busy||startup.error)startupPresentation.dismiss(); featureMounts.get('storage')?.refresh?.(); }); onPageDiscard(window,() => unsubscribe?.());
 refresh().catch(error => showError(error));
}


function initializeArchive() {
 const button=(id,text,handler)=>{const el=control('button',{class:'button outlined'});el.id=id;el.type='button';el.textContent=t(text);dictionary.set(el,text);el.onclick=handler;return el;};
 let historyTimeline=null;
 historySelection=createHistorySelection({host:$('view-history'),translate:t,formatDate,formatBytes,isBusy:()=>busy||!state||state.locked||$('view-history').dataset.archiveState!=='ready',onRestore:restoreHistoryVersion,onRefresh:({records,selectedId})=>historyTimeline?.update(records,selectedId)});
 historyTimeline=mountHistoryTimeline({doc:document,host:$('view-history'),formatDate,translate:t,onSelect:id=>historySelection.select(id)});
 $('history-actions').before(historyTimeline.root);
 
 const saveVersion=button('save-version','Save version now',()=>archiveMutation('history',()=>api.saveVersion()));saveVersion.setAttribute('data-header-action','');
 $('history-actions').append(saveVersion);
 const retention=control('select');retention.id='history-retention';retention.label=t('Show history');retention.setAttribute('aria-label',t('Show history'));
 for(const [value,text] of [['forever','Forever'],['30','Last 30 days'],['90','Last 90 days'],['custom','Custom days']]) {const option=control('option');option.value=value;option.textContent=t(text);dictionary.set(option,text);retention.append(option);}
 const days=control('input');days.id='history-days';days.type='number';days.min='1';days.max='36500';days.value='365';days.hidden=true;days.label=t('Custom days');days.setAttribute('aria-label',t('Custom days'));
 retention.onchange=()=>{historyRetentionDraft=true;historyRetentionRevision++;days.hidden=retention.value!=='custom';};days.oninput=days.onchange=()=>{historyRetentionDraft=true;historyRetentionRevision++;};
 $('history-actions').append(retention,days,button('history-retention-apply','Apply',()=>{const value=retention.value==='forever'?null:retention.value==='custom'?Number(days.value):Number(retention.value);if(value!==null&&(!Number.isInteger(value)||value<1||value>36500))return showError(t('Enter 1 to 36500 days.'));const editRevision=historyRetentionRevision;archiveMutation('history',async()=>{const result=await api.setHistoryRetention(value);if(historyRetentionRevision===editRevision)historyRetentionDraft=false;return result;});}));
 const emptyRecycle=button('empty-recycle','Empty Recycle Bin',async()=>{
  const session=state?.sessionId;
  if(busy||state?.locked!==false||!archiveRows.recycle.length)return;
  if(await superConfirm('desktop.empty-recycle-bin')&&session===state?.sessionId&&state?.locked===false&&!busy)await archiveMutation('recycle',()=>api.emptyRecycleBin());
 });
 $('recycle-actions').append(button('select-recycled','Select all visible',()=>{for(const el of $('recycle-list').querySelectorAll('md-checkbox:not([disabled])')) {el.checked=true;recycledSelection.add(el.value);}renderAvailability();archiveBulk.recycle?.refresh();}),button('restore-recycled','Restore selected',()=>restoreRecycledSelection()),emptyRecycle);
 historySearch=createScopedSearch($('history-search-host'),t,()=>renderArchive('history'));recycleSearch=createScopedSearch($('recycle-search-host'),t,()=>renderArchive('recycle'),'Search the Recycle Bin');
 mountArchiveChrome();
 $('cheap-lfs-enable').addEventListener('change',showCheapLfsDetail);
 $('transport-mode').onchange=()=>{$('private-git-fields').hidden=$('transport-mode').value!=='privateGit';};
}
async function archiveMutation(kind,task,moment) {const result=await run('Working…',task,'Saved.');if(result?.ok){if(moment)moments[moment]();recycledSelection.clear();await loadArchive(kind);}}
async function loadArchive(kind) {
 const surface=$('view-'+kind);
 const request=++archiveRequests[kind]; archiveRows[kind]=[];boardPanels?.updateArchive(kind,[]);$(kind+'-list').replaceChildren();
 surface.dataset.archiveRequest=String(request);surface.dataset.archiveState='loading';surface.setAttribute('aria-busy','true');if(kind==='history')historySelection.refresh();
 if(!state || state.locked) {setArchiveMessage(kind,'Unlock a drive to view its history and recycle bin.');surface.dataset.archiveState='locked';surface.dataset.archiveCompletedRequest=String(request);surface.setAttribute('aria-busy','false');if(view===kind)void observeViewReady(kind,'unavailable');return;}
 setArchiveMessage(kind,'Loading…');
 try {const rows=await (kind==='history'?api.history():api.recycled());if(request!==archiveRequests[kind])return;if(!Array.isArray(rows))throw new Error(t('History is unavailable.'));archiveRows[kind]=rows;boardPanels?.updateArchive(kind,rows);if(kind==='history')historySelection.setRecords(rows);const renderOutcome=await renderArchive(kind);
 if(request!==archiveRequests[kind])return;
 const value=state.preferences?.historyRetentionDays ?? state.history?.retentionDays ?? null; if(kind==='history'&&!historyRetentionDraft) {$('history-retention').value=value===null?'forever':[30,90].includes(value)?String(value):'custom';$('history-days').hidden=$('history-retention').value!=='custom';if(value!==null)$('history-days').value=value;}
 surface.dataset.archiveCompletedRequest=String(request);surface.dataset.archiveState='ready';surface.setAttribute('aria-busy','false');if(kind==='history')historySelection.refresh();if(view===kind)void observeViewReady(kind,renderOutcome||'superseded',()=>request===archiveRequests[kind]);}
 catch(error){if(request===archiveRequests[kind]){surface.dataset.archiveState='error';surface.setAttribute('aria-busy','false');setArchiveMessage(kind,'History is unavailable.');showError(error);if(view===kind)void observeViewReady(kind,'failed');}}
}
async function renderArchive(kind) {
 const generation=++archiveRenders[kind];$('view-'+kind).dataset.archiveRender=String(generation);const result=await (kind==='history'?historySearch:recycleSearch).filterWithOutcome(archiveRows[kind]);if(generation!==archiveRenders[kind]||result.outcome==='superseded')return 'superseded';const rows=boardPanels?boardPanels.filterRows(kind,result.rows):result.rows;const fragment=document.createDocumentFragment();
 if(kind==='history')historySelection.beginRows(rows);
 for(const version of rows) {const row=document.createElement('tr');const cell=text=>{const el=document.createElement('td');el.textContent=text;row.append(el);return el;};
 const selection=cell('');if(kind==='history')historySelection.bindRow(row,version,selection);if(kind==='history'){const check=control('input',{type:'checkbox'});check.type='checkbox';check.value=version.id;check.checked=historyBulk.has(version.id);check.setAttribute('aria-label',t('Select')+' '+version.path);bindBulkCheckbox(check,'history');selection.append(check);}if(kind==='recycle'){const check=control('input',{type:'checkbox'});check.type='checkbox';check.value=version.id;check.checked=recycledSelection.has(version.id);check.disabled=!version.isAvailable;check.setAttribute('aria-label',t('Select')+' '+version.path);bindBulkCheckbox(check,'recycle');selection.append(check);}
 row.className='archive-row';row.dataset.available=String(Boolean(version.isAvailable));const sizeText=version.isDirectory?t('Folder'):formatBytes(version.length);const shown=splitFilePath(version.path);
 // Dated timeline rows, as the History board draws them: the day and time, then an icon tile with the name and a quieter line.
 const nameCell=cell('');nameCell.className='archive-name';nameCell.title=version.path;const entry=document.createElement('div');entry.className='archive-entry';const tile=document.createElement('span');tile.className='archive-tile';tile.append(icon(version.isDirectory?'folder':'file'));const words=document.createElement('span');words.className='archive-words';const main=document.createElement('strong');main.className='archive-main';main.textContent=shown.name;const sub=document.createElement('span');sub.className='archive-sub';sub.textContent=[shown.folder,sizeText].filter(Boolean).join(' · ');words.append(main,sub);entry.append(tile,words);nameCell.append(entry);
 const whenCell=cell('');whenCell.className='archive-when';whenCell.title=formatDate(version.timestampUtc);const whenText=shortWhen(version.timestampUtc,{language:preferences.language});const cut=whenText.lastIndexOf(' ');const day=document.createElement('span');day.className='archive-day';day.textContent=cut>0?whenText.slice(0,cut):whenText;const clock=document.createElement('span');clock.className='archive-clock';clock.textContent=cut>0?whenText.slice(cut+1):'';whenCell.append(day,clock);
 const sizeCell=cell(sizeText);sizeCell.className='archive-size';const availCell=cell(t(version.isAvailable?'Available':'Encrypted data unavailable'));availCell.className='archive-avail';const actions=cell('');actions.className='archive-actions';
 if(kind==='history'){const restore=control('button');restore.className='button small archive-restore';restore.textContent=t('Restore as new version');restore.disabled=busy||!version.isAvailable;restore.dataset.archiveRestore='true';restore.dataset.versionId=version.id;restore.dataset.available=String(version.isAvailable);restore.onclick=()=>restoreHistoryVersion(version.id);actions.append(restore);}else{const restore=control('md-filled-tonal-button',{class:'recycle-restore',type:'button'});restore.dataset.recycleRestore='true';restore.dataset.available=String(version.isAvailable);restore.disabled=busy||!version.isAvailable;restore.textContent=t('Restore');restore.ariaLabel=t('Restore')+' '+shown.name;restore.onclick=()=>restoreRecycledSelection([version.id]);actions.append(restore);}fragment.append(row);}
 $(kind+'-list').replaceChildren(fragment);if(kind==='history')historySelection.refresh();setArchiveMessage(kind,rows.length?'':'No matching entries.');renderAvailability();$('view-'+kind).dataset.archiveRendered=String(generation);updateArchiveStatistics(kind,rows);(kind==='history'?historyBulk:recycleBulk).prune(bulkOrderedIds(kind));archiveBulk[kind]?.refresh();return result.outcome;
}

/** Search rows, statistics and bulk toolbars for history and the Recycle Bin, and the Manage vaults section. */
function mountArchiveChrome(){
 // The search row and the collection statistics fold away. Statistics describe the list, so they start closed; the search stays open and, when it is folded, still says that a filter is excluding rows.
 for(const kind of ['history','recycle']){
  const searchHost=$(kind+'-search-host'),filters=createCollapsibleSection({doc:document,id:'desktop-'+kind+'-filters',title:t('Search and filters'),storage:localStorage,open:true});
  searchHost.before(filters.root);filters.body.append(searchHost);dictionary.set(filters.toggle,'Search and filters');
  const stats=createCollapsibleSection({doc:document,id:'desktop-'+kind+'-statistics',title:t('Statistics'),storage:localStorage,open:false});
  filters.root.after(stats.root);dictionary.set(stats.toggle,'Statistics');archiveFilters[kind]=filters;archiveStats[kind]=stats;
  // Select shown, invert, clear and an exact count, with Export selected for what is ticked.
  const bulkHost=document.createElement('div');bulkHost.className='bulk-host';$(kind+'-actions').after(bulkHost);
  archiveBulk[kind]=mountBulkBar({doc:document,host:bulkHost,labels:()=>bulkLabels(en=>t(en)),noun:()=>t(kind==='history'?'versions':'deleted entries'),selection:bulkSelectionFor(kind),getShown:()=>bulkOrderedIds(kind),onChange:()=>{syncBulkChecks(kind);if(kind==='recycle')renderAvailability();},actions:[{label:t('Export selected'),run:()=>exportSelectedArchive(kind)}]});
 }
 mountVaultBulk();
 boardPanels=mountBoardPanels({doc:document,getLanguage:()=>preferences.language,formatDate,formatBytes,onFilter:kind=>void renderArchive(kind)});
 for(const kind of ['history','recycle'])boardPanels.mountArchive(kind,{actions:$(kind+'-actions'),stats:archiveStats[kind]?.root});
}

/** Ids of the checkboxes a list shows right now, in display order. */
function bulkOrderedIds(kind){return [...(kind==='vault'?document.querySelector('.vault-bulk-list'):$(kind+'-list'))?.querySelectorAll('[data-bulk]:not([disabled])')||[]].map(input=>input.value);}
// A hoisted declaration: initializeArchive() runs before this point in the file.
function bulkSelectionFor(kind){return kind==='history'?historyBulk:kind==='recycle'?recycleBulk:vaultBulk;}
function syncBulkChecks(kind){const selection=bulkSelectionFor(kind);for(const input of (kind==='vault'?document.querySelector('.vault-bulk-list'):$(kind+'-list'))?.querySelectorAll('[data-bulk]:not([disabled])')||[])input.checked=selection.has(input.value);}
/** One checkbox for a bulk list: click toggles it, Shift+click selects the range from the last one, and the toolbar count follows. */
function bindBulkCheckbox(input,kind){
 input.dataset.bulk='true';const selection=bulkSelectionFor(kind);
 const settle=()=>{if(kind==='recycle')renderAvailability();archiveBulk[kind]?.refresh();};
 input.addEventListener('click',event=>{if(!event.shiftKey)return;event.preventDefault();selection.range(bulkOrderedIds(kind),input.value);syncBulkChecks(kind);settle();});
 input.addEventListener('change',()=>{selection.toggle(input.value,input.checked);settle();});
}
async function exportSelectedArchive(kind){
 const ids=new Set(bulkSelectionFor(kind).list(bulkOrderedIds(kind)));
 const rows=(archiveRows[kind]||[]).filter(row=>ids.has(row.id)).map(row=>({id:row.id,path:row.path,savedUtc:row.timestampUtc,bytes:row.isDirectory?null:row.length,isDirectory:Boolean(row.isDirectory),isAvailable:Boolean(row.isAvailable)}));
 if(!rows.length)return;
 await exportText({name:kind+'-selected.json',mime:'application/json',content:JSON.stringify(rows,null,2)});
 archiveBulk[kind]?.showReport(t('Exported selected')+': '+rows.length+' '+t(kind==='history'?'versions':'deleted entries'));
}
/** Why a vault cannot be removed, or null when it can. Reasons are reported, never hidden. */
// Removing a drive from the list never deletes its files, so it is always allowed: the desktop locks an unlocked drive
// first, and forgets a drive whose helper stopped.
function vaultRemovalReason(session){
 if(!session)return t('That drive is no longer in the list');
 if(session.sessionId==='main'&&!session.storageDir)return t('There is no drive here to remove');
 return null;
}
// Takes a drive off the list. Its encrypted folders stay on the computer, so it can be added again.
async function removeDriveFromList(id){
 const session=(state?.sessions||[]).find(item=>item.sessionId===id),reason=vaultRemovalReason(session);
 if(reason){toast(reason);return;}
 if(!await superConfirm('desktop.remove-drive',session.driveName||id))return;
 await changeVaultSession('remove',id);
}
async function removeSelectedVaults(){
 if(busy||fileDetails?.busy||!api?.removeSession)return;
 const ids=vaultBulk.list(bulkOrderedIds('vault'));if(!ids.length)return;
 const sessions=new Map((state?.sessions||[]).map(session=>[session.sessionId,session]));
 const nameOf=id=>vaultSessionChoices(state,t).find(choice=>choice.id===id)?.label||id;
 let summary='';
 const outcome=await run('Working…',async()=>{const result=await runBulk(ids,id=>api.removeSession(id),{skip:id=>vaultRemovalReason(sessions.get(id))});summary=summarizeBulk(result,{noun:t('vaults'),describe:nameOf,labels:bulkLabels(en=>t(en))});vaultBulk.clear();});
 archiveBulk.vault?.showReport(summary);
 if(outcome?.ok&&summary)toast(summary);
}
/** Builds the Manage vaults section: a list with a checkbox per vault and the shared bulk toolbar. */
function mountVaultBulk(){
 const bar=document.querySelector('.vault-session-bar');if(!bar||bar.querySelector('.vault-bulk-list'))return;
 const section=createCollapsibleSection({doc:document,id:'desktop-vault-manage',title:t('Manage vaults'),storage:localStorage,open:false});dictionary.set(section.toggle,'Manage vaults');
 const list=document.createElement('div');list.className='vault-bulk-list';list.setAttribute('role','group');list.setAttribute('aria-label',t('Vault sessions'));section.body.append(list);bar.append(section.root);
 archiveBulk.vault=mountBulkBar({doc:document,host:section.body,labels:bulkLabels(en=>t(en)),noun:t('vaults'),selection:vaultBulk,getShown:()=>bulkOrderedIds('vault'),onChange:()=>syncBulkChecks('vault'),actions:[{label:t('Remove selected locked vaults'),run:removeSelectedVaults}]});
 renderVaultBulkList();
}
function renderVaultBulkList(){
 const list=document.querySelector('.vault-bulk-list');if(!list)return;
 const choices=vaultSessionChoices(state,t),signature=JSON.stringify(choices);
 if(list.dataset.choices!==signature){list.replaceChildren(...choices.map(choice=>{const label=document.createElement('label'),input=control('input',{type:'checkbox'}),name=document.createElement('span');input.type='checkbox';input.value=choice.id;input.checked=vaultBulk.has(choice.id);input.setAttribute('aria-label',t('Select')+' '+choice.label);name.textContent=choice.label;label.append(input,name);bindBulkCheckbox(input,'vault');return label;}));list.dataset.choices=signature;}
 vaultBulk.prune(bulkOrderedIds('vault'));archiveBulk.vault?.refresh();
}

/** Refreshes the statistics panel and the folded-filter disclosure after every history or Recycle Bin render. */
function updateArchiveStatistics(kind,rows){
 const all=archiveRows[kind]||[],size=list=>list.reduce((sum,row)=>sum+(row.isDirectory?0:Number(row.length)||0),0),available=all.filter(row=>row.isAvailable).length;
 if(archiveStats[kind])renderStatistics(document,archiveStats[kind].body,[[t('Entries'),all.length],[t('Shown'),rows.length],[t('Total size'),formatBytes(size(all))],[t('Available'),available],[t('Unavailable'),all.length-available]]);
 archiveFilters[kind]?.setActive(activeFilterText(t('Filter active'),rows.length,all.length));
}

async function restoreHistoryVersion(id) {
 const permitted=()=>!busy&&state&&!state.locked&&archiveRows.history.some(row=>row.id===id&&row.isAvailable);
 if(!permitted())return;
 if(await superConfirm('desktop.restore-version')) {
  if(!permitted())return;
  return archiveMutation('history',()=>api.restoreVersion(id),'restore');
 }
}

async function restoreRecycledSelection(wanted=[...recycledSelection]) {
 const session=state?.sessionId;
 const valid=ids=>!busy&&state?.locked===false&&state?.sessionId===session&&ids.every(id=>archiveRows.recycle.some(row=>row.id===id&&row.isAvailable));
 const original=[...new Set(wanted)];if(!original.length||!valid(original))return;
 const rows=archiveRows.recycle;const byId=new Map(rows.map(row=>[row.id,row]));
 const candidates=deletedDescendantCandidates(rows,original);
 if(!candidates.length)return archiveMutation('recycle',()=>api.restoreDeleted(original),'undo');
 const dialog=control('dialog');dialog.setAttribute('aria-labelledby','descendant-dialog-title');
 const form=document.createElement('form');form.method='dialog';
 const heading=document.createElement('header');heading.className='dialog-heading';const title=document.createElement('h2');title.id='descendant-dialog-title';title.textContent=t('Choose deleted descendants to restore');heading.append(title);
 const body=document.createElement('div');body.className='dialog-body';const explanation=document.createElement('p');explanation.textContent=t('Originally selected entries are required. Additional deleted descendants start unchecked. Older independent deletions stay in the bin unless you select them. Entries deleted together may be restored together automatically.');body.append(explanation);
 const checks=[];
 for(const row of [...original.map(id=>byId.get(id)).filter(Boolean),...candidates]) {const label=document.createElement('label');const input=control('input',{type:'checkbox'});input.type='checkbox';input.value=row.id;input.checked=original.includes(row.id);input.disabled=input.checked||!row.isAvailable;const name=document.createElement('span');name.textContent=row.path+' · '+String(row.timestampUtc||'');label.append(input,name);body.append(label);checks.push(input);}
 const selectAll=control('button');selectAll.type='button';selectAll.className='button';selectAll.textContent=t('Select all descendants');selectAll.onclick=()=>{for(const input of checks)if(!input.disabled)input.checked=true;};body.append(selectAll);
 const footer=document.createElement('footer');footer.className='dialog-actions';for(const [value,text] of [['cancel','Cancel'],['folder','Restore original selection only'],['subtree','Restore explicitly selected descendants']]){const button=control('button',{type:'submit',class:'button'+(value==='subtree'?' primary':'')});button.value=value;button.textContent=t(text);footer.append(button);}
 form.append(heading,body,footer);dialog.append(form);document.body.append(dialog);dialog.showModal();footer.querySelector('md-text-button,md-filled-button,md-outlined-button').focus();
 const action=await new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true}));
 const ids=action==='folder'?original:[...new Set([...original,...checks.filter(input=>input.checked&&!input.disabled).map(input=>input.value)])];dialog.remove();
 if(['folder','subtree'].includes(action)&&valid(ids))await archiveMutation('recycle',()=>api.restoreDeleted(ids),'undo');
}

function setArchiveMessage(kind,source) {const message=$(kind+'-message');message.textContent=t(source);message.hidden=!source;}

function featureRequest(feature,action,payload={}) {
 if(!api?.featureRequest)return Promise.reject(new Error('The desktop feature bridge is unavailable. Update and reopen the application.'));
 // Pages show error.message as it is, so drop Electron's "Error invoking remote method" wrapper here, once for all.
 return Promise.resolve(api.featureRequest(feature,action,payload)).catch(error=>{throw new Error(plainErrorMessage(error));});
}
function exportText({name,mime,content,text}) {
 const value=content??text??'';
 if(api?.exportText)return api.exportText({name,mime,content:value});
 const url=URL.createObjectURL(new Blob([value],{type:mime||'text/plain'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 return Promise.resolve();
}
function attachEnhancedSearch(input,area) {
 const search=document.createElement('mfe-search');search.setAttribute('label',input.getAttribute('aria-label')||t('Search settings'));search.setAttribute('scope','settings-'+(input.id||area.id||area.className||'local'));search.language=preferences.language;
 input.hidden=true;input.before(search);let generation=0;const hiddenState=new Map(),expandedState=new Map();
 const restore=()=>{for(const [node,hidden]of hiddenState)if(node.isConnected)node.hidden=hidden;hiddenState.clear();for(const [node,open]of expandedState)if(node.isConnected)node.open=open;expandedState.clear();};
 const update=async()=>{const request=++generation;if(!search.query){restore();return;}const targets=[...area.querySelectorAll('.local-ux-field,.appearance-property,.local-ux-section,'+CONTROL_SELECTOR)].filter(node=>node!==input&&!node.closest('mfe-search'));
  for(const node of targets)if(!hiddenState.has(node))hiddenState.set(node,node.hidden);
  const searchable=node=>{const fields=[node,...node.querySelectorAll('md-outlined-text-field,md-outlined-select,md-checkbox,md-switch,md-slider,mfe-date-field')].filter(field=>!['password','file','hidden'].includes(field.type));return [node.textContent,node.getAttribute('aria-label'),node.getAttribute('title'),...fields.map(field=>[field.label,field.value,field.checked].filter(value=>value!==undefined).join(' '))].join(' ');};
  const rows=await search.filter(targets.map((node,index)=>({id:String(index),text:searchable(node)})));if(request!==generation||rows===null)return;const matches=new Set(rows.map(row=>targets[Number(row.id)]));
  for(const node of [...matches])for(let parent=node.parentElement;parent&&parent!==area;parent=parent.parentElement){if(targets.includes(parent))matches.add(parent);if(parent.matches('details.appearance-authoring-section')){if(!expandedState.has(parent))expandedState.set(parent,parent.open);parent.open=true;}}
  targets.forEach(node=>{node.hidden=hiddenState.get(node)||!matches.has(node);});
 };
 search.addEventListener('search-change',update);const labelSource=input.dataset.labelSource;const offLanguage=labelSource?subscribeLanguage(()=>{search.setAttribute('label',t(labelSource));search.setLanguage(preferences.language);}):null;return()=>{generation++;offLanguage?.();restore();search.remove();input.hidden=false;};
}
function addFeatureRoot(id,label,labelYue) {
 const root=document.createElement('mfe-content-panel');root.id=`view-${id}`;root.className='view enhanced-feature-view';root.hidden=true;root.setAttribute('aria-label',label);document.querySelector('mfe-main-workspace').append(root);featureRoots.set(id,root);pageLabels.set(id,{en:label,yue:labelYue});
 foundation.model.registerCanonicalTab(id,label);foundation.registerViews([{id,label:{en:label,yue:labelYue},root}]);return root;
}
async function mountFeature(id,label,labelYue,loader,mount) {
 const root=addFeatureRoot(id,label,labelYue);
 const content=document.createElement('div');content.className='feature-content';root.append(content);
 const load=async()=>{const mountTiming=rendererTiming.begin('feature-mount',id);content.replaceChildren();try{const module=await loader();for(const href of ({converter:['./features/converter/converter.css'],'server-manager':['./features/server-manager/server-manager.css','./features/studio-kit.css'],personalization:['./features/personalization/personalization.css','./features/personalization/appearance.css'],access:['./features/access/access.css'],ollama:['./features/ollama/ollama.css'],onboarding:['./features/onboarding/onboarding.css'],quicktype:['./features/studio-kit.css'],'virtual-disks':['./features/studio-kit.css','./features/virtual-disks/virtual-disks.css'],extensions:['./features/extensions/extensions.css','./features/studio-kit.css'],'vm-manager':['./features/studio-kit.css','./features/vm-manager/vm-manager.css'],'installer-builder':['./features/studio-kit.css','./features/installer-builder/installer-builder.css'],'api-machine':['./features/studio-kit.css','./features/api-machine/api-machine.css'],'site-builder':['./features/studio-kit.css','./features/site-builder/site-builder.css'],'base64-tools':['./features/toolbox/toolbox.css'],'live-charts':['./features/toolbox/toolbox.css'],'screen-recording':['./features/toolbox/toolbox.css'],drawing:['./features/toolbox/toolbox.css'],tools:['./features/local-tools/local-tools.css']}[id]||[])){if(!document.querySelector('link[data-feature-style=\"'+href+'\"]')){const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.dataset.featureStyle=href;document.head.append(link);}}const instance=await mount(module,content);featureMounts.set(id,instance);rendererTiming.finish(mountTiming,'settled');if(id==='documentation'&&instance?.ready&&view===id)void instance.ready.then(outcome=>observeViewReady(id,outcome));}catch(error){rendererTiming.finish(mountTiming,'failed');if(view===id)void observeViewReady(id,'failed');const message=document.createElement('p');message.setAttribute('role','status');message.textContent=`${t('Feature unavailable')}: ${error.message}`;const retry=document.createElement('md-outlined-button');retry.textContent=t('Refresh');retry.onclick=load;content.append(message,retry);}};
 await load();
}
function feedToolboxCharts(){const charts=featureMounts.get('live-charts');if(!charts)return;if(!state||state.locked)return;const files=currentFiles();if(Array.isArray(files)&&files.every(file=>Number.isFinite(file.size)))charts.reportUsedBytes(files.reduce((sum,file)=>sum+file.size,0));}
const OPERATION_TITLES={import:'Importing',export:'Exporting',copy:'Copying',move:'Moving',delete:'Deleting',restore:'Restoring',sync:'Synchronizing',pack:'Packing',packing:'Packing',split:'Splitting'};
/** One running operation as the operations strip shows it: a turning sync mark, what is happening, how far it is, a
 * progress bar and its Cancel button. Finished and failed operations are reported as notifications instead. */
function operationRow(operation){
 const id=operation.operationId||operation.id,state=operation.state||operation.status;
 const row=document.createElement('div');row.className='active-operation';row.dataset.state=state||'';
 const mark=icon(state==='paused'?'pause':'sync');mark.classList.add('operation-mark');
 const title=document.createElement('span');title.className='operation-title';title.textContent=t(state==='queued'?'Queued':state==='cancelling'?'Cancelling':state==='pausing'?'Pausing':state==='paused'?'Paused':OPERATION_TITLES[operation.kind||operation.type]||'Working');
 const total=Number(operation.totalBytes),done=Number(operation.bytesCompleted),files=Number(operation.totalFiles),filesDone=Number(operation.completedFiles);
 const facts=[];if(Number.isFinite(total)&&total>0&&Number.isFinite(done))facts.push(t('{done} of {total}',{values:{done:formatBytes(done),total:formatBytes(total)}}));if(Number.isFinite(files)&&files>1)facts.push(t('{done} of {total} files').replaceAll('{done}',String(Number.isFinite(filesDone)?filesDone:0)).replaceAll('{total}',String(files)));if(operation.error)facts.push(String(operation.error));
 const detail=document.createElement('span');detail.className='operation-detail';detail.textContent=facts.join(' · ');
 const value=Number.isFinite(total)&&total>0&&Number.isFinite(done)?Math.max(0,Math.min(100,Math.round(done/total*100))):0;
 const bar=document.createElement('span');bar.className='operation-progress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',t('Transfer progress'));bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(value));
 const fill=document.createElement('span');fill.className='operation-progress-fill';fill.style.setProperty('--operation-progress',value+'%');bar.append(fill);
 // The whole operation in words, from the shared label helper, for assistive technology.
 const label=document.createElement('span');label.className='sr-only';label.textContent=operationLabel(operation,text=>t(text));
 title.setAttribute('aria-hidden','true');detail.setAttribute('aria-hidden','true');
 row.append(mark,title,detail,bar,label);
 // Pause keeps the remaining work so Resume carries on; Cancel stops and forgets it.
 const control=(name,label,run)=>{const button=document.createElement('md-icon-button');button.className='operation-'+name;button.setAttribute('aria-label',t(label));button.title=t(label);button.append(icon(name==='resume'?'play_arrow':'pause'));button.onclick=()=>{button.disabled=true;run(id).catch(error=>{button.disabled=false;showError(error);});};return button;};
 if(['queued','running'].includes(state)&&api?.pauseOperation)row.append(control('pause','Pause operation',api.pauseOperation));
 if(state==='paused'&&api?.resumeOperation)row.append(control('resume','Resume operation',api.resumeOperation));
 if(!['completed','cancelled','failed'].includes(state)&&api?.cancelOperation){const cancel=document.createElement('md-icon-button');cancel.className='operation-cancel';cancel.setAttribute('aria-label',t('Cancel the rest. Finished files are kept'));cancel.title=t('Cancel the rest. Finished files are kept');cancel.append(icon('cancel'));cancel.onclick=()=>api.cancelOperation(id).catch(showError);row.append(cancel);}
 return row;
}
function renderOperations() {
 const host=$('active-operations');if(!host)return;const operations=state?.operations||[];const rows=Array.isArray(operations)?operations:Object.values(operations);featureMounts.get('live-charts')?.reportOperations(rows);featureMounts.get('confusion')?.refresh?.();feedToolboxCharts();const signature=JSON.stringify([rows,preferences.language]);
 if(host.dataset.signature===signature)return;host.dataset.signature=signature;host.replaceChildren();
 for(const operation of rows){const id=operation.operationId||operation.id,known=operationNotifications.has(id);const notification=operationNotification(operation,{known});if(notification&&foundation){if(known)foundation.updateNotification(operationNotifications.get(id),notification);else operationNotifications.set(id,foundation.notify(notification));}
 if(['queued','running','cancelling','pausing','paused'].includes(operation.state||operation.status))host.append(operationRow(operation));}for(const id of operationNotifications.keys())if(!rows.some(row=>(row.operationId||row.id)===id))operationNotifications.delete(id);
 const strip=$('transfers-strip');if(strip){strip.hidden=!host.childElementCount&&!state?.sync?.error;strip.toggleAttribute('data-sync-error',Boolean(state?.sync?.error));}
}
// Automatic backup commands for the palette and the New tab catalog: the backup page, its settings and Back up all now.
/** FAQ answer buttons: Updates is a Settings category, every other page opens as its own tab. */
function openFaqPage(id){if(!foundation)return false;if(id==='updates')return openUpdatesSettings();foundation.model.openTab({id,label:canonicalViewLabels[id]||id});return foundation.shell.activate(id);}
/** Opens a bundled documentation article for an FAQ answer, the Cantonese edition first when Cantonese is chosen. */
function openFaqArticle(id,language){const reader=featureMounts.get('documentation');if(!foundation||!reader?.open)return false;foundation.model.openTab({id:'documentation',label:canonicalViewLabels.documentation||'Documentation'});foundation.shell.activate('documentation');return (language==='yue'&&reader.open(id+'.zh-HK'))||reader.open(id);}
function openBackupPage(){const title=canonicalViewLabels.storage||'Docker Hub storage';foundation.model.openTab({id:'storage',label:title});foundation.shell.activate('storage');}
function openBackupSettings(){foundation.model.openTab({id:'settings',label:canonicalViewLabels.settings||'Settings'});foundation.shell.activate('settings');document.querySelector('.settings-category[data-category="backup"]')?.click();}
async function backUpAllFromCommand(){openBackupPage();for(let tries=0;tries<50&&!featureMounts.get('storage')?.overview;tries++)await new Promise(resolve=>setTimeout(resolve,100));const overview=featureMounts.get('storage')?.overview;if(!overview)throw Error('The Docker Hub backup page is not ready yet. Try again in a moment.');await overview.backUpAll();}
function backupCommands(){const available=Boolean(api?.autoBackupStatus);return[{id:'storage:backup-all',kind:'tool',label:{en:'Back up all now',yue:'立即全部備份'},description:{en:'Back up every drive automatic backup covers',yue:'即刻備份所有自動備份涵蓋嘅磁碟'},disabled:!available||!api?.autoBackupNow,run:()=>backUpAllFromCommand().catch(showError)},{id:'storage:docker-hub-backup',kind:'tool',label:{en:'Docker Hub backup',yue:'Docker Hub 備份'},description:{en:'Every drive, its last backup and its repository',yue:'所有磁碟、上次備份同 repository'},run:openBackupPage},{id:'settings:backup',kind:'setting',label:{en:'Backup settings',yue:'備份設定'},description:{en:'Automatic backup, schedule, retention and repositories',yue:'自動備份、時間表、保留同 repository'},run:openBackupSettings}];}
function workspaceCommands() {
 const command=(id,label,run)=>({id,label:{en:label,yue:cantonese[label]||enhancedLabels[label]||label},run});
 const commands=[...DRIVE_FOLDERS.map(([which,en,yue])=>({id:'drive-folder:'+which,kind:'tool',label:{en,yue},disabled:!api?.openStorageFolder,run:()=>void openStorageFolder(state?.sessionId,which)})),{id:'split:github-sign-in',kind:'tool',label:{en:'Sign in to GitHub for Cheap LFS',yue:'為 Cheap LFS 登入 GitHub'},run:()=>{foundation.model.openTab({id:'split-storage',label:'Split storage'});foundation.shell.activate('split-storage');}},command('vault:create','Create a drive',()=>openVaultDialog('create')),command('vault:create-cheap-lfs','New drive with Cheap LFS',()=>openVaultDialog('create',{cheapLfs:true})),command('vault:unlock','Unlock existing drive',()=>openVaultDialog('unlock')),command('vault:hub-create','New Docker Hub drive',()=>void openHubDrive('create')),command('vault:hub-open','Open a drive from Docker Hub',()=>void openHubDrive('open')),{id:'file:share',label:{en:'Share via Docker Hub…',yue:SHARE_UI_COPY['Share via Docker Hub…']},disabled:!api?.shareCreate,run:()=>void openShare('share')},{id:'share:receive',label:{en:'Receive a shared file…',yue:SHARE_UI_COPY['Receive a shared file…']},disabled:!api?.shareReceive,run:()=>void openShare('receive')},{id:'share:list',label:{en:'Shared files',yue:SHARE_UI_COPY['Shared files']},disabled:!api?.shareList,run:()=>void openShare('list')},{id:'drive:open-storage',label:{en:'Open encrypted storage folder',yue:'打開加密儲存資料夾'},disabled:!api?.openStorageFolder,run:()=>void openStorageFolder()},{id:'drive:appearance',label:{en:'Drive icon and banner…',yue:'磁碟圖示同橫額…'},disabled:!api?.driveAppearanceChoose,run:()=>void openDriveAppearance()},{id:'hosting:manage',label:{en:'File hosting',yue:'檔案寄存'},disabled:!api?.hostingInstances,run:()=>void openFileHosting('manage')},{id:'hosting:setup',label:{en:'Set up file hosting…',yue:'設定檔案寄存…'},disabled:!api?.hostingDeploy,run:()=>void openFileHosting('setup')},{id:'hosting:link',label:{en:'Create a download link…',yue:'建立下載連結…'},disabled:!api?.hostingCreateLink,run:()=>void openFileHosting('link')},...backupCommands(),command('vault:lock','Lock drive',()=>$('lock-button').click()),command('vault:import','Import files',importFiles),command('vault:sync','Sync now',()=>$('sync-button').click()),command('file:open','Open',openSelected),command('file:export','Export copy',()=>$('export-button').click()),command('file:offline','Keep offline',()=>$('offline-button').click()),command('file:release','Remove offline copy',()=>$('release-button').click()),command('history:save','Save version now',()=>$('save-version').click()),command('settings:vocabulary','Your vocabulary',()=>{foundation.shell.activate('settings');$('vocabulary-label').focus();})];
 for(const key of ['theme','language','emoji','funnyEnglish','funnyCantonese']){const field=$(`${key}-setting`);const label=field.getAttribute('aria-label')||key;commands.push({id:`settings:${key}`,label:{en:label,yue:cantonese[label]||label},description:{en:'Application preferences',yue:'程式偏好設定'},group:{en:'Settings',yue:'設定'},control:{type:controlKind(field)==='select'?'select':['switch','checkbox'].includes(controlKind(field))?'switch':'range',min:Number(field.min)||0,max:Number(field.max)||100,options:controlKind(field)==='select'?[...field.options].map(option=>({value:option.value,label:{en:option.textContent,yue:cantonese[option.textContent]||option.textContent}})):undefined,get:()=>preferences[key],set:value=>{preferences[key]=value;savePreferences();applyPreferences();}},reveal:()=>{foundation.shell.activate('settings');field.scrollIntoView({block:'center'});field.focus();}});}
 // Every personalization setting is reachable from the palette, whichever Personalization tab is showing.
 commands.push(...personalizationSettingCommands({translate:text=>translateWorkspace(text,{language:'yue'}),open:(tab,label)=>{foundation.model.openTab({id:'personalization',label:canonicalViewLabels.personalization});foundation.shell.activate('personalization');const mounted=featureMounts.get('personalization');mounted?.open?.(tab);queueMicrotask(()=>{const root=document.getElementById('view-personalization');const wanted=t(label);const target=[...root?.querySelectorAll(CONTROL_SELECTOR+',input,select')||[]].find(node=>[node.getAttribute('aria-label'),node.label].includes(wanted)||[node.getAttribute('aria-label'),node.label].includes(label));target?.scrollIntoView?.({block:'center'});target?.focus?.();});}}));
 // Plain mode: one live switch in the palette that applies at once and persists, the same as the Settings switch.
 commands.push({id:'settings:plain-mode',kind:'setting',label:{en:'Plain mode',yue:'樸素模式'},description:{en:'Turn plain mode on or off',yue:'開關樸素模式'},group:{en:'Settings',yue:'設定'},keywords:['plain','look','classic','generic','system colours','no animation','save memory'],control:{type:'switch',get:()=>lookOf(effectiveLocalSettings)==='plain',set:value=>setPlainMode(Boolean(value))},run:()=>{const on=lookOf(effectiveLocalSettings)!=='plain';setPlainMode(on);toast(on?'Plain mode on':'Plain mode off');},reveal:()=>{foundation.shell.activate('settings');const field=$('look-setting');field?.scrollIntoView({block:'center'});field?.focus();}});
 commands.push({id:'vault:force-lock',label:{en:'Force lock',yue:'強制鎖定'},disabled:!api?.forceLock,run:async()=>{if(await superConfirm('desktop.force-lock'))return run('Locking drive…',()=>api.forceLock(forceLockOptions()));}},{id:'application:quit',label:{en:'Quit application',yue:'結束程式'},shortcut:'Control+q',run:()=>quitApplication()});
 return commands;
}
function refreshPaletteInventory() {
 if(!foundation)return;
 const commands=workspaceCommands();
 for(const root of document.querySelectorAll('mfe-main-workspace > .view')){
  const id=root.id.replace(/^view-/,'');const title=canonicalViewLabels[id]||id;
  commands.push({id:`destination:${id}`,label:title,run:()=>{foundation.model.openTab({id,label:title});foundation.shell.activate(id);}});
  [...root.querySelectorAll(CONTROL_SELECTOR)].forEach((control,index)=>{
   if(control.type==='password'||control.type==='file'||control.type==='hidden'||control.hidden||control.closest('dialog:not([open])'))return;
   const label=control.getAttribute('aria-label')||control.labels?.[0]?.textContent||control.textContent||control.placeholder;if(!label?.trim())return;
   const reveal=()=>{foundation.model.openTab({id,label:title});foundation.shell.activate(id);control.scrollIntoView({block:'center'});control.focus();};
   const entry={id:`control:${id}:${control.id||index}`,label:label.trim().slice(0,200),group:title,description:control.title,disabled:control.disabled,reveal,run:()=>guardControl(control,()=>{if(!control.isConnected||control.disabled)throw Error('This control is no longer available. Reopen command search.');reveal();if(controlKind(control)==='button')control.click();})};
   if(!['button','submit','radio','file'].includes(controlKind(control)))entry.control={type:controlKind(control)==='select'?'select':['switch','checkbox'].includes(controlKind(control))?'checkbox':controlKind(control)==='range'?'range':control.type==='number'?'number':'text',min:control.min===''?undefined:Number(control.min),max:control.max===''?undefined:Number(control.max),get:()=>['switch','checkbox'].includes(controlKind(control))?control.checked:control.value,set:value=>guardControl(control,()=>{if(!control.isConnected||control.disabled)throw Error('This control is no longer available.');if(['switch','checkbox'].includes(controlKind(control)))control.checked=!!value;else control.value=value;control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));}),options:controlKind(control)==='select'?[...control.options].map(option=>({value:option.value,label:option.textContent})):undefined};
   commands.push(entry);
  });
 }
 foundation.palette.setCommands(commands);
}
function guardControl(control,action){const access=featureMounts.get('access');return access?access.guardControl(ensureLockId(control),control,action):action();}
function ensureLockId(element){if(element.dataset.lockId)return element.dataset.lockId;const parts=[];for(let node=element;node&&node!==document.body;node=node.parentElement){parts.unshift(node.id?`id:${node.id}`:`${node.tagName.toLowerCase()}:${[...node.parentElement.children].indexOf(node)}`);if(node.id)break;}const id=parts.join('/').slice(0,180);element.dataset.lockId=id;return id;}
// Live status lines for the Home cards, built from state the app already holds. A card without data shows no status.
function homeStatusRows() {
 const pair=value=>({en:value,yue:cantonese[value]||value});
 const rows={};
 if(!state)return rows;
 rows.drive={text:pair(mountState()),tone:state.locked?'off':state.mounted?'ok':'warn'};
 if(!state.locked){
  const offline=Number(state.offlineCount??currentFiles().filter(file=>file.offline).length)||0;
  rows.offline={text:{en:`${offline} ${offline===1?'file':'files'} kept offline`,yue:`${offline} 個離線檔案`},tone:offline?'ok':'off'};
  const versions=Number(state.history?.versionCount);
  if(Number.isFinite(versions))rows.history={text:{en:`${versions} ${versions===1?'version':'versions'}`,yue:`${versions} 個版本`},tone:'ok'};
 }
 const last=state.sync?.lastSync?formatDate(state.sync.lastSync):'';
 rows.storage=state.sync?.error?{text:pair('Synchronization failed'),tone:'warn'}:last?{text:{en:`Last synchronized ${last}`,yue:`上次同步 ${last}`},tone:'ok'}:{text:pair('Not synced yet'),tone:'off'};
 return rows;
}
// Latest real events: saved versions from history, the last synchronization and completed notifications.
async function homeActivityRows() {
 const rows=[];
 if(state&&!state.locked&&api?.history){
  try{const versions=await api.history();if(Array.isArray(versions))for(const version of versions.slice(0,40))if(version?.timestampUtc&&version.path)rows.push({time:version.timestampUtc,what:String(version.path),kind:{en:version.isDirectory?'Folder version saved':'Version saved',yue:version.isDirectory?'已儲存資料夾版本':'已儲存版本'}});}catch{}
 }
 if(state?.sync?.lastSync)rows.push({time:state.sync.lastSync,what:{en:'Encrypted storage synchronized',yue:'加密儲存已同步'},kind:{en:'Synchronization',yue:'同步'}});
 for(const note of foundation?.model.getState().notifications||[])if(note.level==='success'&&note.createdAt&&note.title)rows.push({time:note.createdAt,what:String(note.title).slice(0,200),kind:{en:'Completed',yue:'已完成'}});
 return rows.filter(row=>!Number.isNaN(new Date(row.time).getTime())).sort((a,b)=>new Date(b.time)-new Date(a.time)).slice(0,6);
}
function setupEnhancedWorkspace() {
 // A saved file should not wait for the entire access panel to mount. Failed
 // checks still keep the original wording, and the panel rechecks on startup.
 if (preferences.vocabulary.replacements.length) void refreshProfileExists();
 const main=document.querySelector('mfe-main-workspace');foundation=mountSurfaceFoundation({host:main,areas:true,dockWorkspace:options=>mountDockWorkspace({...options,areaOf,getAppearance:()=>featureMounts.get('personalization')?.appearance}),before:main.firstChild,storage:localStorage,sounds,language:preferences.language,tabs:[{id:'drive',label:'My drive',labelYue:'我嘅磁碟'},{id:'offline',label:'Available offline',labelYue:'可離線使用'},{id:'history',label:'History',labelYue:'歷史記錄'},{id:'recycle',label:'Recycle Bin',labelYue:'資源回收筒'},{id:'settings',label:'Settings',labelYue:'設定'},{id:'help',label:'How it works',labelYue:'使用方法'}],onActivate:changeView,homeStatus:homeStatusRows,homeActivity:homeActivityRows,commands:workspaceCommands(),onExport:exportText,renderText:t,onNotification:(record,options)=>narrationEvents.notify(record,options),onQuit:()=>quitApplication(),onAddDrive:()=>changeVaultSession('add'),onNewDrive:(anchor,event)=>openNewDriveMenu(anchor,event),homeDashboard:{state:()=>state,mount:root=>mountHomeDashboard(root,{hooks:{quickAccess:quickAccess(),
  // Opening a pinned file switches to its drive when needed, shows My drive and selects the file.
  openQuickAccess:entry=>{if(entry.sessionId&&entry.sessionId!==state?.sessionId){const picker=$('vault-session');if(picker){picker.value=entry.sessionId;picker.dispatchEvent(new Event('change'));}}foundation.model.openTab({id:'drive',label:canonicalViewLabels.drive||'My drive'});foundation.shell.activate('drive');const select=()=>{if(!currentFiles().some(file=>file.id===entry.fileId))return false;fileSelection.only(entry.fileId);syncSelection();return true;};if(!select())setTimeout(select,600);},
  driveAppearance:id=>driveAppearances[id]||null,driveSpace:id=>driveSpaces[id]||null,appearanceVersion:()=>appearanceVersion,removeDrive:api?.removeSession?id=>void removeDriveFromList(id):null,backupStatus:typeof api?.autoBackupStatus==='function'?()=>api.autoBackupStatus():null,openFolder:api?.openStorageFolder?(id,which)=>void openStorageFolder(id,which):null,newOnThisPc:()=>openVaultDialog('create'),newCheapLfsDrive:()=>openVaultDialog('create',{cheapLfs:true}),newHubDrive:()=>openHubDrive('create-direct'),openHubDrive:()=>openHubDrive('open'),backupAll:()=>{foundation.model.openTab({id:'storage',label:'Docker Hub storage'});foundation.shell.activate('storage');},openView:id=>{foundation.model.openTab({id,label:canonicalViewLabels[id]||id});foundation.shell.activate(id);},openDrive:id=>{if(id&&id!==state?.sessionId){const picker=$('vault-session');picker.value=id;picker.dispatchEvent(new Event('change'));}foundation.model.openTab({id:'drive',label:canonicalViewLabels.drive||'My drive'});foundation.shell.activate('drive');}}})},onNotificationAction:async action=>{if(cleanMess?.handleAction(action)||quickAdd?.handleAction(action))return;if(action==='retry-files'){filePageRevision=null;return loadFilePage();}if(action.startsWith('cancel-operation:'))return api.cancelOperation(action.slice('cancel-operation:'.length));if(action.startsWith('pause-operation:'))return api.pauseOperation(action.slice('pause-operation:'.length));if(action.startsWith('resume-operation:'))return api.resumeOperation(action.slice('resume-operation:'.length));if(action==='open-operations'){foundation.shell.activate('drive');$('active-operations').scrollIntoView({block:'center'});return;}throw Error('This recovery action is no longer available.');}});
 // Offline filtering reuses the drive panel and its persisted layout.
 for(const id of ['drive','history','recycle','settings','help'])foundation.registerPanel(id,$(`view-${id}`));
 for(const [id,label]of Object.entries(canonicalViewLabels))foundation.model.registerCanonicalTab(id,label);
 if(foundation.model.getState().droppedLegacyNotifications)foundation.notify({title:'Notification history reset',message:'Previous notification text was cleared because its original wording could not be verified.',level:'info'});
 rendererTiming.finish(rendererTiming.begin('shell-mounted'),'settled');
 view=foundation.model.getState().activeTabId;changeView(view);
 const acceptAccessibility=value=>{screenReaderActive=value?.known===true&&typeof value.enabled==='boolean'?value.enabled:null;narrationEvents.changed();};
 featureRequest('personalization','accessibilityState').then(acceptAccessibility).catch(()=>acceptAccessibility(null));
 // The desktop approved a browser request to bring the authenticator forward; no code or account detail travels with it.
 // A share link opened from outside the app arrives as an id; the key stays in the main process.
 let stopShareLinks=null;try{stopShareLinks=api?.onFeatureEvent?.('share',event=>{if(event?.type==='receive'&&typeof event.incomingId==='string')void openShare('receive',{incomingId:event.incomingId});else if(event?.type==='receive-invalid')void openShare('receive');});}catch{/* a bridge without share events (an older host or a test fixture) simply has no incoming links */}if(stopShareLinks)workspaceDisposers.push(stopShareLinks);
 api?.shareStatus?.().then(status=>{if(typeof status?.incomingId==='string')void openShare('receive',{incomingId:status.incomingId});}).catch(()=>{});
 // Right-click, Shift+F10 or the Menu key on a file row offers sharing that file. The keyboard target is the
 // row checkbox, whose inner input sits in a shadow root, so the row is found on the event path, not by closest().
 const fileList=$('file-list');if(fileList)workspaceDisposers.push(registerContextActions(fileList,({target,path})=>{const row=fileRowFromPath(path,target);if(!row)return null;const file=currentFiles().find(f=>f.id===row.dataset.fileId);const ready=Boolean(state?.mounted)&&state.locked===false;const pick=()=>{if(!fileSelection.has(row.dataset.fileId)){fileSelection.only(row.dataset.fileId);syncSelection();}};const via=(id)=>()=>{pick();$(id)?.click();};const size=file&&Number.isFinite(file.size)?formatBytes(file.size):'';const parts=Number(file?.partCount);const partsText=Number.isFinite(parts)&&parts>0?(parts===1?t('1 part'):`${parts} ${t('parts')}`):'';let offlineWanted=null;
  const name=file?.name||file?.path?.split(/[\/]/).at(-1)||'';const entry={sessionId:state?.sessionId,fileId:row.dataset.fileId,path:file?.path||name,driveName:state?.driveName,driveLetter:state?.driveLetter};
  // The path a person can paste into Explorer: the mounted drive letter and the file's place in the drive.
  const drivePath=()=>{const letter=/^[A-Za-z]:?$/.test(String(state?.driveLetter||''))?String(state.driveLetter)[0].toUpperCase()+':':'';return (letter?letter+'\\':'')+String(file?.path||name).replace(/\//g,'\\');};
  return{target:row,anchor:row,language:preferences.language==='zh-HK'?'yue':preferences.language,width:332,searchLabel:{en:'Search actions',yue:'搜尋操作'},header:{icon:fileKindIcon(name),title:name,subtitle:[size,partsText].filter(Boolean).join(' · ')},items:[
  {id:'file-open',section:0,icon:'open',label:{en:'Open',yue:'開啟'},shortcut:'Enter',disabled:!ready,run:via('open-button')},
  {id:'file-export',section:0,icon:'export',label:{en:'Export a copy…',yue:'匯出副本…'},disabled:!ready,run:via('export-button')},
  {id:'file-copy-path',section:0,icon:'copy',label:{en:'Copy path',yue:'複製路徑'},disabled:!ready||!name,run:async()=>{await navigator.clipboard.writeText(drivePath());toast('Path copied.');}},
  {id:'file-share',section:0,icon:'share',label:{en:'Share via Docker Hub…',yue:SHARE_UI_COPY['Share via Docker Hub…']},disabled:!ready||!api?.shareCreate,run:()=>{pick();void openShare('share');}},
  {id:'file-offline',section:1,icon:'offline',label:{en:'Keep offline',yue:'保留離線'},disabled:!ready,run:via(file?.offline?'release-button':'offline-button'),control:{type:'switch',get:()=>offlineWanted??Boolean(currentFiles().find(f=>f.id===row.dataset.fileId)?.offline),set:value=>{offlineWanted=Boolean(value);pick();$(value?'offline-button':'release-button')?.click();}}},
  {id:'file-quick-access',section:1,icon:'pin',label:{en:'Pin to Quick access',yue:'釘選到快速存取'},disabled:!entry.sessionId||!entry.fileId,control:{type:'switch',get:()=>quickAccess().has(entry),set:value=>{quickAccess().set(entry,Boolean(value));toast(value?'Pinned to Quick access on Home.':'Removed from Quick access.');}}},
  {id:'file-versions',section:2,icon:'history',label:{en:'All versions',yue:'所有版本'},disabled:!ready,run:()=>changeView('history')},
  {id:'file-details',section:2,icon:'info',label:{en:'Details',yue:'詳細資料'},disabled:!ready,run:()=>{pick();$('file-details-button')?.click();}},
  {id:'file-delete',section:3,icon:'delete',danger:true,label:{en:'Delete',yue:'刪除'},disabled:!ready,run:via('delete-button')}
 ]};}));
 const stopAuthenticatorFocus=api?.onFeatureEvent?.('access',event=>{if(event?.type!=='focusAuthenticator')return;foundation.model.openTab({id:'access',label:canonicalViewLabels.access});foundation.shell.activate('access');featureMounts.get('access')?.showAuthenticator?.();});if(stopAuthenticatorFocus)workspaceDisposers.push(stopAuthenticatorFocus);
 const stopAccessibility=api?.onFeatureEvent?.('personalization',event=>{if(event.type==='accessibilityState')acceptAccessibility(event.state);});if(stopAccessibility)workspaceDisposers.push(stopAccessibility);
 const openPalette=foundation.palette.open.bind(foundation.palette);foundation.palette.open=()=>{refreshPaletteInventory();openPalette();};const originalChangeButtons=[...document.querySelectorAll('[data-view]')];for(const button of originalChangeButtons)button.addEventListener('click',()=>{foundation.model.openTab({id:button.dataset.view,label:canonicalViewLabels[button.dataset.view]||button.dataset.view});foundation.shell.activate(button.dataset.view);});
 chrome=mountWorkspaceChrome({doc:document,translate:t,getLanguage:()=>preferences.language,hooks:{
  selectSession:id=>{const picker=$('vault-session');picker.value=id;picker.dispatchEvent(new Event('change'));},
  addSession:()=>changeVaultSession('add'),removeSession:()=>changeVaultSession('remove',state?.sessionId),
  onScopeChange:()=>{renderedFilesKey='';renderFiles();renderAvailability();},
  openFolder:api?.openStorageFolder?(id,which)=>void openStorageFolder(id,which):null,
  removeDrive:id=>void removeDriveFromList(id),
  copyText:value=>navigator.clipboard.writeText(value),toast:message=>toast(message),
  openView:id=>{foundation.model.openTab({id,label:canonicalViewLabels[id]||id});foundation.shell.activate(id);},
  listVersions:id=>api?.listVersions?api.listVersions(id):Promise.resolve([]),
  restoreVersion:api?.restoreVersion?async id=>{if(await superConfirm('desktop.restore-version'))return api.restoreVersion(id);}:null,
  backupStatus:()=>api?.registryStorageStatus?api.registryStorageStatus():Promise.resolve(null),
  autoBackupStatus:api?.autoBackupStatus?()=>api.autoBackupStatus():null,
  formatBytes,backingUp:()=>Date.now()<backupBusyUntil,getTextScale:()=>shellPreferences.textScale/100,
  driveAppearance:id=>driveAppearances[id]||null,driveSpace:id=>driveSpaces[id]||null,appearanceVersion:()=>appearanceVersion
 }});
 installPathDropHelpers(document.body,{doc:document,t,icon,pathForFile:file=>api?.pathForFile?.(file)||''});
 installImportantButtons(document.body);
 bandwidthLimiter=installBandwidthLimiter({doc:document,button:$('bandwidth-limiter-button'),api,getLanguage:()=>preferences.language,notify:input=>foundation?.notify(input)});
 workspaceDisposers.push(()=>bandwidthLimiter?.destroy(),subscribeLanguage(()=>bandwidthLimiter?.setLanguage()));
 foundation.registerCommands([{id:'bandwidth:open',label:{en:'My brother is mad',yue:'My brother is mad'},description:{en:'Limit this app\'s internet upload and download speed',yue:'限制呢個程式嘅網絡上載同下載速度'},run:()=>bandwidthLimiter.open()}]);
 const disabledReasons=createReasonRegistry();
 disabledReasons.add('#unlock-submit',()=>{if(state&&!state.storageDir)return[{text:t('The encrypted storage folder is not chosen yet.'),steps:[{text:t('Choose where the encrypted storage lives'),action:{label:t('Choose folder'),run:()=>document.getElementById('unlock-choose-storage')?.click()}}]}];return[];});
 disabledReasons.add('.drive-remove-button,.drive-row-remove',el=>el.dataset.disabledReason?[{text:el.dataset.disabledReason,steps:[{text:t('Choose where the encrypted storage lives'),action:{label:t('Choose folder'),run:()=>document.getElementById('unlock-choose-storage')?.click()}}]}]:[]);
 disabledReasons.add('#dialog-submit',()=>{const error=document.getElementById('dialog-error');return error&&!error.hidden&&error.textContent?[{text:error.textContent,steps:[]}]:[];});
 const drumroll=createDrumroll({doc:document,language:()=>preferences.language,openExternal:url=>api?.openExternal?.(url),copyText:text=>navigator.clipboard?.writeText(text).catch(()=>{}),reducedMotion:()=>matchMedia('(prefers-reduced-motion: reduce)').matches||['off','reduced'].includes(document.documentElement.dataset.motion)||document.documentElement.dataset.lowStimulation==='true'});
 window.addEventListener('mfe:actions-disabled',event=>{const {info,jobId}=event.detail||{};drumroll.show(info,{onRetry:jobId?()=>featureRequest('remote-pack','retry',{id:jobId}).catch(showError):null});});
 window.__disabledExplainer=installDisabledExplainer({doc:document,registry:disabledReasons,translate:text=>t(text)});
 unlockCard=mountUnlockCard({doc:document,translate:t,hooks:{isBusy:()=>busy,chooseKeyFile:()=>api.chooseKeyFile(),unlock:unlockInline}});
 driveList=mountDriveList({doc:document,translate:t,getLanguage:()=>preferences.language,hooks:{isOpening:()=>unlockOpenFor!==null&&state?.sessionId===unlockOpenFor,openDrive:()=>{unlockOpenFor=null;render();},lockDrive:()=>$('lock-button')?.click(),openSummary:()=>{const files=currentFiles();const items=new Set(files.map(file=>{const parts=String(file.path??'').split(/[\/]/).filter(Boolean);return parts.length>1?'folder:'+parts[0]:'file:'+file.id;})).size;return {used:formatBytes(files.reduce((sum,file)=>sum+(Number(file.size)||0),0))||'0 B',items,lastSync:state?.sync?.lastSync||null};},removeDrive:id=>void removeDriveFromList(id),openStorage:(id,which)=>void openStorageFolder(id,which),appearance:id=>driveAppearances[id]||null,appearanceVersion:()=>appearanceVersion,openAppearance:id=>void openDriveAppearance(id),selectSession:id=>{const picker=$('vault-session');picker.value=id;picker.dispatchEvent(new Event('change'));},newOnThisPc:()=>openVaultDialog('create'),newCheapLfsDrive:()=>openVaultDialog('create',{cheapLfs:true}),newHubDrive:()=>openHubDrive('create-direct'),openHubDrive:()=>openHubDrive('open'),openSettings:()=>{foundation.model.openTab({id:'settings',label:canonicalViewLabels.settings||'Settings'});foundation.shell.activate('settings');}}});driveList.update(state);
 drivesPane=mountDrivesPane({doc:document,t,onAddDrive:()=>changeVaultSession('add')});drivesPane.update(view);
 boardWorkspace=mountBoardWorkspace({doc:document,getLanguage:()=>preferences.language});
 foundation.chrome=chrome;foundation.updateChrome=updateChrome;foundation.refreshChrome=()=>{unlockCard?.update(state);driveList?.update(state);chrome?.refreshOverflow();};
 workspaceDisposers.push(subscribeLanguage(()=>{updateChrome();syncShellControls();}));
 applyShellPreferences(document.documentElement,shellPreferences);syncShellControls();chrome.refreshViewport();
 workspaceDisposers.push(()=>{chrome?.destroy();unlockCard?.destroy();driveList?.destroy();boardWorkspace?.destroy();});
 workspaceDisposers.push(subscribeLanguage(()=>driveList?.setLanguage()));workspaceDisposers.push(subscribeLanguage(()=>boardWorkspace?.setLanguage()));workspaceDisposers.push(subscribeLanguage(()=>drivesPane?.setLanguage()));workspaceDisposers.push(()=>drivesPane?.destroy());workspaceDisposers.push(subscribeLanguage(()=>boardPanels?.setLanguage()));
 const forceLockButton=document.createElement('md-outlined-button');forceLockButton.id='force-lock-button';forceLockButton.textContent=t('Force lock');forceLockButton.onclick=async()=>{if(await superConfirm('desktop.force-lock'))return run('Locking drive…',()=>api.forceLock(forceLockOptions()));};withIcon(forceLockButton,'lock');$('lock-button').after(forceLockButton);
 const fileHost=document.createElement('mfe-search');fileHost.setAttribute('data-compact','');fileHost.setAttribute('data-pill','');fileHost.setAttribute('label',t(view==='offline'?'Search offline files':'Search files'));fileHost.setAttribute('scope','drive-files');fileHost.language=preferences.language;const old=$('file-search');old.closest('.search-box').hidden=true;old.closest('.search-box').after(fileHost);fileSearch=fileHost;fileHost.addEventListener('search-change',()=>{old.value=fileHost.query;renderFiles();});
 // The selection count sits in the heading row beside Filter and the Details toggle, as the app window design places it.
 $('inspector-toggle')?.before($('selection-label'));
 const pager=document.createElement('div');pager.className='file-page-actions';const more=document.createElement('md-outlined-button');more.id='load-more-files';more.textContent=t('Load more files');more.hidden=true;more.onclick=()=>loadFilePage(true);const retry=document.createElement('md-text-button');retry.id='retry-files';retry.textContent=t('Retry loading files');retry.onclick=()=>{filePageRevision=null;loadFilePage();};pager.append(more,retry);$('file-list').closest('.table-scroll').after(pager);
 // The operations strip spans the docked groups under them, as the app window design draws it.
 const transfers=$('transfers-strip');if(transfers){transfers.hidden=true;document.querySelector('mfe-main-workspace')?.append(transfers);}
 const operations=$('active-operations')||document.createElement('section');operations.id='active-operations';operations.setAttribute('aria-label',t('Operations'));operations.setAttribute('aria-live','polite');if(!operations.isConnected)$('view-drive').prepend(operations);
 const details=addFeatureRoot('details','File details','檔案詳情');
 const filesBack=control('button',{class:'button primary',type:'button'});filesBack.textContent=t('Files');dictionary.set(filesBack,'Files');filesBack.setAttribute('data-header-action','');filesBack.onclick=()=>foundation.shell.activate('drive');
 const detailContent=document.createElement('div');details.append(filesBack,detailContent);fileDetails=mountFileDetails(detailContent,{translate:t,language:preferences.language,files:{formatDate,formatBytes,onPick:id=>{const file=state?.locked===false&&currentFiles().find(f=>f.id===id);if(file)selectFile(file);}},services:{listVersions:id=>api.listVersions?api.listVersions(id):api.history({entryId:id}),listActivity:query=>api.listActivity?api.listActivity(query):Promise.reject(new Error('File activity bridge is unavailable.')),previewVersion:id=>api.previewVersion(id),labelVersion:(id,label)=>api.labelVersion(id,label),exportVersion:id=>api.exportVersion(id),restoreVersion:async id=>{if(await superConfirm('desktop.restore-version'))return api.restoreVersion(id);}}});
 const detailsButton=document.createElement('md-text-button');detailsButton.id='file-details-button';detailsButton.textContent=t('File details');withIcon(detailsButton,'info');detailsButton.onclick=()=>{const file=currentFiles().find(f=>f.id===selected);if(file)fileDetails.selectEntry(file);foundation.model.openTab({id:'details',label:'File details'});foundation.shell.activate('details');};document.querySelector('.file-actions').append(detailsButton);
 cleanMess=mountCleanMessReminder({host:$('view-settings'),before:[...$('view-settings').querySelectorAll(':scope > .settings-section')].find(node=>node.querySelector('h2')?.textContent==='Your vocabulary')||null,storage:localStorage,notify:input=>foundation?.notify(input),dismiss:id=>foundation?.model.dismissNotification(id),translate:source=>t(source),getQuiet:()=>({quietHours:sounds.settings.quietHours,lowStimulation:effectiveLocalSettings.attention?.lowStimulation===true,snoozedUntil:effectiveLocalSettings.attention?.snoozedUntil}),isBlocked:()=>{const s=startupState();return s.modalOpen||s.updating||s.error||!!document.fullscreenElement;}});workspaceDisposers.push(()=>cleanMess?.destroy(),subscribeLanguage(()=>cleanMess?.refresh()));
 {const voices=()=>globalThis.speechSynthesis?.getVoices?.()||[];quickAdd=mountQuickAdd({writers:createSettingWriters({reminder:cleanMess.reminder,localSettings,listVoices:voices}),notify:input=>foundation?.notify(input),translate:source=>t(source),readCurrent:key=>key==='cleanMess.enabled'?cleanMess.reminder.state.enabled:key==='narrator.englishVoice'?effectiveLocalSettings.narrator?.englishVoice:effectiveLocalSettings.narrator?.cantoneseVoice,getOptions:()=>voices().map(v=>[v.voiceURI,`${v.name} (${v.lang})`])});workspaceDisposers.push(()=>quickAdd?.destroy());}
 const settingsSearch=control('input');settingsSearch.type='search';settingsSearch.id='settings-local-search';settingsSearch.setAttribute('aria-label',t('Search settings'));settingsSearch.dataset.labelSource='Search settings';$('view-settings').children[0].after(settingsSearch);workspaceDisposers.push(attachEnhancedSearch(settingsSearch,$('view-settings')));
 const settingsLayout=mountSettingsLayout($('view-settings'),{getLanguage:()=>preferences.language,openView:id=>{foundation.model.openTab({id,label:canonicalViewLabels[id]||id});foundation.shell.activate(id);},getBackupStatus:()=>api?.autoBackupStatus?api.autoBackupStatus():null,backupService:{update:patch=>api.autoBackupUpdate(patch)},embedUpdates:true,quickAdd:quickAdd?.quick,foldersService:typeof api?.dataFoldersStatus==='function'?{...Object.fromEntries(['dataFoldersStatus','dataFoldersChoose','dataFoldersCheck','dataFoldersSet','dataFoldersReset','dataFoldersCancelPending','dataFoldersRemoveOld'].map(name=>[name,(...args)=>api[name](...args)])),quit:()=>api.quit?.()}:null});settingsLayoutHandle=settingsLayout;
 // Updates has one home: Settings > Updates. Every route to the old Updates page lands there instead.
 {const activate=foundation.shell.activate.bind(foundation.shell);foundation.shell.activate=id=>id==='updates'?openUpdatesSettings():activate(id);}
 // The update panel mounts inside Settings > Updates; it is not part of the page mount queue.
 import('./features/updates/index.js').then(module=>{const instance=module.mountUpdates(settingsLayoutHandle.updatesHost,{translate:t,language:preferences.language,services:{coming:()=>featureRequest('updates','coming',{}),request:async(action,payload)=>{if(action==='install'&&!await superConfirm('desktop.install-update'))return undefined;return featureRequest('updates',action,{...payload,language:preferences.language}).then(value=>{acceptUpdateSnapshot(value);reportUpdateTransition(value?.snapshot||value);return value;});},subscribe:callback=>api.onFeatureEvent?.('updates',event=>{acceptUpdateSnapshot(event);reportUpdateTransition(event?.snapshot||event);callback(event);})}});featureMounts.set('updates',instance);}).catch(showError);workspaceDisposers.push(subscribeLanguage(()=>settingsLayout.setLanguage()),()=>settingsLayout.destroy());
 // Every capable shell control carries its help as a tooltip and accessible description, with no icon in the layout.
 // Help mode (the ? button in the title bar) shows the same text under every control. Neither starts the real operation.
 const helpTooltip=installHelpTooltip(document);workspaceDisposers.push(()=>helpTooltip.destroy());
 const helpToggle=$('help-mode-toggle');
 const helpMode=createHelpMode({doc:document,storage:localStorage,onChange:on=>{if(!helpToggle)return;helpToggle.selected=on;helpToggle.setAttribute('aria-pressed',String(on));helpToggle.setAttribute('title',t(on?'Help mode is on':'Help mode'));}});
 helpToggle?.addEventListener('click',()=>helpMode.toggle());
 // The Alt menu bar under the title bar (Alt shows it, Alt+letter opens a menu).
 {const menuBar=mountMenuBar({doc:document,getLanguage:()=>preferences.language,helpMode,openPalette:()=>foundation.palette.open(),quit:api?.quit?()=>api.quit():null,changeView:view=>changeView(view),
   // The same Motion preference the Personalization Motion control writes; Take a tour and Accessibility tools are mounted later, so they are read when chosen.
   motion:{get:()=>effectiveLocalSettings.motion,set:value=>{localSettings.update({motion:value},'motion changed');document.documentElement.dataset.motion=value;}},
   openPage:id=>{foundation.model.openTab({id,label:canonicalViewLabels[id]||id});foundation.shell.activate(id);},openEveryTab:()=>foundation?.dock?.openEveryTab?.(),takeTour:()=>shellAssistance?.tour?.start('app'),openAccessibilityTools:()=>shellAssistance?.accessibility?.open(document.getElementById('accessibility-button'))});workspaceDisposers.push(()=>menuBar.destroy());languageListeners.add?.(()=>menuBar.setLanguage());}
 // Right-click on empty workspace space: the live quick settings, driven through the Settings controls themselves.
 const workspaceRoot=document.querySelector('mfe-main-workspace');if(workspaceRoot)workspaceDisposers.push(registerContextActions(workspaceRoot,({target,path})=>{if(path.some(node=>node instanceof Element&&node.matches?.('button,input,textarea,select,a,[role=tab],[role=row],tr,[data-file-id],md-list-item,md-menu-item,md-text-button,md-filled-button,md-outlined-button,md-filled-tonal-button,md-icon-button,md-outlined-text-field,md-switch,md-slider,md-checkbox')))return null;return{target:workspaceRoot,anchor:target,language:preferences.language==='zh-HK'?'yue':preferences.language,label:{en:'Quick settings',yue:'快速設定'},width:420,searchLabel:{en:'Search settings and actions',yue:'搜尋設定同操作'},
  // The header names the drive the workspace shows; with no drive open it names the menu itself.
  header:state?.driveName?{icon:'drive',title:normalizeDriveName(state.driveName)||state.driveName,subtitle:[/^[A-Za-z]/.test(String(state.driveLetter||''))?String(state.driveLetter)[0].toUpperCase()+':':'',t('Quick settings')].filter(Boolean).join(' · ')}:{icon:'tune',title:t('Quick settings'),subtitle:t('Changes apply and save straight away')},
  items:workspaceQuickToggles({doc:document,helpMode,
   plain:{get:()=>lookOf(effectiveLocalSettings)==='plain',set:value=>setPlainMode(Boolean(value))},
   // The same Motion preference the Personalization Motion control writes, through the same store.
   motion:{get:()=>effectiveLocalSettings.motion,set:value=>{localSettings.update({motion:value},'motion changed');document.documentElement.dataset.motion=value;}},
   commands:{newDrive:()=>openNewDriveMenu(workspaceRoot),openEveryTab:typeof foundation?.dock?.openEveryTab==='function'?()=>foundation.dock.openEveryTab():null,openSettings:()=>{foundation.model.openTab({id:'settings',label:canonicalViewLabels.settings||'Settings'});foundation.shell.activate('settings');}}})};}));
 const openInfoHelp=async descriptor=>{const catalog=await featureRequest('documentation','catalog');const row=resolveGuidanceArticle(catalog,descriptor,{language:preferences.language,restricted:effectiveLocalSettings.school.enabled});const reader=featureMounts.get('documentation');if(!row||!reader)throw Error('Guidance documentation is unavailable.');foundation.model.openTab({id:'documentation',label:'Documentation'});foundation.shell.activate('documentation');if(!reader.open(row.id,descriptor.concept))throw Error('Guidance documentation is unavailable.');};
 shellInfoIcons=createShellInfoIcons(document.body,{t:source=>t(source),openHelp:openInfoHelp,registerCommands:value=>foundation.registerCommands(value),getLanguage:()=>preferences.language});workspaceDisposers.push(()=>shellInfoIcons?.destroy());
 const confirmFeature=async({title,message,requiredText,destructiveId})=>{
  if(destructiveId)return superConfirm(destructiveId,message||undefined);
  if(!requiredText)return confirmAction(title,message||'',title);
  const input=document.createElement('md-outlined-text-field');input.label=`${t('Type to confirm')}: ${requiredText}`;input.autocomplete='off';const container=$('confirm-description');const button=$('confirm-action');container.after(input);button.disabled=true;input.addEventListener('input',()=>{button.disabled=input.value===requiredText?false:true;});
  try{return await confirmAction(title,message||'',title)&&input.value===requiredText;}finally{input.remove();button.disabled=false;}
 };
 const featureNotify=message=>foundation.notify(typeof message==='object'&&message?message:{title:'Update',message:String(message),level:'info'});
 const accessBridge=createRendererAccessBridge({request:(action,payload)=>featureRequest('access',action,payload),settingsIntegrity,onUnavailable:error=>featureNotify({title:t('Feature unavailable'),message:t('The protected display name is unavailable. The existing local name is unchanged. Update the desktop host and retry.')+' '+String(error?.message||error),level:'warning'})});const displayNameReady=accessBridge.initializeDisplayName();
 const credentialStore={get:key=>featureRequest('access','credentialGet',{key}),set:(key,value)=>featureRequest('access','credentialSet',{key,value}),delete:key=>featureRequest('access','credentialDelete',{key})};const requireHistoryProfile=()=>{if(featureMounts.get('access')?.authenticated!==true)throw Error(t('Unlock the local profile before accessing private history.'));};const historyCredentialStore={get:key=>{requireHistoryProfile();return credentialStore.get('history:'+key);},set:(key,value)=>{requireHistoryProfile();return credentialStore.set('history:'+key,value);},delete:key=>{requireHistoryProfile();return credentialStore.delete('history:'+key);}};
 const settingsPrivateHistory=createPrivateHistory({storage:localStorage,credentialStore:historyCredentialStore});settingsIntegrity.connectHistory(settingsPrivateHistory);const confirmationLifetime=createSettingsConfirmationLifetime({target:window,isAuthenticated:()=>featureMounts.get('access')?.authenticated===true,isHistoryUnlocked:()=>settingsPrivateHistory.unlocked});workspaceDisposers.push(()=>confirmationLifetime.destroy());let historyApproval=null;const pruneHistory=settingsPrivateHistory.prune.bind(settingsPrivateHistory);settingsPrivateHistory.prune=options=>{const signal=historyApproval;historyApproval=null;if(!signal)throw Error('Confirm history pruning before continuing.');return pruneHistory({...options,signal,validate:()=>confirmationLifetime.validate(signal,{history:true})});};
 const confirmSettingsDestructive=async({action,description,destructiveId})=>{const signal=confirmationLifetime.signal,validate=()=>confirmationLifetime.validate(signal,{history:true});validate();const result=await requestSuperConfirmation(document.body,{destructiveId,getLanguage:()=>preferences.language,action,affected:description||action,translate:t,signal,confirmationOnly:true,validateConfirmation:validate});if(!result.confirmed)return false;validate();if(destructiveId==='desktop.history-prune')historyApproval=signal;return true;};
 // First-run and setup guide. Each action goes through the existing preference, driver, drive dialog and pairing code paths.
 const pairingModule=import('./features/browser-pairing/index.js');
 const onboardingSession=createOnboardingSession({storage:localStorage,services:{
  getSnapshot:()=>({language:preferences.language,theme:preferences.theme,look:lookOf(effectiveLocalSettings),driver:state?.driver||null,canInstallDriver:Boolean(api.installDriver)&&/Windows/i.test(navigator.userAgent),drive:{configured:Boolean(state?.storageDir),locked:state?state.locked:null,driveName:state?.driveName||''}}),
  setPreference:(key,value)=>key==='look'?setPlainMode(value==='plain'):setPreference(key,value),
  refreshStatus:()=>refresh(),
  serverRuntime:async()=>{const summary=await featureRequest('server-manager','capabilities',{});const local=summary?.targets?.find(row=>row.id==='local-process');return {available:local?.available===true,reason:local?.available===true?undefined:'Local server supervision is not available on this computer.'};},
  installDriver:()=>api.installDriver(),
  openDriveDialog:(mode,prefill)=>new Promise(resolve=>{
   const dialog=$('vault-dialog');
   dialog.addEventListener('close',()=>resolve(),{once:true});
   openVaultDialog(mode);
   if(prefill.driveName&&mode==='create')$('drive-name').value=prefill.driveName;
   if(prefill.storageDir)$('storage-input').value=prefill.storageDir;
   if(prefill.cacheDir&&mode==='create')$('cache-input').value=prefill.cacheDir;
   renderAvailability();
  }),
  confirmReplace:async()=>{const answer=await requestSuperConfirmation(document.body,{action:'Create a drive replaces the current drive',affected:t('The app will switch to the new drive. The current drive’s files are not deleted, but the app stops opening them until you unlock that folder again.'),translate:t,confirmationOnly:true});return answer.confirmed===true;},
  openHome:()=>foundation.shell.openHome()
 }});
 const openOnboarding=()=>{foundation.model.openTab({id:'onboarding',label:canonicalViewLabels.onboarding});foundation.shell.activate('onboarding');};
 // Accessibility tools, Take a tour and the discard history (features/shell/assistance.js).
 shellAssistance=mountShellAssistance({doc:document,storage:localStorage,getLanguage:()=>preferences.language,foundation,onboarding:onboardingSession,labels:()=>pageLabels,
  textSize:{get:()=>shellPreferences.textScale,set:value=>setShellPreference('textScale',value)},
  contrast:{get:()=>shellPreferences.highContrast,set:value=>setShellPreference('highContrast',value)},
  motion:{get:()=>effectiveLocalSettings.motion,set:value=>{localSettings.update({motion:value},'accessibility motion changed');document.documentElement.dataset.motion=value;}},
  confirm:(title,description,action)=>confirmAction(title,description,action),isLocked:()=>state?.locked!==false,
  reducedMotion:()=>startupState().reducedMotion||effectiveLocalSettings.attention?.lowStimulation===true,
  isBlocked:()=>busy||Boolean(document.querySelector('mfe-dialog[open],md-dialog[open],dialog[open]')),school:()=>effectiveLocalSettings.school.enabled===true});
 workspaceDisposers.push(()=>{shellAssistance?.destroy();shellAssistance=null;});
 openSetupGuide=()=>{onboardingSession.open();openOnboarding();};
 const mounts=[
  mountFeature('onboarding','Setup guide','設定指南',()=>import('./features/onboarding/index.js'),(module,root)=>{const view=module.mountOnboarding(root,{session:onboardingSession,translate:source=>t(source),chooseFolder:kind=>api.chooseFolder(kind),getDefaults:()=>({cacheDir:state?.cacheDir||state?.defaults?.cacheDir||'',driveName:normalizeDriveName(state?.driveName)||normalizeDriveName(state?.defaults?.driveName)||''}),mountPairing:slot=>{let shown=null,gone=false;pairingModule.then(pairing=>{if(gone)return;shown=pairing.mountBrowserPairing(slot,{translate:source=>t(source),subscribeLanguage,request:async action=>{const value=await featureRequest('browser-pairing',action,{});if(action==='issue'&&value?.code)onboardingSession.notePairingCodeShown();return value;}});}).catch(()=>{});return {destroy(){gone=true;shown?.destroy();shown=null;}};}});return {render:view.render,setLanguage:()=>view.render(),destroy:()=>view.destroy()};}),
  mountFeature('workflow','Documents and downloads','文件與下載',()=>import('../shared/surface/workflow-tools.js'),(module,root)=>module.mount(root,{translate:t,services:{storage:localStorage,getLanguage:()=>preferences.language,request:(action,payload)=>featureRequest('workflow',action,payload),subscribe:callback=>api.onFeatureEvent?.('workflow',callback)}})),
  mountFeature('converter','Converter','轉換工具',()=>import('./features/converter/index.js'),(module,root)=>module.mountConverter(root,{translate:t,getLanguage:()=>preferences.language,services:{getLanguage:()=>preferences.language,converter:Object.fromEntries(['catalog','inspect','enqueue','list','control'].map(action=>[action,payload=>featureRequest('converter',action,payload)])),pickSources:()=>featureRequest('converter','pickSources'),pickDestination:payload=>featureRequest('converter','pickDestination',payload),pickDestinationDirectory:()=>featureRequest('converter','pickDestinationDirectory'),confirmOverwrite:()=>superConfirm('desktop.replace-converter-output')}})),
  mountFeature('ollama','Local models','本機模型',()=>import('./features/ollama/index.js'),(module,root)=>module.mountOllama(root,{translate:t,getLanguage:()=>preferences.language,confirm:confirmFeature,services:{getLanguage:()=>preferences.language,ollama:{onInstallResult:result=>{const taker=getInstallTakeover();if(result.outcome==='installed-stopped')taker.success({what:'Ollama runtime'+(result.version?' '+result.version:''),where:t('Local Ollama runtime'),durationMs:result.durationMs});else if(result.outcome==='failed')taker.failure({what:'Ollama runtime'+(result.version?' '+result.version:''),command:'Install managed Ollama runtime',reason:String(result.reason||''),output:result.reason?[String(result.reason)]:[],durationMs:result.durationMs});},configureRuntime:payload=>featureRequest('ollama','configureRuntime',payload),request:(action,payload)=>featureRequest('ollama',action,payload),subscribe:callback=>api.onFeatureEvent?.('ollama',callback)}}})),
  mountFeature('quicktype','Type generator','型別產生器',()=>import('./features/quicktype/index.js'),(module,root)=>module.mountQuicktype(root,{request:(action,payload)=>featureRequest('quicktype',action,payload),onExport:exportText,getLanguage:()=>preferences.language,subscribeLanguage})),
  mountFeature('virtual-disks','Virtual disks','虛擬磁碟',()=>import('./features/virtual-disks/index.js'),(module,root)=>module.mountVirtualDisks(root,{request:(action,payload)=>featureRequest('virtual-disks',action,payload),remoteRequest:(action,payload)=>featureRequest('remote-pack',action,payload),subscribeRemote:callback=>api?.onFeatureEvent?.('remote-pack',callback),confirmDestructive:(id,affected)=>superConfirm(id,affected),getLanguage:()=>preferences.language,subscribeLanguage,pathForFile:file=>window.drive?.pathForFile?.(file)||''})),
  mountFeature('extensions','Extensions','擴充功能',()=>import('./features/extensions/index.js'),(module,root)=>module.mountExtensions(root,{request:(action,payload)=>featureRequest('extensions',action,payload),subscribe:callback=>api?.onFeatureEvent?.('extensions',callback),confirmDestructive:(id,affected)=>superConfirm(id,affected),getLanguage:()=>preferences.language,subscribeLanguage})),
  mountFeature('vm-manager','Virtual machines','虛擬機器',()=>import('./features/vm-manager/index.js'),(module,root)=>module.mountVmManager(root,{request:(action,payload)=>featureRequest('vm-manager',action,payload),subscribe:callback=>api?.onFeatureEvent?.('vm-manager',callback),confirmDestructive:(id,affected)=>superConfirm(id,affected),getLanguage:()=>preferences.language,subscribeLanguage})),
  mountFeature('installer-builder','Installer builder','安裝程式建置器',()=>import('./features/installer-builder/index.js'),(module,root)=>module.mountInstallerBuilder(root,{request:(action,payload)=>featureRequest('installer-builder',action,payload),subscribe:callback=>api?.onFeatureEvent?.('installer-builder',callback),confirmDestructive:(id,affected)=>superConfirm(id,affected),getLanguage:()=>preferences.language,subscribeLanguage})),
  mountFeature('api-machine','API machine','API 機',()=>import('./features/api-machine/index.js'),(module,root)=>module.mountApiMachine(root,{request:(action,payload)=>featureRequest('api-machine',action,payload),subscribe:callback=>api?.onFeatureEvent?.('api-machine',callback),confirmDestructive:(id,affected)=>superConfirm(id,affected),getLanguage:()=>preferences.language,subscribeLanguage})),
  mountFeature('site-builder','Website builder','網站建置器',()=>import('./features/site-builder/index.js'),(module,root)=>module.mountSiteBuilder(root,{request:(action,payload)=>featureRequest('site-builder',action,payload),subscribe:callback=>api?.onFeatureEvent?.('site-builder',callback),confirmDestructive:(id,affected)=>superConfirm(id,affected),getLanguage:()=>preferences.language,subscribeLanguage})),
  mountFeature('access','Local access','本機存取',()=>import('./features/access/index.js'),async(module,root)=>{const access=module.mountAccess(root,{credentialStore,accessHost:accessBridge.accessHost,onDisplayNameRestore:accessBridge.restoreDisplayName,getLanguage:()=>preferences.language,translate:(source,options)=>t(source,options),schoolMode:()=>effectiveLocalSettings.school.enabled,onAuthenticatedChange:()=>{if(!featureMounts.get('access')?.authenticated){confirmationLifetime.cancel();settingsPrivateHistory.lock();}queueMicrotask(()=>{applyPreferences();void refreshProfileExists();});},notify:featureNotify,dataPath:await featureRequest('access','dataFolder'),openDataFolder:()=>featureRequest('access','openDataFolder')});const keys=await featureRequest('access','credentialList',{prefix:'element-lock:'});await access.load((Array.isArray(keys)?keys:keys.keys||[]).map(key=>key.replace(/^element-lock:/,'')));access.bind(document.body);void refreshProfileExists();return access;}),
  mountFeature('personalization','Personalization','個人化',()=>import('./features/personalization/index.js'),async(module,root)=>{await displayNameReady;return module.mountPersonalization(root,{recordDisplayName:accessBridge.recordDisplayName,momentsPreference,motionController,takeoverPreference,openMotionEditor:()=>{foundation.model.openTab({id:'personalization',label:'Personalization'});foundation.shell.activate('personalization');featureMounts.get('personalization')?.open?.('appearance');},store:localSettings,storage:localStorage,surfaceRoot:document.documentElement,isScreenReaderActive:()=>screenReaderActive!==false,onNarrationError:()=>narrationEvents.unavailable(),onLogoChange:value=>foundation.setLogo(value),isAllowed:target=>featureMounts.get('access')?.isAllowed?.(target)===true,onError:error=>featureNotify({title:t('Feature unavailable'),message:error?.message||String(error),level:'warning'}),attachSearch:attachEnhancedSearch,notify:featureNotify,onLock:target=>{const access=featureMounts.get('access');if(!access){featureNotify({title:t('Feature unavailable'),message:t('Local access is still loading. Open Settings, then Local access, and retry the lock action.'),level:'warning'});return;}foundation.model.openTab({id:'access',label:'Local access'});foundation.shell.activate('access');access.openLockWizard(ensureLockId(target),target);},historyCredentialStore,historyManager:settingsPrivateHistory,guidanceHelpBase:'../../docs/features/interface/settings-guidance.md',openGuidanceHelp:async descriptor=>{const catalog=await featureRequest('documentation','catalog');const row=resolveGuidanceArticle(catalog,descriptor,{language:preferences.language,restricted:effectiveLocalSettings.school.enabled});const reader=featureMounts.get('documentation');if(!row||!reader)throw Error('Guidance documentation is unavailable.');foundation.model.openTab({id:'documentation',label:'Documentation'});foundation.shell.activate('documentation');if(!reader.open(row.id,descriptor.concept))throw Error('Guidance documentation is unavailable.');},registerCommands:value=>foundation.registerCommands(value),confirmDestructive:confirmSettingsDestructive,resetSettings:async()=>{const signal=confirmationLifetime.signal,validate=()=>confirmationLifetime.validate(signal);validate();const result=await requestSuperConfirmation(document.body,{destructiveId:'desktop.reset-settings',getLanguage:()=>preferences.language,action:t('Reset website or application preferences'),affected:t('All local appearance, language, attention and schedule preferences'),translate:t,signal,confirmationOnly:true,validateConfirmation:validate});if(result.confirmed){accessBridge.resetPreferences({defaults:LOCAL_DEFAULTS,validate});}},normalizeImage:payload=>featureRequest('personalization','normalizeImage',payload),bundledFontBaseURL:new URL('./fonts/',import.meta.url).href,listFonts:()=>featureRequest('personalization','listFonts'),fontMetadata:payload=>featureRequest('personalization','fontMetadata',payload),cancelFontMetadata:payload=>featureRequest('personalization','cancelFontMetadata',payload),subscribeFontMetadata:callback=>api.onFeatureEvent?.('personalization',callback),verifySharedCredential:settingsIntegrity.verifySharedCredential,setSharedCredential:settingsIntegrity.setSharedCredential,fetchScheduleSource:(source,options)=>featureRequest('personalization','fetchScheduleSource',{source,id:options.id}),setScheduleCredential:(rule,token)=>featureRequest('personalization','setScheduleCredential',{id:rule.id,source:rule.source,token}),clearScheduleCredential:rule=>featureRequest('personalization','clearScheduleCredential',{id:rule.id,source:rule.source}),vocabulary:{isAuthenticated:()=>false,replace:value=>value},sharedSettings:{read:async()=>settingsIntegrity.fromHost(await featureRequest('personalization','sharedRead')),write:settingsIntegrity.writeSchool,subscribe:callback=>api.onFeatureEvent?.('personalization',event=>{if(event.type==='sharedSettings')callback(settingsIntegrity.fromHost(event.value));})},onChange:value=>{const scope=preferenceChangeScope(effectiveLocalSettings,value);effectiveLocalSettings=value;const startup=startupState();if(startup.quiet||startup.school?.enabled)startupPresentation.dismiss();let changed=false;for(const key of ['language','theme','emoji','funnyEnglish','funnyCantonese'])if(value[key]!==undefined&&preferences[key]!==value[key]){preferences[key]=value[key];changed=true;}if(changed)savePreferences();if(scope==='full')applyPreferences();else if(scope==='appearance')applyThemeOnly();applyLookOnly();}});}),
  mountFeature('documentation','Documentation','說明文件',()=>import('./features/documentation/index.js'),async(module,root)=>module.mountDocumentation(root,{translate:t,catalog:await featureRequest('documentation','catalog'),onExport:exportText})),
  mountFeature('faq','Frequently asked questions','常見問題',()=>import('./features/faq/index.js'),(module,root)=>{const view=module.mountFaq(root,{language:()=>preferences.language,openPage:openFaqPage,openArticle:openFaqArticle,notify:featureNotify});workspaceDisposers.push(subscribeLanguage(()=>view.render()));return view;}),
  mountFeature('changelog','Changelog','更新記錄',()=>import('./features/documentation/changelog.js'),async(module,root)=>module.mountChangelog(root,{translate:t,language:preferences.language,entries:await featureRequest('documentation','changelog'),onExport:exportText})),
 mountFeature('server-manager','Server preparation','伺服器準備',()=>import('./features/server-manager/index.js'),(module,root)=>module.mountServerPreparation(root,{request:(action,payload)=>featureRequest('server-manager',action,payload),subscribe:callback=>api.onFeatureEvent('server-manager',callback),subscribeLanguage,getLanguage:()=>preferences.language,confirmDestructive:(id,affected)=>superConfirm(id,affected),registerCommands:value=>foundation.registerCommands(value),guidanceHelpBase:'../../docs/features/server-manager/preparation.md',openGuidanceHelp:async descriptor=>{const catalog=await featureRequest('documentation','catalog');const row=resolveGuidanceArticle(catalog,descriptor,{language:preferences.language,restricted:effectiveLocalSettings.school.enabled});const reader=featureMounts.get('documentation');if(!row||!reader)throw Error('Guidance documentation is unavailable.');foundation.model.openTab({id:'documentation',label:'Documentation'});foundation.shell.activate('documentation');if(!reader.open(row.id,descriptor.concept))throw Error('Guidance documentation is unavailable.');}})),
  mountFeature('storage','Docker Hub storage','Docker Hub 儲存',()=>import('./features/storage-maintenance/index.js'),(module,root)=>module.mountStorageMaintenance(root,{translate:t,language:preferences.language,getVaultState:()=>state,onRestore:()=>openHubDrive('open'),onSettings:()=>{foundation.model.openTab({id:'settings',label:canonicalViewLabels.settings||'Settings'});foundation.shell.activate('settings');document.querySelector('.settings-category[data-category="backup"]')?.click();},onOpenDrive:id=>{if(id&&id!==state?.sessionId){const picker=$('vault-session');picker.value=id;picker.dispatchEvent(new Event('change'));}foundation.model.openTab({id:'drive',label:canonicalViewLabels.drive||'My drive'});foundation.shell.activate('drive');},services:{selectSession:async id=>{await changeVaultSession('switch',id);if(state.sessionId!==id)throw new Error('The operation owner could not be selected.');return state;},storageDiagnostics:()=>api.storageDiagnostics(),startPacking:async payload=>{if(!await superConfirm('desktop.pack-storage'))return;return api.startPacking(payload);},previewUnfinishedCopies:()=>api.previewUnfinishedCopies(),
  previewDuplicateCache:()=>api.previewDuplicateCache(),
  confirmDuplicateCache:(affected,anchor)=>superConfirm('desktop.clear-duplicate-cache',affected,anchor),
  clearDuplicateCache:token=>api.clearDuplicateCache(token),
  repairInheritedHistory:()=>api.repairInheritedHistory(),setFileHistory:enabled=>api.setFileHistory(enabled),clearUnfinishedCopies:async({token,affected})=>{if(!await superConfirm('desktop.clear-unfinished-copies',affected))return null;return api.clearUnfinishedCopies(token);},operations:()=>api.operations(),cancelOperation:id=>api.cancelOperation(id),...Object.fromEntries(['prepareVaultImage','buildVaultImage','uploadVaultImage','discardVaultImage','cancelVaultImage','vaultImageStatus','registryStorageStatus','exportRegistryStorage','configureRegistryStorage','syncRegistryStorage','pauseRegistryStorage','resumeRegistryStorage','listRegistrySnapshots','restoreRegistrySnapshot','cancelRegistryStorage','listRegistryConflicts','resolveRegistryConflict','registryLoginStatus','recheckRegistryLogin','startRegistryLogin','cancelRegistryLogin','openRegistryLoginPage','backupAllPlan','backupAllStart','backupAllStatus','backupAllCancel','autoBackupStatus','autoBackupUpdate','autoBackupSetDrive','autoBackupNow','autoBackupPause','autoBackupResume','autoBackupCancel','autoBackupPrune','autoBackupMove','autoBackupListOwn','autoBackupRemove'].filter(name=>typeof api[name]==='function').map(name=>[name,(...args)=>api[name](...args)])),...(typeof api.autoBackupNow==='function'?{autoBackupNow:(...args)=>moments.backup(()=>api.autoBackupNow(...args))}:{})}})),
  mountFeature('split-storage','Split storage','分散存放',()=>import('./features/split-storage/index.js'),(module,root)=>module.mountSplitStorage(root,{translate:t,language:preferences.language,getVaultState:()=>state,services:{splitFinished:()=>moments.splitDone(),splitObserved:status=>protectWatcher.observe(status),splitDamage:(report,context)=>protectGate.observe(damageFailures(report,context),'verify'),confirmDestructive:(id,affected)=>superConfirm(id,affected),openExistingDrive:()=>openVaultDialog('unlock'),...Object.fromEntries(['githubSignInStatus','githubSignInStart','githubSignInCancel','githubSignInOpen','githubRepositoryPersonal','githubRepositoryOrganizations','githubRepositoryOwner','githubRepositoryCreate','splitStorageStatus','chooseSplitFolder','saveSplitStorage','previewSplitStorage','applySplitStorage','cancelSplitStorage','disableSplitStorage','verifySplitStorage','updateMirrors','verifyMirror'].filter(name=>typeof api[name]==='function').map(name=>[name,(...args)=>api[name](...args)]))}})),
  // Shared files and File hosting are docked pages, as their boards draw them; sharing, receiving, setting up and
  // making a link still open their dialogs over the page that asked.
  ...(api?.shareList?[mountFeature('shared','Shared files','已分享檔案',()=>import('./features/share/index.js'),(module,root)=>{const page=module.mountSharePage(root,{api,translate:t,language:preferences.language,getVaultState:()=>state,clipboard:()=>navigator.clipboard,confirm:text=>confirmAction(t('Revoke'),text,t('Revoke'))});workspaceDisposers.push(subscribeLanguage(()=>page.setLanguage(preferences.language)));return page;})]:[]),
  ...(api?.hostingInstances?[mountFeature('file-hosting','File hosting','檔案寄存',()=>import('./features/file-hosting/index.js'),(module,root)=>{const page=module.mountFileHostingPage(root,{api,translate:t,language:preferences.language,clipboard:()=>navigator.clipboard,confirm:text=>confirmAction(t('File hosting'),text,t('Continue'))});workspaceDisposers.push(subscribeLanguage(()=>page.setLanguage(preferences.language)));return page;})]:[]),
  mountFeature('browser-pairing','Pair a browser','配對瀏覽器',()=>import('./features/browser-pairing/index.js'),(module,root)=>module.mountBrowserPairing(root,{translate:t,subscribeLanguage,request:action=>featureRequest('browser-pairing',action,{})})),
  mountFeature('base64-tools','Base64 toolkit','Base64 工具',()=>import('./features/base64-tools/index.js'),(module,root)=>{const view=module.mountBase64Tools(root,{api,getLanguage:()=>preferences.language,notify:featureNotify});const stop=subscribeLanguage(()=>view.refreshLanguage());workspaceDisposers.push(stop);return view;}),
  mountFeature('live-charts','Live charts','即時圖表',()=>import('./features/live-charts/index.js'),(module,root)=>{const view=module.mountLiveCharts(root,{getLanguage:()=>preferences.language});workspaceDisposers.push(subscribeLanguage(()=>view.refreshLanguage()));return view;}),
  mountFeature('screen-recording','Screen recording','螢幕錄影',()=>import('./features/screen-recording/index.js'),(module,root)=>{const view=module.mountScreenRecording(root,{api,getLanguage:()=>preferences.language,notify:featureNotify});workspaceDisposers.push(subscribeLanguage(()=>view.refreshLanguage()));return view;}),
  mountFeature('drawing','Sketch board','繪圖板',()=>import('./features/drawing/index.js'),(module,root)=>{const view=module.mountDrawing(root,{api,getLanguage:()=>preferences.language,getDriveLetter:()=>state&&!state.locked&&state.mounted?state.driveLetter||null:null,notify:featureNotify});workspaceDisposers.push(subscribeLanguage(()=>view.refreshLanguage()));return view;}),
  ...(api?[mountFeature('problem-log','Private problem log','私人問題記錄',()=>import('./features/problem-log/index.js'),(module,root)=>module.mountProblemLog(root,{request:(action,payload)=>featureRequest('problem-log',action,payload),subscribe:callback=>api?.onFeatureEvent?.('problem-log',callback),language:()=>preferences.language}))]:[]),
  mountFeature('confusion','🐤','🐤',()=>import('./features/confusion/index.js'),(module,root)=>module.mountConfusion(root,{getOperations:()=>[...(state?.operations||[]),...(actionQueue?.list()||[]).filter(item=>item.state!=='running').map(item=>({id:item.id,label:`${t(item.label)} · ${item.state==='paused'?queueText('paused',{job:t(item.blocker||'Working…')}):queueText('runsAfter',{job:t(item.blocker||'Working…'),place:item.place})}`,state:'queued'}))],onCancel:id=>api?.cancelOperation?.(id)?.catch?.(showError),onOpenHistory:()=>{foundation.model.openTab({id:'history',label:'History'});foundation.shell.activate('history');},language:()=>preferences.language,subscribe:render=>subscribeLanguage(render)})),
  mountFeature('status','Status','狀態',()=>import('./features/status/index.js'),(module,root)=>module.mountStatus(root,{translate:t,getStatus:()=>featureRequest('status','status')})),
  mountFeature('dimsum','Dim sum','點心',()=>import('./features/dimsum/index.js'),(module,root)=>module.mountDimsum(root,{translate:t,getLanguage:()=>preferences.language,storage:localStorage,request:(action,payload)=>featureRequest('dimsum',action,payload)})),
  mountFeature('tools','Local tools','本機工具',()=>import('./features/local-tools/index.js'),(module,root)=>{const view=module.mountLocalTools(root,{isRegistered:id=>featureRoots.has(id),open:id=>{foundation.model.openTab({id,label:canonicalViewLabels[id]||id});foundation.shell.activate(id);},openInTab:id=>{foundation.model.openTab({id,label:canonicalViewLabels[id]||id});foundation.model.addToStrip([id]);foundation.shell.activate(id);foundation.shell.renderTabs();},getLanguage:()=>preferences.language,subscribeLanguage});return view;})
 ];
 Promise.allSettled(mounts).then(()=>{foundation.shell.activate(view);refreshPaletteInventory();rendererTiming.finish(rendererTiming.begin('startup-settled'),'settled');startupReady=true;attemptStartup();});
 decorateToolPages();
 foundation.registerCommands([...TOOLBOX_DESTINATIONS.map(d=>({id:`tool:${d.id}`,label:d.label,description:d.description,group:d.group,keywords:[...d.keywords],run:()=>{foundation.model.openTab({id:d.id,label:d.label.en});foundation.shell.activate(d.id);}})),{id:'onboarding:open',label:{en:'Open the setup guide',yue:'開啟設定指南'},run:()=>openSetupGuide()},{id:'split-storage:mirrors',label:{en:'Mirrors',yue:'鏡像備份'},description:{en:'Keep complete mirror copies of the encrypted storage folder.',yue:'保留加密儲存資料夾嘅完整鏡像副本。'},group:{en:'Storage',yue:'儲存'},keywords:['mirror','backup','copy','鏡像','備份'],run:()=>{foundation.model.openTab({id:'split-storage',label:canonicalViewLabels['split-storage']});foundation.shell.activate('split-storage');}},{id:'vault:force-lock',label:{en:'Force lock',yue:'強制鎖定'},run:async()=>{if(await superConfirm('desktop.force-lock'))return run('Locking drive…',()=>api.forceLock(forceLockOptions()));}},{id:'application:quit',label:{en:'Quit application',yue:'結束程式'},shortcut:'Control+q',run:()=>quitApplication()}]);
 // First launch opens the setup guide once every feature has mounted. Skipping or finishing it keeps it from opening again.
 Promise.allSettled(mounts).then(()=>{if(onboardingSession.shouldAutoOpen&&!effectiveLocalSettings.school.enabled&&!startupInteracted){onboardingSession.open();openOnboarding();}shellAssistance?.refreshCommands();shellAssistance?.offer();});
 const paletteShortcut=event=>{if((event.ctrlKey||event.metaKey)&&event.shiftKey&&event.key.toLowerCase()==='f')refreshPaletteInventory();};document.addEventListener('keydown',paletteShortcut,true);workspaceDisposers.push(()=>document.removeEventListener('keydown',paletteShortcut,true));
 onPageDiscard(window,()=>{timingLifetime.abort();rendererTiming.dispose();narrationEvents.destroy();startupPresentation.destroy();privateWordingView.destroy();settingsIntegrity.destroy();fileDetails?.destroy();foundation?.destroy();for(const module of featureMounts.values())module.destroy?.();for(const dispose of workspaceDisposers)dispose();});
}
