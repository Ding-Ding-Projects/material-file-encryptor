const modes = new Set(['single','left','right','up','down','float']);
export const dockPages = Object.freeze(['drive','history','recycle','help','settings','documentation','home']);
export const safeWhileLocked = Object.freeze(['help','settings','documentation','home']);
const bounded=(n,lo,hi,initial)=>typeof n==='number'&&Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):initial;
function normalizePane(input={}) {
 const v=input&&typeof input==='object'?input:{};
 return {mode:modes.has(v.mode)?v.mode:'single',secondary:dockPages.includes(v.secondary)?v.secondary:'help',
   group:typeof v.group==='string'&&/^[\w:-]{1,128}$/.test(v.group)?v.group:'',ratio:bounded(v.ratio,.25,.65,.44),x:bounded(v.x,.04,.63,.52),y:bounded(v.y,.02,.66,.09),max:v.max===true};
}
export function normalizeDock(input={}) {
 const primary=normalizePane(input),seen=new Set([primary.secondary]),extra=[];
 for(const row of Array.isArray(input?.extra)?input.extra.slice(0,12):[]){
  const pane=normalizePane(row);
  if(pane.mode==='single'||seen.has(pane.secondary)||extra.length>=4)continue;
  seen.add(pane.secondary);extra.push({...pane,max:false});
 }
 return {...primary,extra};
}
export function partitionWorkspace(bounds,panes) {
 const initial={...bounds},primary={...bounds},placed=[];
 const gap=7,minW=215,minH=151;
 for(const input of panes.slice(0,5)){
  const pane=normalizePane(input);const {mode,ratio}=pane;if(mode==='single')continue;
  let rect;
  if(mode==='float'){
   const width=Math.min(initial.width-10,Math.max(290,initial.width*.41));
   const height=Math.min(initial.height-8,Math.max(218,initial.height*.66));
   if(width<minW||height<minH)continue;
   rect={x:initial.x+Math.min(initial.width-width-5,initial.width*pane.x),y:initial.y+Math.min(initial.height-height-4,initial.height*pane.y),width,height};
  }else if(mode==='left'||mode==='right'){
   const width=Math.max(minW,Math.round(primary.width*ratio));
   if(primary.width-width-gap<minW)continue;
   rect={...primary,width,x:mode==='left'?primary.x:primary.x+primary.width-width};
   if(mode==='left')primary.x+=width+gap;
   primary.width-=width+gap;
  }else{
   const height=Math.max(minH,Math.round(primary.height*ratio));
   if(primary.height-height-gap<minH)continue;
   rect={...primary,height,y:mode==='up'?primary.y:primary.y+primary.height-height};
   if(mode==='up')primary.y+=height+gap;
   primary.height-=height+gap;
  }
  placed.push({id:pane.secondary,mode,rect});
 }
 return {primary,placed};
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
