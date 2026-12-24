import {mountBrowserConverter} from './converter.js';
import {mountBrowserServers} from './servers.js';
import {styleExtensionMessage,installShadowReducedMotion} from './vendor/language.js';
import './vendor/material.js';
if(typeof installShadowReducedMotion==='function')installShadowReducedMotion(document);
import './vendor/search.js';
import {mountExtensionInfoIcons} from './vendor/guidance.js';
import {defaults,readPreferences,applyPreferences,tabTarget,acquireStorage} from './preferences.js';
import changelog from './vendor/changelog.js';
import provenance from './vendor/provenance.js';
import {EXPORT_FORMATS,exportChangelog,validateExport} from './exports.js';
import {readHistory,recordChanges,clearHistory} from './history.js';
import {ACCENT_PRESETS,accentPalette,applyAccent} from './accent.js';
import {checkLogoFile,readLogo,saveLogo,clearLogo,readAttention,saveAttention,attentionDefaults} from './local-records.js';
import {NOTE_LIMITS,checkNote,readNotes,addNote,deleteNotes,notesMarkdown,readDraft,saveDraft,clearDraft,linkParts,renderNoteText} from './notes.js';
import {SCHEDULE_VALUES,readSchedules,addSchedule,cancelSchedule,takeDue,timeZoneLabel} from './schedules.js';
import {readVocabulary,saveVocabulary,clearVocabulary,applyVocabulary} from './vocabulary.js';
import {installWordingDrop,createCelebration,createNotice} from './wording-drop.js';
import docsCatalog from './vendor/docs-catalog.js';
import {renderMarkdown} from './vendor/markdown.js';
import {readNarration,saveNarration,voicesFor,narrationScript,speak,stopSpeech} from './narration.js';
import {TICKET_CATEGORIES,TICKET_STATUSES,checkAttachment,saveTicket,readTickets,deleteTicket,diagnosticsText,ticketExport} from './tickets.js';
import {CATALOG_URL,RELEASES_URL,normaliseCatalog,photoMap,categories,searchDishes,readFavourites,toggleFavourite} from './dimsum.js';
import {RELEASES_API,parseReleaseCodeName,parsePhotoUrl,matchRelease,releasePageUrl,installerAsset} from './release-code-name.js';
import coverage from './vendor/coverage.js';
import {normalizePairingCode,validPairingCode,scanSupported,createPairingScanner} from './pairing-code.js';
import {DEFAULT_PORT,ORIGIN_PATTERN,LIMITS,parsePort,modelName,validatePayload,callLocal,formatSize,installedModels,runningNames,pullProgress,chatDelta} from './local-models.js';
import {parseRichText} from './rich-text.js';
import {extensionOperations} from './extension-operations.js';
import {extensionDestructive,destructiveDescription} from './destructive-confirm.js';
import {browserSoundService} from './sound-effects.js';
import {installSoundSettings} from './sound-settings.js';
import {mountActivityChart} from './activity-chart.js';
const $=id=>document.getElementById(id);
const copy={homeHeading:['Open a section','開啟一個部分'],connectionDesc:['Pair this browser with the desktop and check the link.','將瀏覽器配對到桌面，並檢查連線。'],personalizationDesc:['Language, theme, accent, name and attention settings.','語言、主題、強調色、名稱同專注設定。'],changelogDesc:['See what changed in each release.','睇每個版本改咗啲乜。'],notesDesc:['Keep private notes in this browser.','喺呢個瀏覽器入面記低私人筆記。'],docsDesc:['Read the offline documentation.','閱讀離線說明文件。'],supportDesc:['Save tickets and record your screen.','儲存支援單同錄製螢幕。'],dimsumDesc:['Browse the dim sum catalogue.','瀏覽點心目錄。'],modelsDesc:['Chat with a model running on this computer.','同本機運行嘅模型對話。'],statusDesc:['Version, desktop status, locks and feature coverage.','版本、桌面狀態、鎖定同功能覆蓋。'],protection:['Protection observations','保護狀態觀察'],protectionHelp:['Read-only observation. Refresh to read changes. Download pairing grants no browser profile permission; personal wording remains unavailable.','只讀觀察，請重新讀取變更。下載配對唔會授予瀏覽器身份權限，個人用詞仍未可用。'],playfulness:['Message playfulness','訊息趣味程度'],funnyEnglish:['English playfulness','英文趣味程度'],funnyCantonese:['Cantonese playfulness','廣東話趣味程度'],resetEnglish:['Reset English playfulness','重設英文趣味程度'],resetCantonese:['Reset Cantonese playfulness','重設廣東話趣味程度'],emoji:['Show emojis in dialogs and message boxes','喺對話框同訊息框顯示表情符號'],funnyHelp:['Defaults: both levels 5, emoji off. Message voice changes, facts and button labels stay unchanged.','預設兩種語言都係 5，表情符號關閉。只改訊息語氣，事實同按鈕標籤保持不變。'],preview:['Preview message','預覽訊息'],close:['Close','關閉'],heading:['Extension workspace','擴充功能工作區'],connection:['Connection','連線'],personalization:['Personalization','個人化'],status:['Status','狀態'],pair:['Pair browser','配對瀏覽器'],disconnect:['Disconnect','中斷連線'],refresh:['Refresh observations','重新讀取狀態'],theme:['Theme','主題'],system:['System','跟隨系統'],light:['Light','淺色'],dark:['Dark','深色'],reset:['Reset browser settings','重設瀏覽器設定'],instructions:['Open and unlock the desktop, pair explicitly, then use a public HTTPS link context menu. Confirm Start download in the desktop.','開啟並解鎖桌面程式，明確配對，再用公開 HTTPS 連結選單。喺桌面確認開始下載。'],privacy:['Settings stay in this extension origin without browser sync. Pairing is not profile authentication. Personal wording, shared mode, secrets and native settings remain unavailable until authenticated native mediation exists.','設定只留喺呢個擴充功能，唔會同步。配對唔等於身份驗證。個人用詞、共享模式、秘密同原生設定要有已驗證原生通道先可用。'],provenance:['The source commit and staging time come from the staged bundle. Staging does not prove signing, installation or runtime verification. Status Hub enrollment is reported below and stays unavailable until the desktop can enroll a status client.','來源提交同暫存時間由暫存組件提供。暫存唔證明簽署、安裝或執行驗證。Status Hub 登記狀態喺下面顯示，喺桌面可以登記狀態用戶端之前都會係未可用。'],changelog:['Changelog','更新記錄'],commands:['Commands','指令'],commandsOpen:['Commands (Ctrl+Shift+F)','指令 (Ctrl+Shift+F)'],settingDetails:['About these settings','設定說明'],exportPreview:['Preview export','預覽匯出'],exportSave:['Save file','儲存檔案'],confirmTitle:['Confirm reset','確認重設'],confirmHelp:['Turn on both confirmation switches, then move the slider fully right and choose Execute.','開啟兩個確認開關，再將滑桿拉到最右，然後揀「執行」。'],confirmFirst:['First confirmation key','第一個確認開關'],confirmSecond:['Second confirmation key','第二個確認開關'],emergencyExit:['Emergency exit','緊急離開'],execute:['Execute','執行'],identity:['Name and accent','名稱同強調色'],accentAlpha:['Accent opacity','強調色透明度'],accentApply:['Apply accent','套用強調色'],accentReset:['Use default accent','用預設強調色'],recentChanges:['Recent changes','最近改動'],historyClear:['Clear history','清除記錄'],docsLink:['Documentation website','說明文件網站'],logoHeading:['Logo','標誌'],logoChoose:['Choose logo','揀選標誌'],logoReset:['Remove logo','移除標誌'],attention:['Attention','專注'],attentionHelp:['Each mode is separate and off until you turn it on. They change how the workspace looks and prompts, nothing else.','每個模式都係獨立嘅，你開之前都係關閉。佢哋只會改變工作區嘅外觀同提示。'],attentionFocus:['Focus: dim everything except the open section','專注：除咗打開咗嘅部分，其他都調暗'],attentionReduced:['Low stimulation: no motion, quieter colour, fewer notifications','低刺激：冇動畫、顏色柔和啲、少啲通知'],attentionTime:['Time awareness: show how long this page has been open and since the last change','時間感：顯示呢頁開咗幾耐同埋上次改動之後過咗幾耐'],attentionOne:['One thing at a time: keep one next action you choose in view','一次一件事：將你揀嘅下一步一直擺喺眼前'],attentionMomentum:['Momentum: a gentle prompt when nothing has changed for a while','推進：一段時間冇改動就輕輕提一提'],attentionReset:['Turn off attention modes','關閉所有專注模式'],notes:['Notes','筆記'],notesHelp:['Notes stay in this browser only. Select several notes to delete or export them together.','筆記只會留喺呢個瀏覽器。揀多幾篇就可以一齊刪除或者匯出。'],noteNew:['New note','新筆記'],notesExport:['Export selected','匯出所選'],notesDelete:['Delete selected','刪除所選'],noteBodyHelp:['Start from an empty page. Write what you want to remember; nothing is filled in for you.','由一頁空白開始，寫低你想記住嘅嘢；唔會幫你預先填寫。'],noteReview:['Check the note before saving.','儲存之前檢查一次。'],noteCancel:['Cancel','取消'],noteBack:['Back','返回'],noteNext:['Next','下一步'],scheduleHeading:['Scheduled changes','預定改動'],scheduleAdd:['Schedule change','預定改動'],wordingHeading:['Personal wording','個人用詞'],wordingHelp:['Import a JSON file that swaps interface words for your own. It stays in this browser, changes interface text only, and Clear wording restores the original text.','匯入一個 JSON 檔案，將介面字眼換成你自己嘅用詞。檔案只留喺呢個瀏覽器，只改介面文字，「清除用詞」會恢復原本文字。'],wordingImport:['Import wording file','匯入用詞檔案'],wordingClear:['Clear wording','清除用詞'],docs:['Documentation','說明文件'],narrationHeading:['Narration','朗讀'],narrationRate:['Speaking rate','朗讀速度'],narrationRead:['Read this tab (Alt+R)','朗讀呢個分頁 (Alt+R)'],narrationStop:['Stop reading','停止朗讀'],support:['Support','支援'],ticketsHeading:['Support tickets','支援個案'],ticketsHelp:['Tickets stay in this browser. Export a ticket to share it yourself; nothing is sent automatically.','個案只會留喺呢個瀏覽器。要分享就自己匯出，唔會自動傳送任何嘢。'],ticketAttach:['Attach file','附加檔案'],ticketDiagnostics:['Include these diagnostics in the exported file','匯出檔案時包括以下診斷資料'],ticketSave:['Save ticket','儲存個案'],ticketClear:['New ticket','新個案'],recordingHeading:['Screen recording','螢幕錄影'],recordingHelp:['The browser asks which tab or window to share. Nothing is recorded until you choose, and the recording stays on this computer.','瀏覽器會問你分享邊個分頁或者視窗。你揀之前乜都唔會錄，錄影亦只會留喺呢部電腦。'],recordingStart:['Start recording','開始錄影'],recordingStop:['Stop recording','停止錄影'],recordingReviewed:['I have watched the recording and it shows nothing private','我已經睇過錄影，入面冇私人資料'],recordingSave:['Save recording','儲存錄影'],recordingDiscard:['Discard recording','捨棄錄影'],priceHeading:['Price','價錢'],dimsum:['Dim sum','點心'],releaseHeading:['Release code name','發行代號'],releaseNote:['The code name comes from published release notes. Check releases contacts GitHub (api.github.com, and github.com for the dish photo) only when you choose it; no cookies or personal settings are sent.','代號來自已發佈嘅發行說明。「檢查發行版本」只會喺你撳掣時聯絡 GitHub（api.github.com，睇菜式相片時亦會聯絡 github.com），唔會傳送 cookie 或者個人設定。'],releaseCheck:['Check releases','檢查發行版本'],coverageHeading:['Feature coverage','功能涵蓋'],coverageNote:['These are inventory records, not proof of delivery. A status here says what the project has recorded, never that a feature was tested or shipped. Reasons are recorded in English.','呢啲只係清單紀錄，並非已交付嘅證明。狀態只代表項目紀錄，絕不代表功能已測試或者已發佈。原因只有英文紀錄。'],dimsumNetwork:['The dim sum catalogue is public and large, so it is not stored in the extension. Load catalogue contacts GitHub (raw.githubusercontent.com and api.github.com, and github.com for an illustration you open). No cookies, drive details or personal settings are sent. The catalogue is kept for a day.','點心目錄係公開而且好大，所以冇放喺擴充功能入面。「載入目錄」會聯絡 GitHub（raw.githubusercontent.com 同 api.github.com，打開插圖時亦會聯絡 github.com）。唔會傳送 cookie、磁碟資料或者個人設定。目錄會保留一日。'],dimsumLoad:['Load catalogue from GitHub','由 GitHub 載入目錄'],dimsumRefresh:['Refresh catalogue','重新載入目錄'],dimsumMine:['Show my list','顯示我嘅清單'],dimsumMore:['Show more','顯示更多'],models:['Models','模型'],modelsHelp:['Talk to a model server running on this computer (Ollama). The workspace only contacts 127.0.0.1 on the port you choose, after you grant that permission. Conversations stay in this page and are never saved.','同呢部電腦上面運行嘅模型伺服器（Ollama）溝通。工作區只會喺你授權之後，連接 127.0.0.1 同你揀嘅埠。對話只留喺呢個頁面，永遠唔會儲存。'],modelsConnect:['Connect','連線'],modelsRefresh:['Refresh','重新讀取'],modelsInstalled:['Installed models','已安裝模型'],modelsPullHeading:['Pull a model','拉取模型'],modelsPull:['Pull','拉取'],modelsPullCancel:['Cancel','取消'],chatHeading:['Chat','對話'],chatSend:['Send','傳送'],chatStop:['Stop','停止'],chatClear:['Clear conversation','清除對話'],modelsDeleteTitle:['Delete model','刪除模型'],modelsDeleteCancel:['Cancel','取消'],modelsDeleteConfirm:['Delete model','刪除模型'],priceText:['Material File Encryptor and this extension are free. There are no purchases, subscriptions or paid features, nothing is unlocked by paying, and nothing here asks for payment details.','Material File Encryptor 同呢個擴充功能都係免費。冇購買、冇訂閱、冇收費功能，冇嘢要俾錢先解鎖，呢度亦唔會問你要付款資料。']};
const storage=acquireStorage();
const sound=browserSoundService(storage);
let soundSettings=null,activityChart=null;
Object.assign(copy,{publishing:['Progress and publication','進度同發佈'],publishingDesc:['Write a sanitized progress note and send it to the desktop for approval.','寫一則已清理嘅進度備註，傳送去桌面等待批准。']});
Object.assign(copy,{servers:['Servers','伺服器'],serversDesc:['Create and manage Minecraft servers on the desktop.','喺桌面建立同管理 Minecraft 伺服器。']});
// Operations features arrive through one optional entry point, so a host that evaluates this file without it keeps the plain behaviour.
const ops=typeof extensionOperations==='undefined'?null:extensionOperations;
const operationOwner=ops?ops.newId():'page';
let lastDesktopRefresh=null;
let infoIcons=null;
const currentBinding=()=>ops.bindingFor(chrome.runtime.getManifest().version,provenance?.sourceCommit);
// Desktop requests that change state leave a journal record while in flight. Nothing but fixed protocol words is sent.
// A request that changes desktop state leaves a record until the desktop gives a definite answer; an error or a thrown request keeps it.
function trackRequest(type,fields){return ops?ops.trackRequest(storage,{type,fields,owner:operationOwner,binding:currentBinding()}):{settle(){}};}
function sendDesktop(message){return ops?ops.journaledSend(storage,value=>chrome.runtime.sendMessage(value),message,{owner:operationOwner,binding:currentBinding()}):chrome.runtime.sendMessage(message);}
Object.assign(copy,{desktopHeading:['Desktop','桌面'],desktopNote:['Refresh asks the paired desktop for its lock state, version and update progress. It sends nothing until you choose it, shows no file names or paths, and needs no prompt on the desktop.','重新整理會向已配對嘅桌面查詢鎖定狀態、版本同更新進度。你㩒之前唔會傳送任何嘢，唔會顯示檔案名或路徑，桌面亦唔使確認。'],desktopRefresh:['Refresh desktop status','重新整理桌面狀態']});
const authenticatorOutcomes={shown:['The desktop authenticator is now in front.','桌面驗證器已經移到前面。'],rejected:['The request was rejected on the desktop.','桌面已拒絕呢個要求。'],busy:['The desktop is already asking a question. Answer it, then try again.','桌面已經喺度問緊另一條問題。請先回答，再試一次。'],unavailable:['The desktop cannot show the authenticator now. Unlock it, keep its window open and try again.','桌面暫時無法顯示驗證器。請解鎖、保持視窗開住，再試一次。'],pair:['Pair the browser first.','請先配對瀏覽器。'],failed:['The request did not complete. Refresh and try again.','要求未完成，請重新讀取再試。']};
let desktop={state:'idle'};
let pairingState=null,pairingScanner=null;
// School mode (Status tab). Nothing is sent until the person chooses Read or the on/off button.
let school={state:'idle',enabled:false,name:''},schoolPending=false,schoolOutcome=null;
// Locks (Status tab). The desktop owns every lock; this page only asks. Nothing is sent until the person chooses a button.
// The last list read is kept in memory for this page session only and is never stored.
const LOCK_TABS=['connection','personalization','changelog','notes','docs','support','dimsum','models','status'];
// Progress and publication is a workspace section with no desktop lock: the desktop prompt is its control (see publishing.js).
const PUBLISHING_TAB='publishing';
let locks={known:false,locked:[],stale:false,loading:false,failed:false},lockPending=null,lockOutcome=null;
const schoolOutcomes={
 'changed-on':['School mode is now on.','學校模式已開啟。'],'changed-off':['School mode is now off.','學校模式已關閉。'],
 'unchanged-on':['School mode was already on. Nothing changed.','學校模式本身已開啟，冇改動。'],'unchanged-off':['School mode was already off. Nothing changed.','學校模式本身已關閉，冇改動。'],
 rejected:['The desktop did not confirm the change. School mode was not changed.','桌面冇確認呢個更改，學校模式冇改動。'],
 busy:['The desktop is already asking a question. Answer it, then try again.','桌面已經喺度問緊另一條問題。請先回答，再試一次。'],
 unavailable:['The desktop cannot ask now. Unlock it, keep its window open and try again.','桌面暫時唔能夠提問。請解鎖、保持視窗開住，再試一次。'],
 pair:authenticatorOutcomes.pair,failed:['The request did not complete. Refresh and try again.','要求未完成，請重新讀取再試。']};
// Unlock level (Status tab): state is declared here so the first render can read it. The section code sits with the lock code below.
const LADDER_ID=/^[a-z0-9-]{1,24}$/,LADDER_STATES=['advanced','cooldown','complete','rejected','busy','unavailable'];
const ladderLevelsOk=levels=>Array.isArray(levels)&&levels.length>=2&&levels.length<=16&&levels.every(item=>typeof item==='string'&&LADDER_ID.test(item))&&new Set(levels).size===levels.length;
const ladderTimeOk=value=>value===null||Number.isSafeInteger(value)&&value>0;
let ladder={known:false,level:null,levels:[],cooldownUntil:null,recovery:'none',stale:false,loading:false,failed:false},ladderPending=false,ladderOutcome=null,ladderTimer=null;
const ladderOutcomes={
 advanced:['The desktop confirmed you and the unlock level went down.','桌面已確認你，解鎖級別已經降低。'],
 cooldown:['The desktop is cooling down. It takes no further step until the countdown ends.','桌面冷卻緊，倒數完結之前唔會處理下一步。'],
 complete:['There is no further step. The desktop has not escalated.','冇更多步驟，桌面冇升級。'],
 rejected:['The desktop did not confirm the step. Nothing was bypassed, and the level may have changed.','桌面冇確認呢一步。冇繞過任何嘢，級別可能已經改變。'],
 busy:schoolOutcomes.busy,unavailable:schoolOutcomes.unavailable,pair:schoolOutcomes.pair,failed:schoolOutcomes.failed};
const desktopLockCopy={unlocked:['Desktop lock state: unlocked','桌面鎖定狀態：已解鎖'],locked:['Desktop lock state: locked','桌面鎖定狀態：已鎖定'],unavailable:['Desktop lock state: unavailable','桌面鎖定狀態：未可用']};
const desktopPhaseCopy={idle:['Update: nothing in progress','更新：冇進行中嘅工作'],checking:['Update: checking','更新：檢查緊'],downloading:['Update: downloading','更新：下載緊'],ready:['Update: ready to install on the desktop','更新：已可喺桌面安裝'],unavailable:['Update state unavailable','更新狀態未可用']};
let loaded=readPreferences(storage),prefs=loaded.value,navDirection='back',busy=false,generation=0,connection=null,linkState=null,capture=null,protection=null,editorAvailable=false,editorPending=false,editorOutcome=null,converterBusy=false,authenticatorPending=false,authenticatorOutcome=null;
function messagePair(pair){return styleExtensionMessage(pair,prefs);}
const profileCopy={authenticated:['Desktop profile authenticated','桌面身份已驗證'],locked:['Desktop profile locked','桌面身份已鎖定'],expired:['Desktop profile verification expired','桌面身份驗證已到期'],unknown:['Desktop profile observation unavailable','桌面身份狀態未可用']};const sharedCopy={active:['Shared mode active','共享模式已啟用'],inactive:['Shared mode inactive','共享模式未啟用'],unknown:['Shared mode observation unavailable','共享模式狀態未可用']};
const captureCopy={'awaiting-confirmation':['Awaiting desktop confirmation','等待桌面確認'],downloading:['Downloading','下載中'],completed:['Completed','已完成'],failed:['Failed','失敗'],cancelled:['Cancelled','已取消']};
const t=pair=>applyVocabulary(prefs.language==='yue'?pair[1]:pair[0],vocabularyEntries());
function label(node,pair,message=false){if(message)pair=messagePair(pair);node.replaceChildren(document.createTextNode(t(pair)));if(prefs.language==='bilingual'){const secondary=document.createElement('span');secondary.className='secondary';secondary.textContent=applyVocabulary(pair[1],vocabularyEntries());node.append(secondary);}}
function render(){infoIcons?.setLanguage(prefs.language);renderView();$('language-group').setAttribute('aria-label',t(['Language','語言']));$('theme-group').setAttribute('aria-label',t(copy.theme));document.documentElement.lang=prefs.language==='yue'?'zh-HK':'en';document.documentElement.dataset.theme=prefs.theme;document.documentElement.dataset.controlLanguage=prefs.language;for(const node of document.querySelectorAll('[data-copy]'))label(node,copy[node.dataset.copy]);for(const tab of document.querySelectorAll('[data-tab]')){const active=tab.dataset.tab===prefs.tab;$('panel-'+tab.dataset.tab).hidden=!active;}for(const item of document.querySelectorAll('[data-language]'))item.setAttribute('aria-pressed',String(item.dataset.language===prefs.language));for(const item of document.querySelectorAll('[data-theme]'))item.setAttribute('aria-pressed',String(item.dataset.theme===prefs.theme));label($('connection-state'),connection===true?['Paired browser connection','瀏覽器已配對']:connection===false&&linkState==='reconnecting'?['Reconnecting to the desktop. Open and unlock it. If it was closed or locked since you paired, you will need to pair again.','正在重新連接桌面。請開啟並解鎖桌面。如果配對之後桌面曾經關閉或鎖定，就要重新配對。']:connection===false&&linkState==='expired'?['Pairing expired. Pair this browser again.','配對已過期。請重新配對呢個瀏覽器。']:connection===false?['Browser is not paired','瀏覽器未配對']:['Connection observation unavailable','連線狀態未可用']);label($('handoff-state'),capture&&captureCopy[capture.state]?['Desktop handoff: '+captureCopy[capture.state][0],'桌面交接：'+captureCopy[capture.state][1]]:['No current transfer observation. Pairing does not start a transfer.','目前冇傳輸狀態。配對唔會開始傳輸。']);label($('profile-state'),profileCopy[protection?.profile]||profileCopy.unknown);label($('shared-state'),sharedCopy[protection?.sharedMode]||sharedCopy.unknown);$('pair').disabled=busy||connection===true;$('disconnect').disabled=busy||connection!==true;$('refresh').disabled=busy;document.documentElement.dataset.paired=String(connection===true);document.documentElement.dataset.busy=String(Boolean(busy));$('version').textContent=productName()+' '+chrome.runtime.getManifest().version;label($('source-commit'),provenance?.sourceCommit?(provenance.sourceModified===false?['Source commit: '+provenance.sourceCommit.slice(0,12),'來源提交：'+provenance.sourceCommit.slice(0,12)]:['Source commit: '+provenance.sourceCommit.slice(0,12)+' with uncommitted changes','來源提交：'+provenance.sourceCommit.slice(0,12)+'（另有未提交改動）']):['Source commit unavailable','來源提交未可用']);label($('staged-at'),provenance?.stagedAtUtc?['Staged: '+provenance.stagedAtUtc.slice(0,16).replace('T',' ')+' UTC','暫存時間：'+provenance.stagedAtUtc.slice(0,16).replace('T',' ')+' UTC']:['Staging time unavailable','暫存時間未可用']);label($('build-identity'),provenance?.buildIdentity?['Build fingerprint: '+provenance.buildIdentity.slice(0,16),'組件指紋：'+provenance.buildIdentity.slice(0,16)]:['Build fingerprint unavailable','組件指紋未可用']);renderChangelog();renderPalette();renderSettingDetails();renderIdentity();renderHistory();renderFilters();renderLogo();renderAttention();renderNotes();renderNoteReader();renderSheet();renderSchedules();renderWording();renderDocs();renderNarration();renderTickets();renderRecording();renderDimsum();renderModels();renderEditorWorkflow();renderAuthenticatorFocus();renderSchoolMode();renderLocks();renderLadder();converterView?.setConnection(connection===true);converterView?.refreshLabels();serversView?.setConnection(connection===true);serversView?.refreshLabels();renderRelease();renderCoverage();renderDesktop();renderPairing();if(prefs.tab==='status')operationsView?.refresh();for(const key of ['funnyEnglish','funnyCantonese']){$(key).value=prefs[key];$(key).setAttribute('aria-label',t(copy[key]));} $('emoji').selected=prefs.emoji;$('emoji').setAttribute('aria-label',t(copy.emoji));$('preview-emoji').hidden=!prefs.emoji;label($('preview-message'),copy.instructions,true);label($('notice'),loaded.state==='write-failed'?['Change applied for this page but could not be saved.','呢頁已套用變更，但儲存唔到。']:loaded.state==='unavailable'?['Local settings unavailable; defaults are shown.','本機設定未可用，現正顯示預設值。']:['Settings apply only to this browser extension.','設定只適用於呢個瀏覽器擴充功能。'],true);$('search').setAttribute('label',t(['Find workspace guidance','搜尋工作區指引']));$('search').setLanguage(prefs.language);soundSettings?.render();activityChart?.render();}
// Navigation: Home lists the sections and each section opens full width. Opening or leaving a section adds one history entry, so the browser Back and Forward buttons move between Home and sections, and #section links open a section directly.
const SECTION_IDS=['connection','personalization','changelog','notes','docs','support','dimsum','models','status',PUBLISHING_TAB,'servers'];
function hashTab(){if(typeof location==='undefined')return null;const raw=String(location.hash||'').replace(/^#/,'');return SECTION_IDS.includes(raw)?raw:'home';}
function recordTab(tab,push){try{if(typeof history==='undefined')return;const url=tab==='home'?location.pathname+location.search:'#'+tab;if(push)history.pushState({tab},'',url);else history.replaceState({tab},'',url);}catch{}}
function renderView(){const home=prefs.tab==='home';$('home-view').hidden=!home;$('home-back').hidden=home;$('workspace-heading').hidden=!home;$('section-title').hidden=home;document.documentElement.dataset.view=home?'home':'section';document.documentElement.dataset.nav=navDirection;$('home-back').setAttribute('aria-label',plainName(['Back to Home','返回主頁']));$('search-toggle').setAttribute('aria-label',plainName(['Search workspace guidance','搜尋工作區指引']));$('palette-icon').setAttribute('aria-label',plainName(['Commands','指令']));if(home)closeCompactSearch();if(!home)label($('section-title'),copy[prefs.tab]);}
function update(change,{fromHistory=false}={}){const before=prefs;loaded=applyPreferences(storage,prefs,change);prefs=loaded.value;const moved=before.tab!==prefs.tab;if(moved){navDirection=prefs.tab==='home'?'back':'forward';stopSpeech(globalThis.speechSynthesis||null);pairingScanner?.stop();if(!fromHistory)recordTab(prefs.tab,true);}if(loaded.state==='saved')recordChanges(storage,before,prefs);if(!fromHistory){const settingChanged=['language','theme','funnyEnglish','funnyCantonese','emoji','displayName','accent'].some(key=>before[key]!==prefs[key]);if(loaded.state==='write-failed')sound.play('refused');else if(settingChanged&&loaded.state==='saved')sound.play('saved');}render();void filterGuidance();if(moved)(prefs.tab==='home'?$('tab-'+before.tab):$('section-title'))?.focus?.();}
window.addEventListener('popstate',()=>{const tab=hashTab();if(tab!==null&&tab!==prefs.tab)update({tab},{fromHistory:true});});window.addEventListener('hashchange',()=>{const tab=hashTab();if(tab!==null&&tab!==prefs.tab)update({tab},{fromHistory:true});});
async function observe(type='status'){if(busy)return;let message={type};if(type==='pair'){const entered=normalizePairingCode($('pair-code').value);if(entered&&!validPairingCode(entered)){pairingState='invalid';render();return;}if(entered)message={type,code:entered};$('pair-code').value='';pairingScanner?.stop();}const own=++generation;protection=null;editorAvailable=false;busy=true;render();try{const result=await chrome.runtime.sendMessage(message);message=null;if(own!==generation)return;if(result?.error||typeof result?.paired!=='boolean'){connection=null;capture=null;protection=null;}else{connection=result.paired;linkState=result.paired?null:result.link==='reconnecting'||result.link==='expired'?result.link:null;capture=result.capture||null;protection=null;if(connection){const value=await chrome.runtime.sendMessage({type:'protection-status'}).catch(()=>null);if(own!==generation)return;const capabilities=await chrome.runtime.sendMessage({type:'workflow-discover'}).catch(()=>null);if(own!==generation)return;editorAvailable=capabilities?.schemaVersion===1&&capabilities.externalEditor===true&&Object.keys(capabilities).sort().join(',')==='externalEditor,schemaVersion';if(value&&Object.keys(value).sort().join(',')==='browserPermission,profile,schemaVersion,sharedMode'&&value.schemaVersion===1&&Object.hasOwn(profileCopy,value.profile)&&Object.hasOwn(sharedCopy,value.sharedMode)&&value.browserPermission==='unavailable')protection=value;}}}catch{if(own===generation){connection=null;capture=null;protection=null;}}finally{message=null;if(own===generation){busy=false;if(type==='pair'){pairingState=connection===true?'paired':'failed';if(connection===true)void refreshDesktopState();}render();}}}
// Material tabs own arrow-key focus; activating a tab selects its panel.
for(const tab of document.querySelectorAll('[data-tab]'))tab.addEventListener('click',()=>update({tab:tab.dataset.tab}));
for(const item of document.querySelectorAll('[data-language]'))item.addEventListener('click',()=>update({language:item.dataset.language}));for(const item of document.querySelectorAll('[data-theme]'))item.addEventListener('click',()=>update({theme:item.dataset.theme}));$('reset').addEventListener('click',()=>confirmReset());$('pair').addEventListener('click',()=>void observe('pair'));$('disconnect').addEventListener('click',()=>confirmDestructive('extension.disconnect',()=>void observe('disconnect')));$('refresh').addEventListener('click',()=>void observe());
// While the page is visible, ask the worker every few seconds whether the desktop still honors the pairing. A lock, an exit or an update
// then shows "Pairing expired" within one interval, and a reachable desktop is picked up again without pressing Refresh.
async function verifyPairing(){
 if(busy||document.hidden)return;
 let result=null;try{result=await chrome.runtime.sendMessage({type:'verify-pairing'});}catch{return;}
 if(busy||typeof result?.paired!=='boolean'||result.error)return;
 const nextLink=result.paired?null:result.link==='reconnecting'||result.link==='expired'?result.link:null;
 if(result.paired!==connection||nextLink!==linkState)void observe();
}
// The worker announces the moment the desktop ends the pairing (it quit, locked or is updating), so the state changes without waiting for the next probe.
try{chrome.runtime.onMessage.addListener((message,sender)=>{if(sender.id===chrome.runtime.id&&message?.type==='pairing-state-changed')void verifyPairing();});}catch{}
(function scheduleVerification(){const timer=setTimeout(async()=>{await verifyPairing();scheduleVerification();},connection===true?4000:10000);timer?.unref?.();})();
async function filterGuidance(){const items=[...document.querySelectorAll('[data-guidance]')],rows=await $('search').filter(items.map((item,index)=>({id:String(index),text:item.textContent})));if(rows===null)return;const visible=new Set(rows.map(row=>row.id));items.forEach((item,index)=>item.hidden=!visible.has(String(index)));}
$('search').addEventListener('search-change',()=>void filterGuidance());window.addEventListener('storage',event=>{if(event.key==='mfe-extension-preferences-v1'){loaded=readPreferences(storage);prefs=loaded.value;render();}});
// The page opens on Home, or on the section named in the address (options.html#models).
{const start=hashTab();if(start!==null&&start!==prefs.tab){loaded=applyPreferences(storage,prefs,{tab:start});prefs=loaded.value;}recordTab(prefs.tab,false);}
soundSettings=installSoundSettings({doc:document,storage,service:sound,language:()=>prefs.language});
activityChart=mountActivityChart({doc:document,container:$('activity-chart-host'),readEntries:()=>readHistory(storage),language:()=>prefs.language,reducedMotion:()=>Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),raf:cb=>requestAnimationFrame(cb),cancel:id=>cancelAnimationFrame(id),clock:()=>performance.now()});
render();void observe();

for(const key of ['funnyEnglish','funnyCantonese'])$(key).addEventListener('input',()=>update({[key]:Number($(key).value)}));$('emoji').addEventListener('change',()=>update({emoji:$('emoji').selected}));$('reset-English').addEventListener('click',()=>update({funnyEnglish:5}));$('reset-Cantonese').addEventListener('click',()=>update({funnyCantonese:5}));$('preview-open').addEventListener('click',()=>void $('message-preview').show());$('preview-close').addEventListener('click',()=>$('message-preview').close());

// Offline changelog: bundled at staging, filtered locally, text only.
function changelogText(entry){return [entry.title,entry.date,...entry.items,entry.yue].join(' ').toLowerCase();}
function renderChangelog(){const list=$('changelog-list'),query=String($('changelog-filter').value||'').trim().toLowerCase(),entries=Array.isArray(changelog?.entries)?changelog.entries:[],shown=entries.filter(entry=>!query||changelogText(entry).includes(query));$('changelog-filter').label=t(['Filter changes','篩選更新']);label($('changelog-count'),entries.length?[shown.length+' of '+entries.length+' releases','共 '+entries.length+' 個版本，顯示 '+shown.length+' 個']:['The changelog is unavailable in this build.','呢個組建冇更新記錄。']);list.replaceChildren(...shown.map(entry=>{const card=document.createElement('article'),heading=document.createElement('h3');card.className='changelog-entry';heading.textContent=entry.date?entry.title+' · '+entry.date:entry.title;card.append(heading);if(prefs.language!=='yue'||!entry.yue){const items=document.createElement('ul');for(const text of entry.items){const item=document.createElement('li');item.textContent=text;items.append(item);}card.append(items);}if(entry.yue&&prefs.language!=='en'){const yue=document.createElement('p');yue.lang='zh-HK';yue.textContent=entry.yue;card.append(yue);}return card;}));}
$('changelog-filter').addEventListener('input',()=>renderChangelog());

// Command palette: every workspace action, searchable, opened with Ctrl+Shift+F. Ctrl+K is deliberately not bound.
// browser-extension/parity/palette.js replaces this list with the full palette (settings, controls, articles, teleport) once
// it has mounted; this list stays as the fallback and as the source of the workspace commands it indexes.
function commandList(){return [
 [['Open Home','開啟主頁'],()=>update({tab:'home'}),null,'Alt+0'],[['Open Connection','開啟連線'],()=>update({tab:'connection'}),null,'Alt+1'],[['Open Personalization','開啟個人化'],()=>update({tab:'personalization'}),null,'Alt+2'],[['Open Changelog','開啟更新記錄'],()=>update({tab:'changelog'}),null,'Alt+3'],[['Open Notes','開啟筆記'],()=>update({tab:'notes'}),null,'Alt+4'],[['Open Documentation','開啟說明文件'],()=>update({tab:'docs'}),null,'Alt+5'],[['Open Support','開啟支援'],()=>update({tab:'support'}),null,'Alt+6'],[['Open Dim sum','開啟點心'],()=>update({tab:'dimsum'}),null,'Alt+7'],[['Open Models','開啟模型'],()=>update({tab:'models'}),null,'Alt+8'],[['Open Status','開啟狀態'],()=>update({tab:'status'}),null,'Alt+9'],[['Open Progress and publication','開啟進度同發佈'],()=>update({tab:'publishing'})],[['Open Servers','開啟伺服器'],()=>update({tab:'servers'})],[['Refresh models','重新讀取模型'],()=>{update({tab:'models'});void refreshModels();},()=>!mstate().server],[['Read this tab','朗讀呢個分頁'],()=>readCurrentTab(),null,'Alt+R'],[['Stop reading','停止朗讀'],()=>stopReading(),null,'Esc'],[copy.noteNew,()=>{update({tab:'notes'});openSheet($('note-new'));}],
 [copy.pair,()=>void observe('pair'),()=>busy||connection===true],[copy.disconnect,()=>void observe('disconnect'),()=>busy||connection!==true],[copy.refresh,()=>void observe(),()=>busy],
 [['Use English','使用英文'],()=>update({language:'en'})],[['Use Cantonese','使用廣東話'],()=>update({language:'yue'})],[['Use English and Cantonese','使用英文同廣東話'],()=>update({language:'bilingual'})],
 [['Use system theme','跟隨系統主題'],()=>update({theme:'system'})],[['Use light theme','使用淺色主題'],()=>update({theme:'light'})],[['Use dark theme','使用深色主題'],()=>update({theme:'dark'})],
 [copy.preview,()=>void $('message-preview').show()],[copy.reset,()=>confirmReset()],[copy.exportPreview,()=>{update({tab:'changelog'});openExport();}],
];}
function renderPalette(){const list=$('palette-list'),query=String($('palette-filter').value||'').trim().toLowerCase();$('palette-filter').label=t(['Find a command','搜尋指令']);list.setAttribute('aria-label',t(copy.commands));list.replaceChildren(...commandList().filter(([pair])=>!query||pair.join(' ').toLowerCase().includes(query)).map(([pair,run,disabled,shortcut])=>{const item=document.createElement('md-list-item');item.type='button';item.textContent=t(pair);if(shortcut){const keys=document.createElement('span');keys.slot='end';keys.className='shortcut';keys.textContent=shortcut;item.append(keys);}item.disabled=Boolean(disabled?.());item.addEventListener('click',()=>{if(item.disabled)return;$('palette').close();run();});return item;}));}
function openPalette(){if(typeof globalThis.mfeParity?.openPalette==='function'){globalThis.mfeParity.openPalette();return;}$('palette-filter').value='';renderPalette();void $('palette').show();}
// The parity features (full palette, context menus, tab strip, locks, appearance) reach the workspace through this one object.
globalThis.mfeWorkspace={soundSettings:()=>soundSettings,commands:()=>commandList(),open:tab=>update({tab}),update:change=>update(change),prefs:()=>({...prefs}),storage,label,confirmDestructive,messagePair,render:()=>render(),openPalette:()=>openPalette()};
$('palette-filter').addEventListener('input',()=>renderPalette());$('palette-open').addEventListener('click',openPalette);$('palette-icon').addEventListener('click',openPalette);
// On narrow screens a section's app bar shows only icons; the search row opens on request so content starts near the top.
function closeCompactSearch(){delete document.documentElement.dataset.searching;$('search-toggle').setAttribute('aria-expanded','false');}
$('search-toggle').addEventListener('click',()=>{const open=document.documentElement.dataset.searching!=='true';if(open){document.documentElement.dataset.searching='true';$('search-toggle').setAttribute('aria-expanded','true');$('search').focus?.();}else closeCompactSearch();});$('palette-close').addEventListener('click',()=>$('palette').close());
window.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.shiftKey&&!event.altKey&&(event.code==='KeyF'||String(event.key).toLowerCase()==='f')){event.preventDefault();openPalette();}});

// Setting details: each setting with its current value, effect and reset behaviour, searchable with the workspace search.
function settingRows(){const level=value=>String(value)+' / 5',on=value=>value?t(['On','開啟']):t(['Off','關閉']),languageName={en:['English','英文'],yue:['Cantonese','廣東話'],bilingual:['English and Cantonese','英文同廣東話']},themeName={system:copy.system,light:copy.light,dark:copy.dark};return [
 [['Language','語言'],t(languageName[prefs.language]||languageName.en),['Changes the language of this workspace and the popup. Messages from the desktop keep their own language.','改變工作區同彈出視窗嘅語言，桌面傳嚟嘅訊息保持原有語言。'],['Reset browser settings returns it to English.','重設瀏覽器設定會恢復英文。']],
 [copy.theme,t(themeName[prefs.theme]||copy.system),['System follows the browser colour scheme; light and dark override it for this extension only.','跟隨系統會用瀏覽器嘅色彩模式；淺色同深色只會改變呢個擴充功能。'],['Reset browser settings returns it to System.','重設瀏覽器設定會恢復跟隨系統。']],
 [copy.funnyEnglish,level(prefs.funnyEnglish),['Sets how playful English messages sound. Facts and button labels never change.','設定英文訊息有幾風趣，事實同按鈕標籤唔會改變。'],['Its own reset button, or Reset browser settings, returns it to 5.','用佢自己嘅重設掣或者重設瀏覽器設定會恢復 5。']],
 [copy.funnyCantonese,level(prefs.funnyCantonese),['Sets how playful Cantonese messages sound. Facts and button labels never change.','設定廣東話訊息有幾風趣，事實同按鈕標籤唔會改變。'],['Its own reset button, or Reset browser settings, returns it to 5.','用佢自己嘅重設掣或者重設瀏覽器設定會恢復 5。']],
 [copy.emoji,on(prefs.emoji),['Adds one decorative emoji to message previews; screen readers skip it.','喺訊息預覽加一個裝飾表情符號，螢幕閱讀器會略過。'],['Reset browser settings turns it off.','重設瀏覽器設定會關閉佢。']],
];}
function renderSettingDetails(){const host=$('setting-details');host.replaceChildren(...settingRows().map(([name,value,effect,reset])=>{const row=document.createElement('article');row.className='setting-detail';row.dataset.guidance='';const heading=document.createElement('h4');heading.textContent=t(name)+': '+value;const what=document.createElement('p');label(what,effect);const back=document.createElement('p');label(back,reset);row.append(heading,what,back);return row;}));}

// Export the filtered changelog: preview, validate, then save locally.
let exportFile=null;
function filteredEntries(){const query=String($('changelog-filter').value||'').trim().toLowerCase(),entries=Array.isArray(changelog?.entries)?changelog.entries:[];return entries.filter(entry=>!query||changelogText(entry).includes(query));}
function openExport(){const format=$('export-format').value||'json',entries=filteredEntries();exportFile=null;try{const text=exportChangelog(entries,format);if(!validateExport(text,format,entries))throw new Error('invalid');exportFile={text,format};$('export-text').textContent=text.length>20000?text.slice(0,20000)+'\n…':text;label($('export-summary'),[entries.length+' releases as '+format.toUpperCase()+'. Release notes only; no settings, pairing data or personal wording are included.',entries.length+' 個版本，格式 '+format.toUpperCase()+'。只包括版本說明，唔包括設定、配對資料或者個人用詞。']);$('export-save').disabled=!entries.length;}catch{$('export-text').textContent='';label($('export-summary'),['The export could not be checked, so it is not offered.','匯出內容核對唔到，所以唔提供下載。']);$('export-save').disabled=true;}void $('export-dialog').show();}
function saveExport(){if(!exportFile)return;const track=ops?.trackExport(storage,{owner:operationOwner,binding:currentBinding(),format:exportFile.format});const spec=EXPORT_FORMATS[exportFile.format],url=URL.createObjectURL(new Blob([exportFile.text],{type:spec.type})),link=document.createElement('a');link.href=url;link.download='material-file-encryptor-changelog.'+spec.extension;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);track?.complete();$('export-dialog').close();}
// Resuming an interrupted export rebuilds it from the bundled changelog; nothing else is replayed.
function resumeExportSave(format){if(!Object.hasOwn(EXPORT_FORMATS,format))return;const entries=filteredEntries(),text=exportChangelog(entries,format);if(!validateExport(text,format,entries))throw new Error('invalid');exportFile={text,format};saveExport();}
$('export-preview').addEventListener('click',openExport);$('export-save').addEventListener('click',saveExport);$('export-cancel').addEventListener('click',()=>$('export-dialog').close());

// Deliberate confirmation before resetting every browser setting.
function confirmState(){const first=Boolean($('confirm-first').selected),second=Boolean($('confirm-second').selected),slider=$('confirm-slider');slider.disabled=!(first&&second);if(slider.disabled)slider.value=0;const amount=Number(slider.value)||0;$('confirm-execute').disabled=!(first&&second&&amount>=100);label($('confirm-status'),['Confirmation progress: '+amount+'%','確認進度：'+amount+'%']);$('confirm-progress').value=Math.max(0,Math.min(100,amount))/100;}
let confirmRun=null,confirmOrigin=null;
function confirmAction(title,description,run){confirmRun=run;confirmOrigin=document.activeElement;$('confirm-first').selected=false;$('confirm-second').selected=false;$('confirm-slider').value=0;label($('confirm-title'),title);label($('confirm-action'),description,true);label($('confirm-escape'),['Press Escape or choose Emergency exit to leave without changes.','按 Escape 或者揀「緊急離開」，就可以不作任何更改離開。']);confirmState();void $('confirm-dialog').show();}
/** Every destructive action in this workspace goes through here: the registered title and consequence name the action, and nothing runs until both keys and the full slider are complete. */
function confirmDestructive(id,run,detail){const entry=extensionDestructive(id);$('confirm-dialog').setAttribute?.('data-destructive-id',id);confirmAction(entry.title,destructiveDescription(id,detail),run);}
function closeConfirm(){confirmRun=null;$('confirm-dialog').close();confirmOrigin?.focus?.();confirmOrigin=null;}
function confirmReset(){confirmDestructive('extension.reset-settings',()=>update({...defaults}));}
for(const id of ['confirm-first','confirm-second'])$(id).addEventListener('change',confirmState);for(const name of ['input','change'])$('confirm-slider').addEventListener(name,confirmState);
$('confirm-execute').addEventListener('click',()=>{confirmState();if($('confirm-execute').disabled)return;const run=confirmRun;confirmRun=null;const animate=typeof window.matchMedia==='function'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;run?.();$('confirm-progress').value=1;if(animate&&typeof $('confirm-status').animate==='function'){label($('confirm-status'),['Done','完成']);$('confirm-status').animate([{opacity:0,transform:'scale(0.96)'},{opacity:1,transform:'scale(1)'}],{duration:200,easing:'cubic-bezier(0.2, 0, 0, 1)'});setTimeout(()=>{$('confirm-dialog').close();confirmOrigin?.focus?.();confirmOrigin=null;},220);}else{$('confirm-dialog').close();confirmOrigin?.focus?.();confirmOrigin=null;}});$('confirm-cancel').addEventListener('click',closeConfirm);$('confirm-dialog').addEventListener('cancel',()=>{confirmRun=null;});window.addEventListener('popstate',()=>{if($('confirm-dialog').open)closeConfirm();});

// Keyboard shortcuts avoid browser-reserved combinations such as Ctrl+number, Ctrl+T and Ctrl+W.
const TAB_SHORTCUTS=['connection','personalization','changelog','notes','docs','support','dimsum','models','status'];
window.addEventListener('keydown',event=>{if(event.altKey&&!event.ctrlKey&&!event.metaKey&&/^[0-9]$/.test(event.key)){event.preventDefault();update({tab:event.key==='0'?'home':TAB_SHORTCUTS[Number(event.key)-1]});}});
$('home-back').addEventListener('click',()=>update({tab:'home'}));

// Product name: shown in the workspace title, version line and accessible names.
function productName(){return prefs.displayName||'Material File Encryptor';}
// Accent: presets or a typed #rrggbb colour with opacity; contrast is checked before it is applied.
// var, not let: render() runs before this point during start-up.
var accentDraft=null;
function darkTheme(){return prefs.theme==='dark'||(prefs.theme==='system'&&Boolean(globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches));}
function draftAccent(){const base=accentDraft??prefs.accent,hex=String(base||'').slice(0,7),alpha=base&&base.length===9?Math.round(parseInt(base.slice(7),16)/255*100):100;return {hex,alpha};}
function composeAccent(hex,alpha){return alpha>=100?hex:hex+Math.round(alpha/100*255).toString(16).padStart(2,'0');}
function renderIdentity(){document.title=productName()+' · '+(ops?ops.publicCopy(copy.heading,prefs.language):t(copy.heading));if(prefs.displayName)label($('workspace-heading'),[prefs.displayName+' · '+copy.heading[0],prefs.displayName+' · '+copy.heading[1]]);$('home-view').setAttribute('aria-label',productName()+' · '+t(['Workspace','工作區']));const name=$('display-name');if(!name.matches?.(':focus-within'))name.value=prefs.displayName;name.label=t(['Product name','產品名稱']);name.supportingText=t(['Leave empty to use Material File Encryptor.','留空就用 Material File Encryptor。']);
 const {hex,alpha}=draftAccent(),candidate=hex?composeAccent(hex,alpha):'',palette=candidate?accentPalette(candidate,darkTheme()):null;$('accent-hex').value=hex;$('accent-hex').label=t(['Accent colour','強調色']);$('accent-alpha').value=alpha;$('accent-alpha').setAttribute('aria-label',t(copy.accentAlpha));
 label($('accent-contrast'),!hex?['Default accent in use.','而家用緊預設強調色。']:!palette?['Enter a colour as # followed by six hexadecimal digits.','請輸入 # 加六位十六進制數字嘅顏色。']:palette.passes?['Text contrast '+palette.ratio+':1 meets the 4.5:1 minimum.','文字對比 '+palette.ratio+':1，符合 4.5:1 最低要求。']:['Text contrast '+palette.ratio+':1 is below 4.5:1. Choose a darker or more opaque colour.','文字對比 '+palette.ratio+':1，低過 4.5:1。請揀深色啲或者唔透明啲嘅顏色。']);
 $('accent-apply').disabled=!palette||!palette.passes||candidate===prefs.accent;$('accent-reset').disabled=!prefs.accent&&accentDraft==null;
 applyAccent(document.documentElement,prefs.accent,darkTheme());
 const swatches=$('accent-swatches');swatches.setAttribute('aria-label',t(['Accent presets','強調色預設']));swatches.replaceChildren(...ACCENT_PRESETS.map(preset=>{const button=document.createElement('md-icon-button');button.setAttribute('aria-label',t(['Accent','強調色'])+' '+preset);button.setAttribute('aria-pressed',String(hex===preset));const dot=document.createElement('span');dot.className='swatch';if(dot.style)dot.style.background=preset;button.append(dot);button.addEventListener('click',()=>{accentDraft=composeAccent(preset,draftAccent().alpha);renderIdentity();});return button;}));}
$('display-name').addEventListener('change',()=>{const field=$('display-name'),value=String(field.value||'').trim();if(!validDisplayNameLocal(value)){field.error=true;field.errorText=t(['Use up to 60 characters without angle brackets or line breaks.','最多 60 個字元，唔可以有尖括號或者換行。']);return;}field.error=false;field.errorText='';update({displayName:value});});
function validDisplayNameLocal(value){return value.length<=60&&!/[\u0000-\u001f\u007f-\u009f<>]/.test(value);}
$('accent-hex').addEventListener('input',()=>{const value=String($('accent-hex').value||'').trim().toLowerCase();accentDraft=/^#[0-9a-f]{6}$/.test(value)?composeAccent(value,draftAccent().alpha):value;renderIdentity();});
for(const name of ['input','change'])$('accent-alpha').addEventListener(name,()=>{const {hex}=draftAccent();if(/^#[0-9a-f]{6}$/.test(hex)){accentDraft=composeAccent(hex,Number($('accent-alpha').value)||100);renderIdentity();}});
$('accent-apply').addEventListener('click',()=>{const {hex,alpha}=draftAccent(),candidate=composeAccent(hex,alpha),palette=accentPalette(candidate,darkTheme());if(!palette?.passes)return;accentDraft=null;update({accent:candidate});});
$('accent-reset').addEventListener('click',()=>{accentDraft=null;update({accent:''});});

// Recent changes: inspect, restore one value, or clear the list after a deliberate confirmation.
function shownValue(field,value){if(field==='emoji')return value?t(['On','開啟']):t(['Off','關閉']);if(field==='displayName')return value||'Material File Encryptor';if(field==='accent')return value||t(['Default','預設']);if(field==='language')return t({en:['English','英文'],yue:['Cantonese','廣東話'],bilingual:['English and Cantonese','英文同廣東話']}[value]||[String(value),String(value)]);if(field==='theme')return t(copy[value]||[String(value),String(value)]);return String(value);}
function fieldNames(field){return {language:['Language','語言'],theme:copy.theme,funnyEnglish:copy.funnyEnglish,funnyCantonese:copy.funnyCantonese,emoji:copy.emoji,displayName:['Product name','產品名稱'],accent:['Accent colour','強調色']}[field];}
function renderHistory(){activityChart?.render();const entries=readHistory(storage),list=$('history-list');$('history-clear').disabled=!entries.length;list.replaceChildren(...(entries.length?entries.map(entry=>{const row=document.createElement('article');row.className='history-entry';const text=document.createElement('p');text.textContent=t(fieldNames(entry.field))+': '+shownValue(entry.field,entry.from)+' → '+shownValue(entry.field,entry.to)+' · '+entry.at.slice(0,16).replace('T',' ')+' UTC';const restore=document.createElement('md-text-button');restore.textContent=t(['Restore','還原'])+' '+shownValue(entry.field,entry.from);restore.disabled=prefs[entry.field]===entry.from;restore.addEventListener('click',()=>update({[entry.field]:entry.from}));row.append(text,restore);return row;}):[(()=>{const empty=document.createElement('p');label(empty,['No setting changes are recorded in this browser.','呢個瀏覽器未有記錄任何設定改動。']);return empty;})()]));}
$('history-clear').addEventListener('click',()=>confirmDestructive('extension.clear-history',()=>{clearHistory(storage);render();}));

// Changelog filters collapse without losing their criteria.
var filtersOpen=true;
function renderFilters(){const toggle=$('filters-toggle'),active=Boolean(String($('changelog-filter').value||'').trim());const open=filtersOpen!==false;toggle.setAttribute('aria-expanded',String(open));label(toggle,open||!active?['Filters','篩選']:['Filters (active)','篩選（使用中）']);$('changelog-filters').hidden=!open;}
$('filters-toggle').addEventListener('click',()=>{filtersOpen=filtersOpen===false;renderFilters();});

// Local logo: type and size are checked before reading; the image lives in its own bounded record.
var logoMessage=null;
function renderLogo(){const logo=readLogo(storage),preview=$('logo-preview'),header=$('workspace-logo');for(const image of [preview,header]){image.hidden=!logo;if(logo)image.src=logo;else image.removeAttribute?.('src');}header.alt=logo?productName():'';preview.alt=logo?t(['Current logo','目前標誌']):'';$('logo-reset').disabled=!logo;label($('logo-state'),logoMessage||(logo?['A local logo is shown beside the workspace heading and in the popup.','本機標誌會顯示喺工作區標題隔籬同彈出視窗。']:['No logo is set. PNG, JPEG or WebP up to 64 KB.','未設定標誌。可用 64 KB 以內嘅 PNG、JPEG 或 WebP。']));}
const logoErrors={'Choose an image file.':['Choose an image file.','請揀一個圖片檔案。'],'Use a PNG, JPEG or WebP image.':['Use a PNG, JPEG or WebP image.','請用 PNG、JPEG 或 WebP 圖片。'],'Use an image of 64 KB or less.':['Use an image of 64 KB or less.','請用 64 KB 或以下嘅圖片。']};
$('logo-choose').addEventListener('click',()=>$('logo-file').click());
$('logo-file').addEventListener('change',()=>{const file=$('logo-file').files?.[0],problem=checkLogoFile(file);$('logo-file').value='';if(problem){logoMessage=logoErrors[problem];renderLogo();return;}const reader=new FileReader();reader.onload=()=>{logoMessage=saveLogo(storage,String(reader.result))?['Logo saved for this browser.','標誌已經儲存喺呢個瀏覽器。']:['The logo could not be saved.','儲存唔到標誌。'];renderLogo();};reader.onerror=()=>{logoMessage=['The image could not be read.','讀取唔到圖片。'];renderLogo();};reader.readAsDataURL(file);});
$('logo-reset').addEventListener('click',()=>confirmDestructive('extension.remove-logo',()=>{clearLogo(storage);logoMessage=['Logo removed.','已移除標誌。'];renderLogo();}));

// ADHD modes: five local, independent switches that change presentation only. browser-extension/parity/attention.js reads the
// data attributes set here and runs the time, next-action and momentum surfaces.
function attentionSwitches(){return [['attention-focus','focus','focus'],['attention-reduced','lowStimulation','lowStimulation'],['attention-time','timeAwareness','timeAwareness'],['attention-one','oneThing','oneThing'],['attention-momentum','momentum','momentum']];}
function renderAttention(){const modes=readAttention(storage),root=document.documentElement;for(const [id,key,data] of attentionSwitches()){$(id).selected=modes[key];root.dataset[data]=String(modes[key]);}root.dataset.reducedStimulus=String(modes.lowStimulation);$('attention-reset').disabled=!Object.values(modes).some(Boolean);if(modes.lowStimulation)$('preview-emoji').hidden=true;}
for(const [id,key] of attentionSwitches())$(id).addEventListener('change',()=>{saveAttention(storage,{...readAttention(storage),[key]:Boolean($(id).selected)});renderAttention();});
$('attention-reset').addEventListener('click',()=>{saveAttention(storage,{...attentionDefaults});renderAttention();});

// Notes: a list with multi-select, bulk export and confirmed bulk delete with per-note results.
var selectedNotes=new Set(),notesMessage=null;
const noteErrors={'Enter a title.':['Enter a title.','請輸入標題。'],'Use a title of 80 characters or fewer.':['Use a title of 80 characters or fewer.','標題請用 80 個字元或以下。'],'Write the note before saving.':['Write the note before saving.','儲存之前請先寫筆記。'],'Use 4,000 characters or fewer.':['Use 4,000 characters or fewer.','請用 4,000 個字元或以下。'],'Remove control characters.':['Remove control characters.','請移除控制字元。'],'Delete a note before adding another; 50 is the limit.':['Delete a note before adding another; 50 is the limit.','最多 50 篇，請先刪除一篇。'],'The note could not be saved in this browser.':['The note could not be saved in this browser.','呢個瀏覽器儲存唔到筆記。']};
function renderNotes(){const notes=readNotes(storage);if(!(selectedNotes instanceof Set))selectedNotes=new Set();for(const id of [...selectedNotes])if(!notes.some(note=>note.id===id))selectedNotes.delete(id);const list=$('notes-list');list.replaceChildren(...(notes.length?notes.map(note=>{const row=document.createElement('article');row.className='note-entry';const box=document.createElement('md-checkbox');box.checked=selectedNotes.has(note.id);box.setAttribute('aria-label',t(['Select','揀選'])+' '+note.title);box.addEventListener('change',()=>{if(box.checked)selectedNotes.add(note.id);else selectedNotes.delete(note.id);notesMessage=null;renderNotes();});const text=document.createElement('div');const heading=document.createElement('h3');heading.textContent=note.title;const body=document.createElement('p');body.append(...noteBodyParts(note.body.length>240?note.body.slice(0,240)+'…':note.body));const read=document.createElement('md-text-button');label(read,['Read full note','閱讀完整筆記']);read.addEventListener('click',()=>{openedNoteId=note.id;renderNoteReader();$('note-reader').focus?.();});text.append(heading,body,read);row.append(box,text);return row;}):[(()=>{const empty=document.createElement('p');label(empty,['No notes yet. Choose New note to write one.','未有筆記。揀「新筆記」寫一篇。']);return empty;})()]));$('notes-delete').disabled=!selectedNotes.size;$('notes-export').disabled=!selectedNotes.size;label($('notes-status'),notesMessage||(selectedNotes.size?[selectedNotes.size+' of '+notes.length+' notes selected.','已揀 '+notes.length+' 篇之中嘅 '+selectedNotes.size+' 篇。']:[notes.length+' notes.','共 '+notes.length+' 篇筆記。']));}
$('notes-delete').addEventListener('click',()=>{const ids=[...selectedNotes],count=ids.length;confirmDestructive('extension.delete-notes',()=>{const results=deleteNotes(storage,ids),done=results.filter(result=>result.outcome==='deleted').length,failed=results.filter(result=>result.outcome==='failed').length,missing=results.filter(result=>result.outcome==='missing').length;selectedNotes=new Set(results.filter(result=>result.outcome==='failed').map(result=>result.id));notesMessage=['Deleted '+done+' of '+count+'.'+(failed?' '+failed+' could not be deleted and stay selected.':'')+(missing?' '+missing+' were already gone.':''),'已刪除 '+count+' 篇之中嘅 '+done+' 篇。'+(failed?failed+' 篇刪除唔到，仍然揀咗。':'')+(missing?missing+' 篇早已唔喺度。':'')];renderNotes();renderNoteReader();},[count+(count===1?' note selected.':' notes selected.'),'已揀 '+count+' 篇筆記。']);});
$('notes-export').addEventListener('click',()=>{const notes=readNotes(storage).filter(note=>selectedNotes.has(note.id));if(!notes.length)return;const url=URL.createObjectURL(new Blob([notesMarkdown(notes)],{type:'text/markdown'})),link=document.createElement('a');link.href=url;link.download='notes.md';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notesMessage=['Exported '+notes.length+' notes as Markdown.','已將 '+notes.length+' 篇筆記匯出做 Markdown。'];renderNotes();});

// The new-note form is a side sheet above the current tab: three steps, Back, inline checks and a recoverable draft.
var sheet=null;
function sheetDraft(){return {title:String($('note-title').value||''),body:String($('note-body').value||''),step:sheet?.step||1};}
function renderSheet(){const open=Boolean(sheet);$('note-sheet').hidden=!open;if(!open)return;if(sheet.step===3){const problem=checkNote(sheetDraft());if(problem){sheet.step=/title/.test(problem)?1:2;sheet.error=noteErrors[problem]||[problem,problem];}}const step=sheet.step;for(const n of [1,2,3])$('note-step-'+n).hidden=n!==step;label($('note-step'),['Step '+step+' of 3','第 '+step+' 步，共 3 步']);$('note-title').label=t(['Title','標題']);$('note-body').label=t(['Note','筆記']);$('note-back').disabled=step===1;label($('note-next'),step===3?['Save note','儲存筆記']:copy.noteNext);if(step===3){$('note-review-title').textContent=String($('note-title').value||'').trim();renderNoteText($('note-review-body'),String($('note-body').value||''),renderMarkdown,noteReaderTranslation);}label($('note-error'),sheet.error||['','']);}
function openSheet(opener){const draft=readDraft(storage);sheet={step:draft?.step||1,opener,error:draft?['A draft was restored.','已還原草稿。']:null};$('note-title').value=draft?.title||'';$('note-body').value=draft?.body||'';renderSheet();(sheet.step===3?$('note-next'):sheet.step===2?$('note-body'):$('note-title')).focus?.();}
function closeSheet(){const opener=sheet?.opener;sheet=null;renderSheet();opener?.focus?.();}
function stepError(step){const draft=sheetDraft(),problem=checkNote(draft);if(step===1&&/title/.test(problem))return problem;if(step>=2&&problem)return problem;return '';}
$('note-new').addEventListener('click',()=>openSheet($('note-new')));
$('note-next').addEventListener('click',()=>{if(!sheet)return;const problem=stepError(sheet.step);if(problem){sheet.error=noteErrors[problem]||[problem,problem];renderSheet();return;}if(sheet.step<3){sheet.step+=1;sheet.error=null;saveDraft(storage,sheetDraft());renderSheet();return;}const result=addNote(storage,sheetDraft());if(result.error){sheet.error=noteErrors[result.error]||[result.error,result.error];renderSheet();return;}clearDraft(storage);notesMessage=['Saved “'+result.note.title+'”.','已儲存「'+result.note.title+'」。'];closeSheet();renderNotes();});
$('note-back').addEventListener('click',()=>{if(!sheet||sheet.step===1)return;sheet.step-=1;sheet.error=null;saveDraft(storage,sheetDraft());renderSheet();});
$('note-cancel').addEventListener('click',()=>{if(sheet)saveDraft(storage,sheetDraft());closeSheet();});
for(const id of ['note-title','note-body'])$(id).addEventListener('input',()=>{if(sheet){saveDraft(storage,sheetDraft());if(sheet.error){sheet.error=null;renderSheet();}}});
window.addEventListener('keydown',event=>{if(event.key==='Escape'&&sheet){event.preventDefault();saveDraft(storage,sheetDraft());closeSheet();}});

// Personal wording: cached once per change; it touches interface copy only.
var wordingCache,wordingMessage;
// Imported wording applies only while the desktop pairing is active. Before that the original copy is shown.
function storedWording(){if(wordingCache===undefined)wordingCache=readVocabulary(storage);return wordingCache;}
function vocabularyEntries(){const stored=storedWording();return ops?ops.entriesFor(connection,stored):stored;}
function renderWording(){const entries=vocabularyEntries(),stored=storedWording();$('wording-clear').disabled=!stored.length;label($('wording-status'),wordingMessage||(entries.length?[entries.length+' wording entries are in use.','而家用緊 '+entries.length+' 個用詞。']:stored.length?[stored.length+' wording entries are saved. They apply only while this browser is paired with the desktop, so the original wording is shown now.','已儲存 '+stored.length+' 個用詞。只會喺呢個瀏覽器同桌面配對時使用，所以而家顯示原本用詞。']:['Original wording is in use.','而家用緊原本用詞。']));}
const wordingErrors={'Use a wording file of 32 KB or less.':['Use a wording file of 32 KB or less.','請用 32 KB 或以下嘅用詞檔案。'],'The file is not valid JSON.':['The file is not valid JSON. Nothing was changed.','檔案唔係有效嘅 JSON，乜都冇改。'],'Include between 1 and 200 entries.':['Include between 1 and 200 entries. Nothing was changed.','要有 1 至 200 個項目，乜都冇改。'],'Each entry needs plain text of 60 characters or fewer.':['Each entry needs plain text of 60 characters or fewer. Nothing was changed.','每個項目都要係 60 個字元以內嘅純文字，乜都冇改。'],'The wording could not be saved in this browser.':['The wording could not be saved in this browser.','呢個瀏覽器儲存唔到用詞。']};
$('wording-import').addEventListener('click',()=>$('wording-file').click());
const wordingRefusals={count:['Drop one wording file at a time. Nothing was changed.','一次只可以放一個用詞檔案，乜都冇改。'],type:['Only a .json wording file can be used. Nothing was changed.','只可以用 .json 用詞檔案，乜都冇改。'],size:wordingErrors['Use a wording file of 32 KB or less.'],unreadable:['The file could not be read.','讀取唔到檔案。']};
const wordingNotice=createNotice({doc:document});
const wordingText=pair=>prefs.language==='bilingual'?t(pair)+' / '+pair[1]:t(pair);
function refuseWording(code,error){const pair=wordingRefusals[code]||wordingErrors[error?.message]||[(error?.message||'The wording file is not valid.')+' Nothing was changed.','用詞檔案無效，乜都冇改。'];wordingMessage=pair;renderWording();wordingNotice.show(wordingText(pair));setTimeout(()=>{if(wordingMessage===pair){wordingMessage=undefined;renderWording();}},5000);}
// One path for the Import button and for a dropped file: validate, store, then say whether the wording applies yet.
function importWordingText(text){const result=saveVocabulary(storage,text);if(result.error)throw new Error(result.error);wordingCache=undefined;const applied=vocabularyEntries().length>0,count=result.entries.length;wordingMessage=applied?[count+' wording entries imported.','已匯入 '+count+' 個用詞。']:[count+' wording entries saved. They apply after this browser is paired with the desktop.','已儲存 '+count+' 個用詞，瀏覽器同桌面配對後就會使用。'];render();if(!applied)wordingNotice.show(wordingText(wordingMessage));return {applied,name:result.displayName};}
const wordingDrop=installWordingDrop({doc:document,maxBytes:32768,celebration:createCelebration({doc:document,neutral:()=>wordingText(['Personal wording applied','已套用個人用詞']),reducedMotion:()=>matchMedia('(prefers-reduced-motion: reduce)').matches}),overlayText:()=>wordingText(['Drop your wording file to apply it','將用詞檔案放喺呢度即可套用']),apply:text=>{if(storedWording().length){confirmDestructive('extension.import-wording',()=>{try{const result=importWordingText(text);if(result.applied)wordingDrop.celebration.show(result.name);}catch(error){refuseWording('invalid',error);}});return null;}const result=importWordingText(text);return result.applied?{name:result.name}:null;},refuse:refuseWording,cues:{applied:()=>sound.play('success'),refused:()=>sound.play('refused')}});
$('wording-file').addEventListener('change',()=>{const file=$('wording-file').files?.[0];$('wording-file').value='';if(!file)return;if(file.size>32768){refuseWording('size');return;}const reader=new FileReader();reader.onload=()=>{const text=String(reader.result);const apply=()=>{try{const result=importWordingText(text);if(result.applied)wordingDrop.celebration.show(result.name);}catch(error){refuseWording('invalid',error);}};if(storedWording().length)confirmDestructive('extension.import-wording',apply);else apply();};reader.onerror=()=>refuseWording('unreadable');reader.readAsText(file);});
$('wording-clear').addEventListener('click',()=>confirmDestructive('extension.clear-wording',()=>{clearVocabulary(storage);wordingCache=undefined;wordingMessage=['Original wording restored.','已恢復原本用詞。'];render();}));

// Scheduled changes: dated theme or language changes in this computer's time zone; missed ones run when the workspace next opens.
var scheduleMessage;
// Functions, not constants: render() reaches these during start-up, before this point runs.
function scheduleName(field){return {theme:copy.theme,language:['Language','語言']}[field];}
function valueName(value){return {system:copy.system,light:copy.light,dark:copy.dark,en:['English','英文'],yue:['Cantonese','廣東話'],bilingual:['English and Cantonese','英文同廣東話']}[value];}
function localTime(iso){const date=new Date(iso),pad=value=>String(value).padStart(2,'0');return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+' '+pad(date.getHours())+':'+pad(date.getMinutes());}
function renderSchedules(){const field=$('schedule-field').value||'theme',select=$('schedule-value'),current=select.value;label($('schedule-zone'),['Times use this computer\'s time zone: '+timeZoneLabel()+'.','時間跟呢部電腦嘅時區：'+timeZoneLabel()+'。']);$('schedule-field').label=t(['Setting','設定']);select.label=t(['Value','數值']);$('schedule-at').label=t(['When','時間']);select.replaceChildren(...SCHEDULE_VALUES[field].map(value=>{const option=document.createElement('md-select-option');option.value=value;const headline=document.createElement('div');headline.slot='headline';headline.textContent=t(valueName(value));option.append(headline);if(value===current||(!SCHEDULE_VALUES[field].includes(current)&&value===SCHEDULE_VALUES[field][0]))option.selected=true;return option;}));if(!SCHEDULE_VALUES[field].includes(current))select.value=SCHEDULE_VALUES[field][0];const list=readSchedules(storage);$('schedule-list').replaceChildren(...list.map(item=>{const row=document.createElement('article');row.className='history-entry';const text=document.createElement('p');text.textContent=t(scheduleName(item.field))+' → '+t(valueName(item.value))+' · '+localTime(item.at);const cancel=document.createElement('md-text-button');cancel.textContent=t(['Cancel','取消']);cancel.addEventListener('click',()=>confirmDestructive('extension.cancel-schedule',()=>{scheduleMessage=cancelSchedule(storage,item.id)?['Scheduled change cancelled.','已取消預定改動。']:['That change was already gone.','嗰個改動早已唔喺度。'];renderSchedules();}));row.append(text,cancel);return row;}));label($('schedule-status'),scheduleMessage||(list.length?[list.length===1?'1 change scheduled.':list.length+' changes scheduled.','已預定 '+list.length+' 個改動。']:['No changes are scheduled.','未有預定改動。']));}
const scheduleErrors={'Choose a setting and a value.':['Choose a setting and a value.','請揀設定同數值。'],'Choose a date and time.':['Choose a date and time.','請揀日期同時間。'],'Choose a time at least one minute from now.':['Choose a time at least one minute from now.','請揀最少一分鐘之後嘅時間。'],'Cancel a scheduled change first; 20 is the limit.':['Cancel a scheduled change first; 20 is the limit.','最多 20 個，請先取消一個。'],'Another change to this setting is already scheduled for that minute.':['Another change to this setting is already scheduled for that minute.','同一分鐘已經預定咗呢個設定嘅另一個改動。'],'The schedule could not be saved in this browser.':['The schedule could not be saved in this browser.','呢個瀏覽器儲存唔到預定。']};
$('schedule-field').addEventListener('change',()=>renderSchedules());
$('schedule-add').addEventListener('click',()=>{const local=String($('schedule-at').value||''),when=local?new Date(local):null,result=addSchedule(storage,{field:$('schedule-field').value||'theme',value:$('schedule-value').value,at:when&&!Number.isNaN(when.getTime())?when.toISOString():''});scheduleMessage=result.error?scheduleErrors[result.error]||[result.error,result.error]:['Scheduled for '+localTime(result.schedule.at)+'.','已預定喺 '+localTime(result.schedule.at)+'。'];renderSchedules();});
function runDueSchedules(){const due=takeDue(storage);if(!due.length)return;for(const item of due)update({[item.field]:item.value});const overdue=due.filter(item=>item.overdue);scheduleMessage=overdue.length?['Applied '+due.length+' scheduled changes, including '+overdue.length+' missed while this workspace was closed (earliest due '+localTime(overdue[0].at)+').','已套用 '+due.length+' 個預定改動，其中 '+overdue.length+' 個係工作區關閉期間錯過咗（最早應該喺 '+localTime(overdue[0].at)+'）。']:['Applied '+due.length+' scheduled changes.','已套用 '+due.length+' 個預定改動。'];renderSchedules();}
runDueSchedules();if(typeof setInterval==='function')setInterval(runDueSchedules,30000);

// Offline documentation: the full bundled catalogue, searchable, with internal links routed inside the workspace.
var docsCurrent=null,docsAnchor='';
function docsForLanguage(){const documents=Array.isArray(docsCatalog?.documents)?docsCatalog.documents:[];const twin=row=>row.source.endsWith('.zh-HK.md');if(prefs.language!=='yue')return documents.filter(row=>!twin(row));const byBase=new Map(documents.filter(twin).map(row=>[row.source.replace('.zh-HK.md','.md'),row]));return documents.filter(row=>!twin(row)).map(row=>byBase.get(row.source)||row);}
function openDoc(id,anchor=''){docsCurrent=id;docsAnchor=anchor||'';renderDocs();const article=$('docs-article');if(docsAnchor)article.querySelector?.('#'+(globalThis.CSS?.escape?CSS.escape(docsAnchor):docsAnchor))?.scrollIntoView?.({block:'start'});else article.focus?.();}
function renderDocs(){const all=docsForLanguage(),query=String($('docs-search').value||'').trim().toLowerCase(),found=query?all.filter(row=>(row.title+' '+row.markdown).toLowerCase().includes(query)):all,shown=found.slice(0,80);$('docs-search').label=t(['Search documentation','搜尋說明文件']);label($('docs-count'),!all.length?['Documentation is unavailable in this build.','呢個組建冇說明文件。']:[found.length+' of '+all.length+' articles'+(found.length>shown.length?', first '+shown.length+' shown':''),'共 '+all.length+' 篇文章，搵到 '+found.length+' 篇'+(found.length>shown.length?'，顯示頭 '+shown.length+' 篇':'')]);if(!docsCurrent||!(docsCatalog?.documents||[]).some(row=>row.id===docsCurrent))docsCurrent=(all.find(row=>['docs/features/README.md','docs/features/README.zh-HK.md'].includes(row.source))||all.find(row=>row.source==='README.md')||all[0])?.id||null;$('docs-list').replaceChildren(...shown.map(row=>{const item=document.createElement('md-list-item');item.type='button';item.textContent=row.title;if(row.id===docsCurrent)item.setAttribute('data-current','');else item.removeAttribute?.('data-current');item.addEventListener('click',()=>openDoc(row.id));return item;}));const article=$('docs-article'),row=(docsCatalog?.documents||[]).find(item=>item.id===docsCurrent);article.replaceChildren();if(row)renderMarkdown(article,row.markdown,{catalog:docsCatalog,source:row.source,headings:row.headings,translate:value=>value,open:openDoc});}
$('docs-search').addEventListener('input',()=>renderDocs());

// Narration: the browser speech engine reads the open tab's headings, statuses and controls; it stops on Escape and on tab changes.
var narrationMessage;
function speechEngine(){return globalThis.speechSynthesis||null;}
function renderNarration(){const synth=speechEngine(),settings=readNarration(storage),voices=voicesFor(synth?.getVoices?.()||[],prefs.language),select=$('narration-voice');select.label=t(['Voice','聲音']);$('narration-rate').setAttribute('aria-label',t(copy.narrationRate));select.replaceChildren(...[{name:'',label:t(['Browser default voice','瀏覽器預設聲音'])},...voices.map(voice=>({name:voice.name,label:voice.name+' ('+voice.lang+')'}))].map(entry=>{const option=document.createElement('md-select-option');option.value=entry.name;const headline=document.createElement('div');headline.slot='headline';headline.textContent=entry.label;option.append(headline);if(entry.name===settings.voice)option.selected=true;return option;}));select.value=voices.some(voice=>voice.name===settings.voice)?settings.voice:'';$('narration-rate').value=settings.rate;$('narration-read').disabled=!synth;$('narration-stop').disabled=!synth;label($('narration-status'),narrationMessage||(synth?['Narration reads the open tab aloud. Escape or Stop reading ends it.','朗讀會讀出打開咗嘅分頁，撳 Escape 或者「停止朗讀」就會停。']:['Speech is not available in this browser.','呢個瀏覽器冇語音功能。']));}
function narrationItems(){const panel=$(prefs.tab==='home'?'home-view':'panel-'+prefs.tab);if(!panel?.querySelectorAll)return [];const kindOf=node=>/^h[1-4]$/.test(node.localName)?'heading':node.getAttribute?.('role')==='status'?'text':node.localName==='md-primary-tab'?'tab':/text-field|select/.test(node.localName)?'field':/switch|checkbox/.test(node.localName)?'switch':node.localName==='a'?'link':'button';return [...panel.querySelectorAll('h2,h3,h4,[role=status],md-filled-button,md-outlined-button,md-text-button,md-list-item,md-outlined-text-field,md-outlined-select,md-switch,md-checkbox,a,button')].filter(node=>!node.closest('[hidden]')).map(node=>({kind:kindOf(node),text:node.label||node.getAttribute?.('aria-label')||node.textContent,disabled:Boolean(node.disabled)}));}
function readCurrentTab(){const synth=speechEngine();if(!synth){narrationMessage=['Speech is not available in this browser.','呢個瀏覽器冇語音功能。'];renderNarration();return;}const settings=readNarration(storage),voice=(synth.getVoices?.()||[]).find(item=>item.name===settings.voice)||null,roles=prefs.language==='yue'?{button:'按鈕',tab:'分頁',link:'連結',field:'欄位',switch:'開關'}:undefined,script=narrationScript(narrationItems(),roles);speak(synth,script,{voice,rate:settings.rate,lang:prefs.language==='yue'?'zh-HK':'en'});narrationMessage=['Reading '+script.length+' items from this tab.','而家朗讀呢個分頁嘅 '+script.length+' 項。'];renderNarration();}
function stopReading(){stopSpeech(speechEngine());narrationMessage=['Reading stopped.','已停止朗讀。'];renderNarration();}
$('narration-voice').addEventListener('change',()=>{saveNarration(storage,{...readNarration(storage),voice:$('narration-voice').value});renderNarration();});
for(const name of ['change','input'])$('narration-rate').addEventListener(name,()=>{saveNarration(storage,{...readNarration(storage),rate:Number($('narration-rate').value)||1});});
$('narration-read').addEventListener('click',readCurrentTab);$('narration-stop').addEventListener('click',stopReading);
window.addEventListener('keydown',event=>{if(event.altKey&&!event.ctrlKey&&!event.metaKey&&(event.key==='r'||event.key==='R')){event.preventDefault();readCurrentTab();}else if(event.key==='Escape'&&speechEngine()?.speaking)stopReading();});

// Support tickets: written, edited and tracked locally; exported only when the user chooses.
var ticketDraft,ticketMessage;
function draftTicket(){if(!ticketDraft)ticketDraft={id:null,attachments:[]};return ticketDraft;}
function ticketDiagnostics(){return diagnosticsText({version:chrome.runtime.getManifest().version,sourceCommit:provenance?.sourceCommit||null,language:prefs.language,theme:prefs.theme,userAgent:globalThis.navigator?.userAgent||'unknown'});}
const ticketErrors={'Enter a title.':['Enter a title.','請輸入標題。'],'Describe what happened.':['Describe what happened.','請描述發生咗乜事。'],'Choose a category.':['Choose a category.','請揀類別。'],'Attach at most 3 files.':['Attach at most 3 files.','最多附加 3 個檔案。'],'Attach PNG, JPEG, WebP, text or JSON files.':['Attach PNG, JPEG, WebP, text or JSON files.','只可以附加 PNG、JPEG、WebP、文字或者 JSON 檔案。'],'Attach files of 200 KB or less.':['Attach files of 200 KB or less.','附加檔案要 200 KB 或以下。']};
function ticketError(message){return ticketErrors[message]||[message,message];}
function renderTickets(){const draft=draftTicket();$('ticket-title').label=t(['Title','標題']);$('ticket-category').label=t(['Category','類別']);$('ticket-description').label=t(['What happened','發生咗乜事']);$('ticket-status-field').label=t(['Status','狀態']);$('ticket-diagnostics-text').textContent=ticketDiagnostics();$('ticket-attach').disabled=draft.attachments.length>=3;label($('ticket-save'),draft.id?['Save changes','儲存改動']:copy.ticketSave);$('ticket-attachments').replaceChildren(...draft.attachments.map((file,index)=>{const row=document.createElement('article');row.className='history-entry';const text=document.createElement('p');text.textContent=file.name+' · '+Math.ceil(file.size/1024)+' KB';const remove=document.createElement('md-text-button');remove.textContent=t(['Remove','移除']);remove.addEventListener('click',()=>{draft.attachments.splice(index,1);renderTickets();});row.append(text,remove);return row;}));const tickets=readTickets(storage),names={problem:['Problem','問題'],question:['Question','查詢'],suggestion:['Suggestion','建議'],open:['Open','處理中'],waiting:['Waiting','等待中'],closed:['Closed','已完成']};$('ticket-list').replaceChildren(...tickets.map(ticket=>{const row=document.createElement('article');row.className='note-entry ticket-entry';const text=document.createElement('div');const heading=document.createElement('h3');heading.textContent=ticket.title;const meta=document.createElement('p');meta.textContent=t(names[ticket.category])+' · '+t(names[ticket.status])+' · '+ticket.updatedAt.slice(0,16).replace('T',' ')+' UTC'+(ticket.attachments.length?' · '+ticket.attachments.length+' '+t(['attachments','個附件']):'');text.append(heading,meta);const actions=document.createElement('div');actions.className='actions';for(const [pair,run] of [[['Edit','編輯'],()=>{ticketDraft={id:ticket.id,attachments:[...ticket.attachments]};$('ticket-title').value=ticket.title;$('ticket-description').value=ticket.description;$('ticket-category').value=ticket.category;$('ticket-status-field').value=ticket.status;$('ticket-diagnostics').checked=ticket.diagnostics;ticketMessage=['Editing “'+ticket.title+'”.','編輯緊「'+ticket.title+'」。'];renderTickets();}],[['Export','匯出'],()=>{const url=URL.createObjectURL(new Blob([ticketExport(ticket,ticketDiagnostics())],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='support-ticket.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);ticketMessage=['Exported “'+ticket.title+'”'+(ticket.diagnostics?' with diagnostics.':' without diagnostics.'),'已匯出「'+ticket.title+'」'+(ticket.diagnostics?'，包括診斷資料。':'，冇包括診斷資料。')];renderTickets();}],[['Delete','刪除'],()=>confirmDestructive('extension.delete-ticket',()=>{deleteTicket(storage,ticket.id);if(draftTicket().id===ticket.id)ticketDraft=null;ticketMessage=['Ticket deleted.','已刪除個案。'];renderTickets();},['“'+ticket.title+'”.','「'+ticket.title+'」。'])]]){const button=document.createElement('md-text-button');button.textContent=t(pair);button.addEventListener('click',run);actions.append(button);}row.append(text,actions);return row;}));label($('ticket-status'),ticketMessage||(tickets.length?[tickets.length+(tickets.length===1?' ticket.':' tickets.'),'共 '+tickets.length+' 個個案。']:['No tickets yet.','未有個案。']));}
$('ticket-attach').addEventListener('click',()=>$('ticket-file').click());
$('ticket-file').addEventListener('change',()=>{const file=$('ticket-file').files?.[0],draft=draftTicket(),problem=checkAttachment(file,draft.attachments);$('ticket-file').value='';if(problem){ticketMessage=ticketError(problem);renderTickets();return;}const reader=new FileReader();reader.onload=()=>{draft.attachments.push({name:String(file.name||'attachment').slice(0,120),type:file.type,size:file.size,dataUrl:String(reader.result)});ticketMessage=['Attached '+file.name+'.','已附加 '+file.name+'。'];renderTickets();};reader.readAsDataURL(file);});
$('ticket-save').addEventListener('click',()=>{const draft=draftTicket(),result=saveTicket(storage,{id:draft.id,title:$('ticket-title').value,description:$('ticket-description').value,category:$('ticket-category').value||'problem',status:$('ticket-status-field').value||'open',diagnostics:Boolean($('ticket-diagnostics').checked),attachments:draft.attachments});if(result.error){ticketMessage=ticketError(result.error);renderTickets();return;}ticketMessage=[(draft.id?'Saved changes to “':'Saved “')+result.ticket.title+'”.','已儲存「'+result.ticket.title+'」。'];clearTicketForm();});
function clearTicketForm(){ticketDraft=null;$('ticket-title').value='';$('ticket-description').value='';$('ticket-category').value='problem';$('ticket-status-field').value='open';$('ticket-diagnostics').checked=false;renderTickets();}
$('ticket-clear').addEventListener('click',()=>{ticketMessage=null;clearTicketForm();});

// Screen recording: the browser's own picker chooses the surface; saving needs an explicit privacy review.
var recorder,recordingStream,recordingChunks,recordingUrl,recordingMessage;
function renderRecording(){const active=recorder?.state==='recording',ready=Boolean(recordingUrl);$('recording-start').disabled=active||ready;$('recording-stop').disabled=!active;$('recording-preview').hidden=!ready;$('recording-reviewed').disabled=!ready;if(!ready)$('recording-reviewed').checked=false;$('recording-save').disabled=!ready||!$('recording-reviewed').checked;$('recording-discard').disabled=!ready;label($('recording-status'),recordingMessage||(active?['Recording. Choose Stop recording or stop sharing in the browser to finish.','錄緊。撳「停止錄影」或者喺瀏覽器停止分享就會完成。']:ready?['Watch the recording, confirm it shows nothing private, then save it.','睇一次錄影，確認冇私人資料，然後先儲存。']:['No recording.','未有錄影。']));}
function finishRecording(){if(recorder?.state==='recording')recorder.stop();for(const track of recordingStream?.getTracks?.()||[])track.stop();}
$('recording-start').addEventListener('click',async()=>{const devices=globalThis.navigator?.mediaDevices;if(!devices?.getDisplayMedia||typeof MediaRecorder!=='function'){recordingMessage=['Screen recording is not available in this browser.','呢個瀏覽器唔支援螢幕錄影。'];renderRecording();return;}try{recordingStream=await devices.getDisplayMedia({video:true,audio:false});}catch{recordingMessage=['Recording did not start because no tab or window was chosen.','冇揀分頁或者視窗，所以冇開始錄影。'];renderRecording();return;}recordingChunks=[];recorder=new MediaRecorder(recordingStream);recorder.ondataavailable=event=>{if(event.data?.size)recordingChunks.push(event.data);};recorder.onstop=()=>{recordingUrl=URL.createObjectURL(new Blob(recordingChunks,{type:'video/webm'}));$('recording-preview').src=recordingUrl;recordingMessage=null;renderRecording();};for(const track of recordingStream.getTracks?.()||[])track.addEventListener?.('ended',finishRecording);recorder.start();recordingMessage=null;renderRecording();});
$('recording-stop').addEventListener('click',finishRecording);
$('recording-reviewed').addEventListener('change',renderRecording);
$('recording-save').addEventListener('click',()=>{if(!recordingUrl||!$('recording-reviewed').checked)return;const link=document.createElement('a');link.href=recordingUrl;link.download='screen-recording.webm';link.click();recordingMessage=['Recording saved to this computer.','錄影已經儲存喺呢部電腦。'];renderRecording();});
$('recording-discard').addEventListener('click',()=>confirmDestructive('extension.discard-recording',()=>{if(recordingUrl)URL.revokeObjectURL(recordingUrl);recordingUrl=null;recorder=null;recordingMessage=['Recording discarded.','已捨棄錄影。'];renderRecording();}));

// Links in notes: https links open in a new tab without a referrer or opener; anything else stays plain text and says why.
function noteBodyParts(text){return linkParts(text).map(part=>{if(part.text!==undefined)return document.createTextNode(part.text);if(part.safe){const link=document.createElement('a');link.href=part.link;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.textContent=part.link;return link;}const blocked=document.createElement('span');blocked.className='link-unavailable';blocked.textContent=part.link+' '+t(['(only secure https links open)','（只會打開安全嘅 https 連結）']);return blocked;});}

// Dim sum catalogue: loaded from GitHub only on request, cached for a day, searched locally; illustrations load one at a time.
var dimsumCatalog,dimsumPhotos,dimsumMessage,dimsumSelected,dimsumLimit,dimsumMineOnly;
const DAY=86400000;
async function cachedJson(url,force){const cache=await globalThis.caches?.open?.('mfe-dimsum-v1').catch(()=>null);if(cache&&!force){const hit=await cache.match(url);const fetchedAt=Date.parse(hit?.headers?.get?.('x-mfe-fetched-at')||'');if(hit&&Date.now()-fetchedAt<DAY)return {json:await hit.json(),fetchedAt:new Date(fetchedAt).toISOString(),cached:true};}const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const body=await response.text();const now=new Date().toISOString();if(cache)await cache.put(url,new Response(body,{headers:{'content-type':'application/json','x-mfe-fetched-at':now}})).catch(()=>{});return {json:JSON.parse(body),fetchedAt:now,cached:false};}
async function loadDimsum(force=false){dimsumMessage=['Loading the catalogue from GitHub…','由 GitHub 載入緊目錄…'];$('dimsum-load').disabled=true;renderDimsum();try{const catalog=await cachedJson(CATALOG_URL,force),normalised=normaliseCatalog(catalog.json);if(!normalised||!normalised.dishes.length)throw new Error('empty');let photos=new Map(),photoNote=null;try{photos=photoMap((await cachedJson(RELEASES_URL,force)).json);}catch{photoNote=['Illustrations are unavailable right now; dish details still work.','插圖暫時用唔到，菜式資料照樣可以睇。'];}dimsumCatalog=normalised;dimsumPhotos=photos;dimsumLimit=50;dimsumMessage=photoNote||[normalised.total+' dishes loaded'+(catalog.cached?' from the copy kept on '+catalog.fetchedAt.slice(0,16).replace('T',' ')+' UTC.':' from GitHub.'),'已載入 '+normalised.total+' 款菜式'+(catalog.cached?'（用 '+catalog.fetchedAt.slice(0,16).replace('T',' ')+' UTC 保存嘅副本）。':'（由 GitHub 載入）。')];}catch{dimsumMessage=['The catalogue could not be loaded. Check the connection and try again; nothing else in the workspace needs the network.','載入唔到目錄。請檢查網絡再試；工作區其他功能都唔使網絡。'];}$('dimsum-load').disabled=false;renderDimsum();}
function dishName(dish){return prefs.language==='yue'?(dish.name.zhHant||dish.name.en):prefs.language==='bilingual'&&dish.name.zhHant?dish.name.en+' · '+dish.name.zhHant:dish.name.en;}
function renderDimsum(){const loaded=Boolean(dimsumCatalog);$('dimsum-browser').hidden=!loaded;$('dimsum-refresh').disabled=!loaded;label($('dimsum-status'),dimsumMessage||['The catalogue has not been loaded in this session.','今次未載入目錄。']);if(!loaded)return;const favourites=readFavourites(storage),select=$('dimsum-category'),current=select.value||'';$('dimsum-search').label=t(['Search dishes','搜尋菜式']);select.label=t(['Category','類別']);select.replaceChildren(...['',...categories(dimsumCatalog.dishes)].map(value=>{const option=document.createElement('md-select-option');option.value=value;const headline=document.createElement('div');headline.slot='headline';headline.textContent=value?value.replace(/-/g,' '):t(['All categories','所有類別']);option.append(headline);if(value===current)option.selected=true;return option;}));$('dimsum-mine').setAttribute('aria-pressed',String(Boolean(dimsumMineOnly)));label($('dimsum-mine'),dimsumMineOnly?['Show all dishes','顯示所有菜式']:['Show my list','顯示我嘅清單']);const found=searchDishes(dimsumCatalog.dishes,{query:$('dimsum-search').value||'',category:current,only:dimsumMineOnly?favourites:null}),limit=dimsumLimit||50,shown=found.slice(0,limit);label($('dimsum-count'),[found.length+' of '+dimsumCatalog.total+' dishes','共 '+dimsumCatalog.total+' 款，搵到 '+found.length+' 款']);$('dimsum-more').hidden=found.length<=limit;$('dimsum-list').replaceChildren(...shown.map(dish=>{const item=document.createElement('md-list-item');item.type='button';item.textContent=dishName(dish);if(favourites.has(dish.id)){/* A dish on the list ends with the filled star symbol; its name says so for assistive technology. */const star=document.createElementNS('http://www.w3.org/2000/svg','svg'),shape=document.createElementNS('http://www.w3.org/2000/svg','path');star.setAttribute('viewBox','0 -960 960 960');star.setAttribute('slot','end');star.setAttribute('aria-hidden','true');star.setAttribute('class','dimsum-favourite');shape.setAttribute('fill','currentColor');shape.setAttribute('d','M480-269 294-157q-8 5-17 4.5t-16-5.5q-7-5-10.5-13t-1.5-18l49-212-164-143q-8-7-9.5-15.5t.5-16.5q2-8 9-13.5t17-6.5l217-19 84-200q4-9 12-13.5t16-4.5q8 0 16 4.5t12 13.5l84 200 217 19q10 1 17 6.5t9 13.5q2 8 .5 16.5T826-544L662-401l49 212q2 10-1.5 18T699-158q-7 5-16 5.5t-17-4.5L480-269Z');star.append(shape);item.append(star);item.setAttribute('aria-label',dishName(dish)+', '+t(['On my list','喺我嘅清單']));}if(dish.id===dimsumSelected)item.setAttribute('data-current','');item.addEventListener('click',()=>{dimsumSelected=dish.id;renderDimsum();$('dimsum-detail').focus?.();});return item;}));renderDish(favourites);}
function renderDish(favourites){const host=$('dimsum-detail'),dish=dimsumCatalog?.dishes.find(item=>item.id===dimsumSelected);host.replaceChildren();if(!dish){const hint=document.createElement('p');label(hint,['Choose a dish to see its description and illustration.','揀一款菜式睇描述同插圖。']);host.append(hint);return;}const heading=document.createElement('h1');heading.textContent=dishName(dish);const meta=document.createElement('p');meta.textContent=[dish.jyutping,dish.category.replace(/-/g,' '),dish.subcategory].filter(Boolean).join(' · ');const description=document.createElement('p');description.textContent=prefs.language==='yue'?(dish.description.yue||dish.description.en):prefs.language==='bilingual'?[dish.description.en,dish.description.yue].filter(Boolean).join(' '):dish.description.en;host.append(heading,meta,description);for(const [pair,values] of [[['Ingredients','材料'],dish.ingredients],[['Allergens','致敏原'],dish.allergens],[['Dietary notes','飲食備註'],dish.dietaryTags]]){if(!values.length)continue;const line=document.createElement('p');line.textContent=t(pair)+': '+values.join(', ');host.append(line);}const photo=dish.imageFile?dimsumPhotos?.get(dish.imageFile):null;if(photo){const figure=document.createElement('figure');figure.className='dimsum-figure';const image=document.createElement('img');image.src=photo.url;image.alt=prefs.language==='yue'?(dish.alt.yue||dish.alt.en):dish.alt.en||dishName(dish);image.referrerPolicy='no-referrer';image.loading='lazy';image.decoding='async';const caption=document.createElement('figcaption');label(caption,['Generated illustration from the public dim sum catalogue ('+photo.release+'), not a photograph of a real dish.','公開點心目錄嘅生成插圖（'+photo.release+'），唔係真實菜式相片。']);image.addEventListener('error',()=>{figure.replaceChildren();const missing=document.createElement('p');label(missing,['The illustration could not be loaded.','插圖載入唔到。']);figure.append(missing);});figure.append(image,caption);host.append(figure);}else{const missing=document.createElement('p');missing.className='dimsum-missing';label(missing,['No illustration has been published for this dish yet.','呢款菜式暫時未有插圖。']);host.append(missing);}const toggle=document.createElement('md-outlined-button');label(toggle,favourites.has(dish.id)?['Remove from my list','由我嘅清單移除']:['Add to my list','加入我嘅清單']);toggle.addEventListener('click',()=>{const result=toggleFavourite(storage,dish.id);if(result.error)dimsumMessage=[result.error,result.error];renderDimsum();});host.append(toggle);}
$('dimsum-load').addEventListener('click',()=>void loadDimsum(false));$('dimsum-refresh').addEventListener('click',()=>void loadDimsum(true));
$('dimsum-search').addEventListener('input',()=>{dimsumLimit=50;renderDimsum();});$('dimsum-category').addEventListener('change',()=>{dimsumLimit=50;renderDimsum();});
$('dimsum-mine').addEventListener('click',()=>{dimsumMineOnly=!dimsumMineOnly;dimsumLimit=50;renderDimsum();});$('dimsum-more').addEventListener('click',()=>{dimsumLimit=(dimsumLimit||50)+50;renderDimsum();});

// Release code name: fetched from the public release list only when the button is chosen; text nodes and one image element, never markup strings.
// var, not let or const: render() runs before this point during start-up.
var releaseState=null;
var RELEASE_TIMEOUT=10000;
function releaseDetail(release,heading){
 const body=String(release.body||''),name=parseReleaseCodeName(body),photo=parsePhotoUrl(body),page=releasePageUrl(release);
 $('release-result').hidden=false;label($('release-tag'),[heading[0]+release.tag_name,heading[1]+release.tag_name]);
 label($('release-name'),name?['Code name: '+name.english+' / '+name.chinese,'代號：'+name.english+' / '+name.chinese]:['This release lists no code name.','呢個發行版本冇列出代號。']);
 const figure=$('release-figure');figure.replaceChildren();figure.hidden=!photo;
 if(photo){const image=document.createElement('img');image.src=photo;image.alt=name?(prefs.language==='yue'?name.chinese:name.english):'';image.referrerPolicy='no-referrer';image.loading='lazy';image.decoding='async';const caption=document.createElement('figcaption');label(caption,['Dish photo linked from the release notes; it is not a photograph of this build.','菜式相片連結自發行說明，並非呢個組建嘅相片。']);image.addEventListener('error',()=>{figure.replaceChildren();const missing=document.createElement('p');label(missing,['The photo could not be loaded.','相片載入唔到。']);figure.append(missing);});figure.append(image,caption);}
 const link=$('release-link');link.hidden=!page;if(page){link.href=page;label(link,['Open the release on GitHub','喺 GitHub 打開發行頁面']);}
 const installer=installerAsset(release),download=$('release-installer');download.hidden=!installer;if(installer){const megabytes=(installer.size/1048576).toFixed(1);download.href=installer.url;label(download,['Download the desktop installer for '+release.tag_name+' ('+megabytes+' MB). It also carries these extension files.','下載 '+release.tag_name+' 嘅桌面安裝程式（'+megabytes+' MB），入面亦都有呢套擴充功能檔案。']);}
}
function renderRelease(){
 const check=$('release-check');if(!check)return;const state=releaseState;
 check.disabled=state?.phase==='loading';
 label($('release-status'),!state?['Releases have not been checked in this session.','今次未檢查發行版本。']:state.message||['','']);
 if(!state||!state.result){$('release-result').hidden=true;return;}
 const outcome=state.result;
 if(outcome.state==='matched')releaseDetail(outcome.release,['Release ','發行版本 ']);
 else if(outcome.latest)releaseDetail(outcome.latest,['Latest published (not this build): ','最新已發佈（唔係呢個組建）：']);
 else $('release-result').hidden=true;
}
async function checkReleases(){
 if(releaseState?.phase==='loading')return;
 releaseState={phase:'loading',message:['Checking GitHub releases…','檢查緊 GitHub 發行版本…'],result:null};renderRelease();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),RELEASE_TIMEOUT);
 try{
  const response=await fetch(RELEASES_API,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:controller.signal});
  if(response.status===403||response.status===429){releaseState={phase:'error',message:['GitHub is limiting requests right now. Try again in a while.','GitHub 暫時限制咗請求，請稍後再試。'],result:null};return;}
  if(!response.ok)throw new Error('HTTP '+response.status);
  const text=await response.text();if(text.length>2000000)throw new Error('too large');
  const releases=JSON.parse(text);if(!Array.isArray(releases))throw new Error('unexpected');
  const version=provenance?.version||chrome.runtime.getManifest().version,commit=provenance&&provenance.sourceModified===false?provenance.sourceCommit:null,result=matchRelease(releases,version,commit);
  releaseState={phase:'done',result,message:result.state==='matched'?['The published release for this build was found.','搵到呢個組建對應嘅已發佈版本。']:result.latest?['No published release matches this build (version '+version+'). The newest published release is shown instead and is not this build.','冇已發佈版本對應呢個組建（版本 '+version+'）。改為顯示最新已發佈版本，佢唔係呢個組建。']:['No published release was found, and none matches this build (version '+version+').','搵唔到任何已發佈版本，亦冇版本對應呢個組建（版本 '+version+'）。']};
 }catch{
  releaseState={phase:'error',message:['Releases could not be checked. Check the connection and try again; nothing else in the workspace needs the network.','檢查唔到發行版本。請檢查網絡再試；工作區其他功能都唔使網絡。'],result:null};
 }finally{clearTimeout(timer);renderRelease();}
}
$('release-check').addEventListener('click',()=>void checkReleases());

// Feature coverage: the bundled inventory record, filtered locally. A status is a record, never proof of delivery.
var coverageStatus='';
var coverageKey='';
function coverageStatusCopy(){return {implemented:['Implemented (recorded)','已記錄為實作'],unverified:['Unverified','未驗證'],missing:['Missing','欠缺'],'not-applicable':['Not applicable','不適用']};}
function coverageRows(){return Array.isArray(coverage?.rows)?coverage.rows:[];}
function statusName(status){return t(coverageStatusCopy()[status]||[status,status]);}
function renderCoverage(){
 const select=$('coverage-status');if(!select)return;const rows=coverageRows(),counts=coverage?.counts||{},statuses=Object.keys(counts).sort();
 $('coverage-search').label=t(['Search coverage','搜尋涵蓋']);select.label=t(['Status','狀態']);$('coverage-list').setAttribute('aria-label',t(['Feature coverage','功能涵蓋']));
 const commit=typeof coverage?.sourceCommit==='string'?coverage.sourceCommit.slice(0,12):'';
 label($('coverage-counts'),rows.length?[rows.length+' records'+(commit?' from commit '+commit:'')+': '+statuses.map(status=>counts[status]+' '+(coverageStatusCopy()[status]||[status])[0].toLowerCase()).join(', ')+'.',rows.length+' 項紀錄'+(commit?'（提交 '+commit+'）':'')+'：'+statuses.map(status=>counts[status]+' '+(coverageStatusCopy()[status]||[status,status])[1]).join('、')+'。']:['The coverage record is unavailable in this build.','呢個組建冇涵蓋紀錄。']);
 const key=prefs.language+'|'+statuses.map(status=>status+counts[status]).join(',');
 if(key!==coverageKey){coverageKey=key;const options=['',...statuses].map(value=>{const option=document.createElement('md-select-option');option.value=value;const headline=document.createElement('div');headline.slot='headline';headline.textContent=value?statusName(value)+' ('+counts[value]+')':t(['All statuses','所有狀態'])+' ('+rows.length+')';option.append(headline);return option;});select.replaceChildren(...options);select.value=coverageStatus||'';
  /* Select after the options are connected so the field shows the chosen status. */
  void Promise.resolve(select.updateComplete).then(()=>{const index=Array.from(select.children||[]).findIndex(item=>item.value===(coverageStatus||''));if(index>=0&&typeof select.selectIndex==='function')select.selectIndex(index);});}
 renderCoverageList();
}
function renderCoverageList(){
 const rows=coverageRows(),query=String($('coverage-search').value||'').trim().toLowerCase(),shown=rows.filter(row=>(!coverageStatus||row.status===coverageStatus)&&(!query||(row.id+' '+row.status+' '+row.reason).toLowerCase().includes(query)));
 label($('coverage-shown'),rows.length?['Showing '+shown.length+' of '+rows.length+' records.','顯示 '+rows.length+' 項之中嘅 '+shown.length+' 項。']:['','']);
 $('coverage-list').replaceChildren(...shown.map(row=>{const item=document.createElement('md-list-item'),headline=document.createElement('div'),detail=document.createElement('div'),chip=document.createElement('span');item.className='coverage-row';headline.slot='headline';headline.textContent=row.id;detail.slot='supporting-text';detail.lang='en';detail.textContent=row.reason;chip.slot='end';chip.className='status-chip';chip.dataset.status=row.status;chip.textContent=statusName(row.status);item.append(headline,detail,chip);return item;}));
}
$('coverage-search').addEventListener('input',()=>renderCoverageList());
$('coverage-status').addEventListener('change',()=>{coverageStatus=String($('coverage-status').value||'');renderCoverageList();});

// Full notes use the same Markdown renderer as bundled documentation.
var openedNoteId;
function noteReaderTranslation(value){const pairs={'Image unavailable':['Image unavailable','圖片未可用'],'Linked content is not bundled.':['Relative links are unavailable in local notes.','本機筆記唔提供相對連結。'],'Only HTTPS links without credentials can open.':['Only HTTPS links without credentials can open.','只可以打開冇登入資料嘅 HTTPS 連結。'],'No text was provided.':['No text was provided.','未有提供文字。'],'Opens an external website':['Opens an external website','打開外部網站'],'Documentation table':['Note table','筆記表格'],'Details':['Details','詳情']};return pairs[value]?t(pairs[value]):value;}
function renderNoteReader(){const note=readNotes(storage).find(item=>item.id===openedNoteId),reader=$('note-reader');reader.hidden=!note;if(!note){openedNoteId=null;$('note-reader-title').textContent='';$('note-reader-body').replaceChildren();return;}$('note-reader-title').textContent=note.title;renderNoteText($('note-reader-body'),note.body,renderMarkdown,noteReaderTranslation);label($('note-reader-close'),['Close note','關閉筆記']);label($('note-reader-export'),['Export full note','匯出完整筆記']);}
$('note-reader-close').addEventListener('click',()=>{openedNoteId=null;renderNoteReader();$('note-new').focus?.();});
$('note-reader-export').addEventListener('click',()=>{const note=readNotes(storage).find(item=>item.id===openedNoteId);if(!note){renderNoteReader();return;}const url=URL.createObjectURL(new Blob([notesMarkdown([note])],{type:'text/markdown;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='note.md';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});

// Local models: one loopback model server. The host permission is requested on the Connect click, requests go only to
// 127.0.0.1, and the conversation lives in memory for this page only.
var models;
function mstate(){return models??={port:DEFAULT_PORT,server:null,checked:false,installed:[],running:new Set(),message:null,pull:null,pullMessage:null,chat:[],chatAbort:null,chatTail:null,chatMessage:null,deleting:null,copyMessage:null,generation:0};}
var modelErrorCopy={'Use a port from 1024 to 65535.':['Use a port from 1024 to 65535.','請用 1024 至 65535 之間嘅埠。'],'Select a valid local model tag. Cloud models are not supported.':['Select a valid local model tag. Cloud models are not supported.','請輸入有效嘅本機模型標籤，唔支援雲端模型。'],'The request was cancelled.':['The request was cancelled.','已取消要求。'],'The local model server did not answer in time.':['The local model server did not answer in time.','本機模型伺服器喺限時內冇回應。'],'The model stream ended before it finished.':['The model stream ended before it finished.','模型串流未完成就結束咗。'],'Select a model first.':['Select a model first.','請先揀模型。']};
function modelError(error){const text=String(error?.message||''),known=modelErrorCopy[text];if(known)return known;if(error?.kind==='unreachable')return [text,'本機模型伺服器冇運行，或者連唔到埠 '+(/port (\d+)/.exec(text)?.[1]||'')+'。'];if(error?.kind==='http')return [text,'本機模型伺服器回覆 HTTP '+(/HTTP (\d+)/.exec(text)?.[1]||'')+'。'];return [text||'The request did not complete.',error?.kind==='server'?'本機模型伺服器未能完成呢個操作，請檢查模型同伺服器狀態。':error?.kind==='protocol'?'本機模型伺服器傳咗意外嘅資料。':'要求未完成。'];}
function modelCall(action,body,extra={}){return callLocal(action,body,{port:mstate().port,fetchImpl:(...args)=>fetch(...args),...extra});}
function appendAll(node,children){for(const child of children)node.append(child);return node;}
// Rich text: tokens become elements with createElement and textContent only; links open in a new tab without opener or referrer.
function richInline(tokens){return tokens.map(token=>{if(token.type==='text')return document.createTextNode(token.text);const node=document.createElement({code:'code',bold:'strong',italic:'em',link:'a'}[token.type]);if(token.type==='link'){node.href=token.href;node.target='_blank';node.rel='noopener noreferrer';node.referrerPolicy='no-referrer';node.textContent=token.text;}else if(token.type==='code')node.textContent=token.text;else appendAll(node,richInline(token.children));return node;});}
function richBlock(token){
 if(token.type==='paragraph')return appendAll(document.createElement('p'),richInline(token.children));
 if(token.type==='heading')return appendAll(document.createElement('h'+Math.min(6,token.level+3)),richInline(token.children));
 if(token.type==='list'){const list=document.createElement(token.ordered?'ol':'ul');for(const item of token.items)list.append(appendAll(document.createElement('li'),richInline(item)));return list;}
 const box=document.createElement('div'),bar=document.createElement('div'),name=document.createElement('span'),copyCode=document.createElement('md-text-button'),pre=document.createElement('pre'),code=document.createElement('code');box.className='chat-code';bar.className='chat-code-bar';name.textContent=token.lang||t(['Code','程式碼']);label(copyCode,['Copy code','複製程式碼']);copyCode.addEventListener('click',()=>void copyText(token.text));code.textContent=token.text;pre.append(code);bar.append(name);bar.append(copyCode);box.append(bar);box.append(pre);return box;}
function renderRich(host,text){host.replaceChildren(...parseRichText(text).map(richBlock));}
async function copyText(text){const m=mstate();let message;try{await globalThis.navigator.clipboard.writeText(text);message=['Copied to the clipboard.','已複製到剪貼簿。'];}catch{message=['Copying is not available here, so nothing was copied.','呢度用唔到複製，所以冇複製任何嘢。'];}m.copyMessage=message;label($('models-copy-status'),message);if(typeof setTimeout==='function')setTimeout(()=>{if(m.copyMessage===message){m.copyMessage=null;$('models-copy-status').replaceChildren();}},4000);}
function chatEntry(message,last){const m=mstate(),entry=document.createElement('article'),role=document.createElement('p');entry.className='chat-message';entry.dataset.role=message.role;role.className='chat-role';label(role,message.role==='user'?['You','你']:['Model','模型']);entry.append(role);if(message.role==='user'){const body=document.createElement('p');body.className='chat-user-text';body.textContent=message.content;entry.append(body);return entry;}const body=document.createElement('div'),actions=document.createElement('div'),copyReply=document.createElement('md-text-button');body.className='chat-rich';renderRich(body,message.content);actions.className='chat-actions';label(copyReply,['Copy response','複製回覆']);copyReply.addEventListener('click',()=>void copyText(message.content));actions.append(copyReply);entry.append(body);entry.append(actions);if(last)m.chatTail={body,message};return entry;}
function renderChatLog(){const m=mstate(),log=$('chat-log');log.setAttribute('aria-label',t(['Conversation','對話']));m.chatTail=null;log.replaceChildren(...m.chat.map((message,index)=>chatEntry(message,index===m.chat.length-1)));log.scrollTop=log.scrollHeight;}
function updateTail(){const m=mstate();if(!m.chatTail)return;renderRich(m.chatTail.body,m.chatTail.message.content);$('chat-log').scrollTop=$('chat-log').scrollHeight;}
function renderPullProgress(){const m=mstate(),bar=$('models-pull-progress');bar.hidden=!m.pull;if(m.pull){bar.indeterminate=m.pull.fraction===null;bar.value=m.pull.fraction??0;}label($('models-pull-status'),m.pull?['Pulling “'+m.pull.name+'”'+(m.pull.status?': '+m.pull.status:'')+(m.pull.fraction===null?'':' ('+Math.round(m.pull.fraction*100)+'%)')+'.','拉取緊「'+m.pull.name+'」'+(m.pull.status?'：'+m.pull.status:'')+(m.pull.fraction===null?'':'（'+Math.round(m.pull.fraction*100)+'%）')+'。']:m.pullMessage||['Enter a model tag such as llama3.2:3b. Cloud models are not supported.','輸入模型標籤，例如 llama3.2:3b。唔支援雲端模型。']);}
function renderModels(){
 const m=mstate(),streaming=Boolean(m.chatAbort),pulling=Boolean(m.pull);
 $('models-port').label=t(['Port','埠']);$('models-pull-name').label=t(['Model tag','模型標籤']);$('chat-model').label=t(['Model','模型']);$('chat-prompt').label=t(['Message','訊息']);
 $('models-refresh').disabled=!m.server;$('models-pull').disabled=!m.server||pulling;$('models-pull-cancel').disabled=!pulling;$('models-connect').disabled=pulling||streaming;
 label($('models-status'),m.message||(m.server?['Connected: server version '+(m.server.version||'unknown')+' on port '+m.port+'.','已連線：伺服器版本 '+(m.server.version||'未知')+'（埠 '+m.port+'）。']:['Not connected. Choose Connect to allow access to 127.0.0.1 and check the server.','未連線。撳「連線」授予 127.0.0.1 權限同檢查伺服器。']));
 $('models-list').replaceChildren(...(m.installed.length?m.installed.map(model=>{const running=m.running.has(model.name),row=document.createElement('article'),text=document.createElement('p'),name=document.createElement('span'),remove=document.createElement('md-text-button');row.className='history-entry model-row';row.dataset.running=String(running);name.className='model-name';name.textContent=model.name;text.append(name);text.append(document.createTextNode(' · '+formatSize(model.size)+(running?' · '+t(['running','運行中']):'')));remove.textContent=t(['Delete','刪除']);remove.setAttribute('aria-label',t(['Delete','刪除'])+' '+model.name);remove.disabled=pulling;remove.addEventListener('click',()=>confirmDestructive('extension.delete-model',async()=>{const state=mstate();if(!state.server)return;let note;try{await modelCall('delete',{model:model.name});note=['Deleted “'+model.name+'”.','已刪除「'+model.name+'」。'];}catch(error){note=modelError(error);}void refreshModels(note);},['“'+model.name+'”.','「'+model.name+'」。']));row.append(text);row.append(remove);return row;}):[(()=>{const empty=document.createElement('p');label(empty,m.server?['No models are installed. Pull one below.','未安裝任何模型，請喺下面拉取一個。']:['Connect to see the installed models.','連線之後先會顯示已安裝模型。']);return empty;})()]));
 renderPullProgress();
 const select=$('chat-model'),current=select.value||'',chosen=m.installed.some(model=>model.name===current)?current:m.installed[0]?.name||'';select.replaceChildren(...m.installed.map(model=>{const option=document.createElement('md-select-option');option.value=model.name;const headline=document.createElement('div');headline.slot='headline';headline.textContent=model.name;option.append(headline);return option;}));select.value=chosen;/* Select after the options are connected so the field shows the chosen model's name. */void Promise.resolve(select.updateComplete).then(()=>{const index=Array.from(select.children||[]).findIndex(item=>item.value===chosen);if(index>=0&&typeof select.selectIndex==='function')select.selectIndex(index);});
 $('chat-send').disabled=!m.server||streaming||!m.installed.length;$('chat-stop').disabled=!streaming;$('chat-clear').disabled=streaming||!m.chat.length;$('chat-model').disabled=streaming;
 renderChatLog();
 label($('chat-status'),m.chatMessage||(streaming?['The reply is streaming. Choose Stop to end it.','回覆串流緊，撳「停止」就會結束。']:m.chat.length?[m.chat.length+' messages in this conversation. It is kept in this page only and is never saved.','對話共 '+m.chat.length+' 則訊息，只留喺呢個頁面，唔會儲存。']:['No conversation yet. Nothing typed here is saved.','未有對話，呢度輸入嘅內容唔會儲存。']));}
async function refreshModels(note=null){const m=mstate(),own=++m.generation;m.message=['Checking the local model server…','檢查緊本機模型伺服器…'];renderModels();try{const version=await modelCall('version');if(own!==m.generation)return;const [tags,ps]=await Promise.all([modelCall('installed'),modelCall('running').catch(()=>({}))]);if(own!==m.generation)return;m.server={version:String(version.version||'').slice(0,40)};m.installed=installedModels(tags);m.running=runningNames(ps);m.message=note;}catch(error){if(own!==m.generation)return;m.server=null;m.installed=[];m.running=new Set();m.message=error?.kind==='unreachable'||error?.kind==='timeout'?['The local model server is not running on port '+m.port+'. Start it, then choose Connect.','本機模型伺服器冇喺埠 '+m.port+' 運行。請先啟動，再撳「連線」。']:modelError(error);}m.checked=true;renderModels();}
$('models-connect').addEventListener('click',()=>{const m=mstate();let port;try{port=parsePort($('models-port').value);}catch(error){m.message=modelError(error);renderModels();return;}let asking;try{asking=chrome.permissions.request({origins:[ORIGIN_PATTERN]});}catch{asking=Promise.resolve(false);}void (async()=>{let granted=false;try{granted=await asking;}catch{}if(!granted){m.message=['Permission to reach 127.0.0.1 was not granted, so nothing was changed.','未獲授權連接 127.0.0.1，所以乜都冇改。'];renderModels();return;}m.port=port;await refreshModels();})();});
$('models-refresh').addEventListener('click',()=>void refreshModels());
$('models-pull').addEventListener('click',async()=>{const m=mstate();if(!m.server||m.pull)return;let name;try{name=modelName(String($('models-pull-name').value||'').trim());}catch(error){m.pullMessage=modelError(error);renderPullProgress();return;}const abort=new AbortController(),job={name,abort,status:'',fraction:null};m.pull=job;m.pullMessage=null;renderModels();try{await modelCall('pull',{model:name},{signal:abort.signal,timeout:3600000,onChunk:chunk=>{const progress=pullProgress(chunk);job.status=progress.status;job.fraction=progress.fraction;renderPullProgress();}});m.pullMessage=['Pulled “'+name+'”.','已拉取「'+name+'」。'];}catch(error){m.pullMessage=error?.kind==='cancelled'?['Pull cancelled. The server may keep the downloaded parts and reuse them next time.','已取消拉取。伺服器可能保留已下載嘅部分，下次可以繼續用。']:modelError(error);}m.pull=null;renderModels();void refreshModels();});
$('models-pull-cancel').addEventListener('click',()=>mstate().pull?.abort.abort());
async function sendChat(){
 const m=mstate();if(!m.server||m.chatAbort)return;const model=$('chat-model').value,prompt=String($('chat-prompt').value||'');
 if(!model){m.chatMessage=['Choose a model first.','請先揀模型。'];renderModels();return;}
 if(!prompt.trim()){m.chatMessage=['Write a message first.','請先寫訊息。'];renderModels();return;}
 if(m.chat.length+2>LIMITS.messages){m.chatMessage=['The conversation is too long. Clear it to continue.','對話太長，請清除後再繼續。'];renderModels();return;}
 const history=[...m.chat.map(({role,content})=>({role,content})),{role:'user',content:prompt}];
 try{validatePayload('chat',{model,messages:history});}catch(error){m.chatMessage=modelError(error);renderModels();return;}
 const reply={role:'assistant',content:''},abort=new AbortController();let capped=false;m.chat.push({role:'user',content:prompt},reply);m.chatAbort=abort;m.chatMessage=null;$('chat-prompt').value='';renderModels();
 try{await modelCall('chat',{model,messages:history},{signal:abort.signal,timeout:600000,onChunk:chunk=>{reply.content+=chatDelta(chunk);if(reply.content.length>LIMITS.prompt){reply.content=reply.content.slice(0,LIMITS.prompt);capped=true;abort.abort();}updateTail();}});}
 catch(error){if(capped)m.chatMessage=['The reply reached the 65,536 character limit and was stopped.','回覆去到 65,536 個字元上限，已經停止。'];else if(error?.kind==='cancelled')m.chatMessage=['Stopped. The partial reply is kept.','已停止，部分回覆會保留。'];else m.chatMessage=modelError(error);if(!reply.content){m.chat.splice(m.chat.indexOf(reply)-1,2);$('chat-prompt').value=prompt;}}
 m.chatAbort=null;renderModels();}
$('chat-send').addEventListener('click',()=>void sendChat());
$('chat-stop').addEventListener('click',()=>mstate().chatAbort?.abort());
$('chat-clear').addEventListener('click',()=>{if(mstate().chatAbort)return;confirmDestructive('extension.clear-chat',()=>{const m=mstate();if(m.chatAbort)return;m.chat=[];m.chatMessage=null;renderModels();});});
function renderEditorWorkflow(){label($('editor-heading'),['External editor','外部編輯器']);label($('editor-help'),['Choose a file and a signed supported editor in the desktop pickers, then confirm launch there. File paths and content stay on the desktop. A request expires after two minutes.','喺桌面選擇器揀檔案同已簽署嘅支援編輯器，再喺桌面確認開啟。檔案路徑同內容只留喺桌面。要求兩分鐘後會到期。']);label($('editor-open'),['Choose file and editor on desktop','喺桌面揀檔案同編輯器']);label($('editor-cancel'),['Cancel request and disconnect','取消要求同中斷連線']);$('editor-open').disabled=!editorAvailable||busy||editorPending;$('editor-cancel').hidden=!editorPending;label($('editor-state'),editorPending?['Waiting for desktop selection and confirmation.','等待桌面揀選同確認。']:editorOutcome|| (editorAvailable?['Ready. Every launch needs desktop confirmation.','準備好，每次開啟都要桌面確認。']:['Pair and refresh to check native editor availability.','配對後重新讀取原生編輯器可用狀態。']));}
$('editor-open').addEventListener('click',async()=>{if(!editorAvailable||busy||editorPending)return;editorPending=true;busy=true;const own=++generation;editorOutcome=null;render();$('editor-cancel').focus?.();try{const result=await chrome.runtime.sendMessage({type:'workflow-editor-open',language:prefs.language});if(own!==generation)return;editorOutcome=result?.schemaVersion===1&&result.outcome==='opened'?['The selected editor opened.','已開啟所選編輯器。']:result?.schemaVersion===1&&result.outcome==='cancelled'?['The desktop selection was cancelled.','已取消桌面揀選。']:['The editor request did not complete. Refresh and try again.','編輯器要求未完成，請重新讀取再試。'];}catch{if(own===generation)editorOutcome=['The editor request did not complete.','編輯器要求未完成。'];}finally{if(own===generation){editorPending=false;busy=false;render();$(editorAvailable?'editor-open':'refresh').focus?.();}}});
$('editor-cancel').addEventListener('click',()=>confirmDestructive('extension.cancel-editor-request',()=>{generation++;editorPending=false;busy=false;editorAvailable=false;connection=false;protection=null;editorOutcome=['Request cancelled. A launch already confirmed on desktop cannot be undone here.','已取消要求。已經喺桌面確認開啟嘅編輯器無法喺呢度撤回。'];void chrome.runtime.sendMessage({type:'disconnect'}).catch(()=>{});render();$('refresh').focus?.();}));

function renderAuthenticatorFocus(){label($('authenticator-heading'),['Authenticator','驗證器']);label($('authenticator-help'),['Asks the desktop to bring its authenticator forward. You approve it on the desktop, where Reject is the default. No code, account name or secret is shown here.','要求桌面將驗證器移到前面。你喺桌面批准，預設係拒絕。呢度唔會顯示驗證碼、帳戶名稱或任何秘密。']);label($('authenticator-open'),['Open authenticator on desktop','喺桌面開啟驗證器']);$('authenticator-open').disabled=connection!==true||busy||authenticatorPending;label($('authenticator-state'),authenticatorPending?['Waiting for your answer on the desktop.','等待你喺桌面回答。']:connection!==true?authenticatorOutcomes.pair:authenticatorOutcome||['Ready. Every request needs approval on the desktop.','準備好，每個要求都要喺桌面批准。']);}
$('authenticator-open').addEventListener('click',async()=>{if(connection!==true||busy||authenticatorPending)return;authenticatorPending=true;busy=true;const own=++generation;authenticatorOutcome=null;render();try{const result=await chrome.runtime.sendMessage({type:'authenticator-focus'});if(own!==generation)return;authenticatorOutcome=result?.paired===false&&Object.keys(result).length===1?authenticatorOutcomes.pair:result?.schemaVersion===1&&Object.keys(result).sort().join(',')==='schemaVersion,state'&&Object.hasOwn(authenticatorOutcomes,result.state)&&result.state!=='pair'&&result.state!=='failed'?authenticatorOutcomes[result.state]:authenticatorOutcomes.failed;}catch{if(own===generation)authenticatorOutcome=authenticatorOutcomes.failed;}finally{if(own===generation){authenticatorPending=false;busy=false;render();$('authenticator-open').focus?.();}}});

function renderSchoolMode(){
 const paired=connection===true;
 if(!paired&&!schoolPending&&(school.state!=='idle'||schoolOutcome)){school={state:'idle',enabled:false,name:''};schoolOutcome=null;}
 const known=school.state==='ok';
 label($('school-heading'),['School mode','學校模式']);
 label($('school-help'),['Reads the paired desktop’s school mode name and whether it is on. Turning it on or off asks you to re-enter your vault password in the desktop (Windows Hello is not used). The password is never typed or shown in the browser.','讀取已配對桌面嘅學校模式名稱同狀態。開啟或關閉會要求你喺桌面重新輸入保險庫密碼（唔使用 Windows Hello）。密碼唔會喺瀏覽器輸入或顯示。']);
 label($('school-read'),['Read school mode','讀取學校模式']);
 label($('school-toggle'),known&&school.enabled?['Turn off school mode','關閉學校模式']:['Turn on school mode','開啟學校模式']);
 $('school-read').disabled=!paired||busy||schoolPending||school.state==='loading';
 $('school-toggle').disabled=!paired||!known||busy||schoolPending;
 let line;
 if(schoolPending)line=['Waiting for you on the desktop.','等待你喺桌面操作。'];
 else if(!paired)line=schoolOutcomes.pair;
 else if(school.state==='loading')line=['Asking the desktop…','問緊桌面…'];
 else if(school.state==='error')line=['School mode could not be read. Open and unlock the desktop, pair again and refresh.','讀取唔到學校模式。請開啟並解鎖桌面，重新配對後再重新整理。'];
 else if(schoolOutcome)line=schoolOutcome;
 else if(known)line=['Mode name: '+school.name+'. State: '+(school.enabled?'on':'off')+'.','模式名稱：'+school.name+'。狀態：'+(school.enabled?'已開啟':'已關閉')+'。'];
 else line=['School mode has not been read in this session.','今次使用期間未讀取過學校模式。'];
 label($('school-state'),line);
}
const exactKeys=(row,keys)=>row&&typeof row==='object'&&Object.keys(row).sort().join(',')===keys.slice().sort().join(',');
$('school-read').addEventListener('click',async()=>{
 if(connection!==true||busy||schoolPending||school.state==='loading')return;
 busy=true;const own=++generation;school={...school,state:'loading'};schoolOutcome=null;render();
 try{
  const result=await chrome.runtime.sendMessage({type:'school-mode-read'});if(own!==generation)return;
  if(result?.paired===false&&Object.keys(result).length===1)school={state:'idle',enabled:false,name:''},schoolOutcome=schoolOutcomes.pair;
  else if(exactKeys(result,['schemaVersion','enabled','name'])&&result.schemaVersion===1&&typeof result.enabled==='boolean'&&typeof result.name==='string'&&result.name&&result.name.length<=80&&!/\p{Cc}/u.test(result.name))school={state:'ok',enabled:result.enabled,name:result.name};
  else school={state:'error',enabled:false,name:''};
 }catch{if(own===generation)school={state:'error',enabled:false,name:''};}
 finally{if(own===generation){busy=false;render();$('school-read').focus?.();}}
});
$('school-toggle').addEventListener('click',async()=>{
 if(connection!==true||busy||schoolPending||school.state!=='ok')return;
 const wanted=!school.enabled;schoolPending=true;busy=true;const own=++generation;schoolOutcome=null;render();
 try{
  const track=trackRequest('school-mode-set',{});const result=await chrome.runtime.sendMessage({type:'school-mode-set',enabled:wanted});track.settle(result);if(own!==generation)return;
  if(result?.paired===false&&Object.keys(result).length===1)schoolOutcome=schoolOutcomes.pair;
  else if(exactKeys(result,['schemaVersion','state','enabled'])&&result.schemaVersion===1&&['changed','unchanged','rejected','busy','unavailable'].includes(result.state)&&(result.enabled===null||typeof result.enabled==='boolean')){
   if(typeof result.enabled==='boolean')school={...school,enabled:result.enabled};
   schoolOutcome=result.state==='changed'||result.state==='unchanged'?schoolOutcomes[result.state+'-'+(school.enabled?'on':'off')]:schoolOutcomes[result.state];
  }else schoolOutcome=schoolOutcomes.failed;
 }catch{if(own===generation)schoolOutcome=schoolOutcomes.failed;}
 finally{if(own===generation){schoolPending=false;busy=false;render();$('school-toggle').focus?.();}}
});

function plainName(pair){return prefs.language==='bilingual'?pair[0]+' · '+pair[1]:t(pair);}
function isTabLocked(tab){return locks.known&&locks.locked.includes(tab);}
function lockResultText(state,tab,locked){
 const n=copy[tab];
 if(state==='changed')return locked?['The '+n[0]+' tab is now locked by the desktop.',n[1]+'分頁已由桌面鎖定。']:['The '+n[0]+' tab is now unlocked.',n[1]+'分頁已解鎖。'];
 if(state==='unchanged')return locked?['The '+n[0]+' tab was already locked. Nothing changed.',n[1]+'分頁本身已鎖定，冇改動。']:['The '+n[0]+' tab was already unlocked. Nothing changed.',n[1]+'分頁本身未鎖定，冇改動。'];
 if(state==='rejected')return ['The desktop did not confirm the change, or this lock can only be changed on the desktop. Nothing was changed.','桌面冇確認呢個更改，或者呢個鎖只可以喺桌面更改。冇任何改動。'];
 return schoolOutcomes[state]||schoolOutcomes.failed;
}
function renderLocks(){
 const paired=connection===true,stale=locks.known&&(!paired||locks.stale),active=prefs.tab;
 $('locks-section').hidden=active!=='status';
 label($('locks-heading'),['Locks','鎖']);
 label($('locks-help'),['Reads which workspace tabs the paired desktop has locked. Locking or unlocking a tab asks you to re-enter your vault password in the desktop (Windows Hello is not used); nothing is typed or shown here. This page never unlocks anything by itself. The Status tab holds these controls, so it cannot be locked from the browser.','讀取已配對桌面鎖咗邊啲工作區分頁。鎖定或解鎖分頁會要求你喺桌面重新輸入保險庫密碼（唔使用 Windows Hello），呢度唔會輸入或顯示任何嘢。呢頁永遠唔會自己解鎖。狀態分頁載有呢啲控制項，所以唔可以喺瀏覽器鎖定。']);
 label($('locks-read'),['Read locks','讀取鎖定']);
 $('locks-read').disabled=!paired||busy||lockPending!==null||locks.loading;
 let line;
 if(lockPending)line=['Waiting for you on the desktop.','等待你喺桌面操作。'];
 else if(locks.loading)line=['Asking the desktop…','問緊桌面…'];
 else if(lockOutcome)line=lockOutcome;
 else if(locks.failed)line=['Locks could not be read. Open and unlock the desktop, pair again and refresh.','讀取唔到鎖定狀態。請開啟並解鎖桌面，重新配對後再重新整理。'];
 else if(!locks.known&&!paired)line=schoolOutcomes.pair;
 else if(locks.known)line=locks.locked.length?['Locked tabs: '+locks.locked.length+' of '+LOCK_TABS.length+'.','已鎖定分頁：'+locks.locked.length+' / '+LOCK_TABS.length+'。']:['No tab is locked.','冇分頁被鎖定。'];
 else line=['Locks have not been read in this session.','今次使用期間未讀取過鎖定狀態。'];
 label($('locks-state'),line);
 $('locks-stale').hidden=!stale;
 if(stale)label($('locks-stale'),['This list comes from an earlier read and may be out of date because the desktop cannot be reached now. Pair the browser and read again.','呢份清單來自較早嘅讀取，而家聯絡唔到桌面，所以可能已經過時。請配對瀏覽器再讀取。']);
 const ready=paired&&locks.known&&!busy&&lockPending===null&&!locks.loading;
 for(const tab of LOCK_TABS){
  const locked=isTabLocked(tab),name=copy[tab];
  label($('lock-'+tab+'-name'),name);
  label($('lock-'+tab+'-state'),!locks.known?['Not read','未讀取']:locked?['Locked','已鎖定']:['Unlocked','未鎖定']);
  label($('lock-'+tab+'-lock'),['Lock','鎖定']);
  label($('lock-'+tab+'-unlock'),['Unlock','解鎖']);
  $('lock-'+tab+'-lock').setAttribute('aria-label',plainName(['Lock the '+name[0]+' tab','鎖定'+name[1]+'分頁']));
  $('lock-'+tab+'-unlock').setAttribute('aria-label',plainName(['Unlock the '+name[0]+' tab','解鎖'+name[1]+'分頁']));
  $('lock-'+tab+'-lock').disabled=!ready||locked||tab==='status';
  $('lock-'+tab+'-unlock').disabled=!ready||!locked;
 }
 // A locked section keeps its card on Home but is marked disabled, and choosing it shows an explanation instead of its panel.
 for(const item of document.querySelectorAll('[data-tab]')){
  const tab=item.dataset.tab,locked=isTabLocked(tab),mark=$('lock-mark-'+tab);
  item.setAttribute('aria-disabled',String(locked));
  mark.hidden=!locked;mark.textContent=locked?'🔒':'';
  if(locked){
   item.removeAttribute('aria-labelledby');
   item.setAttribute('aria-label',plainName([copy[tab][0]+', locked by the desktop',copy[tab][1]+'，已由桌面鎖定']));
   label($('desc-'+tab),['Locked by the desktop. Open it to see why.','已由桌面鎖定。開啟查看原因。']);
  }else{item.removeAttribute('aria-label');item.setAttribute('aria-labelledby','title-'+tab);}
 }
 const showNote=isTabLocked(active);
 $('locked-note').hidden=!showNote;
 if(showNote){
  $('panel-'+active).hidden=true;
  label($('locked-heading'),[copy[active][0]+' is locked',copy[active][1]+'已鎖定']);
  label($('locked-text'),active==='status'?['The desktop has locked this tab. The Locks section stays available so you can ask the desktop to unlock it; you will be asked for your vault password there.','桌面已鎖定呢個分頁。「鎖」部分保持可用，你可以要求桌面解鎖，到時要喺桌面輸入保險庫密碼。']:['The desktop has locked this tab. Open the Status tab, find Locks and ask the desktop to unlock it; you will be asked for your vault password there.','桌面已鎖定呢個分頁。請開啟狀態分頁，喺「鎖」部分要求桌面解鎖，到時要喺桌面輸入保險庫密碼。']);
 }
}
$('locks-read').addEventListener('click',async()=>{
 if(connection!==true||busy||lockPending!==null||locks.loading)return;
 busy=true;const own=++generation;locks={...locks,loading:true,failed:false};lockOutcome=null;render();
 try{
  const result=await chrome.runtime.sendMessage({type:'element-locks-read'});if(own!==generation)return;
  if(result?.paired===false&&Object.keys(result).length===1){locks={...locks,loading:false,stale:true};lockOutcome=schoolOutcomes.pair;}
  else if(exactKeys(result,['schemaVersion','locked'])&&result.schemaVersion===1&&Array.isArray(result.locked)&&result.locked.length<=LOCK_TABS.length&&result.locked.every(tab=>LOCK_TABS.includes(tab))&&new Set(result.locked).size===result.locked.length)locks={known:true,locked:LOCK_TABS.filter(tab=>result.locked.includes(tab)),stale:false,loading:false,failed:false};
  else locks={...locks,loading:false,stale:true,failed:!locks.known};
 }catch{if(own===generation)locks={...locks,loading:false,stale:true,failed:!locks.known};}
 finally{if(own===generation){busy=false;render();$('locks-read').focus?.();}}
});
async function changeLock(tab,wanted){
 if(connection!==true||busy||lockPending!==null||locks.loading||!locks.known||wanted&&tab==='status')return;
 lockPending={tab,wanted};busy=true;const own=++generation;lockOutcome=null;render();
 try{
  const track=trackRequest('element-lock-set',{target:tab});const result=await chrome.runtime.sendMessage({type:'element-lock-set',target:tab,locked:wanted});track.settle(result);if(own!==generation)return;
  if(result?.paired===false&&Object.keys(result).length===1){lockOutcome=schoolOutcomes.pair;locks={...locks,stale:true};}
  else if(exactKeys(result,['schemaVersion','state','target','locked'])&&result.schemaVersion===1&&result.target===tab&&['changed','unchanged','rejected','busy','unavailable'].includes(result.state)&&(result.locked===null||typeof result.locked==='boolean')&&(result.locked!==null||!['changed','unchanged'].includes(result.state))){
   if(typeof result.locked==='boolean')locks={...locks,locked:LOCK_TABS.filter(name=>name===tab?result.locked:locks.locked.includes(name))};
   else locks={...locks,stale:true};
   lockOutcome=lockResultText(result.state,tab,result.locked);
  }else{lockOutcome=schoolOutcomes.failed;locks={...locks,stale:true};}
 }catch{if(own===generation){lockOutcome=schoolOutcomes.failed;locks={...locks,stale:true};}}
 finally{if(own===generation){lockPending=null;busy=false;render();$('locks-read').focus?.();}}
}
for(const tab of LOCK_TABS){
 $('lock-'+tab+'-lock').addEventListener('click',()=>changeLock(tab,true));
 $('lock-'+tab+'-unlock').addEventListener('click',()=>changeLock(tab,false));
}

// Unlock level (Status tab). The desktop owns the ladder, its cooldown and its credential check; this page only reads and asks.
// Nothing is sent until the person chooses a button, and the last read stays in memory for this page session only.
function ladderIndex(){return ladder.known?ladder.levels.indexOf(ladder.level):-1;}
function ladderRemaining(){return ladder.cooldownUntil===null?0:Math.max(0,Math.ceil((ladder.cooldownUntil-Date.now())/1000));}
function waitText(seconds){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
function stopLadderTimer(){if(ladderTimer!==null){clearTimeout(ladderTimer);ladderTimer=null;}}
function tickLadder(){ladderTimer=null;if(ladder.cooldownUntil!==null&&ladderRemaining()===0)ladder={...ladder,cooldownUntil:null};renderLadder();}
function renderLadder(){
 const paired=connection===true,stale=ladder.known&&(!paired||ladder.stale),index=ladderIndex(),top=ladder.levels.length-1,remaining=ladderRemaining();
 $('ladder-section').hidden=prefs.tab!=='status';
 label($('ladder-heading'),['Unlock level','解鎖級別']);
 label($('ladder-help'),['Reads where the desktop sits on its unlock ladder. Requesting the next step asks you to re-enter your vault password in the desktop (Windows Hello is not used); the desktop runs its own checks and its own cooldown, and nothing is typed or shown here. A running cooldown is never skipped.','讀取桌面喺解鎖階梯嘅位置。要求下一步會請你喺桌面重新輸入保險庫密碼（唔使用 Windows Hello）；檢查同冷卻都由桌面自己處理，呢度唔會輸入或顯示任何嘢。進行中嘅冷卻永遠唔會被跳過。']);
 label($('ladder-read'),['Read level','讀取級別']);
 label($('ladder-step'),['Request next step','要求下一步']);
 $('ladder-read').disabled=!paired||busy||ladderPending||ladder.loading;
 $('ladder-step').disabled=!paired||!ladder.known||busy||ladderPending||ladder.loading||index<=0||remaining>0;
 $('ladder-progress').hidden=!ladder.known;
 if(ladder.known){
  $('ladder-progress').max=1;$('ladder-progress').value=top>0&&index>=0?index/top:0;
  $('ladder-progress').setAttribute('aria-label',plainName(['Unlock level '+index+' of '+top,'解鎖級別 '+index+' / '+top]));
 }
 let line;
 if(ladderPending)line=['Waiting for you on the desktop.','等待你喺桌面操作。'];
 else if(ladder.loading)line=['Asking the desktop…','問緊桌面…'];
 else if(ladderOutcome)line=ladderOutcome;
 else if(ladder.failed)line=['The unlock level could not be read. Open and unlock the desktop, pair again and refresh.','讀取唔到解鎖級別。請開啟並解鎖桌面，重新配對後再重新整理。'];
 else if(!ladder.known&&!paired)line=schoolOutcomes.pair;
 else if(ladder.known)line=['Unlock level '+index+' of '+top+'.','解鎖級別 '+index+' / '+top+'。'];
 else line=['The unlock level has not been read in this session.','今次使用期間未讀取過解鎖級別。'];
 label($('ladder-state'),line);
 $('ladder-cooldown').hidden=!(ladder.known&&remaining>0);
 if(ladder.known&&remaining>0)label($('ladder-cooldown'),['Cooling down: '+waitText(remaining)+' left.','冷卻中：仲有 '+waitText(remaining)+'。']);
 $('ladder-recovery').hidden=!ladder.known;
 if(ladder.known)label($('ladder-recovery'),ladder.recovery==='required'?['Recovery is required. Use the desktop.','需要復原。請使用桌面。']:ladder.recovery==='available'?['Recovery is available on the desktop.','桌面提供復原。']:['No recovery is needed.','唔需要復原。']);
 $('ladder-stale').hidden=!stale;
 if(stale)label($('ladder-stale'),['This reading comes from an earlier read and may be out of date because the desktop cannot be reached now. Pair the browser and read again.','呢個讀數來自較早嘅讀取，而家聯絡唔到桌面，所以可能已經過時。請配對瀏覽器再讀取。']);
 // One timer at a time, and only while a countdown is visible. It does not keep a test runner or a closing page alive.
 if(ladder.known&&remaining>0&&prefs.tab==='status'){if(ladderTimer===null){ladderTimer=setTimeout(tickLadder,1000);ladderTimer?.unref?.();}}else stopLadderTimer();
}
$('ladder-read').addEventListener('click',async()=>{
 if(connection!==true||busy||ladderPending||ladder.loading)return;
 busy=true;const own=++generation;ladder={...ladder,loading:true,failed:false};ladderOutcome=null;render();
 try{
  const result=await chrome.runtime.sendMessage({type:'unlock-ladder-read'});if(own!==generation)return;
  if(result?.paired===false&&Object.keys(result).length===1){ladder={...ladder,loading:false,stale:true};ladderOutcome=ladderOutcomes.pair;}
  else if(exactKeys(result,['schemaVersion','level','levels','cooldownUntil','recovery'])&&result.schemaVersion===1&&ladderLevelsOk(result.levels)&&result.levels.includes(result.level)&&ladderTimeOk(result.cooldownUntil)&&['none','available','required'].includes(result.recovery))ladder={known:true,level:result.level,levels:result.levels.slice(),cooldownUntil:result.cooldownUntil,recovery:result.recovery,stale:false,loading:false,failed:false};
  else ladder={...ladder,loading:false,stale:true,failed:!ladder.known};
 }catch{if(own===generation)ladder={...ladder,loading:false,stale:true,failed:!ladder.known};}
 finally{if(own===generation){busy=false;render();$('ladder-read').focus?.();}}
});
$('ladder-step').addEventListener('click',async()=>{
 if(connection!==true||busy||ladderPending||ladder.loading||!ladder.known||ladderIndex()<=0||ladderRemaining()>0)return;
 ladderPending=true;busy=true;const own=++generation;ladderOutcome=null;render();
 try{
  const result=await chrome.runtime.sendMessage({type:'unlock-step-request'});if(own!==generation)return;
  if(result?.paired===false&&Object.keys(result).length===1){ladderOutcome=ladderOutcomes.pair;ladder={...ladder,stale:true};}
  else if(exactKeys(result,['schemaVersion','state','level','cooldownUntil'])&&result.schemaVersion===1&&LADDER_STATES.includes(result.state)&&(result.level===null||typeof result.level==='string'&&ladder.levels.includes(result.level))&&ladderTimeOk(result.cooldownUntil)){
   ladder=result.level===null?{...ladder,stale:true}:{...ladder,level:result.level,cooldownUntil:result.cooldownUntil,stale:false};
   ladderOutcome=ladderOutcomes[result.state];
  }else{ladderOutcome=ladderOutcomes.failed;ladder={...ladder,stale:true};}
 }catch{if(own===generation){ladderOutcome=ladderOutcomes.failed;ladder={...ladder,stale:true};}}
 finally{if(own===generation){ladderPending=false;busy=false;render();$('ladder-read').focus?.();}}
});

const VERSION_PATTERN=/^\d{1,9}\.\d{1,9}\.\d{1,9}(?:-[0-9A-Za-z.-]{1,32})?$/;
function readDesktop(result){
 if(result?.paired===false&&Object.keys(result).length===1)return {state:'unpaired'};
 const update=result?.update,exact=(row,keys)=>row&&typeof row==='object'&&Object.keys(row).sort().join(',')===keys.sort().join(',');
 if(!exact(result,['schemaVersion','lock','update'])||result.schemaVersion!==1||!Object.hasOwn(desktopLockCopy,result.lock)||!exact(update,['desktopVersion','availableVersion','phase','progress'])||!Object.hasOwn(desktopPhaseCopy,update.phase)||update.desktopVersion!=='unknown'&&!VERSION_PATTERN.test(update.desktopVersion)||update.availableVersion!==null&&!VERSION_PATTERN.test(update.availableVersion)||update.progress!==null&&!(Number.isFinite(update.progress)&&update.progress>=0&&update.progress<=1))return {state:'error'};
 return {state:'ok',lock:result.lock,update:{desktopVersion:update.desktopVersion,availableVersion:update.availableVersion,phase:update.phase,progress:update.progress}};
}
function renderDesktop(){
 const ok=desktop.state==='ok',update=ok?desktop.update:null,running=update?.desktopVersion,packaged=provenance?.desktopVersion;
 label($('desktop-state'),desktop.state==='loading'?['Asking the desktop…','問緊桌面…']:desktop.state==='unpaired'?['Pair the browser first, on the Connection tab.','請先喺「連線」分頁配對瀏覽器。']:desktop.state==='error'?['The desktop did not answer. Open and unlock it, pair again and refresh.','桌面冇回應。請開啟並解鎖桌面，重新配對後再重新整理。']:ok?['Desktop status refreshed.','桌面狀態已重新整理。']:['Desktop status has not been read in this session.','今次使用期間未讀取過桌面狀態。']);
 label($('desktop-lock'),ok?desktopLockCopy[desktop.lock]:['Desktop lock state: not read','桌面鎖定狀態：未讀取']);
 label($('desktop-version'),ok?(running==='unknown'?['Desktop version: unavailable','桌面版本：未可用']:['Desktop version: '+running,'桌面版本：'+running]):['Desktop version: not read','桌面版本：未讀取']);
 label($('desktop-update'),ok?(update.availableVersion?[desktopPhaseCopy[update.phase][0]+' (version '+update.availableVersion+')',desktopPhaseCopy[update.phase][1]+'（版本 '+update.availableVersion+'）']:desktopPhaseCopy[update.phase]):['Update: not read','更新：未讀取']);
 const bar=$('desktop-progress'),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
 bar.hidden=!(ok&&['downloading','ready'].includes(update.phase));
 if(!bar.hidden){bar.indeterminate=update.progress===null&&!reduced;bar.value=update.progress??0;}
 label($('desktop-compat'),!ok?['Extension and desktop versions are compared after a refresh.','重新整理後會比較擴充功能同桌面嘅版本。']:running==='unknown'||typeof packaged!=='string'||!VERSION_PATTERN.test(packaged)?['The version this extension was packaged with is unknown, so it cannot be compared with the desktop.','唔知道呢個擴充功能打包時用邊個版本，所以無法同桌面比較。']:packaged===running?['The extension and the desktop are the same version ('+running+').','擴充功能同桌面係同一版本（'+running+'）。']:['This extension was packaged with desktop '+packaged+' but the desktop is now '+running+'. Load the extension again from the folder app-'+running+'\\resources\\browser-extension on the browser extensions page.','呢個擴充功能係用桌面 '+packaged+' 打包，但桌面而家係 '+running+'。請喺瀏覽器擴充功能頁面，重新由 app-'+running+'\\resources\\browser-extension 資料夾載入。']);
 $('desktop-refresh').disabled=desktop.state==='loading';
}
async function refreshDesktopState(){
 if(desktop.state==='loading')return;
 desktop={state:'loading'};renderDesktop();renderPairing();
 try{desktop=readDesktop(await chrome.runtime.sendMessage({type:'desktop-status'}));if(desktop.state==='ok')lastDesktopRefresh=new Date();}catch{desktop={state:'error'};}
 renderDesktop();renderPairing();
}
$('desktop-refresh').addEventListener('click',()=>refreshDesktopState());
// Optional pairing code: typed or scanned, sent once with the pair request, never kept.
function pairingTexts(){return {
 unsupported:['Scanning is not supported in this browser. Type the code instead.','呢個瀏覽器不支援掃描，請改為輸入代碼。'],
 starting:['Starting the camera…','正在開啟相機…'],
 scanning:['Point the camera at the code on the desktop.','請將相機對準桌面上嘅代碼。'],
 found:['Code read. Asking the desktop to approve the pairing.','已讀取代碼，正在請桌面批准配對。'],
 timeout:['No code was found in time. The camera is off. Type the code instead.','時間內冇讀到代碼，相機已關閉。請改為輸入代碼。'],
 error:['The camera could not be used. Type the code instead.','未能使用相機，請改為輸入代碼。'],
 stopped:['The camera is off.','相機已關閉。'],
 invalid:['The code must be 8 letters and digits, without 0, O, 1, I or L.','代碼必須係 8 個字母同數字，不含 0、O、1、I 或 L。'],
 paired:['Pairing was approved on the desktop.','桌面已批准配對。'],
 failed:['Pairing did not complete. Check the code, then approve the request on the desktop.','配對未完成。請檢查代碼，再喺桌面批准要求。'],
};}
function renderPairing(){
 const scanning=pairingScanner?.active===true,supported=scanSupported(globalThis);
 $('pair-code').label=t(['Pairing code (optional)','配對代碼（可選）']);
 label($('pair-code-heading'),['Pairing code','配對代碼']);
 label($('pair-code-help'),['If the desktop shows a pairing code, type it here or scan it. You still approve the pairing on the desktop, within 35 seconds.','如果桌面顯示配對代碼，請喺度輸入或掃描。配對仍然要喺 35 秒內喺桌面批准。']);
 label($('pair-scan'),['Scan code','掃描代碼']);label($('pair-scan-stop'),['Stop scanning','停止掃描']);
 $('pair-scan').disabled=busy||connection===true||scanning;$('pair-scan-stop').hidden=!scanning;$('pair-code').disabled=busy||connection===true;
 label($('pair-code-state'),pairingTexts()[pairingState||(supported?'':'unsupported')]||['','']);
 const version=desktop.state==='ok'?desktop.update.desktopVersion:null;
 $('pair-identity').hidden=connection!==true;
 label($('pair-identity'),version&&version!=='unknown'?['Paired with this desktop. Desktop version: '+version,'已與呢部桌面配對。桌面版本：'+version]:['Paired with this desktop.','已與呢部桌面配對。']);
}
$('pair-scan').addEventListener('click',()=>{if(busy||connection===true)return;if(!pairingScanner)pairingScanner=createPairingScanner({scope:globalThis,video:$('pair-video'),onState:state=>{pairingState=state;render();},onCode:code=>{$('pair-code').value=code;void observe('pair');}});void pairingScanner.start();});
$('pair-scan-stop').addEventListener('click',()=>pairingScanner?.stop());
var converterView=mountBrowserConverter($('browser-converter'),{send:message=>chrome.runtime.sendMessage(message),getLanguage:()=>prefs.language,confirm:(id,run,detail)=>confirmDestructive(id,run,detail),acquire:()=>{if(busy||editorPending)return false;converterBusy=true;busy=true;render();return true;},release:()=>{if(!converterBusy)return;converterBusy=false;busy=editorPending;render();},isExternallyBusy:()=>editorPending||busy&&!converterBusy,disconnect:()=>{generation++;busy=false;editorAvailable=false;connection=false;protection=null;void chrome.runtime.sendMessage({type:'disconnect'}).catch(()=>{});render();$('refresh').focus?.();}});
// Servers section: a client of the desktop server manager. It shares the busy lease with the other desktop requests.
var serversBusy=false;var serversView=mountBrowserServers($('browser-servers'),{send:message=>chrome.runtime.sendMessage(message),getLanguage:()=>prefs.language,confirm:(id,run,detail)=>confirmDestructive(id,run,detail),acquire:()=>{if(busy||editorPending)return false;serversBusy=true;busy=true;render();return true;},release:()=>{if(!serversBusy)return;serversBusy=false;busy=editorPending;render();},isExternallyBusy:()=>editorPending||busy&&!serversBusy});
// Conversion requests that change state go through the journaled channel.
converterView.setSend?.(message=>sendDesktop(message));
// Status section: procedures, interrupted operations and Status Hub enrollment.
var operationsView=ops?ops.mount($('operations'),{storage,document,label,confirm:(id,run,detail)=>confirmDestructive(id,run,detail),now:()=>Date.now(),getConnection:()=>connection,getBinding:currentBinding,getOwner:()=>operationOwner,
 getProcedureState:()=>({paired:connection===true,changelogEntries:Array.isArray(changelog?.entries)?changelog.entries.length:0,interrupted:operationsView?.interruptedCount()||0,provenance}),
 getReportInput:()=>({version:chrome.runtime.getManifest().version,lastRefreshAt:lastDesktopRefresh,counts:{notes:readNotes(storage).length,schedules:readSchedules(storage).length,tickets:readTickets(storage).length,operations:operationsView?.operationCount()||0}}),
 send:message=>chrome.runtime.sendMessage(message),
 resume:{export:async(stepId,op)=>{if(stepId==='save')resumeExportSave(op.param);}},
 verify:async kind=>{if(kind==='school-mode-set')$('school-read').click?.();else if(kind==='element-lock-set')$('locks-read')?.click?.();else if(kind==='converter-enqueue')update({tab:'connection'});}}):null;

// One compact information icon directly before each capable control. The icons only explain and demonstrate with an
// isolated sample; they never press a control, pair, lock, save or read any value. A failure leaves the page unchanged.
try{infoIcons=mountExtensionInfoIcons("options",{getLanguage:()=>prefs.language});}catch{infoIcons=null;}
