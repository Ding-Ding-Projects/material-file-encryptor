const MODES=['left','up','right','down','float'];
const ARROWS={ArrowLeft:'left',ArrowUp:'up',ArrowRight:'right',ArrowDown:'down',Home:'float'};

export function mountWorkspacePlacement({host,mime,labels,getLabel,mayPlace,place}){
 const doc=host.ownerDocument;
 const preview=doc.createElement('div');
 preview.className='workspace-placement-preview';preview.hidden=true;
 preview.setAttribute('aria-hidden','true');
 const heading=doc.createElement('strong');heading.className='workspace-placement-caption';preview.append(heading);
 const edges=new Map();
 const dialog=doc.createElement('dialog');dialog.className='workspace-placement-dialog';
 dialog.setAttribute('aria-labelledby','workspace-placement-title');
 const title=doc.createElement('h2');title.id='workspace-placement-title';
 const instructions=doc.createElement('p');
 const actions=doc.createElement('div');actions.className='workspace-placement-actions';
 const buttons=new Map();
 const cancel=doc.createElement('md-text-button');cancel.type='button';cancel.className='workspace-placement-cancel';
 dialog.append(title,instructions,actions,cancel);
 let current='',dragged='',opener=null,done=false;
 const hideDrag=()=>{dragged='';preview.hidden=true;delete preview.dataset.position;};
 const stopDrag=()=>{if(dragged)hideDrag();};
 function confirm(mode){
  if(!current||!mayPlace(current)){dialog.close();return;}
  done=Boolean(place(current,mode));dialog.close();
 }
 function localize(){
  heading.textContent=labels('dropHere');
  instructions.textContent=labels('placeKeys');
  cancel.textContent=labels('cancel');
  if(current)title.textContent=labels('placeTab')+': '+getLabel(current);
  for(const mode of MODES){buttons.get(mode).textContent=labels(mode);edges.get(mode).textContent=labels(mode);}
 }
 for(const mode of MODES){
  const zone=doc.createElement('span');zone.dataset.position=mode;edges.set(mode,zone);
  zone.addEventListener('dragover',e=>{
   if(!dragged||!mayPlace(dragged)||!e.dataTransfer.types.includes(mime))return;
   e.preventDefault();e.dataTransfer.dropEffect='move';preview.dataset.position=mode;
  });
  zone.addEventListener('dragleave',()=>{if(preview.dataset.position===mode)delete preview.dataset.position;});
  zone.addEventListener('drop',e=>{
   const id=e.dataTransfer?.getData(mime);
   if(!id||id!==dragged||!mayPlace(id))return;
   e.preventDefault();e.stopPropagation();hideDrag();place(id,mode);
  });
  preview.append(zone);
  const b=doc.createElement('md-filled-tonal-button');b.type='button';b.className='workspace-placement-choice';b.dataset.position=mode;b.addEventListener('click',()=>confirm(mode));actions.append(b);buttons.set(mode,b);
 }
 cancel.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('keydown',e=>{
  const mode=ARROWS[e.key];if(!mode||e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();buttons.get(mode).focus();
 });
 dialog.addEventListener('close',()=>{
  if(!done&&opener?.isConnected)opener.focus();
  current='';opener=null;done=false;
 });
 doc.addEventListener('dragend',stopDrag,true);
 host.append(preview,dialog);localize();
 return {
  drag(id){if(mayPlace(id)){dragged=id;preview.hidden=false;}},
  sync(){if(dragged&&!mayPlace(dragged))hideDrag();if(dialog.open&&!mayPlace(current))dialog.close();},
  open(id,anchor){
   if(!mayPlace(id)||dialog.open)return false;
   current=id;opener=anchor;done=false;localize();dialog.showModal();buttons.get('right').focus();return true;
  },
  localize,
  destroy(){doc.removeEventListener('dragend',stopDrag,true);if(dialog.open)dialog.close();preview.remove();dialog.remove();}
 };
}
