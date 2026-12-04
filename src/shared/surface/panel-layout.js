const text=(en,yue)=>({en,yue});
const clamp=(value,min,max)=>Math.min(Math.max(Number(value)||0,min),Math.max(min,max));
export const PANEL_MIN_WIDTH=240,PANEL_MIN_HEIGHT=160,PANEL_EDGE=8,PANEL_HEADER_REACH=44;
export function normalizePanelLayout(value={},bounds={width:1200,height:800}){
 const width=clamp(value.width||bounds.width,Math.min(PANEL_MIN_WIDTH,bounds.width),bounds.width);
 const height=clamp(value.height||Math.min(600,bounds.height),Math.min(PANEL_MIN_HEIGHT,bounds.height),bounds.height);
 // The header always stays reachable, so a panel dragged toward an edge can be grabbed back.
 return {x:clamp(value.x,0,bounds.width-width),y:clamp(value.y,0,bounds.height-PANEL_HEADER_REACH),width,height};
}
/**
 * Pure geometry for one pointer or keyboard step. `edge` is a compass edge or corner (n, s, e, w, ne, nw, se, sw)
 * or 'move'. West and north edges keep the opposite edge where it is, even when the size reaches its minimum.
 */
export function resizePanelLayout(state,edge,dx,dy,bounds){
 const start=normalizePanelLayout(state,bounds);let {x,y,width,height}=start;
 if(edge==='move')return normalizePanelLayout({x:x+dx,y:y+dy,width,height},bounds);
 const minWidth=Math.min(PANEL_MIN_WIDTH,bounds.width),minHeight=Math.min(PANEL_MIN_HEIGHT,bounds.height);
 if(edge.includes('e'))width=clamp(width+dx,minWidth,bounds.width-x);
 if(edge.includes('s'))height=clamp(height+dy,minHeight,bounds.height-y);
 if(edge.includes('w')){const right=x+width;width=clamp(width-dx,minWidth,right);x=right-width;}
 if(edge.includes('n')){const bottom=y+height;height=clamp(height-dy,minHeight,bottom);y=bottom-height;}
 return normalizePanelLayout({x,y,width,height},bounds);
}
/** Which edge or corner a point sits on, or '' for the inside. */
export function panelEdgeAt(rect,point,reach=PANEL_EDGE){
 if(!rect)return '';const {clientX:x,clientY:y}=point;
 if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return '';
 let edge='';if(y-rect.top<reach)edge+='n';else if(rect.bottom-y<reach)edge+='s';
 if(x-rect.left<reach)edge+='w';else if(rect.right-x<reach)edge+='e';return edge;
}
const INTERACTIVE='button,input,select,textarea,a[href],[role=button],[role=switch],md-icon-button,md-text-button,md-outlined-button,md-filled-button,md-filled-tonal-button,md-switch,md-outlined-text-field,md-outlined-select,mfe-search';
const CURSOR={n:'ns-resize',s:'ns-resize',e:'ew-resize',w:'ew-resize',ne:'nesw-resize',sw:'nesw-resize',nw:'nwse-resize',se:'nwse-resize'};
export function createPanelLayoutModel({storage,key,bounds=()=>({width:1200,height:800})}){
 let state=null;try{const raw=storage?.getItem(key);if(raw)state=normalizePanelLayout(JSON.parse(raw),bounds());}catch{}
 const save=()=>{try{if(state)storage?.setItem(key,JSON.stringify(state));else storage?.removeItem(key);}catch{}};
 return{get:()=>state?normalizePanelLayout(state,bounds()):null,change(patch){state=normalizePanelLayout({...state,...patch},bounds());save();return{...state};},reset(){state=null;save();}};
}

/**
 * Layout editing is contextual; ordinary workspace content has no helper strips. The panel resizes from its edges
 * and corners with the pointer, a floating panel (movable) also drags by its header, the context menu offers the
 * keyboard path for both, and the size and position persist per panel id with a reset.
 */
export function mountPanelLayout(panel,{id,storage,language='en',registerContextActions=()=>()=>{},header=null,movable=true,resizable=true}={}){
 if(!id)throw new TypeError('A stable panel id is required.');
 if(!panel?.ownerDocument?.defaultView||!panel.style)return{available:false,reason:'Panel element unavailable',model:null,setLanguage(){},reset(){},destroy(){}};
 const win=panel.ownerDocument.defaultView,original={width:panel.style.width,height:panel.style.height,transform:panel.style.transform,overflow:panel.style.overflow,cursor:panel.style.cursor};
 const bounds=()=>({width:Math.max(1,panel.parentElement?.clientWidth||win.innerWidth),height:Math.max(1,panel.parentElement?.clientHeight||win.innerHeight-120)});
 const model=createPanelLayoutModel({storage,key:'mfe.panel-layout.v1:'+id,bounds});let mode=null,drag=null;
 const apply=()=>{const state=model.get();if(!state){Object.assign(panel.style,original);return;}panel.style.width=state.width+'px';panel.style.height=state.height+'px';panel.style.overflow='auto';panel.style.transform=movable?'translate('+state.x+'px,'+state.y+'px)':original.transform;};
 const current=()=>model.get()||normalizePanelLayout({width:panel.clientWidth,height:panel.clientHeight},bounds());
 const enter=value=>{mode=value;panel.tabIndex=-1;panel.focus();panel.setAttribute('aria-description',language==='yue'?'使用方向鍵調整，Shift 每次 40 像素，Escape 完成。':'Use arrow keys to adjust, Shift for 40 pixels, Escape to finish.');};
 const key=event=>{if(!mode||event.target!==panel)return;if(event.key==='Escape'){mode=null;panel.removeAttribute('aria-description');return;}const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;event.preventDefault();const state=current(),step=event.shiftKey?40:10;model.change(mode==='move'?{...state,x:state.x+delta[0]*step,y:state.y+delta[1]*step}:{...state,width:state.width+delta[0]*step,height:state.height+delta[1]*step});apply();};
 // Pointer resizing from the edges and corners, and dragging by the header for floating panels.
 const pointerdown=event=>{if(event.button!==undefined&&event.button!==0)return;const path=event.composedPath?.()||[event.target];const edge=resizable?panelEdgeAt(panel.getBoundingClientRect?.(),event):'';const onHeader=movable&&header&&path.includes(header)&&!path.some(node=>node!==header&&node?.matches?.(INTERACTIVE)&&header.contains?.(node));const kind=edge||(onHeader?'move':'');if(!kind)return;event.preventDefault();drag={kind,pointer:event.pointerId,x:event.clientX,y:event.clientY,start:current()};try{(kind==='move'?header:panel).setPointerCapture?.(event.pointerId);}catch{}};
 const pointermove=event=>{if(!drag){if(resizable){const edge=panelEdgeAt(panel.getBoundingClientRect?.(),event);panel.style.cursor=CURSOR[edge]||original.cursor;}return;}if(event.pointerId!==drag.pointer)return;const next=resizePanelLayout(drag.start,drag.kind,event.clientX-drag.x,event.clientY-drag.y,bounds());model.change(next);apply();};
 const pointerup=event=>{if(drag&&event.pointerId===drag.pointer){if(event.type==='pointercancel'){model.change(drag.start);apply();}drag=null;}};
 const actions=()=>[
 ...(movable?[{id:'layout-move',group:'customize',label:text('Move panel with keyboard','以鍵盤移動面板'),run:()=>enter('move')}]:[]),
 {id:'layout-resize',group:'customize',label:text('Resize panel with keyboard','以鍵盤調整面板大小'),run:()=>enter('resize')},
 {id:'layout-reset',group:'customize',label:text('Reset panel layout','重設面板版面'),run:()=>{model.reset();apply();}}
 ];
 const unregister=registerContextActions(panel,({target})=>({target,anchor:target,language,items:actions()}));
 const dragHosts=[panel,...(header&&header!==panel?[header]:[])];
 panel.addEventListener('keydown',key);for(const host of dragHosts){host.addEventListener('pointerdown',pointerdown);host.addEventListener('pointermove',pointermove);host.addEventListener('pointerup',pointerup);host.addEventListener('pointercancel',pointerup);}win.addEventListener('resize',apply);apply();
 return{available:true,model,actions,setLanguage(value){language=value;},reset(){model.reset();apply();},destroy(){mode=null;drag=null;unregister();panel.removeEventListener('keydown',key);for(const host of dragHosts){host.removeEventListener('pointerdown',pointerdown);host.removeEventListener('pointermove',pointermove);host.removeEventListener('pointerup',pointerup);host.removeEventListener('pointercancel',pointerup);}win.removeEventListener('resize',apply);Object.assign(panel.style,original);}};
}
