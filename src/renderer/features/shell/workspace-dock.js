import {mountWorkspacePlacement} from './workspace-dock-placement.js';
import {withIcon} from '../../icons.js';
import {mountAdditionalPanes} from './workspace-dock-many.js';
import {dockPages,safeWhileLocked,normalizeDock,paneFor,resolveDock,otherDockPage,loadDock,saveDock} from '../../../shared/surface/workspace-dock-state.js';

const MIME='application/x-material-file-encryptor-tab';
const TEXT={
 en:{tools:'Workspace layout',placeTab:'Place tab in workspace',placeKeys:'Choose a position. Arrow keys move to a side, Home selects Float, Enter places the tab, and Escape cancels.',dropHere:'Drop the tab at an edge, or float it in the center.',cancel:'Cancel',single:'Single pane',left:'Split left',right:'Split right',up:'Split up',down:'Split down',float:'Float',pane:'Second pane',size:'Pane size',add:'Add another pane',position:'Reposition',move:'Move floating pane',activate:'Make active',close:'Close pane',max:'Maximize',restore:'Restore size',dock:'Dock to the right',undo:'Undo layout',narrow:'One pane at narrow widths. The wider layout is saved.',locked:'Unlock a drive to show that second pane.',drag:'Drag a tab here',secondary:'Second workspace pane'},
 yue:{tools:'工作區版面',placeTab:'將分頁放喺工作區',placeKeys:'揀一個位置。方向鍵揀邊位，Home 揀浮動，Enter 放置分頁，Escape 取消。',dropHere:'拖放到邊位，或者喺中間浮起。',cancel:'取消',single:'單一窗格',left:'向左分割',right:'向右分割',up:'向上分割',down:'向下分割',float:'浮動',pane:'第二個窗格',size:'窗格大小',add:'加入另一個窗格',position:'移位',move:'移動浮動窗格',activate:'設為使用中',close:'關閉窗格',max:'最大化',restore:'還原大小',dock:'停駐喺右邊',undo:'復原版面',narrow:'窄視窗只顯示一個窗格，寬視窗版面已保留。',locked:'先解鎖磁碟，再顯示第二個窗格。',drag:'將分頁拖到呢度',secondary:'第二個工作區窗格'}
};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function mountWorkspaceDock({host,storage,getView,isOpen=()=>true,getGroups=()=>[],getLabel,canShowSensitive,getContext=()=>'',onActivate,onPreview,language='en'}){
 const doc=host.ownerDocument,key='mfe.desktop.dock.v1';
 // The surface element owns a style() method, which shadows the native inline-style getter.
 const inlineStyle=Object.getOwnPropertyDescriptor(doc.defaultView.HTMLElement.prototype,'style').get.call(host);
 let config=loadDock(storage,key),previous=null,primary='drive',languageMode=language,secondaryRoot=null,activeRoot=null;
 let requestedPreview='',laidOut=false,frame=0,drag=null,dropTab='',liveSecondaryId='';
 const node=(tag,attributes={})=>{const e=doc.createElement(tag);Object.entries(attributes).forEach(([k,v])=>e.setAttribute(k,v));return e;};
 const setLabel=(e,key,value)=>{if(e.getAttribute(key)!==value)e.setAttribute(key,value);};
 const labels=k=>languageMode==='bilingual'?TEXT.en[k]+' / '+TEXT.yue[k]:(TEXT[languageMode]||TEXT.en)[k];
 const toolbar=node('section',{class:'workspace-dock-controls',role:'region'});
 const placement=node('div',{class:'workspace-dock-placement'});
 const modeButtons=new Map();
 // Every dock control is a Material 3 text button with a Material Symbols icon in front of its word.
 const DOCK_BUTTON_ICONS={single:'maximize',left:'cellLeft',right:'cellRight',up:'cellTop',down:'cellBottom',float:'float',add:'add',undo:'undo',move:'pages',activate:'open',max:'maximise',dock:'dock',close:'close'};
 const button=(key,onClick,cls='')=>{const e=node('md-text-button',{type:'button'});if(cls)e.className=cls;e.dataset.word=key;e.onclick=onClick;withIcon(e,DOCK_BUTTON_ICONS[key]||'check');return e;};
 for(const mode of ['single','left','right','up','down','float']){
  const e=button(mode,()=>change({mode,secondary:mode==='single'?config.secondary:pickSecondary(config.secondary),max:false,...(mode==='single'?{extra:[]}:{})}));
  e.dataset.mode=mode;e.addEventListener('dragover',ev=>{if(ev.dataTransfer.types.includes(MIME))ev.preventDefault();});
  e.addEventListener('drop',ev=>{
   if(!ev.dataTransfer.types.includes(MIME))return;
   ev.preventDefault();const received=ev.dataTransfer.getData(MIME);const id=received===dropTab?paneFor(received):'';dropTab='';
   if(mode==='single'||id===paneFor(primary)||!dockPages.includes(id)||!getView(id)||!isOpen(id))return;
   if(!canShowSensitive()&&!safeWhileLocked.includes(id))return;
   placeTab(id,mode);
  });
  modeButtons.set(mode,e);placement.append(e);
 }
 const chooser=node('select',{class:'workspace-dock-chooser'});
 chooser.onchange=()=>{
  const chosen=chooser.value;
  if(!chosen.startsWith('group:')){change({secondary:chosen,group:'',max:false,extra:config.extra.filter(p=>p.secondary!==chosen)});return;}
  const group=groupsForPage().find(g=>g.id===chosen.slice(6));
  if(group)change({secondary:group.ids[0],group:group.id,max:false});
 };
 const addAnother=button('add',()=>{
  if(!laidOut||config.extra.length>=4)return;
  const occupied=new Set([paneFor(primary),liveSecondaryId,...config.extra.map(row=>row.secondary)]);
  const next=availablePages().find(id=>!occupied.has(id));if(!next)return;
  const {extra,...pane}=config;
  change({secondary:next,group:'',mode:['left','right'].includes(config.mode)?'down':'right',ratio:.32,max:false,extra:[...extra,{...pane,secondary:liveSecondaryId}]});
 });
 const undo=button('undo',()=>{if(!previous)return;const old=config;config=saveDock(storage,key,previous);previous=old;refresh();});
 const status=node('small',{class:'workspace-dock-status',role:'status','aria-live':'polite'});
 const chooserWrap=node('span',{class:'workspace-dock-chooser-wrap'});chooserWrap.append(chooser);
 toolbar.append(placement,chooserWrap,addAnother,undo,status);
 const secondaryTools=node('section',{class:'workspace-dock-secondary-tools',hidden:''});
 const move=button('move',null,'workspace-dock-grip');
 const title=node('strong',{class:'workspace-dock-title'});
 const groupTabs=node('nav',{class:'workspace-dock-group-tabs'});
 const activate=button('activate',()=>{
  const target=liveSecondaryId;if(!target||!getView(target))return;
  const old=paneFor(primary);change({secondary:dockPages.includes(old)&&old!==target?old:otherDockPage(null,target),group:'',max:false});
  onActivate(target);
 });
 const max=button('max',()=>change({max:!config.max}));
 const dock=button('dock',()=>change({mode:'right',max:false}));
 const close=button('close',()=>{
  const row=config.extra.at(-1);if(row)change({...row,extra:config.extra.slice(0,-1)});else change({mode:'single',max:false,extra:[]});
 });
 secondaryTools.append(move,title,groupTabs,activate,max,dock,close);
 const sash=node('div',{class:'workspace-dock-sash',role:'separator',tabindex:'0',hidden:''});
 const availablePages=()=>dockPages.filter(i=>i!==paneFor(primary)&&getView(i)&&isOpen(i)&&(canShowSensitive()||safeWhileLocked.includes(i)));
 const multi=mountAdditionalPanes({host,getView,getLabel,labels,onPreview,onActivate:id=>{
  const old=paneFor(primary);const extra=config.extra.filter(row=>row.secondary!==id);
  if(dockPages.includes(old)&&old!==config.secondary)extra.push({...config,secondary:old,group:''});
  change({extra});onActivate(id);
 },onChange:(id,patch,options)=>{if(id===liveSecondaryId){if(patch)change(patch,options);return;}change({extra:config.extra.flatMap(row=>row.secondary===id?(patch?[{...row,...patch}]:[]):[row])},options);}});
 const mayPlace=id=>host.clientWidth>=810&&availablePages().includes(paneFor(id));
 function placeTab(id,mode){
  const second=paneFor(id);
  if(!mayPlace(second)||!['left','right','up','down','float'].includes(mode))return false;
  const extra=config.extra.filter(row=>row.secondary!==second);
  if(laidOut&&liveSecondaryId!==second&&extra.length<4){
   const {extra:unused,...current}=config;
   extra.push({...current,secondary:liveSecondaryId,max:false});
  }
  change({secondary:second,group:'',mode,max:false,extra});
  return true;
 }
 const placementGuide=mountWorkspacePlacement({host,mime:MIME,labels,getLabel,mayPlace,place:placeTab});
 const groupsForPage=()=>{const allowed=new Set(availablePages());return getGroups().map(g=>({...g,ids:g.ids.filter(id=>allowed.has(id))})).filter(g=>g.ids.length>1);};
 const pickSecondary=id=>{
  const excluded=paneFor(primary),available=availablePages();
  return available.includes(id)?id:available[0]||otherDockPage(id,excluded);
 };
 function change(patch,{transient=false}={}){
  const next=normalizeDock({...config,...patch});
  if(!transient){previous=config;config=saveDock(storage,key,next);}else config=next;
  refresh();
 }
 function refreshLabels(){
  setLabel(toolbar,'aria-label',labels('tools'));setLabel(secondaryTools,'aria-label',labels('secondary'));
  setLabel(chooser,'aria-label',labels('pane'));setLabel(sash,'aria-label',labels('size'));
  for(const e of [undo,addAnother,move,activate,max,dock,close,...modeButtons.values()]){
   const label=labels(e===max&&config.max?'restore':e.dataset.word);const visible=e===move?(languageMode==='yue'?'移動':'Move'):label;if(e.textContent!==visible)e.textContent=visible;setLabel(e,'title',label);if(e===move)setLabel(e,'aria-label',label);
  }
 }
 function clearStyles(root){
  if(!root)return;
  root.removeAttribute('data-workspace-pane');
 }
 function syncGeometry(){
  if(multi.active){multi.settle();return;}
  if(!activeRoot||!laidOut)return;
  const hostRect=host.getBoundingClientRect(),primaryRect=activeRoot.getBoundingClientRect();
  const currentTop=clamp(primaryRect.top-hostRect.top-host.clientTop,0,host.clientHeight);
  const marginTop=config.mode==='up'?parseFloat(getComputedStyle(activeRoot).marginTop)||0:0;
  const baseTop=clamp(currentTop-marginTop,0,host.clientHeight);
  const h=Math.max(0,host.clientHeight-baseTop);
  const w=Math.max(0,host.clientWidth);
  const px=(name,v)=>inlineStyle.setProperty('--workspace-dock-'+name,`${Math.round(v)}px`);
  px('base-top',baseTop);px('top',config.mode==='up'?baseTop+h*config.ratio+6:baseTop);px('height',h);px('reserve-x',w*config.ratio);px('reserve-y',h*config.ratio);
  px('float-width',Math.min(w*.68,Math.max(310,w*.43)));
  px('float-height',Math.min(h*.80,Math.max(205,h*.70)));
  px('float-x',Math.min(w*config.x,Math.max(0,w-Math.min(w*.68,Math.max(310,w*.43))-12)));
  px('float-y',baseTop+Math.min(h*config.y,Math.max(0,h-Math.min(h*.8,Math.max(205,h*.7))-12)));
 }
 function scheduleGeometry(){cancelAnimationFrame(frame);frame=requestAnimationFrame(syncGeometry);}
 function refresh(){
  refreshLabels();placementGuide.sync();
  const options=dockPages.filter(id=>id!==paneFor(primary)&&getView(id)&&isOpen(id));
  const groups=groupsForPage();
  const group=groups.find(g=>g.id===config.group);
  const currentChoices=options.join('|')+'|'+Number(canShowSensitive())+'|'+languageMode+'|'+JSON.stringify(groups);
  if(chooser.dataset.choices!==currentChoices){
   chooser.dataset.choices=currentChoices;chooser.replaceChildren();
   for(const id of options){const opt=doc.createElement('option');opt.value=id;opt.textContent=getLabel(id);opt.disabled=!canShowSensitive()&&!safeWhileLocked.includes(id);chooser.append(opt);}
   for(const g of groups){const opt=doc.createElement('option');opt.value='group:'+g.id;opt.textContent=g.label+' ('+g.ids.length+')';chooser.append(opt);}
  }
  chooser.value=group?'group:'+group.id:config.secondary;undo.disabled=!previous;
  const wide=host.clientWidth>=810;
  const chosen=group&&!group.ids.includes(config.secondary)?group.ids[0]:config.secondary;
  const effective=resolveDock({...config,secondary:chosen},{primary,wide,unlocked:canShowSensitive(),registered:options});
  const intended=getView(chosen);
  let nextActive=getView(paneFor(primary));
  if(nextActive?.hidden)nextActive=null;
  if(activeRoot!==nextActive)clearStyles(activeRoot);
  activeRoot=nextActive;
  const nextSecondary=effective&&activeRoot?intended:null;
  if(secondaryRoot&&secondaryRoot!==nextSecondary){
   if(secondaryRoot!==activeRoot) secondaryRoot.hidden=true;
   secondaryRoot.inert=false;clearStyles(secondaryRoot);
  }
  secondaryRoot=nextSecondary;
  laidOut=Boolean(secondaryRoot&&activeRoot);liveSecondaryId=laidOut?chosen:'';
  toolbar.dataset.narrow=String(!wide);
  status.textContent=!wide&&config.mode!=='single'?labels('narrow'):
   config.mode!=='single'&&!canShowSensitive()&&!safeWhileLocked.includes(config.secondary)?labels('locked'):'';
  for(const [mode,e] of modeButtons){e.setAttribute('aria-pressed',String(mode===config.mode));e.disabled=mode!=='single'&&!wide;}
  addAnother.hidden=!wide;addAnother.disabled=!laidOut||config.extra.length>=4||availablePages().every(id=>id===chosen||config.extra.some(pane=>pane.secondary===id));
  secondaryTools.hidden=!laidOut; sash.hidden=!laidOut||effective.mode==='float'||effective.max;
  if(!laidOut){multi.clear();delete host.dataset.workspaceDock;delete host.dataset.workspaceDockMax;clearStyles(activeRoot);requestedPreview='';return;}
  host.dataset.workspaceDock=effective.mode;host.dataset.workspaceDockMax=String(effective.max);
  activeRoot.dataset.workspacePane='primary';secondaryRoot.dataset.workspacePane='secondary';
  secondaryRoot.hidden=false;
  // Keep one editing surface active. The adjacent pane may be read, but focus
  // and input move there only through Make active so single-view mutations do not race.
  secondaryRoot.inert=true;
  title.textContent=group?.label||getLabel(effective.secondary);
  groupTabs.setAttribute('aria-label',title.textContent);
  const groupSignature=group?group.ids.join('|')+'|'+effective.secondary+'|'+languageMode:'';
  if(groupTabs.dataset.signature!==groupSignature){
   groupTabs.dataset.signature=groupSignature;groupTabs.replaceChildren();
   if(group)for(const id of group.ids){const select=node('md-text-button',{type:'button','aria-pressed':String(id===effective.secondary)});select.textContent=getLabel(id);select.onclick=()=>change({secondary:id});groupTabs.append(select);}
  }
  groupTabs.hidden=!group;
  move.hidden=effective.mode!=='float'||effective.max;
  dock.hidden=effective.mode!=='float';
  sash.setAttribute('aria-orientation',['left','right'].includes(effective.mode)?'vertical':'horizontal');
  sash.setAttribute('aria-valuemin','25');sash.setAttribute('aria-valuemax','65');sash.setAttribute('aria-valuenow',String(Math.round(effective.ratio*100)));
  const previewKey=effective.secondary+':'+Number(canShowSensitive())+':'+getContext();
  if(requestedPreview!==previewKey){requestedPreview=previewKey;onPreview?.(effective.secondary);}
  const usableExtra=config.extra.filter(pane=>pane.secondary!==chosen&&availablePages().includes(pane.secondary));
  if(usableExtra.length){
   multi.show({primary:activeRoot,secondary:secondaryRoot,toolbar:secondaryTools,entries:[effective,...usableExtra],scope:String(getContext())+':'+canShowSensitive()});
   sash.hidden=true;
  }else{multi.clear();activeRoot.dataset.workspacePane='primary';secondaryRoot.dataset.workspacePane='secondary';}
  scheduleGeometry();
 }
 const track=(event,kind)=>{
  if(event.button!==0||!laidOut)return;
  const el=event.currentTarget;el.setPointerCapture(event.pointerId);
  drag={kind,start:config,x:event.clientX,y:event.clientY,pointer:event.pointerId};
 };
 const pointer=event=>{
  if(!drag||drag.pointer!==event.pointerId)return;
  const d=drag,dx=event.clientX-d.x,dy=event.clientY-d.y;
  if(d.kind==='float')change({x:d.start.x+dx/Math.max(1,host.clientWidth),y:d.start.y+dy/Math.max(1,host.clientHeight)},{transient:true});
  else{
   const horizontal=['left','right'].includes(d.start.mode), positive=['left','up'].includes(d.start.mode);
   change({ratio:d.start.ratio+(positive?1:-1)*(horizontal?dx/Math.max(1,host.clientWidth):dy/Math.max(1,host.clientHeight))},{transient:true});
  }
 };
 function finish(event){if(!drag||drag.pointer!==event.pointerId)return;const old=drag.start;drag=null;if(event.type==='pointercancel')config=old;else previous=old;config=saveDock(storage,key,config);refresh();}
 for(const [el,kind] of [[sash,'sash'],[move,'float']]){el.addEventListener('pointerdown',e=>track(e,kind));el.addEventListener('pointermove',pointer);el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);}
 sash.onkeydown=e=>{const d={ArrowRight:.035,ArrowDown:.035,ArrowLeft:-.035,ArrowUp:-.035}[e.key];if(d===undefined)return;e.preventDefault();change({ratio:config.ratio+d});};
 move.onkeydown=e=>{
  const d={ArrowRight:[.04,0],ArrowDown:[0,.04],ArrowLeft:[-.04,0],ArrowUp:[0,-.04]}[e.key];if(!d)return;e.preventDefault();change({x:config.x+d[0],y:config.y+d[1]});
 };
 const shortcuts=e=>{
  if(!e.altKey||!e.shiftKey||e.ctrlKey||e.metaKey||e.composedPath().some(el=>el?.matches?.('input,select,textarea,[contenteditable=true],md-outlined-text-field'))||host.clientWidth<810)return;
  const mode={n:'right',j:'down',f:'float'}[e.key.toLowerCase()];
  if(mode){e.preventDefault();change({mode,secondary:pickSecondary(config.secondary),max:false});}
  if(e.key.toLowerCase()==='k'){const target=pickSecondary(config.secondary);if(placementGuide.open(target,doc.activeElement))e.preventDefault();}
  if(e.key.toLowerCase()==='m'&&laidOut){e.preventDefault();change({max:!config.max});}
 };
 doc.addEventListener('keydown',shortcuts);
 const ro=new ResizeObserver(refresh);ro.observe(host);
 host.append(secondaryTools,sash);
 return {
  toolbar,
  beforeView(){
   multi.clear();
   if(secondaryRoot){secondaryRoot.inert=false;clearStyles(secondaryRoot);secondaryRoot=null;}
  },
  setPrimary(id){primary=id;refresh();},
  refresh,setLanguage(l){languageMode=l;placementGuide.localize();refresh();},
  setLayout(value){config=saveDock(storage,key,value);refresh();},getLayout:()=>({...config}),
  moveTab(id,event){
   if(!event.dataTransfer||!mayPlace(id)){event.preventDefault();return;}
   dropTab=id;event.dataTransfer.setData(MIME,id);event.dataTransfer.effectAllowed='move';placementGuide.drag(id);
  },
  canPlaceTab:mayPlace,
  showPlacement:(id,anchor)=>placementGuide.open(id,anchor),
  selectFromTab:placeTab,
  destroy(){placementGuide.destroy();multi.destroy();doc.removeEventListener('keydown',shortcuts);ro.disconnect();cancelAnimationFrame(frame);if(secondaryRoot){secondaryRoot.hidden=true;secondaryRoot.inert=false;clearStyles(secondaryRoot);}clearStyles(activeRoot);delete host.dataset.workspaceDock;delete host.dataset.workspaceDockMax;toolbar.remove();secondaryTools.remove();sash.remove();}
 };
}
