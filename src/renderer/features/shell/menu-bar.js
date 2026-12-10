import {SurfaceElement,element,register,localized} from '../../../shared/surface/registry.js';
import {openContextMenu,closeContextMenu} from '../../../shared/surface/overlay.js';
import {workspaceQuickToggles,settingDriver} from './quick-toggles.js';

// The Alt menu bar. Pressing and releasing Alt on its own shows the bar under the title bar and focuses File; Alt plus
// an underlined letter opens that menu at once. Each menu is the shared Material menu, so it has the same search field,
// live setting rows, shortcuts and motion as every right-click menu. Every command runs the app's own control for it,
// and a command whose control is hidden or disabled right now is shown disabled rather than left out.

// The bar as the Alt menu bar board draws it (design/material-polish-2026-12/project/AltMenuBar.dc.html): a 40px strip on
// the container colour with 12px corners, 64px-wide 32px-tall menu buttons with 8px corners, and the hint at the end.
// Colours and curves come from the generated board tokens (board-system.css); Material tokens are only fallbacks.
const c=(board,md)=>`var(--board-${board},var(--md-sys-color-${md}))`;
const STYLE=':host{display:block;position:relative;z-index:30}:host([hidden]){display:none!important}'
 +`.bar{display:flex;align-items:center;gap:2px;height:40px;margin:0 8px 6px;padding:0 10px;border-radius:12px;background:${c('sc','surface-container')};transform-origin:top;animation:bar-in 260ms var(--board-ease-decelerate,cubic-bezier(.05,.7,.1,1)) both}`
 +'@keyframes bar-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}'
 +`button{all:unset;box-sizing:border-box;height:32px;min-width:64px;padding:0 12px;border-radius:8px;font:500 14px/32px var(--mfe-font,system-ui);text-align:center;color:${c('on','on-surface')};cursor:pointer;position:relative;transition:background-color 200ms var(--board-ease-standard,cubic-bezier(.2,0,0,1))}`
 +`button:hover{background:color-mix(in srgb,${c('on','on-surface')} 8%,transparent)}button:focus-visible{outline:3px solid ${c('sec','secondary')};outline-offset:2px}`
 +`button[aria-expanded=true]{background:${c('secc','secondary-container')};color:${c('onsecc','on-secondary-container')}}`
 +`u{text-decoration-thickness:1px;text-underline-offset:3px}.hint{margin-inline-start:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:${c('onv','on-surface-variant')}}`
 +`kbd{font:600 12px/16px var(--mfe-font,system-ui);padding:2px 8px;border-radius:6px;border:1px solid ${c('ol','outline')};color:${c('on','on-surface')}}`
 +'@media (prefers-reduced-motion:reduce){.bar,button{animation:none;transition:none}}'
 +':host-context([data-motion=off]) *,:host-context([data-motion=reduced]) *,:host-context([data-low-stimulation=true]) *{animation:none!important;transition:none!important}'
 +'@media (max-width:560px){.hint{display:none}}';

export class MenuBar extends SurfaceElement{
 connectedCallback(){this.hidden=true;this.setAttribute('role','presentation');}
 configure({menus,language='en',labels}){this.menus=menus;this.language=language;this.labels=labels;this.render();}
 render(){
  this.style(STYLE);this.shadowRoot.replaceChildren();
  const bar=element('div',{class:'bar',role:'menubar','aria-label':this.t('Menu bar','選單列')});
  this.buttons=(this.menus||[]).map((menu,index)=>{const label=localized(menu.label,this.language);const key=menu.key.toLowerCase();const at=label.toLowerCase().indexOf(key);
   const button=element('button',{type:'button',role:'menuitem','aria-haspopup':'menu','aria-expanded':'false','aria-keyshortcuts':`Alt+${menu.key.toUpperCase()}`,tabindex:index?'-1':'0'});
   if(at>=0){button.append(label.slice(0,at),element('u',{text:label.slice(at,at+1)}),label.slice(at+1));}else button.textContent=label;
   button.addEventListener('click',()=>this.openMenu(index));
   button.addEventListener('keydown',event=>this.onKey(event,index));
   bar.append(button);return button;});
  const hint=element('span',{class:'hint','aria-hidden':'true'});hint.append(element('kbd',{text:'Alt'}),this.t('Press an underlined letter to open a menu · type to filter it · Esc closes','按有底線嘅字母開選單 · 打字篩選 · Esc 關閉'));bar.append(hint);
  this.shadowRoot.append(bar);
 }
 show(focus=true){this.hidden=false;if(focus)this.buttons?.[0]?.focus();}
 hide(){if(this.hidden)return;this.openIndex=-1;closeContextMenu('menu-bar',{restoreFocus:false});this.hidden=true;this.buttons?.forEach(button=>button.setAttribute('aria-expanded','false'));}
 onKey(event,index){
  const count=this.buttons.length;
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();const next=(index+(event.key==='ArrowRight'?1:-1)+count)%count;this.buttons.forEach((b,i)=>b.tabIndex=i===next?0:-1);this.buttons[next].focus();if(this.openIndex>=0)this.openMenu(next);}
  else if(event.key==='ArrowDown'||event.key==='Enter'||event.key===' '){event.preventDefault();this.openMenu(index);}
  else if(event.key==='Escape'){event.preventDefault();this.hide();this.returnFocus?.focus?.();}
 }
 openMenu(index){
  const menu=this.menus?.[index],button=this.buttons?.[index];if(!menu||!button)return;
  this.hidden=false;this.openIndex=index;this.buttons.forEach((b,i)=>b.setAttribute('aria-expanded',String(i===index)));
  openContextMenu({anchor:button,target:button,align:'start',language:this.language,label:menu.label,width:MENU_WIDTH,searchLabel:{en:'Filter this menu',yue:'篩選呢個選單'},items:menu.items(),onClose:reason=>{button.setAttribute('aria-expanded','false');if(this.openIndex===index)this.openIndex=-1;if(reason==='selection'||reason==='outside')this.hide();}});
 }
}
register('mfe-menu-bar',MenuBar);
/** The width every Alt menu opens at, as the board draws it. */
export const MENU_WIDTH=340;

/** Builds the bar, places it under the title bar and wires Alt, Alt+letter and Escape. Returns {destroy, setLanguage}. */
export function mountMenuBar({doc=document,getLanguage=()=>'en',helpMode,openPalette,quit,changeView,openPage,motion,openEveryTab,takeTour,openAccessibilityTools}={}){
 const bar=doc.createElement('mfe-menu-bar');
 const titlebar=doc.querySelector('mfe-titlebar,.titlebar');if(titlebar?.parentNode)titlebar.after(bar);else doc.body.prepend(bar);
 const node=id=>doc.getElementById(id);
 const usable=el=>Boolean(el&&!el.hidden&&!el.disabled&&el.isConnected&&!el.closest?.('[hidden]'));
 // A command that clicks one of the app's own controls; disabled when that control cannot be used right now.
 const via=(id,label,icon,extra={})=>({id:`menu-${id}`,icon,label,disabled:!usable(node(id)),run:()=>node(id)?.click(),...extra});
 // Create and Unlock stay available while a drive is open, as the toolbar New menu offers them: their buttons live on the
 // locked drive card, so only a disabled or missing button turns the row off.
 const always=(id,label,icon,extra={})=>({id:`menu-${id}`,icon,label,disabled:!node(id)||node(id).disabled===true,run:()=>node(id)?.click(),...extra});
 const view=(name,label,icon)=>({id:`menu-view-${name}`,icon,label,run:()=>changeView?.(name)});
 // A page that lives only as a workspace tab (Local tools, Changelog): opened and focused through the workspace itself.
 const page=(name,label,icon)=>({id:`menu-page-${name}`,icon,label,disabled:typeof openPage!=='function',run:()=>openPage?.(name)});
 const language=()=>{const value=getLanguage();return value==='zh-HK'?'yue':value;};
 const menus=[
  {key:'F',label:{en:'File',yue:'檔案'},items:()=>[
   always('create-button','','add',{label:{en:'Create a drive…',yue:'建立磁碟…'},section:0}),
   always('unlock-button','','lock_open',{label:{en:'Unlock existing drive…',yue:'解鎖現有磁碟…'},section:0}),
   via('import-button','','upload',{label:{en:'Import files…',yue:'匯入檔案…'},section:1}),
   via('export-button','','export',{label:{en:'Export a copy…',yue:'匯出副本…'},section:1}),
   via('lock-button','','lock',{label:{en:'Lock drive',yue:'鎖定磁碟'},section:2}),
   {id:'menu-quit',section:3,icon:'quit',label:{en:'Quit',yue:'結束'},shortcut:'Ctrl+Q',disabled:typeof quit!=='function',run:()=>quit?.()}]},
  {key:'E',label:{en:'Edit',yue:'編輯'},items:()=>[
   via('select-all-files','','check',{label:{en:'Select all',yue:'全選'},section:0}),
   via('copy-path-button','','copy',{label:{en:'Copy path',yue:'複製路徑'},section:0}),
   {id:'menu-find',section:1,icon:'search',label:{en:'Find files',yue:'搜尋檔案'},disabled:!node('file-search'),run:()=>node('file-search')?.focus()},
   {id:'menu-palette',section:1,icon:'keyboard',label:{en:'Command palette',yue:'指令面板'},shortcut:'Ctrl+Shift+F',disabled:typeof openPalette!=='function',run:()=>openPalette?.()},
   via('delete-button','','delete',{label:{en:'Delete',yue:'刪除'},section:2,danger:true})]},
  {key:'V',label:{en:'View',yue:'檢視'},items:()=>[
   {id:'menu-details',section:0,icon:'panel',label:{en:'Details panel',yue:'詳細資料面板'},disabled:!node('inspector-toggle'),control:{type:'switch',get:()=>node('inspector-toggle')?.getAttribute('aria-expanded')==='true',set:value=>{const toggle=node('inspector-toggle');if(toggle&&(toggle.getAttribute('aria-expanded')==='true')!==Boolean(value))toggle.click();}}},
   // The choices take the full width under their label, as the board draws the View menu.
   ...workspaceQuickToggles({doc,motion}).filter(item=>['quick-theme','quick-density','quick-text-size','quick-contrast','quick-motion'].includes(item.id)).map(item=>({...item,section:1,control:item.control?.type==='choice'?{...item.control,wide:true}:item.control})),
   {id:'menu-open-every-tab',section:2,icon:'newtab',label:{en:'Open every tab',yue:'開啟所有分頁'},disabled:typeof openEveryTab!=='function',run:()=>openEveryTab?.()}]},
  {key:'D',label:{en:'Drive',yue:'磁碟'},items:()=>[
   via('explorer-button','','explorer',{label:{en:'Open in File Explorer',yue:'在檔案總管開啟'},section:0}),
   via('mount-button','','drive',{label:{en:'Mount drive',yue:'掛載磁碟'},section:0}),
   via('sync-button','','sync',{label:{en:'Sync now',yue:'立即同步'},section:1}),
   via('backup-now-button','','backup',{label:{en:'Back up now',yue:'立即備份'},section:1}),
   via('offline-button','','offline',{label:{en:'Keep selected offline',yue:'保留所選項目離線'},section:2}),
   via('resplit-button','','sync',{label:{en:'Re-split parts',yue:'重新分割部分'},section:2})]},
  {key:'T',label:{en:'Tools',yue:'工具'},items:()=>[
   {...view('history',{en:'History',yue:'歷史'},'history'),section:0},{...view('recycle',{en:'Recycle Bin',yue:'資源回收筒'},'delete'),section:0},
   {...page('tools',{en:'Local tools',yue:'本機工具'},'tools'),section:1},{...page('virtual-disks',{en:'Virtual disks',yue:'虛擬磁碟'},'vdisk'),section:1},
   {...page('vm-manager',{en:'Virtual machines',yue:'虛擬機'},'vm'),section:1},{...page('installer-builder',{en:'Installer builder',yue:'安裝程式建置器'},'archive'),section:1},{...page('api-machine',{en:'API machine',yue:'API 機'},'send'),section:1},{...page('site-builder',{en:'Website builder',yue:'網站建置器'},'layouts'),section:1},{...page('extensions',{en:'Extensions',yue:'擴充功能'},'extension'),section:1},
   {...view('settings',{en:'Settings',yue:'設定'},'settings'),section:2},
   {id:'menu-sounds',section:2,icon:'volume',label:{en:'Sound effects',yue:'音效'},control:{type:'switch',...settingDriver(doc,'soundEffects-setting','switch')}}]},
  {key:'H',label:{en:'Help',yue:'說明'},items:()=>[
   {id:'menu-tour',section:0,icon:'tour',label:{en:'Take a tour',yue:'導覽'},disabled:typeof takeTour!=='function',run:()=>takeTour?.()},
   {...view('help',{en:'How it works',yue:'運作方式'},'help'),section:0},
   via('open-setup-guide','','book',{label:{en:'Open the setup guide',yue:'開啟設定指南'},section:0}),
   {id:'menu-accessibility',section:1,icon:'accessibility',label:{en:'Accessibility tools',yue:'無障礙工具'},disabled:typeof openAccessibilityTools!=='function',run:()=>openAccessibilityTools?.()},
   {...page('changelog',{en:'Changelog',yue:'更新記錄'},'changelog'),section:1},
   ...(helpMode?[{id:'menu-help-mode',section:2,icon:'help',label:{en:'Help mode',yue:'說明模式'},info:{en:'Shows a short explanation when you point at or focus a control.',yue:'指住或者揀中一個控制項嗰陣，會顯示簡短說明。'},control:{type:'switch',get:()=>doc.documentElement.dataset.helpMode==='on',set:value=>{if((doc.documentElement.dataset.helpMode==='on')!==Boolean(value))helpMode.toggle();}}}]:[])]}
 ];
 bar.configure({menus,language:language()});
 // Alt on its own toggles the bar (the Windows convention); Alt with a letter opens that menu.
 let altAlone=false;
 const keydown=event=>{
  if(event.key==='Alt'){altAlone=!event.repeat&&!event.ctrlKey&&!event.shiftKey&&!event.metaKey;return;}
  altAlone=false;
  if(event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&/^[a-z]$/i.test(event.key)){const index=menus.findIndex(menu=>menu.key.toLowerCase()===event.key.toLowerCase());if(index<0)return;event.preventDefault();bar.returnFocus=doc.activeElement;bar.show(false);bar.openMenu(index);}
 };
 const keyup=event=>{if(event.key!=='Alt'||!altAlone)return;altAlone=false;event.preventDefault();if(bar.hidden){bar.returnFocus=doc.activeElement;bar.show(true);}else{bar.hide();bar.returnFocus?.focus?.();}};
 const blur=()=>{altAlone=false;};
 const outside=event=>{if(!bar.hidden&&bar.openIndex<0&&!event.composedPath().includes(bar))bar.hide();};
 doc.addEventListener('keydown',keydown,true);doc.addEventListener('keyup',keyup,true);doc.defaultView?.addEventListener('blur',blur);doc.addEventListener('pointerdown',outside,true);
 return{bar,setLanguage(){bar.configure({menus,language:language()});},destroy(){doc.removeEventListener('keydown',keydown,true);doc.removeEventListener('keyup',keyup,true);doc.defaultView?.removeEventListener('blur',blur);doc.removeEventListener('pointerdown',outside,true);bar.hide();bar.remove();}};
}
