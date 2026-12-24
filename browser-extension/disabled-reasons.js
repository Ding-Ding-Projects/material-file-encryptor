// Why a popup or workspace control is greyed out. The card itself is the desktop's explainer (vendor/features.js);
// this module registers the extension's reasons. Each reason is read from what the page shows at that moment: the
// pairing and busy state the pages publish on the root element, the state of the controls the reason depends on, and
// the text of the related status lines. A reason only appears while it is true, and each of its steps ticks off as
// soon as the page shows it done. Nothing here presses a control by itself: an action runs only when it is chosen.
import {createReasonRegistry,installDisabledExplainer,isGreyedOut,EXPLAINER_COPY} from './vendor/features.js';
import {pick,fromTable,currentLanguage} from './feature-text.js';

const W={
 pairedAlready:['This browser is already paired.','呢個瀏覽器已經配對咗。'],
 disconnectFirst:['Disconnect first if you want to pair again.','想重新配對就先中斷連線。'],
 notPaired:['This browser is not paired with the desktop.','呢個瀏覽器未同桌面配對。'],
 openDesktop:['Open and unlock the installed desktop application.','開啟並解鎖已安裝嘅桌面應用程式。'],
 pairStep:['Pair this browser and approve the request in the desktop.','配對瀏覽器，然後喺桌面批准要求。'],
 pairButton:['Pair browser','配對瀏覽器'],
 busy:['A connection request is still running.','仲有一個連線要求進行緊。'],
 waitBusy:['Wait for it to finish.','等佢完成。'],
 scanning:['A pairing code scan is already running.','已經掃描緊配對碼。'],
 pending:['A request is already waiting for an answer in the desktop.','已經有一個要求等緊桌面回覆。'],
 answerDesktop:['Answer or cancel it in the desktop.','喺桌面回覆或者取消佢。'],
 editor:['The paired desktop has not offered an external editor it can open.','已配對嘅桌面未提供可以開啟嘅外部編輯器。'],
 editorStep:['Set up a supported editor in the desktop, then refresh the connection.','喺桌面設定支援嘅編輯器，再重新整理連線。'],
 locksUnknown:['The lock state has not been read yet.','未讀取鎖定狀態。'],
 readLocks:['Choose Read locks.','揀讀取鎖定。'],readLocksButton:['Read locks','讀取鎖定'],
 locksRunning:['A lock read or change is still running.','讀取或者更改鎖定進行緊。'],
 alreadyLocked:['This section is already locked.','呢個部分已經鎖定。'],
 notLocked:['This section is not locked.','呢個部分未鎖定。'],
 statusUnlockable:['The Status section cannot be locked, so the lock controls always stay reachable from it.','狀態部分唔可以鎖定，咁樣鎖定控制項一定可以喺度用。'],
 levelUnknown:['The unlock level has not been read yet.','未讀取解鎖等級。'],readLevel:['Choose Read level.','揀讀取等級。'],readLevelButton:['Read level','讀取等級'],
 levelRunning:['A level read or step request is still running.','讀取等級或者要求下一步進行緊。'],
 levelWait:['The next step is not available yet: the level is already at its first step or a cooldown is running.','下一步暫時未用得：等級已經喺第一步，或者冷卻時間未過。'],
 schoolUnknown:['School mode has not been read yet.','未讀取學校模式。'],readSchool:['Choose Read school mode.','揀讀取學校模式。'],readSchoolButton:['Read school mode','讀取學校模式'],
 schoolRunning:['School mode is being read or changed.','讀取緊或者更改緊學校模式。'],
 desktopLoading:['The desktop status is being read.','讀緊桌面狀態。'],
 releasesLoading:['Releases are being checked.','檢查緊發行版本。'],
 comingLoading:['The build record is being read.','讀緊建置記錄。'],
 accentDraft:['Enter a new accent colour as # followed by six hexadecimal digits.','輸入新嘅強調色，# 加六個十六進制數字。'],
 accentContrast:['The colour must pass the contrast check shown under the field.','顏色要通過欄位下面嘅對比檢查。'],
 accentSame:['That colour is already the accent.','呢個顏色已經係強調色。'],
 accentNone:['No accent colour is set, so there is nothing to reset.','未設定強調色，冇嘢可以重設。'],
 attentionOff:['Every attention mode is already off.','所有專注模式已經關閉。'],
 logoNone:['No logo is set, so there is nothing to remove.','未設定標誌，冇嘢可以移除。'],
 noServer:['No local model server is connected.','未連接本機模型伺服器。'],connectModels:['Choose Connect in Models.','喺模型揀連線。'],connectButton:['Connect','連線'],
 noModel:['No model is installed.','未安裝任何模型。'],pullModel:['Enter a model tag and choose Pull.','輸入模型標籤再揀下載。'],
 streaming:['A reply is still being written.','仲寫緊回覆。'],stopReply:['Wait for it, or choose Stop.','等佢完成，或者揀停止。'],
 notStreaming:['No reply is being written.','冇回覆寫緊。'],
 chatEmpty:['The conversation is empty.','對話係空嘅。'],
 pulling:['A model download is running.','下載緊模型。'],waitPull:['Wait for it, or choose Cancel download.','等佢完成，或者揀取消下載。'],
 notPulling:['No model download is running.','冇下載緊模型。'],
 noSpeech:['This browser offers no speech voices.','呢個瀏覽器冇提供語音。'],
 firstStep:['This is already the first step.','呢度已經係第一步。'],
 noNotes:['No note is selected.','未揀任何筆記。'],tickNote:['Tick one or more notes in the list.','喺清單剔選一個或者多個筆記。'],
 recording:['A recording is running.','錄緊影。'],stopRecording:['Choose Stop recording.','揀停止錄影。'],
 recordingWaiting:['A finished recording is waiting.','有一段錄好嘅影片等緊處理。'],saveOrDiscard:['Save or discard it first.','先儲存或者捨棄佢。'],
 notRecording:['No recording is running.','冇錄緊影。'],
 noRecording:['There is no finished recording yet.','未有錄好嘅影片。'],recordFirst:['Record your screen, then choose Stop recording.','錄低螢幕，再揀停止錄影。'],
 reviewRecording:['Saving needs your confirmation that you reviewed the recording.','儲存之前要確認你已經睇過段錄影。'],tickReviewed:['Tick that you reviewed the recording.','剔選已檢閱錄影。'],
 dimsumLoading:['The catalogue is loading.','載入緊目錄。'],
 dimsumFirst:['The catalogue has not been loaded yet.','未載入目錄。'],loadCatalogue:['Choose Load catalogue.','揀載入目錄。'],
 nothingExport:['There is nothing to export.','冇嘢可以匯出。'],
 noHistory:['There are no recent setting changes to clear.','冇最近嘅設定變更可以清除。'],
 noWording:['No personal wording is stored.','冇儲存個人用字。'],
 attachments:['A ticket can hold at most three attachments.','每張支援單最多三個附件。'],removeAttachment:['Remove an attachment first.','先移除一個附件。'],
 confirmSteps:['This change needs both confirmations and the full slider.','呢個變更要兩個確認同埋拉盡滑桿。'],
 confirmFirst:['Turn on the first confirmation switch.','開啟第一個確認開關。'],confirmSecond:['Turn on the second confirmation switch.','開啟第二個確認開關。'],confirmSlide:['Move the slider fully right.','將滑桿拉到最右。'],
 soundOff:['Sound effects are off.','音效已關閉。'],soundOn:['Turn on Play short sounds for actions.','開啟為操作播放短音效。'],
 quietOff:['Quiet hours are off.','靜音時段已關閉。'],quietOn:['Turn on Quiet hours.','開啟靜音時段。'],
 sameValue:['This setting already has that value.','呢個設定已經係呢個值。'],
 modelBusy:['Models cannot be deleted while a model download is running.','下載緊模型嗰陣唔可以刪除模型。'],
 converter:['The converter needs the paired desktop and no other request running.','轉換器需要已配對嘅桌面，同埋冇其他要求進行緊。'],
 converterFormat:['Choose a compatible format. Existing output files are never replaced.','揀一個兼容嘅格式。現有輸出檔案永遠唔會被取代。'],
 servers:['Servers are read from the paired desktop first.','伺服器要先由已配對嘅桌面讀取。'],
 serversManager:['The desktop server manager or its catalogue is not available yet.','桌面伺服器管理員或者佢嘅目錄暫時未可用。'],
 publishing:['A publication request is waiting for the desktop.','有一個發佈要求等緊桌面。'],
 publishingReview:['Sending needs a built note that you have reviewed.','傳送之前要有已整理同已檢閱嘅筆記。'],publishingTick:['Tick that you reviewed the note.','剔選已檢閱筆記。'],
 operations:['The saved plan cannot be resumed as it is.','已儲存嘅計劃唔可以照樣繼續。'],
 enrolling:['Enrollment is already running.','登記進行緊。'],
 checkingPopup:['The popup is still checking the connection.','彈出視窗仍然檢查緊連線。'],
};

/** Builds the provider list for one page. Exported for the tests, which drive it with a stand-in document. */
export function extensionReasons(doc,{language=()=> 'en',page='options'}={}){
 const $=id=>doc.getElementById(id),root=doc.documentElement,say=pair=>pick(pair,language());
 const paired=()=>root.getAttribute('data-paired')==='true';
 const busy=()=>page==='popup'?$('pair-chip')?.getAttribute('data-state')==='checking':root.getAttribute('data-busy')==='true';
 const off=id=>{const el=$(id);return !el||isGreyedOut(el);};
 const on=id=>{const el=$(id);return Boolean(el&&(el.selected===true||el.checked===true));};
 const text=id=>String($(id)?.textContent||'');
 const click=id=>()=>{const el=$(id);if(el&&!isGreyedOut(el))el.click();};
 const step=(pair,done,action)=>({text:say(pair),done:Boolean(done),...(action?{action:{label:say(action[0]),run:action[1]}}:{})});
 const reason=(pair,steps=[])=>({text:say(pair),steps});
 const pairing=()=>paired()?[]:[reason(W.notPaired,[step(W.openDesktop,false),step(W.pairStep,paired(),page==='popup'||!off('pair')?[W.pairButton,click('pair')]:null)])];
 const waiting=()=>busy()?[reason(page==='popup'?W.checkingPopup:W.busy,[step(W.waitBusy,!busy())])]:[];
 const locksKnown=()=>!/Not read|未讀取/.test(text('lock-connection-state'));
 const locked=tab=>/^(Locked|已鎖定)/.test(text('lock-'+tab+'-state').trim());
 const providers=[];
 const add=(selector,provide)=>providers.push([selector,provide]);

 add('#pair,#pair-code,#pair-scan',el=>[...(paired()?[reason(W.pairedAlready,[step(W.disconnectFirst,!paired())])]:[]),...waiting(),...(el.id==='pair-scan'&&!paired()&&!busy()?[reason(W.scanning,[step(W.waitBusy,false)])]:[])]);
 add('#disconnect',()=>[...pairing(),...waiting()]);
 add('#refresh',()=>waiting());
 add('#authenticator-open',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.pending,[step(W.answerDesktop,false)])];});
 add('#editor-open',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.editor,[step(W.editorStep,false)])];});
 add('#locks-read',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.locksRunning,[step(W.waitBusy,false)])];});
 add('[id^=lock-][id$=-lock],[id^=lock-][id$=-unlock]',el=>{
  const match=/^lock-(.+)-(lock|unlock)$/.exec(el.id);if(!match)return [];const [,tab,kind]=match;
  const list=[...pairing(),...waiting()];if(list.length)return list;
  if(!locksKnown())return [reason(W.locksUnknown,[step(W.readLocks,locksKnown(),[W.readLocksButton,click('locks-read')])])];
  if(kind==='lock'&&tab==='status')return [reason(W.statusUnlockable)];
  if(kind==='lock'&&locked(tab))return [reason(W.alreadyLocked)];
  if(kind==='unlock'&&!locked(tab))return [reason(W.notLocked)];
  return [reason(W.locksRunning,[step(W.waitBusy,false)])];
 });
 add('#ladder-read',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.levelRunning,[step(W.waitBusy,false)])];});
 add('#ladder-step',()=>{const list=[...pairing(),...waiting()];if(list.length)return list;if(!text('ladder-state').trim())return [reason(W.levelUnknown,[step(W.readLevel,false,[W.readLevelButton,click('ladder-read')])])];const cooldown=$('ladder-cooldown');return [reason(W.levelWait,cooldown&&!cooldown.hidden&&cooldown.textContent?[{text:String(cooldown.textContent),done:false}]:[])];});
 add('#school-read',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.schoolRunning,[step(W.waitBusy,false)])];});
 add('#school-toggle',()=>{const list=[...pairing(),...waiting()];if(list.length)return list;return text('school-state').trim()?[reason(W.schoolRunning,[step(W.waitBusy,false)])]:[reason(W.schoolUnknown,[step(W.readSchool,false,[W.readSchoolButton,click('school-read')])])];});
 add('#desktop-refresh',()=>[reason(W.desktopLoading,[step(W.waitBusy,false)])]);
 add('#release-check',()=>[reason(W.releasesLoading,[step(W.waitBusy,false)])]);
 add('#coming-check,#popup-coming-check',()=>[reason(W.comingLoading,[step(W.waitBusy,false)])]);
 add('#accent-apply',()=>{const value=String($('accent-hex')?.value||'').trim().toLowerCase(),valid=/^#?[0-9a-f]{6}$/.test(value),contrast=!/fail|不合格|未通過/i.test(text('accent-contrast'));
  return valid&&contrast?[reason(W.accentSame)]:[reason(W.accentDraft,[step(W.accentDraft,valid),step(W.accentContrast,valid&&contrast)])];});
 add('#accent-reset',()=>[reason(W.accentNone)]);
 add('#attention-reset',()=>[reason(W.attentionOff)]);
 add('#logo-reset',()=>[reason(W.logoNone)]);
 // Models: whether a server is connected, a download runs or a reply streams is shown by the controls that only work then.
 const server=()=>!off('models-refresh'),pulling=()=>!off('models-pull-cancel'),streaming=()=>!off('chat-stop');
 const noServer=()=>server()?[]:[reason(W.noServer,[step(W.connectModels,server(),[W.connectButton,click('models-connect')])])];
 add('#chat-send',()=>[...noServer(),...(server()&&!($('chat-model')?.querySelectorAll?.('md-select-option')?.length)?[reason(W.noModel,[step(W.pullModel,false)])]:[]),...(streaming()?[reason(W.streaming,[step(W.stopReply,!streaming())])]:[])]);
 add('#chat-stop',()=>[reason(W.notStreaming)]);
 add('#chat-clear',()=>streaming()?[reason(W.streaming,[step(W.stopReply,!streaming())])]:[reason(W.chatEmpty)]);
 add('#chat-model',()=>[reason(W.streaming,[step(W.stopReply,!streaming())])]);
 add('#models-refresh',()=>noServer());
 add('#models-pull',()=>[...noServer(),...(pulling()?[reason(W.pulling,[step(W.waitPull,!pulling())])]:[])]);
 add('#models-pull-cancel',()=>[reason(W.notPulling)]);
 add('#models-connect',()=>[...(pulling()?[reason(W.pulling,[step(W.waitPull,!pulling())])]:[]),...(streaming()?[reason(W.streaming,[step(W.stopReply,!streaming())])]:[])]);
 add('#models-list md-text-button,#models-list md-outlined-button',()=>[reason(W.modelBusy,[step(W.waitPull,!pulling())])]);
 add('#narration-read,#narration-stop',()=>[reason(W.noSpeech)]);
 add('#note-back',()=>[reason(W.firstStep)]);
 add('#notes-export,#notes-delete',()=>[reason(W.noNotes,[step(W.tickNote,false)])]);
 const recordingActive=()=>!off('recording-stop'),recordingReady=()=>!off('recording-discard');
 add('#recording-start',()=>recordingActive()?[reason(W.recording,[step(W.stopRecording,!recordingActive())])]:[reason(W.recordingWaiting,[step(W.saveOrDiscard,!recordingReady())])]);
 add('#recording-stop',()=>[reason(W.notRecording)]);
 add('#recording-reviewed,#recording-discard',()=>[reason(W.noRecording,[step(W.recordFirst,recordingReady())])]);
 add('#recording-save',()=>recordingReady()?[reason(W.reviewRecording,[step(W.tickReviewed,on('recording-reviewed'))])]:[reason(W.noRecording,[step(W.recordFirst,recordingReady()),step(W.tickReviewed,on('recording-reviewed'))])]);
 add('#dimsum-load',()=>[reason(W.dimsumLoading,[step(W.waitBusy,false)])]);
 add('#dimsum-refresh',()=>[reason(W.dimsumFirst,[step(W.loadCatalogue,false,[['Load catalogue','載入目錄'],click('dimsum-load')])])]);
 add('#export-save',()=>[reason(W.nothingExport)]);
 add('#history-clear',()=>[reason(W.noHistory)]);
 add('#history-list md-text-button',()=>[reason(W.sameValue)]);
 add('#wording-clear',()=>[reason(W.noWording)]);
 add('#ticket-attach',()=>[reason(W.attachments,[step(W.removeAttachment,false)])]);
 // Confirmation dialogs, both the workspace's and the one the popup's Disconnect opens.
 add('#confirm-execute,#confirm-slider,md-dialog md-filled-button,md-dialog md-slider',el=>{
  const dialog=el.closest?.('md-dialog')||$('confirm-dialog'),switches=[...(dialog?.querySelectorAll?.('md-switch')||[])],slider=dialog?.querySelector?.('md-slider');
  const first=switches[0]?.selected===true,second=switches[1]?.selected===true,full=Number(slider?.value)>=100;
  return [reason(W.confirmSteps,[step(W.confirmFirst,first),step(W.confirmSecond,second),...(el.tagName==='MD-SLIDER'?[]:[step(W.confirmSlide,full)])])];
 });
 add('#sound-volume,#sound-quiet,#sound-test',()=>on('sound-enabled')?[]:[reason(W.soundOff,[step(W.soundOn,on('sound-enabled'),[['Turn on','開啟'],click('sound-enabled')])])]);
 add('#sound-quiet-start,#sound-quiet-end',()=>[...(on('sound-enabled')?[]:[reason(W.soundOff,[step(W.soundOn,on('sound-enabled'),[['Turn on','開啟'],click('sound-enabled')])])]),...(on('sound-quiet')?[]:[reason(W.quietOff,[step(W.quietOn,on('sound-quiet'))])])]);
 add('#browser-converter md-filled-button,#browser-converter md-outlined-button,#browser-converter md-text-button,#browser-converter md-filled-tonal-button',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.converter),reason(W.converterFormat)];});
 add('#panel-servers md-filled-button,#panel-servers md-outlined-button,#panel-servers md-text-button,#panel-servers md-filled-tonal-button,#panel-servers md-outlined-select',()=>{const list=[...pairing(),...waiting()];return list.length?list:[reason(W.servers),reason(W.serversManager)];});
 add('#publishing-root md-filled-button,#publishing-root md-outlined-button,#publishing-root md-text-button,#publishing-root md-checkbox,#publishing-root md-outlined-text-field,#publishing-root md-outlined-select',el=>{const reviewed=[...(doc.querySelectorAll?.('#publishing-root md-checkbox')||[])][0];if(reviewed&&isGreyedOut(reviewed))return [reason(W.publishing,[step(W.answerDesktop,false)])];return [reason(W.publishingReview,[step(W.publishingTick,reviewed?.checked===true)])];});
 add('#operations md-filled-button,#operations md-outlined-button,#operations md-text-button',el=>{const list=[...pairing()];if(list.length)return list;return /resume|繼續/i.test(String(el.textContent))?[reason(W.operations)]:[reason(W.enrolling,[step(W.waitBusy,false)])];});
 return providers;
}

/**
 * Installs the explainer on the popup or the workspace. Greyed-out custom controls are made reachable with Tab (and
 * lose that stop again once they turn on), so keyboard focus opens the card too. A touch held for half a second on a
 * greyed-out control opens it as well; a tap anywhere else closes it.
 */
export function installExtensionExplainer({doc=globalThis.document,storage,page='options',holdMs=500}={}){
 const language=()=>currentLanguage(storage);
 const registry=createReasonRegistry();
 for(const [selector,provide] of extensionReasons(doc,{language,page}))registry.add(selector,provide);
 const explainer=installDisabledExplainer({doc,registry,translate:text=>fromTable(EXPLAINER_COPY,language())(text)});
 explainer.card.classList.add('feature-glass');
 const CONTROL='md-filled-button,md-outlined-button,md-text-button,md-filled-tonal-button,md-icon-button,md-switch,md-checkbox,md-radio,md-outlined-select,md-outlined-text-field,md-slider,md-filter-chip';
 const reach=()=>{for(const el of doc.querySelectorAll(CONTROL)){const grey=isGreyedOut(el);if(grey&&!el.hasAttribute('tabindex')){el.setAttribute('tabindex','0');el.setAttribute('data-explainer-stop','');}else if(!grey&&el.hasAttribute('data-explainer-stop')){el.removeAttribute('tabindex');el.removeAttribute('data-explainer-stop');}}};
 reach();
 const win=doc.defaultView;
 try{new win.MutationObserver(reach).observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','aria-disabled']});}catch{}
 const at=(x,y)=>[...doc.querySelectorAll(CONTROL)].find(el=>{if(!isGreyedOut(el)||el.closest('[hidden]'))return false;const r=el.getBoundingClientRect();return r.width&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});
 let hold=0,start=null;
 doc.addEventListener('pointerdown',event=>{
  if(explainer.card.contains(event.target))return;
  if(event.pointerType!=='touch'){return;}
  const el=at(event.clientX,event.clientY);
  if(!el){explainer.close();return;}
  start={x:event.clientX,y:event.clientY};clearTimeout(hold);hold=win.setTimeout(()=>explainer.open(el),holdMs);
 },true);
 const cancel=event=>{if(!start)return;if(event.type==='pointermove'&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<10)return;clearTimeout(hold);start=null;};
 doc.addEventListener('pointerup',cancel,true);doc.addEventListener('pointercancel',cancel,true);doc.addEventListener('pointermove',cancel,true);
 return {...explainer,registry,reach};
}
