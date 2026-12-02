const modes = new Set(['single','left','right','up','down','float']);
export const dockPages = Object.freeze(['drive','history','recycle','help','settings','documentation','home']);
export const safeWhileLocked = Object.freeze(['help','settings','documentation','home']);
const bounded=(n,lo,hi,initial)=>typeof n==='number'&&Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):initial;
export function normalizeDock(input={}) {
 const v=input&&typeof input==='object'?input:{};
 return {mode:modes.has(v.mode)?v.mode:'single',secondary:dockPages.includes(v.secondary)?v.secondary:'help',
   group:typeof v.group==='string'&&/^[\w:-]{1,128}$/.test(v.group)?v.group:'',ratio:bounded(v.ratio,.25,.65,.44),x:bounded(v.x,.04,.63,.52),y:bounded(v.y,.02,.66,.09),max:v.max===true};
}
export function paneFor(id){return id==='offline'?'drive':id;}
export function otherDockPage(id,preferred='help'){
 return dockPages.includes(id)&&id!==preferred?id:dockPages.find(p=>p!==preferred&&safeWhileLocked.includes(p))||'help';
}
export function resolveDock(input,{primary,unlocked=false,wide=false,registered=dockPages}={}){
 const dock=normalizeDock(input),first=paneFor(primary),second=dock.secondary;
 if(!wide || dock.mode==='single' || first===second || !registered.includes(second) || (!unlocked&&!safeWhileLocked.includes(second)))return null;
 return dock;
}
export function loadDock(storage,key){
 try{const raw=storage?.getItem(key);return normalizeDock(raw&&raw.length<4096?JSON.parse(raw):{});}catch{return normalizeDock();}
}
export function saveDock(storage,key,value){
 const state=normalizeDock(value);
 try{storage?.setItem(key,JSON.stringify(state));}catch{/* Layout is still available in the running window. */}
 return state;
}
