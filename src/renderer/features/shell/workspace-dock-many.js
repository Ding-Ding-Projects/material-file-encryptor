import {partitionWorkspace} from '../../../shared/surface/workspace-dock-state.js';

export function mountAdditionalPanes({host,getView,getLabel,labels,onActivate,onChange,onPreview}){
 const doc=host.ownerDocument;
 const inline=Object.getOwnPropertyDescriptor(doc.defaultView.HTMLElement.prototype,'style').get;
 const anchor=doc.createElement('div');anchor.className='workspace-dock-anchor';anchor.hidden=true;anchor.setAttribute('aria-hidden','true');
 const tools=new Map(),byId=new Map(),cleanupRoots=new Set(),previews=new Set();
 let active=null,selected=null,selectedToolbar=null,layout=[],context='',drag=null;
 const sashes=new Map();
 const rightward=mode=>mode==='left'||mode==='right';
 const range=mode=>rightward(mode)?'x':'y';
 const positive=mode=>mode==='left'||mode==='up';
 function resizeBy(id,delta,snapshot=byId.get(id)?.ratio,options){
  if(Number.isFinite(snapshot)&&Math.abs(delta)>0)onChange(id,{ratio:Math.max(.25,Math.min(.65,snapshot+delta))},options);
 }
 function separator(id){
  if(sashes.has(id))return sashes.get(id);
  const el=doc.createElement('div');
  el.className='workspace-many-sash';el.tabIndex=0;el.setAttribute('role','separator');
  el.setAttribute('aria-valuemin','25');el.setAttribute('aria-valuemax','65');host.append(el);sashes.set(id,el);
  el.addEventListener('keydown',e=>{
   const pane=byId.get(id);if(!pane)return;
   const delta={ArrowRight:.035,ArrowDown:.035,ArrowLeft:-.035,ArrowUp:-.035}[e.key];if(delta===undefined)return;
   e.preventDefault();resizeBy(id,delta);
  });
  el.addEventListener('pointerdown',e=>{
   const pane=byId.get(id);if(e.button!==0||!pane)return;
   e.preventDefault();el.focus();el.setPointerCapture(e.pointerId);
   const axis=range(pane.mode);
   drag={id,axis,start:axis==='x'?e.clientX:e.clientY,ratio:pane.ratio,pointer:e.pointerId,positive:positive(pane.mode),span:Math.max(1,axis==='x'?host.clientWidth:host.clientHeight)};
  });
  el.addEventListener('pointermove',e=>{
   if(drag?.id!==id||drag.pointer!==e.pointerId)return;
   const delta=((drag.axis==='x'?e.clientX:e.clientY)-drag.start)/drag.span;
   if(delta===0){onChange(id,{ratio:drag.ratio},{transient:true});return;}
   resizeBy(id,delta*(drag.positive?1:-1),drag.ratio,{transient:true});
  });
  const finish=(e,cancel)=>{
   if(drag?.id!==id||drag.pointer!==e.pointerId)return;
   const ratio=cancel?drag.ratio:byId.get(id)?.ratio;
   const old=drag.ratio;drag=null;
   if(Number.isFinite(ratio)){onChange(id,{ratio:old},{transient:true});if(ratio!==old)onChange(id,{ratio});}
  };
  el.addEventListener('pointerup',e=>finish(e,false));
  el.addEventListener('pointercancel',e=>finish(e,true));
  return el;
 }
 function retainSeparators(ids){
  for(const [id,el] of sashes)if(!ids.has(id)){if(drag?.id===id){const old=drag;drag=null;queueMicrotask(()=>{if(byId.has(id))onChange(id,{ratio:old.ratio},{transient:true});});}unmark(el);el.remove();sashes.delete(id);}
 }
 const button=(word,invoke)=>{
  const e=doc.createElement('md-text-button');e.type='button';e.className='workspace-dock-tool';e.textContent=labels(word);e.addEventListener('click',invoke);return e;
 };
 function mark(root,rect,offset=0){
  if(!root)return;
  root.dataset.workspaceRect='true';cleanupRoots.add(root);
  const css=inline.call(root);
  for(const [key,value] of Object.entries({x:rect.x,y:rect.y+offset,w:rect.width,h:Math.max(0,rect.height-offset)}))css.setProperty('--workspace-rect-'+key,Math.round(value)+'px');
 }
 function unmark(root){
  if(!root)return;
  delete root.dataset.workspaceRect;
  const css=inline.call(root);
  for(const key of ['x','y','w','h'])css.removeProperty('--workspace-rect-'+key);
  cleanupRoots.delete(root);
 }
 function controls(id){
  if(tools.has(id))return tools.get(id);
  const shell=doc.createElement('section');shell.className='workspace-dock-secondary-tools workspace-dock-additional-tools';
  const title=doc.createElement('strong');title.className='workspace-dock-title';
  const open=button('activate',()=>onActivate(id));
  const adjust=button('size',()=>{
   const pane=byId.get(id);if(pane)onChange(id,{ratio:pane.ratio>=.53?.28:pane.ratio+.09});
  });
  const movement=button('float',()=>{
   const pane=byId.get(id);if(pane)onChange(id,{mode:pane.mode==='float'?'right':'float',x:.28,y:.22});
  });
  const position=button('move',()=>{const pane=byId.get(id);if(pane?.mode==='float')onChange(id,{x:pane.x>.5?.16:pane.x+.13,y:pane.y>.5?.12:pane.y+.12});});
  position.onkeydown=e=>{
   const direction={ArrowRight:[.04,0],ArrowLeft:[-.04,0],ArrowDown:[0,.04],ArrowUp:[0,-.04]}[e.key];
   const pane=byId.get(id);if(!direction||pane?.mode!=='float')return;
   e.preventDefault();onChange(id,{x:pane.x+direction[0],y:pane.y+direction[1]});
  };
  const close=button('close',()=>onChange(id,null));
  shell.append(title,open,adjust,movement,position,close);host.append(shell);
  const record={shell,title,open,adjust,movement,position,close};tools.set(id,record);return record;
 }
 function clearSelected(){
  for(const [id,c] of tools){const view=getView(id);if(view&&view!==active&&view!==selected){view.hidden=true;view.inert=false;unmark(view);}
   unmark(c.shell);c.shell.remove();tools.delete(id);}
  for(const root of [...cleanupRoots])unmark(root);
  retainSeparators(new Set());byId.clear();previews.clear();anchor.remove();anchor.hidden=true;delete host.dataset.workspaceMany;
 }
 function settle(){
  if(!active||!selected||!anchor.isConnected)return;
  const r=anchor.getBoundingClientRect(),p=host.getBoundingClientRect();
  const bounds={x:0,y:Math.max(0,r.top-p.top-host.clientTop),width:host.clientWidth,height:Math.max(0,host.clientHeight-(r.top-p.top-host.clientTop))};
  const frames=partitionWorkspace(bounds,layout);
  const found=new Set(frames.placed.map(x=>x.id));
  const featured=frames.placed.find(pane=>getView(pane.id)===selected);
  const max=layout[0]?.max===true;
  const boundaries=new Set();
  if(!max)for(const {id,mode,rect} of frames.placed){
   if(mode==='float')continue;
   const el=separator(id),horizontal=rightward(mode),thick=7;
   boundaries.add(id);el.dataset.orientation=horizontal?'vertical':'horizontal';
   el.setAttribute('aria-orientation',el.dataset.orientation);
   el.setAttribute('aria-label',labels('size')+': '+getLabel(id));
   el.setAttribute('aria-valuenow',String(Math.round((byId.get(id)?.ratio??.44)*100)));
   const seam=horizontal?{...rect,width:thick,x:positive(mode)?rect.x+rect.width:rect.x-thick}:
    {...rect,height:thick,y:positive(mode)?rect.y+rect.height:rect.y-thick};
   mark(el,seam);
  }
  retainSeparators(boundaries);
  mark(active,frames.primary);
  for(const pane of layout){
   const id=pane.secondary;const view=getView(id);
   const rect=frames.placed.find(item=>item.id===id)?.rect;
   if(!view||!rect||max&&pane!==layout[0]){
    if(view&&view!==active){view.hidden=true;view.inert=false;unmark(view);}
    const c=tools.get(id);if(c)c.shell.hidden=true;
    continue;
   }
   const isSelected=featured?.id===id;
   const c=isSelected?null:controls(id);const toolbar=c?.shell||selectedToolbar;
   if(c){
    c.title.textContent=getLabel(id);c.shell.setAttribute('aria-label',getLabel(id));
    c.open.textContent=labels('activate');c.adjust.textContent=labels('size');
    c.movement.textContent=labels(pane.mode==='float'?'dock':'float');
    c.position.textContent=labels('position');c.position.hidden=pane.mode!=='float';
    c.close.textContent=labels('close');
   }
   const box=max?bounds:rect;
   view.hidden=false;view.inert=true;toolbar.hidden=false;
   mark(view,box,43);mark(toolbar,{...box,height:43});
   view.dataset.workspaceFloat=String(pane.mode==='float'||max);
   toolbar.dataset.workspaceFloat=String(pane.mode==='float'||max);
   const stamp=context+':'+id;if(!previews.has(stamp)&&!isSelected){
    previews.clear();for(const item of layout.filter(item=>found.has(item.secondary)))previews.add(context+':'+item.secondary);
    for(const item of layout.filter(item=>found.has(item.secondary)&&getView(item.secondary)!==selected))onPreview?.(item.secondary);
   }
  }
 }
 return {
  active:false,
  show({primary,secondary,toolbar,entries,scope}){
   if(primary!==active||secondary!==selected){clearSelected();active=primary;selected=secondary;selectedToolbar=toolbar;}
   const ids=new Set(entries.map(x=>x.secondary));
   for(const [id,c] of tools)if(!ids.has(id)||getView(id)===secondary){const view=getView(id);if(view&&view!==active&&view!==selected){view.hidden=true;view.inert=false;}unmark(view);unmark(c.shell);c.shell.remove();tools.delete(id);}
   if(scope!==context){context=scope;previews.clear();}
   byId.clear();for(const row of entries)byId.set(row.secondary,row);
   layout=entries;
   if(!anchor.isConnected)active.before(anchor);
   anchor.hidden=false;host.dataset.workspaceMany='true';this.active=true;settle();
  },
  settle,
  clear(){if(this.active)clearSelected();this.active=false;active=null;selected=null;selectedToolbar=null;layout=[];},
  destroy(){this.clear();}
 };
}
