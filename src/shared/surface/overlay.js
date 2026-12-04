import {bindContextActionTarget} from './context-menu.js';
import {elementContextActions} from './menu-targets.js';
import {shortcutRegistry} from './menu-shortcuts.js';
const owners=new WeakMap();
const LONG_PRESS_MS=550,LONG_PRESS_SLOP=10;
/** Shared per-document overlay. Providers never create menus or retain mutable hit targets. Every element gets a menu:
 * registered providers first, then the element's own baseline actions with Edit appearance… and Lock this element…. */
export function getContextOverlay(doc=document){let owner=owners.get(doc);if(!owner){const menu=doc.createElement('mfe-context-menu');doc.body.append(menu);
 const show=event=>{if(event.defaultPrevented)return;const path=event.composedPath();const target=path.find(value=>value instanceof Element);if(!target)return;let selected;const items=[],seen=new Set();
  const add=(list,owner)=>{for(const item of list){if(item.id&&seen.has(item.id))continue;if(item.id)seen.add(item.id);items.push(bindContextActionTarget(item,owner));}};
  for(const node of path){const provider=owner.providers.get(node);if(!provider)continue;const options=provider({target,path,event});if(event.defaultPrevented)return;if(!options?.items?.length)continue;selected??=options;add(options.items,options.target||target);if(options.exclusive)break;}
  // The element's own actions follow the providers' actions; a menu is never empty or missing on a rendered element.
  const own=selected?.target||target;if(selected?.baseline!==false){const baseline=typeof elementContextActions==='function'?elementContextActions(own,{doc}):[];add(baseline,own);}
  if(!items.length)return;event.preventDefault();event.stopPropagation();openContextMenu({...(selected||{}),event,items,target:own,anchor:selected?.anchor||own});};
 const context=event=>show(event);
 const keyboard=event=>{const binding=typeof shortcutRegistry==='object'?shortcutRegistry.lookup('menu.context'):null;const pressed=binding?binding.keys.some(key=>!!event.shiftKey===key.shift&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&String(event.key)===key.key):((event.shiftKey&&event.key==='F10')||event.key==='ContextMenu');if(pressed)show(event);};
 // Touch equivalent: a long press without movement opens the same menu at the finger.
 let press=null;const cancelPress=()=>{if(press){clearTimeout(press.timer);press=null;}};
 const pointerdown=event=>{if(event.pointerType!=='touch'&&event.pointerType!=='pen')return;cancelPress();const path=event.composedPath();press={x:event.clientX,y:event.clientY,timer:setTimeout(()=>{const fired=press;press=null;if(!fired)return;let prevented=false;show({type:'contextmenu',clientX:fired.x,clientY:fired.y,get defaultPrevented(){return prevented;},composedPath:()=>path,preventDefault(){prevented=true;},stopPropagation(){}});},LONG_PRESS_MS)};};
 const pointermove=event=>{if(press&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>LONG_PRESS_SLOP)cancelPress();};
 owner={menu,providers:new Map(),destroy(){cancelPress();menu.close('teardown',{restoreFocus:false});doc.removeEventListener('contextmenu',context);doc.removeEventListener('keydown',keyboard);doc.removeEventListener('pointerdown',pointerdown,true);doc.removeEventListener('pointermove',pointermove,true);doc.removeEventListener('pointerup',cancelPress,true);doc.removeEventListener('pointercancel',cancelPress,true);menu.remove();owners.delete(doc);}};
 doc.addEventListener('contextmenu',context);doc.addEventListener('keydown',keyboard);doc.addEventListener('pointerdown',pointerdown,true);doc.addEventListener('pointermove',pointermove,true);doc.addEventListener('pointerup',cancelPress,true);doc.addEventListener('pointercancel',cancelPress,true);owners.set(doc,owner);}return owner;}
export function openContextMenu(options){const doc=options?.anchor?.ownerDocument||options?.target?.ownerDocument||document;const owner=getContextOverlay(doc);let modal=null;for(let node=options?.anchor||options?.target;node;node=node.parentNode||node.getRootNode?.().host){if(node.localName==='md-dialog'||node.localName==='mfe-dialog'){modal=node;break;}}const parent=modal||doc.body;if(owner.menu.parentNode!==parent){owner.menu.close('relocate',{restoreFocus:false});owner.menu.slot=modal?'content':'';parent.append(owner.menu);}owner.menu.open(options);return owner.menu;}
export function closeContextMenu(reason='navigation',options){owners.get(document)?.menu.close(reason,options);}
export function registerContextActions(root,provider){const owner=getContextOverlay(root.ownerDocument||document);owner.providers.set(root,provider);return()=>{owner.providers.delete(root);owner.menu.close('provider-removed',{restoreFocus:false});};}
