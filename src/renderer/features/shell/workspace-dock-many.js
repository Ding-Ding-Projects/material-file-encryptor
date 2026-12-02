import {partitionWorkspace} from '../../../shared/surface/workspace-dock-state.js';

export function mountAdditionalPanes({host,getView,getLabel,labels,onActivate,onChange,onPreview}){
 const doc=host.ownerDocument;
 const inline=Object.getOwnPropertyDescriptor(doc.defaultView.HTMLElement.prototype,'style').get;
 const anchor=doc.createElement('div');anchor.className='workspace-dock-anchor';anchor.hidden=true;anchor.setAttribute('aria-hidden','true');
 const tools=new Map(),byId=new Map(),cleanupRoots=new Set(),previews=new Set();
 let active=null,selected=null,selectedToolbar=null,layout=[],context='';
 const button=(word,invoke)=>{
  const e=doc.createElement('button');e.type='button';e.textContent=labels(word);e.addEventListener('click',invoke);return e;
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
  byId.clear();previews.clear();anchor.remove();anchor.hidden=true;delete host.dataset.workspaceMany;
 }
 function settle(){
  if(!active||!selected||!anchor.isConnected)return;
  const r=anchor.getBoundingClientRect(),p=host.getBoundingClientRect();
  const bounds={x:0,y:Math.max(0,r.top-p.top-host.clientTop),width:host.clientWidth,height:Math.max(0,host.clientHeight-(r.top-p.top-host.clientTop))};
  const frames=partitionWorkspace(bounds,layout);
  const found=new Set(frames.placed.map(x=>x.id));
  const featured=frames.placed.find(pane=>getView(pane.id)===selected);
  const max=layout[0]?.max===true;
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
