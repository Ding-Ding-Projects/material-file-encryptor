import {requestControlAdmission} from './controls.js';
import { SurfaceElement, element, register, localized } from './registry.js';
import './search.js';
import {placeMenu,menuCorner} from './menu-placement.js';
import {icon as menuIcon} from '../../renderer/icons.js';
import {renderQuickControl,QUICK_CONTROL_STYLE} from './menu-controls.js';
import {BOARD_MENU_STYLE,boardSystemSheet,applyMenuGlass} from './menu-board-style.js';
import {menuShortcut} from './menu-shortcuts.js';
// The shortcut a row shows comes from the one shortcut registry, so the label cannot drift from the binding.
export function rowShortcut(item,scope){return typeof menuShortcut==='function'?menuShortcut(item,{scope}):(item?.shortcut?{label:String(item.shortcut),aria:String(item.shortcut),source:'declared'}:null);}
const CUSTOMIZE_FOLD=Object.freeze({id:'customize',label:{en:'Customize',yue:'自訂'},icon:'tune'});
/** The fold an item sits behind: the shared Customize fold for group "customize", or the item's own `fold`. */
export function foldOf(item){if(item?.group==='customize')return CUSTOMIZE_FOLD;const fold=item?.fold;return fold&&typeof fold.id==='string'&&fold.id?fold:null;}
/**
 * The rows a menu shows. Items that share a fold wait behind one expandable row (placed where the first of them would
 * be, except Customize, which comes after the other rows) until it is opened; destructive items always come last. While searching, every match is shown
 * flat so a folded action is still reachable by typing.
 *   list   matched rows [{id, text}] in item order; items the provider items; open the ids of the open folds.
 */
export function layoutMenuRows(list,items,open=new Set(),searching=false){
 if(searching)return list;
 const at=row=>items[Number(row.id)];
 const plain=list.filter(row=>!at(row)?.danger),danger=list.filter(row=>at(row)?.danger);
 const rows=[],seen=new Set(),last=[];
 const foldRows=(fold,into,first)=>{into.push({fold,open:open.has(fold.id),section:at(first)?.section??'fold:'+fold.id});if(open.has(fold.id))for(const member of plain)if(foldOf(at(member))?.id===fold.id)into.push({...member,child:true});};
 // Customize always comes after the other rows; any other fold stays where its first member is.
 for(const row of plain){const fold=foldOf(at(row));if(!fold){rows.push(row);continue;}if(seen.has(fold.id))continue;seen.add(fold.id);foldRows(fold,fold.id==='customize'?last:rows,row);}
 return [...rows,...last,...danger.map(row=>({...row,section:'danger'}))];
}
// Per-event action ownership is private metadata, not a mutable provider item field.
const actionTargets=new WeakMap();
export function bindContextActionTarget(item,target){const bound={...item};actionTargets.set(bound,target);return bound;}

// Material 3 Expressive menu surface. Every curve and duration comes from the shared motion tokens, and every moving
// part stops under reduced motion, motion off and low stimulation.
const MENU_STYLE=':host{position:fixed;inset:0;margin:0;padding:0;border:0;background:transparent;width:auto;height:auto;z-index:10000;pointer-events:none}:host([hidden]){display:none!important}'
 +'.point{position:fixed;width:1px;height:1px;pointer-events:none}'
 +'md-menu{pointer-events:auto;max-width:min(440px,calc(100vw - 24px));--md-menu-container-color:var(--md-sys-color-surface-container,var(--md-sys-color-surface-container-high));--md-menu-container-shape:16px;--md-menu-container-elevation:3;--md-menu-container-shadow-color:var(--md-sys-color-shadow,#000);--md-menu-top-space:6px;--md-menu-bottom-space:6px}'
 +'md-menu{--md-menu-item-one-line-container-height:48px;--md-menu-item-two-line-container-height:60px;--md-menu-item-top-space:0;--md-menu-item-bottom-space:0;--md-menu-item-leading-space:16px;--md-menu-item-trailing-space:16px;--md-menu-item-hover-state-layer-color:var(--md-sys-color-on-surface);--md-menu-item-focus-state-layer-color:var(--md-sys-color-on-surface);--md-menu-item-hover-state-layer-opacity:.08;--md-menu-item-focus-state-layer-opacity:.12;--md-menu-item-label-text-size:14px;--md-menu-item-label-text-weight:500;--md-menu-item-supporting-text-size:12px}'
 +'mfe-search{display:block;box-sizing:border-box;position:sticky;inset-block-start:0;z-index:1;padding:4px 12px 8px;width:min(400px,calc(100vw - 32px));background:var(--md-sys-color-surface-container,var(--md-sys-color-surface-container-high,#fff))}'
 +'md-menu-item{max-width:420px;margin-inline:6px;border-radius:12px;--md-menu-item-container-shape:12px}.empty{padding:16px 20px;color:var(--md-sys-color-on-surface-variant)}'
 +'.shortcut{margin-inline-start:24px;font:500 12px/16px var(--mfe-font,system-ui);letter-spacing:.02em;color:var(--md-sys-color-on-surface-variant);padding:2px 8px;border-radius:8px;background:var(--md-sys-color-surface-container-highest,transparent)}'
 +'.header{display:flex;align-items:center;gap:12px;padding:10px 18px 12px;margin:0 6px 6px;border-radius:16px;background:var(--md-sys-color-surface-container-high);min-width:260px}'
 +'.header-icon{flex:0 0 auto;width:40px;height:40px;border-radius:14px;display:grid;place-items:center;background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}'
 +'.header-icon svg{width:24px;height:24px}.item-icon{width:20px;height:20px;color:var(--md-sys-color-on-surface-variant)}.header-text{min-width:0}'
 +'.header-title{font-size:16px;line-height:24px;font-weight:600;color:var(--md-sys-color-on-surface);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.header-sub{font-size:12px;line-height:16px;color:var(--md-sys-color-on-surface-variant)}'
 +'.filtered-keep{opacity:.62}.count{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}'
 +'.divider{height:1px;margin:6px 16px;background:var(--md-sys-color-outline-variant)}'
 +'md-menu-item.danger{--md-menu-item-label-text-color:var(--md-sys-color-error);--md-menu-item-leading-icon-color:var(--md-sys-color-error);--md-menu-item-trailing-supporting-text-color:var(--md-sys-color-error);--md-menu-item-hover-state-layer-color:var(--md-sys-color-error)}md-menu-item.danger .item-icon,md-menu-item.danger .shortcut{color:var(--md-sys-color-error)}'
 +'.customize-toggle .item-icon{transition:transform var(--motion-control-duration,200ms) var(--motion-emphasized,cubic-bezier(.2,0,0,1))}.customize-toggle[aria-expanded=true] .item-icon{transform:rotate(180deg)}'
 // Dramatic but brief: the surface grows out of the corner it opened from, settles with a slight overshoot, and the rows follow in a quick cascade.
 +'@keyframes menu-pop{0%{opacity:0;transform:scale(.82);filter:blur(6px)}60%{opacity:1;filter:none}100%{opacity:1;transform:none}}'
 +'@keyframes menu-row-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}'
 +'md-menu[open]{transform-origin:var(--menu-origin,top left);animation:menu-pop var(--motion-menu-duration,260ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1)) both}'
 +'md-menu[open] .row-in{animation:menu-row-in var(--motion-list-duration,220ms) var(--motion-emphasized-decelerate,cubic-bezier(.05,.7,.1,1)) calc(var(--i,0) * var(--motion-menu-stagger,22ms) + 40ms) both}'
 +'@media (prefers-reduced-motion:reduce){md-menu[open],md-menu[open] .row-in,.customize-toggle .item-icon{animation:none;transition:none}}'
 +':host-context([data-motion=off]) *,:host-context([data-motion=reduced]) *,:host-context([data-low-stimulation=true]) *{animation:none!important;transition:none!important}';

/** One Material menu. The host is transparent plumbing, never a second dialog. */
export class ContextMenu extends SurfaceElement {
  constructor(){super();this.epoch=0;this.controller=null;}
  connectedCallback(){this.hidden=true;this.render();}
  disconnectedCallback(){this.close('teardown',{restoreFocus:false});}
  render(){
    this.style(MENU_STYLE+QUICK_CONTROL_STYLE+BOARD_MENU_STYLE);
    // The generated board classes (board-seg, board-sw) are shared with the document through one constructed sheet.
    const boardSheet=boardSystemSheet(this.ownerDocument);if(boardSheet)this.shadowRoot.adoptedStyleSheets=[boardSheet,...this.shadowRoot.adoptedStyleSheets];
    this.point=element('span',{class:'point','aria-hidden':'true'});this.menu=element('md-menu',{positioning:'fixed',quick:true,'aria-label':this.t('Context actions','操作選單')});
    this.menu.noNavigationWrap=false;this.menu.defaultFocus='none';this.menu.typeaheadActive=false;this.menu.stayOpenOnOutsideClick=true;this.menu.stayOpenOnFocusout=true;
    this.search=element('mfe-search',{label:localized(this.searchLabel||{en:'Search actions',yue:'搜尋操作'},this.language)});this.search.language=this.language;this.search.setAttribute('data-menu-search','');this.search.setAttribute('data-pill','');
    this.itemsHost=this.menu;this.count=element('div',{class:'count',role:'status','aria-live':'polite'});this.menu.append(this.search);this.shadowRoot.append(this.count);this.shadowRoot.append(this.point,this.menu);applyMenuGlass(this.menu);
    this.search.addEventListener('search-change',()=>this.renderItems());this.search.addEventListener('keydown',event=>event.stopPropagation());
    const ownedMenu=this.menu;this.menu.addEventListener('closed',()=>{if(this.hidden||this.menu!==ownedMenu||this.menu.open)return;this.close('dismiss');});
  }
  open({items=[],anchor,event,target,language='en',align='start',header,label,searchLabel,width,scope,onClose,onError}={}) {
    this.close('replace',{restoreFocus:false});this.language=language;this.scope=scope;this.searchLabel=searchLabel||null;this.render();this.items=items.slice();this.header=header||null;this.target=target||anchor||event?.composedPath?.().find(node=>node instanceof Element);this.anchor=anchor||this.target;this.returnFocus=this.ownerDocument.activeElement;this.onClose=onClose;this.onError=onError;this.hidden=false;this.setAttribute('popover','manual');this.showPopover?.();const epoch=++this.epoch;
    if(label)this.menu.setAttribute('aria-label',localized(label,language));
    const rect=this.anchor?.getBoundingClientRect?.();const pointer=event&&event.type==='contextmenu'&&(event.clientX||event.clientY);
    const anchorRect=pointer?{left:event.clientX,right:event.clientX,top:event.clientY,bottom:event.clientY}:rect?{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom}:{left:12,right:12,top:12,bottom:12};
    const preferredWidth=Number(width)>0?Number(width):380;
    const placement=placeMenu(anchorRect,{width:innerWidth,height:innerHeight},{align:pointer?'start':align,gap:pointer?0:undefined,menuWidth:preferredWidth});this.placement=placement;
    // Whole pixels: a menu placed on a fractional position draws every edge and glyph blurred across two pixels.
    this.point.style.left=Math.round(placement.x)+'px';this.point.style.top=Math.round(placement.y)+'px';
    if(this.menu.style){this.menu.style.setProperty('--menu-width',placement.maxWidth+'px');this.menu.style.maxHeight=placement.maxHeight+'px';this.menu.style.maxWidth=placement.maxWidth+'px';this.menu.style.setProperty('--menu-origin',`${placement.flip?'bottom':'top'} ${placement.alignEnd?'right':'left'}`);}
    this.menu.anchorCorner='start-start';this.menu.menuCorner=menuCorner(placement);this.menu.anchorElement=this.point;
    this.controller=new AbortController();const options={capture:true,signal:this.controller.signal};
    this.ownerDocument.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(this))this.close('outside');},options);
    this.ownerDocument.addEventListener('keydown',e=>this.handleKey(e),options);
    this.ownerDocument.addEventListener('focusin',e=>{if(!e.composedPath().includes(this))this.close('focusout',{restoreFocus:false});},options);
    this.ownerDocument.defaultView.addEventListener('resize',()=>this.close('resize'),{signal:this.controller.signal});
    this.observer=new MutationObserver(()=>{if(this.target instanceof Element&&!this.target.isConnected)this.close('target-removed',{restoreFocus:false});});this.observer.observe(this.ownerDocument,{subtree:true,childList:true});
    this.renderItems().then(()=>{if(this.hidden||epoch!==this.epoch)return;this.menu.open=true;this.menu.updateComplete?.then(()=>{if(!this.hidden&&epoch===this.epoch)this.search.input?.focus();});});
  }
  close(reason='dismiss',{restoreFocus=true}={}) {
    const wasOpen=!this.hidden;try{this.hidePopover?.();}catch{}this.hidden=true;this.epoch++;this.controller?.abort();this.controller=null;this.observer?.disconnect();this.observer=null;this.search?.closeBuilder?.();if(this.menu)this.menu.open=false;
    if(wasOpen&&restoreFocus){const focus=this.anchor?.isConnected?this.anchor:this.returnFocus?.isConnected?this.returnFocus:null;focus?.focus?.();}
    if(wasOpen)this.onClose?.(reason);this.onClose=null;
  }
  /** Rows the arrow keys move between: plain items, switch rows and the choice and slider rows. */
  navigableRows(){return [...this.itemsHost.querySelectorAll('md-menu-item,.quick-row')].filter(node=>!node.disabled&&!node.hidden&&node.getAttribute?.('aria-disabled')!=='true');}
  handleKey(event){
    if(this.hidden)return;
    // Escape clears the filter first, then closes and returns focus to the opener.
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();if(this.search?.query&&typeof this.search.clear==='function'){this.search.clear();this.search.input?.focus?.();return;}this.close('escape');return;}
    const path=event.composedPath();if(!path.includes(this))return;
    if(event.key==='Tab')return;
    const nodes=this.navigableRows();if(!nodes.length)return;
    const active=nodes.findIndex(node=>path.includes(node));const inSearch=path.includes(this.search),searching=inSearch&&path.includes(this.search.input);
    if(inSearch&&!searching)return;
    if(searching&&event.key==='Enter'){const first=nodes[0];if(first){event.preventDefault();event.stopImmediatePropagation();if(first.classList?.contains('quick-row'))first.quickStep?.(1);else first.click?.();}return;}
    if(searching&&!['ArrowDown','ArrowUp'].includes(event.key))return;
    const row=active>=0?nodes[active]:null;
    // Choice and slider rows take Left and Right; the value changes at once and the menu stays open.
    if(row?.classList.contains('quick-row')&&(event.key==='ArrowLeft'||event.key==='ArrowRight')){event.preventDefault();event.stopImmediatePropagation();row.quickStep?.(event.key==='ArrowRight'?1:-1);return;}
    let index=active;
    if(event.key==='ArrowDown')index=(active+1)%nodes.length;
    else if(event.key==='ArrowUp')index=active<0?nodes.length-1:(active-1+nodes.length)%nodes.length;
    else if(event.key==='Home')index=0;
    else if(event.key==='End')index=nodes.length-1;
    else if((event.key==='Enter'||event.key===' ')&&row){event.preventDefault();event.stopImmediatePropagation();if(row.classList.contains('quick-row')){if(event.key==='Enter'&&row.quickOpen)row.quickOpen();else row.quickStep?.(1);}else row.click();return;}
    else return;
    event.preventDefault();event.stopImmediatePropagation();nodes[index].focus();
  }
  buildHeader({icon:name,title,subtitle}={}){const box=element('div',{class:'header row-in',role:'presentation'});const badge=element('span',{class:'header-icon','aria-hidden':'true'});if(name&&typeof menuIcon==='function')badge.append(menuIcon(name,{filled:true}));const text=element('div',{class:'header-text'});text.append(element('div',{class:'header-title',text:String(title??'')}));if(subtitle)text.append(element('div',{class:'header-sub',text:String(subtitle)}));box.append(badge,text);return box;}
  async renderItems(){
    const epoch=this.epoch,items=this.items||[];const matched=await this.search.filter(items.map((item,index)=>({id:String(index),text:localized(item.label,this.language)})));if(!matched||epoch!==this.epoch)return;
    // A destructive item whose shortcut stays live is never filtered into invisibility: it stays in place, dimmed.
    const matchedIds=new Set(matched.map(row=>row.id));const kept=new Set();const list=this.search?.query?items.map((item,index)=>({id:String(index),text:localized(item.label,this.language)})).filter(row=>{if(matchedIds.has(row.id))return true;const item=items[Number(row.id)];if(item?.danger&&rowShortcut(item,this.scope)){kept.add(row.id);return true;}return false;}):matched;
    if(this.count)this.count.textContent=this.search?.query?this.t(`${matched.length} matching actions`,`${matched.length} 個相符操作`):this.t(`${items.length} actions`,`${items.length} 個操作`);
    // Actions on the thing clicked come first. Layout and appearance tools (group "customize") wait behind one Customize
    // row until it is opened; typing to filter still reaches them directly.
    // customizeOpen mirrors the Customize fold so the folded state reads the same as before the generic folds.
    if(this.customizeEpoch!==epoch){this.customizeEpoch=epoch;this.openFolds=new Set();this.customizeOpen=false;}
    const openFolds=this.openFolds||(this.openFolds=new Set());if(this.customizeOpen)openFolds.add('customize');else openFolds.delete('customize');
    const rows=layoutMenuRows(list,items,openFolds,Boolean(this.search?.query));
    for(const child of [...this.itemsHost.children])if(child!==this.search)child.remove();if(this.header){const header=this.buildHeader(this.header);if(typeof this.itemsHost.prepend==='function')this.itemsHost.prepend(header);else this.itemsHost.append(header);}let lastSection,order=1;
    const stagger=node=>{node.classList?.add('row-in');node.style?.setProperty?.('--i',String(Math.min(order++,10)));return node;};
    for(const row of rows){
      if(!row.child){const section=row.section??items[Number(row.id)]?.section;if(lastSection!==undefined&&section!==undefined&&section!==lastSection)this.itemsHost.append(element('div',{class:'divider',role:'separator'}));if(section!==undefined)lastSection=section;}
      if(row.fold){const fold=row.fold,label=localized(fold.label,this.language);const toggle=element('md-menu-item',{keepOpen:true,class:'fold-toggle'+(fold.id==='customize'?' customize-toggle':'')+(row.open?' open':''),'aria-label':label,'aria-haspopup':'menu','aria-expanded':String(Boolean(row.open)),'data-fold':fold.id});if(typeof menuIcon==='function'){const glyph=menuIcon(fold.icon||'tune');glyph.setAttribute('class','item-icon');glyph.setAttribute('slot','start');toggle.append(glyph);}toggle.append(element('span',{slot:'headline',text:label}));if(typeof menuIcon==='function'){const caret=menuIcon('expand');caret.setAttribute('class','item-icon caret');caret.setAttribute('slot','end');toggle.append(caret);}toggle.addEventListener('click',event=>{event.stopPropagation();if(this.hidden||epoch!==this.epoch)return;const open=this.openFolds||(this.openFolds=new Set());if(open.has(fold.id))open.delete(fold.id);else open.add(fold.id);if(fold.id==='customize')this.customizeOpen=open.has('customize');void this.renderItems();},{capture:true});this.itemsHost.append(stagger(toggle));continue;}
      const item=items[Number(row.id)],capturedTarget=actionTargets.has(item)?actionTargets.get(item):this.target;
      // A value or state shows its live control beside the label (switch, choice or slider) and the menu stays open.
      if(item.control){const quick=renderQuickControl(item,{child:Boolean(row.child),label:row.text,shortcut:rowShortcut(item,this.scope),language:this.language,icon:menuIcon,onError:error=>this.onError?this.onError(error):this.emit('context-action-error',{error}),admitted:()=>!(capturedTarget instanceof Element)||(capturedTarget.isConnected&&requestControlAdmission(capturedTarget)),alive:()=>!this.hidden&&epoch===this.epoch});if(quick){this.itemsHost.append(stagger(quick));continue;}}
      const checkable=typeof item.checked==='boolean';const button=element('md-menu-item',{disabled:!!item.disabled,keepOpen:true,'aria-label':checkable&&item.checked?row.text+', '+this.t('chosen','已揀'):row.text,...(checkable?{'aria-checked':String(item.checked)}:{})});if(item.danger)button.classList.add('danger');if(row.child)button.classList?.add('child');
      // A choice inside a fold shows a check on the chosen row and keeps the space on the others.
      const glyphName=checkable?(item.checked?'check':null):item.icon;if(glyphName||checkable){const glyph=glyphName?menuIcon(glyphName):element('span',{});glyph.setAttribute('class','item-icon'+(checkable?' check':''));glyph.setAttribute('slot','start');button.append(glyph);}button.append(element('span',{slot:'headline',text:row.text}));if(item.description){const detail=localized(item.description,this.language);button.setAttribute('aria-description',detail);button.append(element('span',{slot:'supporting-text',text:detail}));}const shortcut=rowShortcut(item,this.scope);if(shortcut){button.setAttribute('aria-keyshortcuts',shortcut.aria);button.append(element('span',{slot:'end',class:'shortcut','aria-hidden':'true',text:shortcut.label}));}if(kept.has(row.id)){button.classList.add('filtered-keep');button.setAttribute('aria-description',this.t('Does not match the filter. Shown because its shortcut still works.','唔符合篩選，但快捷鍵仍然有效，所以照樣顯示。'));}
      button.addEventListener('click',()=>{if(item.disabled||button.disabled||this.hidden||epoch!==this.epoch||!button.isConnected)return;if(capturedTarget instanceof Element&&(!capturedTarget.isConnected||!requestControlAdmission(capturedTarget))){this.close('admission');return;}const onError=this.onError;this.close('selection',{restoreFocus:true});Promise.resolve().then(()=>item.run?.(capturedTarget)).catch(error=>onError?onError(error):this.emit('context-action-error',{error}));},{capture:true});this.itemsHost.append(stagger(button));}
    if(!matched.length)this.itemsHost.append(element('div',{class:'empty',role:'status',text:this.t('No matching actions','沒有相符操作')}));
  }
}
register('mfe-context-menu',ContextMenu);
