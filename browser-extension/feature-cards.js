// Mounts four desktop features on the popup and the workspace page: the clean-up reminder, "Update coming soon", the
// quick entries beside messages that point at a setting, and the explainer for greyed-out controls. Each one is
// started on its own, so a failure in one leaves the page and the other three working.
import {acquireStorage} from './preferences.js';
import {readSound} from './sound-effects.js';
import {mountCleanMess} from './clean-mess.js';
import {mountComingSoon} from './coming-soon.js';
import {createQuickAdd,pointerForText} from './quick-add.js';
import {installExtensionExplainer} from './disabled-reasons.js';
import {element,currentLanguage} from './feature-text.js';
import {QUICK_ADD_COPY,CLEAN_MESS_COPY} from './vendor/features.js';
import provenance from './vendor/provenance.js';

const doc=document,storage=acquireStorage(),$=id=>doc.getElementById(id);
const page=$('panel-personalization')?'options':'popup';
const attempt=(run,fallback=null)=>{try{return run();}catch{return fallback;}};

// Sound settings are written through the workspace's own sound controls when they are on this page, so both stay in step.
const soundWriter=patch=>{const settings=globalThis.mfeWorkspace?.soundSettings?.();if(settings?.update)return settings.update(patch);return {ok:false,reason:'save-failed'};};
let clean=null;
const writers={
 'cleanMess.enabled':value=>typeof value==='boolean'&&clean?clean.reminder.update({enabled:value}):{ok:false,reason:'invalid-enabled'},
 'sound.enabled':value=>typeof value==='boolean'?soundWriter({enabled:value}):{ok:false,reason:'invalid-enabled'},
 'sound.volume':value=>{const number=Number(String(value).trim());return Number.isInteger(number)&&number>=1&&number<=100?soundWriter({volume:number}):{ok:false,reason:'invalid-value'};},
};
const readCurrent=key=>key==='cleanMess.enabled'?clean?.reminder.state.enabled:key==='sound.enabled'?readSound(storage).value.enabled:key==='sound.volume'?readSound(storage).value.volume:undefined;
const quickAdd=createQuickAdd({doc,writers,copy:{...QUICK_ADD_COPY,...CLEAN_MESS_COPY},language:()=>currentLanguage(storage),readCurrent,onSaved:pointer=>{if(pointer.id==='clean-mess-turned-off')clean?.renderSettings();}});

// 1. Clean-up reminder. Its settings live in Personalization on the workspace page.
clean=attempt(()=>mountCleanMess({doc,storage,quickAdd,settingsHost:page==='options'?$('panel-personalization'):null}));

// 2. Update coming soon: a full card in Status, and a compact one in the popup that appears only while a build runs.
attempt(()=>{
 const host=element(doc,'section',{id:page==='options'?'coming-soon':'popup-coming-soon',class:'feature-section feature-glass coming-host','aria-label':'Update coming soon'});
 if(page==='options'){const anchor=$('desktop-compat');if(anchor)anchor.after(host);else $('panel-status')?.append(host);}
 else{const anchor=doc.querySelector('section.connection');if(anchor)anchor.after(host);else doc.querySelector('main')?.append(host);}
 return mountComingSoon({doc,host,storage,provenance,compact:page==='popup'});
});

// 3. Quick entries under the sound test result, which can say that sounds are off or muted.
attempt(()=>{
 const status=$('sound-status');if(!status)return;
 const host=element(doc,'div',{id:'sound-quick-add',class:'quick-add-host'});status.after(host);
 const translations={'Sound effects are off.':'音效已關閉。','Volume is 0, so nothing plays.':'音量係 0，所以唔會播放。'};
 let shown='';
 const sync=()=>{const pointer=pointerForText(status.textContent,translations);const id=pointer&&!pointer.exempt?pointer.id:'';if(id===shown)return;shown=id;const built=id?quickAdd.build(id):null;host.replaceChildren(...(built?[built.element]:[]));};
 new MutationObserver(sync).observe(status,{childList:true,characterData:true,subtree:true});sync();
});

// 4. Greyed-out control explainer on every control of the page.
attempt(()=>installExtensionExplainer({doc,storage,page}));
