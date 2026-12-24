// Shared helpers for the reminder, update progress, quick entry and explainer cards: the current language mode, a
// translator over the desktop wording tables, and a small element factory. Nothing here reads or writes settings.
import {readPreferences,acquireStorage} from './preferences.js';

/** The saved language mode: en, yue or bilingual. */
export function currentLanguage(storage=acquireStorage()){return readPreferences(storage).value.language;}

/**
 * Picks the wording for the language mode. `pair` is [English, Cantonese]; a missing Cantonese falls back to English.
 * Bilingual shows both, English first, separated the way the extension's other settings do.
 */
export function pick(pair,language){const [en,yue]=Array.isArray(pair)?pair:[String(pair),String(pair)];const zh=yue||en;return language==='yue'?zh:language==='bilingual'&&zh!==en?en+' / '+zh:en;}

/** Translator for a desktop table keyed by English source text (clean-up reminder, quick entry, explainer). */
export const fromTable=(table,language)=>text=>pick([text,table?.[text]||text],language);

export function element(doc,tag,props={},children=[]){
 const node=doc.createElement(tag);
 for(const[key,value]of Object.entries(props)){if(value===undefined||value===null)continue;if(key==='text')node.textContent=value;else if(key==='class')node.className=value;else node.setAttribute(key,value);}
 node.append(...children);return node;
}

/** Calls `run` whenever the page's language mode changes, in this page or in another extension page. */
export function onLanguageChange(doc,run){
 const root=doc.documentElement;let last=root.getAttribute('data-control-language');
 const check=()=>{const next=root.getAttribute('data-control-language')||currentLanguage();if(next!==last){last=next;run(next);}};
 try{new doc.defaultView.MutationObserver(check).observe(root,{attributes:true,attributeFilter:['data-control-language']});}catch{}
 doc.defaultView?.addEventListener?.('storage',check);
}

/** True when the person asked for less motion in the system or in the extension's Low stimulation mode. */
export function lowMotion(doc){const root=doc.documentElement;return root.dataset.reducedStimulus==='true'||Boolean(doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);}
