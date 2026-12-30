/** Display-only, cooperatively scheduled wording projection. Canonical state stays outside the view. */
export function createPrivateWordingView({root=globalThis.document?.body,replace=value=>value,isActive=()=>false,ignore="",priorityLabels=null,maxNodes=500,scheduleTask=callback=>setTimeout(callback,0),cancelTask=id=>clearTimeout(id)}={}){
 if(!root)throw new TypeError('A projection root is required.');
 const document=root.ownerDocument||root,Observer=document.defaultView?.MutationObserver||globalThis.MutationObserver;
 const originals=new WeakMap(),attributes=new WeakMap(),observers=new Map(),tracked=new Set();
 const limit=Math.max(1,Math.min(2000,Number(maxNodes)||500));
 const protectedSelector=['script','style','code','pre','[data-private-wording-ignore]','[contenteditable]:not([contenteditable="false"])',ignore].filter(Boolean).join(',');
 const excluded=protectedSelector+',input,textarea,select';
 const labels=['aria-label','aria-description','aria-valuetext','aria-roledescription','title','placeholder','alt','label','supporting-text','error-text','headline'];
 const watched=[...labels,...labels.filter(name=>name.startsWith('aria-')).map(name=>'data-'+name),'data-private-wording-ignore','contenteditable'];
 const protectedNode=(node,selector)=>{
  for(let element=node;element;element=element.getRootNode?.().host){
   if(element.closest?.(selector))return true;
  }
  return false;
 };
 let mutationQueued=false,pendingMutations=[],destroyed=false,task=null,work=null,queue=[],queued=new Set(),resolve=null,settled=Promise.resolve({projected:false,reason:'inactive'});
 const belongs=scope=>{let node=scope.host||scope.parentElement||scope;while(node){if(node===root)return true;node=node.parentNode||node.parentElement||node.host||node.getRootNode?.().host;}return false;};
 // A real DOM node answers isConnected cheaply; anything else falls back to walking its ancestry.
 const wholeDocument=root===document||root===document.body||root===document.documentElement;
 const attached=node=>typeof node.isConnected==='boolean'&&!node.host?(node.isConnected&&(wholeDocument||belongs(node))):belongs(node);
 const active=()=>{try{return !destroyed&&Boolean(isActive());}catch{return false;}};
 function restore(node){
  const record=originals.get(node);
  if(record&&node.nodeValue===record.rendered){node.nodeValue=record.canonical;record.rendered=record.canonical;}
  for(const [name,record]of attributes.get(node)||[])if(node.getAttribute(name)===record.rendered){node.setAttribute(name,record.canonical);record.rendered=record.canonical;}
 }
 function restoreAll(){for(const node of tracked)restore(node);tracked.clear();}
 function finish(result){work=null;queue=[];queued.clear();if(resolve){resolve(result);resolve=null;}return result;}
 function stop(reason){if(task!==null)cancelTask(task);task=null;return finish({projected:false,reason});}
 function observe(scope){if(!Observer||observers.has(scope))return;const observer=new Observer(changed);observers.set(scope,observer);observer.observe(scope,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:watched});}
 function* visit(node){
  yield node;
  // Iterating live child links avoids eagerly materializing a whole document.
  if(node.firstChild!==undefined){for(let child=node.firstChild;child;){const next=child.nextSibling;yield*visit(child);child=next;}}
  else for(const child of node.children||[])yield*visit(child);
  if(node.shadowRoot){if(!protectedNode(node,excluded))observe(node.shadowRoot);yield*visit(node.shadowRoot);}
 }
 function project(node){
  const element=node.nodeType===1||node.tag;
  if(!element&&(node.nodeType===undefined||node.nodeType===3)&&typeof node.nodeValue==='string'){
   if(protectedNode(node.parentElement||node.getRootNode?.().host,excluded)){restore(node);tracked.delete(node);return;}
   const current=node.nodeValue,prior=originals.get(node),canonical=prior&&current===prior.rendered?prior.canonical:current;
   const rendered=String(replace(canonical));originals.set(node,{canonical,rendered});if(current!==rendered)tracked.add(node);if(current!==rendered)node.nodeValue=rendered;
  }else if(element){
   if(protectedNode(node,protectedSelector)){restore(node);tracked.delete(node);return;}
   for(const name of labels){
    // Material delegates ARIA through data attributes and overrides getAttribute,
    // but hasAttribute('aria-label') is false even for a labelled button.
    const current=node.getAttribute(name);
    if(current==null){attributes.get(node)?.delete(name);continue;}
    const host=node.getRootNode?.().host;
    const delegated=host && attributes.get(host)?.get(name);
    if(delegated && delegated.rendered===current && host.hasAttribute('data-'+name)){
     attributes.get(node)?.delete(name);continue;
    }
    const prior=attributes.get(node)?.get(name),canonical=prior&&current===prior.rendered?prior.canonical:current;
    const rendered=String(replace(canonical));let records=attributes.get(node);if(!records){records=new Map();attributes.set(node,records);}records.set(name,{canonical,rendered});if(current!==rendered)tracked.add(node);if(current!==rendered)node.setAttribute(name,rendered);
   }
  }
 }
 // The current page and its navigation can be replaced while the rest of the
 // document is still being walked. Project their own text and accessible names
 // together, using the same protected-node and restoration records as the walk.
 function refreshLabels(){
  if(!priorityLabels || !active())return;
  try{
   let count=0;
   for(const label of priorityLabels()){
    if(!label || !belongs(label))continue;
    if(++count>limit)break;
    const scope=label.getRootNode?.();
    if(scope?.host)observe(scope);
    project(label);
    for(const child of label.childNodes||label.children||[]){
     if(child.nodeType!==3 && typeof child.nodeValue!=='string')continue;
     if(++count>limit)return;
     project(child);
    }
   }
  }catch{restoreAll();stop('replacement-failed');}
 }
 function slice(){
  task=null;if(!active()){restoreAll();return stop(destroyed?'destroyed':'inactive');}
  try{
   let count=0;
   // Roots are checked once when they are queued; everything visited under a root belongs with it.
   while(count++<limit){if(!work){const next=queue.shift();if(!next)return finish({projected:true,reason:'active'});queued.delete(next);work=visit(next);}const item=work.next();if(item.done){work=null;continue;}project(item.value);}
   if(!active()){restoreAll();return stop('inactive');}
  }catch{restoreAll();return stop('replacement-failed');}
  task=scheduleTask(slice);return{projected:false,reason:'pending'};
 }
 function enqueue(nodes){
  if(destroyed)return{projected:false,reason:'destroyed'};
  if(!active()){restoreAll();return stop('inactive');}
  // A flat queue of roots: nesting a new generator around the previous one on every change made each step slower.
  for(const node of nodes)if(node&&!queued.has(node)&&belongs(node)){queued.add(node);queue.push(node);}
  if(!resolve)settled=new Promise(done=>{resolve=done;});
  if(task===null)return slice();return{projected:false,reason:'pending'};
 }
 function changed(records){
  pendingMutations.push(...(records||[]));if(mutationQueued||destroyed)return;mutationQueued=true;queueMicrotask(()=>{mutationQueued=false;const batch=pendingMutations;pendingMutations=[];if(!destroyed)processChanges(batch);});
 }
 function processChanges(records){
  // Detached nodes are released only after a removal, and isConnected is checked first: walking the ancestry of every
  // replaced node on every change was the largest cost while the app was idle.
  if((records||[]).some(record=>record.removedNodes?.length)||!records?.length){
   for(const node of tracked)if(!attached(node)){restore(node);tracked.delete(node);}
   for(const [scope,observer]of observers)if(!attached(scope)){observer.disconnect();observers.delete(scope);}
  }
  const nodes=[];
  // A changed text or attribute only needs that one node projected; only added nodes need their subtree walked.
  const direct=new Set();
  for(const record of records||[]){if(record.type==='childList'){
    // Assigning textContent replaces a text node. Do not leave it behind
    // thousands of unrelated controls while attribute mutations run at once.
    for(const added of record.addedNodes){
     if(added.nodeType===3 && direct.size<limit)direct.add(added);
     else nodes.push(added);
    }
   }
   else if(record.attributeName==='data-private-wording-ignore'||record.attributeName==='contenteditable')nodes.push(record.target);
   else if(record.target)direct.add(record.target);}
  if(direct.size&&active()){try{for(const node of direct)if(!queued.has(node)&&belongs(node))project(node);}catch{restoreAll();stop('replacement-failed');return;}}
  if(!nodes.length&&records?.length)return;
  // Some observer adapters provide only a notification, not mutation records.
  enqueue(nodes.length?nodes:[root]);
 }
 function refresh(){stop('superseded');restoreAll();for(const [scope,observer]of observers)if(!belongs(scope)){observer.disconnect();observers.delete(scope);}observe(root);refreshLabels();return enqueue([root]);}
 function destroy(){if(destroyed)return;destroyed=true;stop('destroyed');for(const observer of observers.values())observer.disconnect();restoreAll();observers.clear();}
 refresh();return{refresh,refreshLabels,destroy,whenSettled:()=>settled};
}
