// Quick entries for the extension. Every message in the popup or the workspace that tells the person to set something
// in the extension's settings is listed here by hand. A pointer either carries a quick entry (the matching input and
// Save, drawn right under the message) that writes the very same stored value as its settings row, or it is exempt with
// a specific reason. The guard test reads this list against the source, so a new pointer cannot be left out silently.
import {element,fromTable} from './feature-text.js';

export const EXTENSION_POINTERS=Object.freeze([
 {id:'clean-mess-turned-off',message:'The reminder was turned off. You can turn it on again in Settings.',kind:'switch',settingKey:'cleanMess.enabled',label:'Remind me to clean the mess',exempt:null},
 {id:'sound-off',message:'Sound effects are off.',kind:'switch',settingKey:'sound.enabled',label:'Play short sounds for actions',exempt:null},
 {id:'sound-muted',message:'Volume is 0, so nothing plays.',kind:'number',settingKey:'sound.volume',label:'Sound volume',min:1,max:100,exempt:null},
 {id:'popup-unpaired',message:'Not paired. Open and unlock the installed desktop first.',kind:null,settingKey:null,exempt:'It asks for the desktop application to be opened and unlocked, which is not a value; the Pair browser button sits right under it.'},
 {id:'popup-preferences-unavailable',message:'Local settings unavailable; defaults are shown.',kind:null,settingKey:null,exempt:'Browser storage itself could not be read, so no value typed here could be saved either.'},
 {id:'models-not-connected',message:'Not connected. Choose Connect to allow access to',kind:null,settingKey:null,exempt:'The port field and the Connect button are already directly above this message, and the browser asks for the loopback permission itself.'},
 {id:'accent-invalid',message:'Enter a colour as # followed by six hexadecimal digits.',kind:null,settingKey:null,exempt:'The message sits under the colour field it describes; that field and its Apply button are the entry.'},
]);

/** Keys a quick entry may write, with the settings row that owns each one. A quick entry writes one of these and no other. */
export const EXTENSION_SETTING_ROWS=Object.freeze({
 'cleanMess.enabled':'Personalization, Clean-up reminder, Remind me to clean the mess',
 'sound.enabled':'Personalization, Sound effects, Play short sounds for actions',
 'sound.volume':'Personalization, Sound effects, Sound volume',
});

// English source text keys; the Cantonese comes from the desktop quick entry wording plus the extension's own labels.
const LOCAL_COPY={'Play short sounds for actions':'為操作播放短音效','Sound volume':'音量','Remind me to clean the mess':'提醒我執嘢','Saved.':'已儲存。','Volume from 1 to 100':'音量 1 至 100'};
export const REASONS=Object.freeze({
 'invalid-enabled':'The switch value was not valid, so nothing was saved.',
 'invalid-value':'That value is not valid, so nothing was saved.',
 'save-failed':'The setting could not be saved.',
});

/**
 * Builds quick entries. `writers` maps a setting key to a function that validates and saves, returning {ok} or
 * {ok:false, reason}; it is the same function the settings row uses. `readCurrent` gives the stored value.
 */
export function createQuickAdd({doc=globalThis.document,pointers=EXTENSION_POINTERS,writers={},copy={},language=()=> 'en',readCurrent=()=>undefined,onSaved=()=>{}}={}){
 const byId=id=>pointers.find(pointer=>pointer.id===id);
 function build(id){
  const pointer=byId(id);
  if(!pointer||pointer.exempt||!pointer.kind||!pointer.settingKey||typeof writers[pointer.settingKey]!=='function')return null;
  const t=fromTable({...copy,...LOCAL_COPY},language());
  const fieldId='quick-add-'+pointer.id,label=t(pointer.label);
  const status=element(doc,'p',{class:'quick-add-status',role:'status','aria-live':'polite'});
  let control,read;
  if(pointer.kind==='switch'){control=element(doc,'md-switch',{id:fieldId,'aria-label':label});control.selected=readCurrent(pointer.settingKey)===true;read=()=>control.selected===true;}
  else{control=element(doc,'md-outlined-text-field',{id:fieldId,'aria-label':label,type:'number',min:String(pointer.min),max:String(pointer.max),inputmode:'numeric','supporting-text':t('Volume from 1 to 100')});control.value=String(Math.max(pointer.min,Number(readCurrent(pointer.settingKey))||pointer.min));read=()=>control.value;}
  control.classList.add('quick-add-control');
  const save=element(doc,'md-filled-tonal-button',{type:'button',id:fieldId+'-save',class:'quick-add-save'},[element(doc,'span',{text:t('Save')})]);
  function run(){
   let result;try{result=writers[pointer.settingKey](read())||{ok:false,reason:'save-failed'};}catch{result={ok:false,reason:'save-failed'};}
   status.textContent=result.ok?t('Saved.'):t(REASONS[result.reason]||REASONS['save-failed']);
   if(result.ok)onSaved(pointer,result);
   return result;
  }
  save.addEventListener('click',run);
  control.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();run();}});
  const node=element(doc,'div',{class:'quick-add',role:'group','aria-label':label,'data-pointer':pointer.id},[element(doc,'label',{for:fieldId,text:label}),control,save,status]);
  return {element:node,save:run,pointer,control};
 }
 return {build,pointers};
}

/** Finds the pointer whose message (in English or Cantonese) is shown in `text`. */
export function pointerForText(text,translations={},pointers=EXTENSION_POINTERS){
 const shown=String(text||'');if(!shown)return null;
 return pointers.find(pointer=>shown.includes(pointer.message)||(translations[pointer.message]&&shown.includes(translations[pointer.message])))||null;
}
