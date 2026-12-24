// The "Did you clean the mess yet?" reminder in the extension. The timing rule is the desktop's own reminder module
// (bundled into vendor/features.js): at most one reminder every 3 hours, one record in this extension's local storage
// shared by the popup and every workspace tab, so restarts and extra windows never add reminders. It is a small status
// card that never takes focus or blocks anything, it is skipped (not saved up) in quiet hours and Low stimulation, and
// it can be postponed by 3 hours or turned off. The wording is the desktop's, word for word.
import {createCleanMessReminder,CLEAN_MESS_ACTIONS,INTERVAL_OPTIONS,CLEAN_MESS_COPY,REMINDER_TITLE,REMINDER_REASON,QUICK_ADD_COPY} from './vendor/features.js';
import {readSound} from './sound-effects.js';
import {readAttention} from './local-records.js';
import {element,fromTable,currentLanguage} from './feature-text.js';
import {featureIcon} from './feature-icons.js';

const pad=value=>String(value).padStart(2,'0');
const ACTION_ICONS={[CLEAN_MESS_ACTIONS.cleaned]:'check',[CLEAN_MESS_ACTIONS.later]:'history',[CLEAN_MESS_ACTIONS.off]:'close',[CLEAN_MESS_ACTIONS.on]:'check'};

/**
 * Quiet hours come from the extension's own Quiet hours setting (Personalization, Sound effects) and Low stimulation
 * from its attention modes. Both are read at the moment of each decision, so a change applies at once.
 */
export function extensionQuiet(storage){
 const sound=readSound(storage).value,attention=readAttention(storage);
 return {quietHours:{enabled:sound.quietEnabled===true,start:pad(sound.quietStart)+':00',end:pad(sound.quietEnd)+':00'},lowStimulation:attention.lowStimulation===true};
}

/** A page is busy (and the reminder waits) while it is hidden or a dialog is open. */
export const pageBlocked=doc=>doc.hidden===true||Boolean(doc.querySelector?.('md-dialog[open],dialog[open]'));

export function mountCleanMess({doc=globalThis.document,storage,clock,setTimer,clearTimer,quickAdd=null,settingsHost=null,firstCheckMs=1500}={}){
 const language=()=>currentLanguage(storage),t=text=>fromTable({...CLEAN_MESS_COPY,...QUICK_ADD_COPY},language())(text);
 let card=null,serial=0,current=null;
 const hide=id=>{if(id!==undefined&&id!==current)return false;card?.remove();card=null;current=null;return true;};
 function show({title='',message='',recovery=[],lifetimeMs=0,extra=null}={}){
  hide();current='clean-mess-toast-'+(++serial);
  const heading=element(doc,'h2',{id:current+'-title',text:t(title)});
  const actions=element(doc,'div',{class:'clean-mess-actions'},recovery.map(action=>{
   const button=element(doc,'md-text-button',{type:'button','data-action':action.id});
   button.append(featureIcon(doc,ACTION_ICONS[action.id]||'check','feature-icon'),element(doc,'span',{text:t(action.label)}));
   button.firstChild.setAttribute('slot','icon');
   button.addEventListener('click',()=>{const id=current;handle(action.id);hide(id);});
   return button;
  }));
  const tile=element(doc,'span',{class:'clean-mess-mark','aria-hidden':'true'},[featureIcon(doc,'clean','clean-mess-art')]);
  const countdown=element(doc,'span',{class:'clean-mess-countdown','aria-hidden':'true'},[element(doc,'span',{class:'clean-mess-countdown-fill'})]);
  if(lifetimeMs>0)countdown.firstChild.style.animationDuration=Math.round(lifetimeMs)+'ms';else countdown.hidden=true;
  const text=element(doc,'div',{class:'clean-mess-text'},[heading,element(doc,'p',{text:t(message)}),...(extra?[extra]:[]),actions]);
  // A status region: announced politely, never focused, never modal. The page stays fully usable around it.
  card=element(doc,'section',{class:'clean-mess-toast feature-glass',role:'status','aria-live':'polite','aria-labelledby':current+'-title'},[tile,text,countdown]);
  doc.body.append(card);
  return current;
 }
 const reminder=createCleanMessReminder({storage,clock,setTimer,clearTimer,notify:input=>show(input),dismiss:id=>hide(id),getQuiet:()=>extensionQuiet(storage),isBlocked:()=>pageBlocked(doc)});
 function handle(id){
  const result=reminder.act(id);renderSettings();
  // Turning it off says so and offers the same switch right there, so the person can undo it without opening settings.
  if(result.disabled){const entry=quickAdd?.build('clean-mess-turned-off');show({title:'Clean-up reminder',message:'The reminder was turned off. You can turn it on again in Settings.',extra:entry?.element||null,recovery:entry?[]:[{id:CLEAN_MESS_ACTIONS.on,label:'Turn on again'}]});}
  return result;
 }

 // The settings row: the switch, the gap, a reset and the reason said in full. Every control writes through
 // reminder.update(), the one writer that the quick entry also uses.
 let section=null;
 function renderSettings(){
  if(!settingsHost)return;
  const state=reminder.state;
  if(!section){section=element(doc,'section',{id:'clean-mess-settings',class:'feature-section feature-glass','aria-labelledby':'clean-mess-heading'});settingsHost.append(section);}
  const message=element(doc,'p',{id:'clean-mess-message',class:'feature-note',role:'status','aria-live':'polite'});
  const enabled=element(doc,'md-switch',{id:'clean-mess-enabled','aria-label':t('Remind me to clean the mess')});enabled.selected=state.enabled;
  enabled.addEventListener('change',()=>{const result=reminder.update({enabled:enabled.selected===true});message.textContent=result.ok?t('Saved.'):t('Choose 3, 6, 12 or 24 hours. A shorter gap is not allowed.');});
  const interval=element(doc,'div',{id:'clean-mess-interval',class:'feature-segments',role:'group','aria-label':t('Remind at most once in this many hours')});
  for(const hours of INTERVAL_OPTIONS){
   const chip=element(doc,'md-filter-chip',{label:t(hours+' hours'),'data-hours':String(hours)});chip.selected=hours===state.intervalHours;
   chip.addEventListener('click',()=>{const result=reminder.update({intervalHours:hours});renderSettings();doc.getElementById('clean-mess-message').textContent=result.ok?t('Saved.'):t('Choose 3, 6, 12 or 24 hours. A shorter gap is not allowed.');});
   interval.append(chip);
  }
  const reset=element(doc,'md-outlined-button',{id:'clean-mess-reset',type:'button'},[element(doc,'span',{text:t('Reset reminder')})]);
  reset.prepend(featureIcon(doc,'refresh'));reset.firstChild.setAttribute('slot','icon');
  reset.addEventListener('click',()=>{reminder.reset();hide();renderSettings();doc.getElementById('clean-mess-message').textContent=t('Clean-up reminder reset.');});
  const row=(label,description,control)=>element(doc,'div',{class:'feature-row'},[element(doc,'div',{class:'feature-row-copy'},[element(doc,'span',{class:'feature-row-label',text:label}),...(description?[element(doc,'span',{class:'feature-row-description',text:description})]:[])]),control]);
  // The reason is plain visible text, never a tooltip or a details control.
  section.replaceChildren(element(doc,'h3',{id:'clean-mess-heading',text:t('Clean-up reminder')}),
   row(t('Remind me to clean the mess'),t(REMINDER_REASON),enabled),
   row(t('Remind at most once in this many hours'),t('The shortest gap is 3 hours. Quiet hours, Low stimulation and Snooze skip a reminder instead of saving it up.'),interval),
   row(t('Reset reminder'),'',reset),message);
 }
 renderSettings();
 reminder.start();
 // Check once soon after the page opens, so a due reminder appears even in a popup that is only open briefly.
 const first=(setTimer||((fn,ms)=>globalThis.setTimeout(fn,ms)))(()=>{try{reminder.tick();}catch{}},firstCheckMs);first?.unref?.();
 return {reminder,show,hide,handle,renderSettings,get card(){return card;},title:REMINDER_TITLE,destroy(){hide();reminder.stop();section?.remove();}};
}
