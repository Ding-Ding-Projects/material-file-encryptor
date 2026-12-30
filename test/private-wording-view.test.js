import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrivateWordingView} from '../src/shared/surface/private-wording-view.js';

function fixture(){
 const observers=[];
 class Observer{constructor(callback){this.callback=callback;observers.push(this);}observe(){this.active=true;}disconnect(){this.active=false;}}
 const make=(tag,content='')=>{
  const node={tag,children:[],attrs:new Map(),parentElement:null,ownerDocument:null,shadowRoot:null,
   append(child){child.parentElement=this;child.ownerDocument=document;this.children.push(child);},
   contains(target){return this===target||this.children.some(child=>child.contains?.(target));},
   closest(selector){if(selector.split(',').includes(this.tag)||this.attrs.has('data-private-wording-ignore'))return this;return this.parentElement?.closest(selector)||null;},
   getRootNode(){return this.parentElement?.getRootNode()||this;},
   querySelectorAll(){return this.children.flatMap(child=>child.tag?[child,...child.querySelectorAll()]:[]);},
   hasAttribute(name){return this.attrs.has(name);},getAttribute(name){return this.attrs.get(name);},setAttribute(name,value){this.attrs.set(name,value);}};
  if(content)node.children.push({nodeValue:content,parentElement:node,getRootNode:()=>node.getRootNode()});return node;
 };
 const document={defaultView:{MutationObserver:Observer},createTreeWalker(scope){const collect=n=>n.children.flatMap(child=>child.tag?collect(child):[child]);const values=collect(scope);let index=-1;return{currentNode:null,nextNode(){this.currentNode=values[++index];return Boolean(this.currentNode);}};}};
 const root=make('body');root.ownerDocument=document;
 const label=make('button','Canonical label');label.setAttribute('aria-label','Canonical label');root.append(label);
 const input=make('input');input.value='Canonical user value';root.append(input);
 const code=make('pre','Canonical code');root.append(code);
 const host=make('div');root.append(host);const shadow=make('shadow');shadow.host=host;shadow.ownerDocument=document;host.shadowRoot=shadow;
 const shadowLabel=make('span','Canonical shadow');shadow.append(shadowLabel);
 return{root,label,input,code,host,shadow,shadowLabel,make,observers,document};
}
test('projection changes display only and restores original text and attributes',()=>{
 const f=fixture();let active=true;const projection=createPrivateWordingView({root:f.root,isActive:()=>active,replace:value=>value.replaceAll('Canonical','Synthetic')});
 assert.equal(f.label.children[0].nodeValue,'Synthetic label');assert.equal(f.label.getAttribute('aria-label'),'Synthetic label');
 assert.equal(f.shadowLabel.children[0].nodeValue,'Synthetic shadow');assert.equal(f.input.value,'Canonical user value');assert.equal(f.code.children[0].nodeValue,'Canonical code');
 f.label.children[0].nodeValue='Canonical new label';projection.refresh();assert.equal(f.label.children[0].nodeValue,'Synthetic new label');
 active=false;projection.refresh();assert.equal(f.label.children[0].nodeValue,'Canonical new label');assert.equal(f.label.getAttribute('aria-label'),'Canonical label');assert.equal(f.shadowLabel.children[0].nodeValue,'Canonical shadow');
 projection.destroy();
});
test('mutation bursts queue one refresh and detached shadow observers are retired',async()=>{
 const f=fixture();const projection=createPrivateWordingView({root:f.root,isActive:()=>true,replace:value=>value.replaceAll('Canonical','Synthetic')});
 const label=f.make('span','Canonical added');f.root.append(label);
 const observer=f.observers[0];observer.callback();observer.callback();observer.callback();await Promise.resolve();
 assert.equal(label.children[0].nodeValue,'Synthetic added');assert.equal(f.observers.length,2);
 const shadowObserver=f.observers[1];f.root.children=f.root.children.filter(node=>node!==f.host);f.host.parentElement=null;projection.refresh();
 assert.equal(shadowObserver.active,false);assert.equal(f.shadowLabel.children[0].nodeValue,'Canonical shadow');
 projection.destroy();assert.equal(label.children[0].nodeValue,'Canonical added');assert.ok(f.observers.every(item=>!item.active));
 observer.callback();await Promise.resolve();assert.equal(label.children[0].nodeValue,'Canonical added');
});
test('replacement failures fail closed to canonical copy',()=>{
 const f=fixture();const projection=createPrivateWordingView({root:f.root,isActive:()=>true,replace(){throw new Error('Unavailable');}});
 assert.equal(f.label.children[0].nodeValue,'Canonical label');projection.destroy();
});

test('rapid wording and authentication changes restore the latest canonical text',async()=>{
 const f=fixture();let active=true,marker='Synthetic';const projection=createPrivateWordingView({root:f.root,isActive:()=>active,replace:value=>value.replaceAll('Canonical',marker)});
 marker='Alternate';projection.refresh();assert.equal(f.label.children[0].nodeValue,'Alternate label');
 f.label.children[0].nodeValue='Canonical translated label';f.observers[0].callback();active=false;await Promise.resolve();
 assert.equal(f.label.children[0].nodeValue,'Canonical translated label');
 active=true;projection.refresh();assert.equal(f.label.children[0].nodeValue,'Alternate translated label');
 active=false;projection.refresh();assert.equal(f.label.children[0].nodeValue,'Canonical translated label');projection.destroy();
});


test('documents above the former total ceiling finish in bounded scheduled slices',async()=>{
 const f=fixture(),tasks=[];let calls=0;
 for(let i=0;i<21000;i++)f.root.append(f.make('span','Canonical row'));
 const projection=createPrivateWordingView({root:f.root,maxNodes:97,scheduleTask:fn=>{tasks.push(fn);return fn;},cancelTask:fn=>{const i=tasks.indexOf(fn);if(i>=0)tasks.splice(i,1);},isActive:()=>true,replace:value=>{calls++;return value.replaceAll('Canonical','Synthetic');}});
 assert.ok(calls<=97);assert.equal(tasks.length,1);
 let slices=0;while(tasks.length){const before=calls;tasks.shift()();assert.ok(calls-before<=97);assert.ok(tasks.length<=1);slices++;}
 assert.ok(slices>200);assert.deepEqual(await projection.whenSettled(),{projected:true,reason:'active'});
 assert.equal(f.root.children.at(-1).children[0].nodeValue,'Synthetic row');
 projection.destroy();assert.equal(f.root.children.at(-1).children[0].nodeValue,'Canonical row');
});

test('visible navigation updates while the document walk is pending, including replaced text and shadow rows',async()=>{
 const f=fixture(),tasks=[];
 for(let i=0;i<100;i++)f.root.append(f.make('div','Background row'));
 const title=f.make('h1','Canonical backup'),description=f.make('p','Keep copies on Canonical.'),tab=f.make('span','Canonical storage');
 tab.setAttribute('aria-label','Canonical storage');
 f.root.append(title);f.root.append(description);f.root.append(tab);
 const rail=f.make('div'),scope=f.make('shadow'),item=f.make('button','Canonical backup');
 scope.host=rail;rail.shadowRoot=scope;scope.append(item);f.root.append(rail);
 item.setAttribute('title','Canonical backup');
 let active=true;
 const view=createPrivateWordingView({root:f.root,maxNodes:10,priorityLabels:()=>[title,description,tab,item],
  isActive:()=>active,replace:v=>v.replaceAll('Mapped','Wrong').replaceAll('Canonical','Mapped'),
  scheduleTask:fn=>{tasks.push(fn);return fn;},cancelTask:fn=>tasks.splice(tasks.indexOf(fn),1)});
 assert.equal(tasks.length,1);
 assert.deepEqual([title,description,tab,item].map(n=>n.children[0].nodeValue),['Mapped backup','Keep copies on Mapped.','Mapped storage','Mapped backup']);
 assert.equal(tab.getAttribute('aria-label'),'Mapped storage');
 assert.equal(item.getAttribute('title'),'Mapped backup');
 view.refreshLabels();
 assert.equal(item.children[0].nodeValue,'Mapped backup');
 for(const [element,observer] of [[title,f.observers[0]],[item,f.observers[1]]]){
  const text={nodeType:3,nodeValue:'Canonical update',parentElement:element};
  element.children=[text];
  observer.callback([{type:'childList',target:element,addedNodes:[text]}]);
  await Promise.resolve();
  assert.equal(text.nodeValue,'Mapped update');
 }
 assert.equal(tasks.length,1);
 active=false;view.refresh();
 assert.equal(title.children[0].nodeValue,'Canonical update');
 assert.equal(item.getAttribute('title'),'Canonical backup');
 assert.equal(tab.getAttribute('aria-label'),'Canonical storage');
 assert.equal(tasks.length,0);
 view.destroy();
});

test('revocation and destruction cancel pending slices and restore prior writes',async()=>{
 for(const destroy of [false,true]){
  const f=fixture(),tasks=[];let active=true;
  const projection=createPrivateWordingView({root:f.root,maxNodes:3,scheduleTask:fn=>{tasks.push(fn);return fn;},cancelTask:fn=>{const i=tasks.indexOf(fn);if(i>=0)tasks.splice(i,1);},isActive:()=>active,replace:value=>value.replaceAll('Canonical','Synthetic')});
  const completion=projection.whenSettled();assert.ok(tasks.length);
  if(destroy)projection.destroy();else{active=false;projection.refresh();}
  assert.equal(tasks.length,0);assert.equal(f.label.children[0].nodeValue,'Canonical label');assert.equal(f.label.getAttribute('aria-label'),'Canonical label');
  await completion;projection.destroy();
 }
});

test('a later-slice replacement exception rolls back earlier slices',async()=>{
 const f=fixture(),tasks=[];let count=0;
 const projection=createPrivateWordingView({root:f.root,maxNodes:2,scheduleTask:fn=>{tasks.push(fn);return fn;},isActive:()=>true,replace:value=>{if(++count===3)throw Error('Synthetic exception');return value.replaceAll('Canonical','Synthetic');}});
 while(tasks.length)tasks.shift()();
 assert.deepEqual(await projection.whenSettled(),{projected:false,reason:'replacement-failed'});
 assert.equal(f.label.children[0].nodeValue,'Canonical label');assert.equal(f.label.getAttribute('aria-label'),'Canonical label');projection.destroy();
});

test('recorded text mutations only revisit the changed subtree',async()=>{
 const f=fixture();let calls=0;
 const projection=createPrivateWordingView({root:f.root,isActive:()=>true,replace:value=>{calls++;return value.replaceAll('Canonical','Synthetic');}});
 const before=calls;f.label.children[0].nodeValue='Canonical updated';
 f.observers[0].callback([{type:'characterData',target:f.label.children[0]}]);await Promise.resolve();
 assert.equal(calls-before,1);assert.equal(f.label.children[0].nodeValue,'Synthetic updated');projection.destroy();
});

test('component label attributes, shadow content and late-rendered dialogs are all projected and restored',async()=>{
 const f=fixture();let active=true;
 const projection=createPrivateWordingView({root:f.root,isActive:()=>active,replace:value=>value.replaceAll('Canonical','Synthetic')});
 const field=f.make('md-outlined-text-field');field.setAttribute('label','Canonical field');field.setAttribute('supporting-text','Canonical help');field.setAttribute('error-text','Canonical error');
 const dialog=f.make('md-dialog');dialog.setAttribute('headline','Canonical headline');dialog.append(f.make('span','Canonical dialog body'));
 const lateHost=f.make('div');const lateShadow=f.make('shadow');lateShadow.host=lateHost;lateShadow.ownerDocument=f.document;lateHost.shadowRoot=lateShadow;
 const lateLabel=f.make('span','Canonical picker row');lateShadow.append(lateLabel);
 f.root.append(field);f.root.append(dialog);f.root.append(lateHost);
 f.observers[0].callback();await Promise.resolve();
 assert.equal(field.getAttribute('label'),'Synthetic field');assert.equal(field.getAttribute('supporting-text'),'Synthetic help');assert.equal(field.getAttribute('error-text'),'Synthetic error');
 assert.equal(dialog.getAttribute('headline'),'Synthetic headline');assert.equal(dialog.children.at(-1).children[0].nodeValue,'Synthetic dialog body');
 assert.equal(lateLabel.children[0].nodeValue,'Synthetic picker row');
 active=false;projection.refresh();
 assert.equal(field.getAttribute('label'),'Canonical field');assert.equal(dialog.getAttribute('headline'),'Canonical headline');assert.equal(lateLabel.children[0].nodeValue,'Canonical picker row');
 projection.destroy();
});

test('late attribute updates, protected regions and clear restore the latest original',async()=>{
 const f=fixture();
 const projection=createPrivateWordingView({root:f.root,isActive:()=>true,replace:value=>value.replaceAll('Canonical','Synthetic')});
 const observer=f.observers[0];
 f.label.setAttribute('title','Canonical title');
 f.label.setAttribute('aria-description','Canonical hint');
 observer.callback([{type:'attributes',target:f.label,attributeName:'title'}]);
 await Promise.resolve();
 assert.equal(f.label.getAttribute('title'),'Synthetic title');
 assert.equal(f.label.getAttribute('aria-description'),'Synthetic hint');
 f.label.setAttribute('data-private-wording-ignore','');
 observer.callback([{type:'attributes',target:f.label,attributeName:'data-private-wording-ignore'}]);
 await Promise.resolve();
 assert.equal(f.label.getAttribute('title'),'Canonical title');
 assert.equal(f.label.children[0].nodeValue,'Canonical label');
 f.label.attrs.delete('data-private-wording-ignore');
 f.label.setAttribute('title','Canonical current');
 observer.callback([{type:'attributes',target:f.label,attributeName:'data-private-wording-ignore'}]);
 await Promise.resolve();
 assert.equal(f.label.getAttribute('title'),'Synthetic current');
 projection.destroy();
 assert.equal(f.label.getAttribute('title'),'Canonical current');
});

test('a delegated button name follows its label without cascading into the internal button', async()=>{
 const f=fixture(),button=f.make('button','Canonical backup'),scope=f.make('shadow'),inner=f.make('button');
 f.root.append(button);button.shadowRoot=scope;scope.host=button;scope.append(inner);
 const key=name=>name==='aria-label'?'data-aria-label':name;
 button.getAttribute=name=>button.attrs.get(key(name))??null;
 button.setAttribute=(name,value)=>{
  button.attrs.set(key(name),value);
  if(name==='aria-label')inner.setAttribute(name,value);
 };
 button.setAttribute('aria-label','Canonical backup');
 assert.equal(button.hasAttribute('aria-label'),false);
 const projection=createPrivateWordingView({root:f.root,isActive:()=>true,
  replace:v=>v.replaceAll('Mapped','Wrong').replaceAll('Canonical','Mapped')});
 assert.equal(button.getAttribute('aria-label'),'Mapped backup');
 assert.equal(inner.getAttribute('aria-label'),'Mapped backup');
 button.setAttribute('aria-label','Canonical storage');
 f.observers[0].callback([{type:'attributes',target:button,attributeName:'data-aria-label'}]);
 await Promise.resolve();
 assert.equal(button.getAttribute('aria-label'),'Mapped storage');
 projection.destroy();
 assert.equal(button.getAttribute('aria-label'),'Canonical storage');
 assert.equal(inner.getAttribute('aria-label'),'Canonical storage');
});
