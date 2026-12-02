import {SurfaceElement,element,register,localized,text} from '../../../shared/surface/registry.js';
import {openContextMenu,closeContextMenu} from '../../../shared/surface/overlay.js';
import {createPageIntro} from './page-intro.js';
const ICON_PATHS={newtab:['M12 5v14','M5 12h14'],home:['M4 11 12 4l8 7','M6 10v10h12V10'],storage:['M3 4h18v5H3zM3 15h18v5H3z','M6 6.5h.01M6 17.5h.01','M12 9v6'],connection:['M8 12h8','M9 7H7a5 5 0 0 0 0 10h2','M15 7h2a5 5 0 0 1 0 10h-2'],drive:['M4 5h16v14H4z','M4 14h16M7 17h.01'],offline:['M12 3v12m-4-4 4 4 4-4','M5 16v5h14v-5'],history:['M3 11a9 9 0 1 1 2 7','M3 4v7h7','M12 7v5l3 2'],recycle:['M4 6h16M9 6V3h6v3','M6 6l1 15h10l1-15M10 10v7M14 10v7'],shared:['M9 15l6-6','M10 7l1.5-1.5a4 4 0 0 1 5.7 5.7L15.7 12.7','M14 17l-1.5 1.5a4 4 0 0 1-5.7-5.7L8.3 11.3'],tools:['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],settings:['M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1','M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0'],help:['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0','M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4M12 17h.01'],menu:['M4 6h16M4 12h16M4 18h16'],search:['M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0','m15 15 6 6'],notifications:['M6 9a6 6 0 0 1 12 0v6l2 3H4l2-3z','M10 21h4'],add:['M12 5v14M5 12h14'],child:['M9 6l6 6-6 6']};
function glyphIcon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','glyph');svg.setAttribute('aria-hidden','true');for(const d of ICON_PATHS[name]||ICON_PATHS.tools){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);}return svg;}
const PRIMARY=[['drive','Drive','磁碟','▣'],['offline','Offline','離線','↓'],['history','History','歷史','◷'],['recycle','Recycle Bin','資源回收筒','♲'],['storage','Docker Hub storage','Docker Hub 儲存','storage'],['tools','Local tools','本機工具','◇']];
// Local tools is a destination of its own; these destinations keep its tree entry highlighted while they are open.
const TOOL_MEMBERS=new Set(['converter','workflow','ollama','server-manager','quicktype','virtual-disks','status','details','base64-tools','live-charts','split-storage','screen-recording','drawing','dimsum','browser-pairing']);
const GROUPS={settings:['settings','personalization','access','updates'],help:['help','documentation','changelog']};
export function navigationDestinations(labels){const rows=[...PRIMARY,['settings','Settings','設定','settings'],['help','Help','說明','help']];if(labels.has('connection'))rows.unshift(['connection','Connection','連線','connection']);return rows.filter(([id])=>GROUPS[id]?GROUPS[id].some(key=>labels.has(key)):labels.has(id));}
// Tree labels for the destinations a person reads in the left tree.
const TREE_LABELS={drive:['Drives','磁碟'],offline:['Available offline','可離線使用'],storage:['Docker Hub backup','Docker Hub 備份'],shared:['Shared files','已分享檔案']};
const CHILD_LABELS={personalization:['Personalization','個人化'],access:['Local access','本機存取'],updates:['Updates','更新'],documentation:['Documentation','說明文件'],changelog:['What is new','新功能']};

/**
 * The left navigation tree. Home first, then the drives (each drive with its folders, slotted in from the
 * workspace chrome), then the places every drive shares and the app's own pages. Every page is one click away here,
 * so the title bar keeps tabs only for what the person opened as a tab. Settings and Help list their sub-pages as
 * child rows. The element name and the data-destination hooks stay stable for automation and tests.
 */
export class NavigationRail extends SurfaceElement {
  configure(options){Object.assign(this,options);this.render();}
  // Updates is a Settings category rather than a page of its own, so its row exists whenever Settings does.
  hasChild(id){return Boolean(this.labels?.has(id)||(id==='updates'&&this.labels?.has('settings')));}
  row(id,label,{depth=0,glyph=id,count=null}={}){const content=element('span',{class:'content'},[glyphIcon(glyph),element('span',{class:'label',text:label})]);if(count!==null)content.append(element('span',{class:'count','aria-hidden':'true'}));const button=element('md-text-button',{class:`row depth-${depth}`,'aria-label':label,title:label,onclick:event=>this.navigate(id,event.currentTarget,event)},[content]);button.dataset.destination=id;this.nodes.set(id,button);return button;}
  render(){
    this.setAttribute('role','navigation');this.setAttribute('aria-label',this.t('Main navigation','主要導覽'));
    this.style(':host{container-type:inline-size;display:flex;flex-direction:column;min-height:0;padding:6px 6px 8px;gap:1px;font-size:13px;color:var(--v2-text,var(--md-sys-color-on-surface))}.group{display:grid;gap:1px}.sep{height:1px;margin:6px 4px;background:var(--v2-line,var(--md-sys-color-outline-variant))}.row{display:flex;width:100%;padding-block:0;min-height:var(--v2-nav-row,30px);--md-text-button-container-height:var(--v2-nav-row,30px);--md-text-button-container-shape:999px;--md-text-button-label-text-size:14px;--md-text-button-label-text-weight:500;--md-text-button-label-text-color:var(--v2-text,currentColor);--md-text-button-hover-label-text-color:var(--v2-text,currentColor);--md-text-button-focus-label-text-color:var(--v2-text,currentColor);--md-text-button-pressed-label-text-color:var(--v2-text,currentColor);--md-text-button-leading-space:8px;--md-text-button-trailing-space:8px;position:relative;border-radius:999px;transition:transform 180ms cubic-bezier(.34,1.56,.64,1)}.row:active{transform:scale(.97)}.row .glyph{transition:transform 320ms cubic-bezier(.34,1.56,.64,1)}.row:hover .glyph,.row.active .glyph{transform:scale(1.14) rotate(-4deg)}.content{display:flex;align-items:center;gap:10px;width:calc(100cqi - 28px);min-width:0;text-align:start;white-space:normal;padding-block:6px}.depth-1 .content{width:calc(100cqi - 54px)}.heading .content{width:calc(100cqi - 56px)}.heading .row.active{background:none}.heading .row.active::before{display:none}.row.active{background:var(--v2-selected,var(--md-sys-color-secondary-container));--md-text-button-label-text-weight:600}.row.active::before{display:none}.row.active{--md-text-button-label-text-color:var(--md-sys-color-on-secondary-container,currentColor)}.fab{display:flex;width:100%;margin:4px 0 6px;padding-block:0;--md-text-button-container-height:48px;--md-text-button-container-shape:16px;--md-text-button-label-text-color:var(--md-sys-color-on-primary-container,currentColor);--md-text-button-hover-label-text-color:var(--md-sys-color-on-primary-container,currentColor);--md-text-button-focus-label-text-color:var(--md-sys-color-on-primary-container,currentColor);--md-text-button-pressed-label-text-color:var(--md-sys-color-on-primary-container,currentColor);min-height:48px;border-radius:16px;background:var(--md-sys-color-primary-container,transparent);box-shadow:0 1px 3px var(--m3-shadow,rgba(0,0,0,.2))}.fab .content{width:auto;justify-content:center}.fab .glyph{width:24px;height:24px;color:inherit}.row.depth-1{--md-text-button-leading-space:34px}.glyph{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none;color:var(--v2-text2,currentColor)}.depth-1 .glyph{width:12px;height:12px}.label{min-width:0;overflow-wrap:anywhere;line-height:1.3}.group-label{margin:0;padding:8px 16px 2px;font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--v2-text3,var(--md-sys-color-on-surface-variant))}.count{margin-inline-start:auto;font-size:12px;color:var(--v2-text3,var(--md-sys-color-on-surface-variant))}.heading{display:flex;align-items:center;gap:4px;margin-top:4px}.heading .row{flex:1;--md-text-button-label-text-size:11px;--md-text-button-label-text-weight:700;--md-text-button-label-text-color:var(--v2-text3,var(--md-sys-color-on-surface-variant));--md-text-button-container-height:24px;min-height:24px;letter-spacing:.06em;text-transform:uppercase}.heading .row .glyph{display:none}.add{width:24px;height:24px;--md-icon-button-state-layer-width:24px;--md-icon-button-state-layer-height:24px;--md-icon-button-icon-size:14px;--md-icon-button-state-layer-shape:4px;flex:none}.add .glyph{width:14px;height:14px}::slotted([slot=drives]){display:block}@media(prefers-reduced-motion:reduce){.row,.row .glyph{transition:none;transform:none!important}}:host-context(html:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])) :is(.row,.row .glyph){transition:none;transform:none!important}');
    this.nodes=new Map();this.offlineBadge=null;
    const destinations=navigationDestinations(this.labels||new Map());const has=id=>destinations.some(row=>row[0]===id);
    const top=element('div',{class:'group'}),drives=element('div',{class:'group'}),places=element('div',{class:'group'}),protect=element('div',{class:'group'}),pages=element('div',{class:'group'});const groupLabel=(en,yue)=>element('p',{class:'group-label',text:this.t(en,yue)});
    if(has('connection'))top.append(this.row('connection',this.t('Connection','連線')));
    top.append(this.row('home',this.t('Home','首頁')));
    if(has('drive')){const heading=this.row('drive',this.t(...TREE_LABELS.drive));const add=element('md-icon-button',{class:'add','aria-label':this.t('Add a drive','新增磁碟'),title:this.t('Add a drive','新增磁碟'),onclick:()=>this.onAddDrive?.()},[glyphIcon('add')]);add.dataset.action='add-drive';drives.append(element('div',{class:'heading'},[heading,add]),element('slot',{name:'drives'}));}
    for(const id of['offline','history','recycle'])if(has(id))places.append(this.row(id,id==='offline'?this.t(...TREE_LABELS.offline):localized(text(...PRIMARY.find(row=>row[0]===id).slice(1,3)),this.language),{count:id==='offline'?0:null}));
    this.offlineBadge=this.nodes.get('offline')?.querySelector('.count')||null;
    if(places.childElementCount)places.prepend(groupLabel('This drive','呢個磁碟'));
    if(has('storage'))protect.append(this.row('storage',this.t(...TREE_LABELS.storage)));
    if(this.labels?.has('split-storage'))protect.append(this.row('split-storage',this.t('Split storage','分散存放'),{glyph:'connection'}));
    if(this.labels?.has('shared'))protect.append(this.row('shared',this.t(...TREE_LABELS.shared)));
    if(protect.childElementCount)protect.prepend(groupLabel('Protect','保護'));
    if(has('tools'))pages.append(this.row('tools',this.t('Local tools','本機工具')));
    for(const group of['settings','help'])if(has(group)){pages.append(this.row(group,group==='settings'?this.t('Settings','設定'):this.t('Help','說明')));for(const child of GROUPS[group].slice(1))if(this.hasChild(child))pages.append(this.row(child,localized(this.labels.get(child)||text(...CHILD_LABELS[child]),this.language),{depth:1,glyph:'child'}));}
    const fab=element("md-text-button",{class:"fab","aria-label":this.t("Add a drive","新增磁碟"),title:this.t("Add a drive","新增磁碟"),onclick:event=>{if(this.onNewDrive)this.onNewDrive(event.currentTarget,event);else this.onAddDrive?.();}},[element("span",{class:"content"},[glyphIcon("add"),element("span",{class:"label",text:this.t("New drive","新增磁碟")})])]);fab.dataset.action="fab-add-drive";const parts=[fab,top];if(drives.childElementCount)parts.push(element('div',{class:'sep'}),drives);if(places.childElementCount)parts.push(places);if(protect.childElementCount)parts.push(protect);parts.push(element('div',{class:'sep'}),pages);
    this.shadowRoot.append(...parts);
    this.setActive(this.active||'drive');this.setOfflineCount(this.offlineCount||0);
  }
  setOfflineCount(value){this.offlineCount=Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;if(!this.offlineBadge)return;this.offlineBadge.textContent=String(this.offlineCount);const button=this.nodes.get('offline');button.setAttribute('aria-label',this.t('Available offline','可離線使用')+': '+this.offlineCount);}
  navigate(id,anchor,event){if(id==='quit'&&typeof this.onQuit==='function'){this.onQuit();return;}
    // Updates under Settings opens the Settings Updates category, the same place its category row selects.
    if(id==='updates'&&this.labels?.has('settings')){this.onActivate('settings');queueMicrotask(()=>this.ownerDocument?.querySelector?.('.settings-category[data-category="updates"]')?.click());this.setActive('updates');return;}
    this.onActivate(id);void anchor;void event;}
  /** Opens the old grouped menu for Settings or Help, with Quit, for a keyboard or context-menu request on that row. */
  openGroupMenu(id,anchor,event){if(!GROUPS[id])return;const ids=GROUPS[id].filter(key=>this.hasChild(key));openContextMenu({anchor,event,target:this,language:this.language,items:[...ids.map(key=>({id:key,label:this.labels.get(key)||text(...CHILD_LABELS[key]),run:()=>this.onActivate(key)})),...(typeof this.onQuit==='function'?[{id:'quit',label:text('Quit Material File Encryptor','結束 Material File Encryptor'),description:text('Close the application completely instead of hiding it in the tray.','完全結束程式，而唔係收埋入系統匣。'),shortcut:'Ctrl+Q',run:()=>this.onQuit()}]:[])]});}
  setActive(id){this.active=id;const key=this.nodes?.has(id)?id:(TOOL_MEMBERS.has(id)?'tools':Object.keys(GROUPS).find(group=>GROUPS[group].includes(id))||id);for(const [node,button]of this.nodes||[]){const on=node===key;button.classList.toggle('active',on);if(on)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}}
  connectedCallback(){super.connectedCallback?.();if(this.contextBound)return;this.contextBound=true;this.addEventListener('contextmenu',event=>{const row=event.composedPath().find(node=>node?.dataset?.destination&&GROUPS[node.dataset.destination]);if(row){event.preventDefault();this.openGroupMenu(row.dataset.destination,row,event);}});}
}
register('mfe-navigation-rail',NavigationRail);

/**
 * The title bar tools: global search with a regular-expression toggle inside the field, the help-mode toggle slot and
 * notifications. On a narrow window it also carries the button that opens the navigation drawer.
 */
export class TopBar extends SurfaceElement {
  configure(options){Object.assign(this,options);this.render();}
  // Updates is a Settings category rather than a page of its own, so its row exists whenever Settings does.
  hasChild(id){return Boolean(this.labels?.has(id)||(id==='updates'&&this.labels?.has('settings')));}
  render(){this.setAttribute('role','group');
    this.style('.newtab{display:none}:host-context([data-max839]) .newtab{display:inline-flex}.glyph{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}:host{display:flex;align-items:center;gap:4px;min-width:0}.title{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.search{display:flex;align-items:center;gap:6px;width:clamp(180px,24vw,300px);height:28px;padding:0 4px 0 8px;border:1px solid var(--v2-line,var(--md-sys-color-outline-variant));border-radius:4px;background:var(--v2-surface,var(--md-sys-color-surface));color:var(--v2-text2,var(--md-sys-color-on-surface-variant));box-sizing:border-box}.search:focus-within{border-color:var(--v2-accent,var(--md-sys-color-primary));box-shadow:0 0 0 1px var(--v2-accent,var(--md-sys-color-primary))}.search .field{flex:1;min-width:0;--md-outlined-text-field-top-space:3px;--md-outlined-text-field-bottom-space:3px;--md-outlined-text-field-input-text-size:13px;--md-outlined-text-field-input-text-line-height:18px;--md-outlined-text-field-outline-width:0px;--md-outlined-text-field-focus-outline-width:0px;--md-outlined-text-field-hover-outline-width:0px;--md-outlined-text-field-leading-space:2px;--md-outlined-text-field-trailing-space:2px}.hint{font-size:11px;color:var(--v2-text3,var(--md-sys-color-on-surface-variant));white-space:nowrap}.regex{min-width:0;--md-text-button-container-height:22px;--md-text-button-leading-space:5px;--md-text-button-trailing-space:5px;--md-text-button-container-shape:3px;--md-text-button-label-text-size:12px;--md-text-button-label-text-color:var(--v2-text2,currentColor);font-family:ui-monospace,Consolas,monospace}.regex[aria-pressed=true]{background:var(--v2-accent,var(--md-sys-color-primary));border-radius:3px;--md-text-button-label-text-color:var(--v2-on-accent,#fff);--md-text-button-hover-label-text-color:var(--v2-on-accent,#fff)}.icon{width:32px;height:32px;--md-icon-button-state-layer-width:32px;--md-icon-button-state-layer-height:32px;--md-icon-button-state-layer-shape:4px;--md-icon-button-icon-size:18px;color:var(--v2-text2,currentColor)}.icon .glyph{width:18px;height:18px}.drawer{display:none}::slotted(*){flex:none}@media(max-width:1100px){.hint{display:none}}@media(max-width:560px){.icon{width:32px;height:40px}}:host-context(html[data-max839]) .drawer{display:grid}:host-context(html[data-max839]) .search{width:32px;padding:0;border:0;background:none;justify-content:center}:host-context(html[data-max839]) :is(.search .field,.search .hint,.search .regex){display:none}:host([data-no-navigation]) .drawer{display:none!important}');
    this.titleNode=element('span',{class:'title',text:this.t('Workspace','工作區')});
    const drawer=element('md-icon-button',{class:'icon drawer','aria-label':this.t('Open navigation','開啟導覽'),title:this.t('Open navigation','開啟導覽'),onclick:this.onDrawer},[glyphIcon('menu')]);
    drawer.setAttribute('aria-expanded',String(Boolean(this.drawerOpen)));this.drawer=drawer;
    this.input=element('md-outlined-text-field',{class:'field',type:'text',placeholder:this.t('Search pages and commands','搜尋頁面同指令'),'aria-label':this.t('Search pages, commands and settings. Files are searched inside an open drive.','搜尋頁面、指令同設定。檔案要喺開咗嘅磁碟入面搜尋。')});this.input.setAttribute('data-no-clear','');this.input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();this.submit();}});
    this.regex=element('md-text-button',{class:'regex','aria-pressed':'false','aria-label':this.t('Use a regular expression','使用正則表達式'),title:this.t('Use a regular expression','使用正則表達式'),text:'.*',onclick:()=>{const on=this.regex.getAttribute('aria-pressed')!=='true';this.regex.setAttribute('aria-pressed',String(on));}});
    const search=element('div',{class:'search',title:this.t('Search · Ctrl+Shift+F','搜尋 · Ctrl+Shift+F'),onclick:event=>{if(event.target===search&&getComputedStyle(this.input).display==='none')this.submit();}},[glyphIcon('search'),this.input,element('span',{class:'hint',text:'Ctrl+Shift+F'})]);
    // The .* toggle lives inside the field, as its trailing control.
    this.regex.slot='trailing-icon';this.input.append(this.regex);
    const newTab=element('md-icon-button',{class:'icon newtab','aria-label':this.t('New tab','新分頁'),title:this.t('New tab','新分頁'),'aria-haspopup':'dialog',onclick:()=>this.onNewTab?.()},[glyphIcon('newtab')]);
    const bell=element('md-icon-button',{class:'icon','aria-label':this.t('Notifications','通知'),title:this.t('Notifications','通知'),onclick:this.onNotifications},[glyphIcon('notifications')]);
    this.shadowRoot.append(drawer,this.titleNode,search,element('slot'),newTab,bell);
  }
  submit(){this.onSearch?.({query:this.input?.value||'',regex:this.regex?.getAttribute('aria-pressed')==='true'});}
}
register('mfe-top-bar',TopBar);
export function mountNavigationFrame({host,shell,build,toolbar,notifications,labels,language,onActivate,onCommands,onNewTab,onSearch,onNotifications,onQuit,onAddDrive,onNewDrive,navigationHost}){
 const doc=host.ownerDocument,sidebar=navigationHost||doc.querySelector('.sidebar'),rail=element('mfe-navigation-rail'),top=element('mfe-top-bar');let active='drive';
 const intro=createPageIntro({doc}),introHost=doc.querySelector?.('mfe-main-workspace');introHost?.prepend?.(intro.root);
 const titlebar=doc.querySelector?.('mfe-titlebar')||null,titleTools=doc.getElementById?.('titlebar-tools')||null;
 const root=doc.documentElement;
 const modalBackground=[titlebar,introHost,doc.querySelector('.status-bar')].filter(Boolean);
 const previousInert=new Map();
 let drawerOpen=false;
 function syncDrawerButton(){
   top.drawerOpen=drawerOpen;
   top.drawer?.setAttribute('aria-expanded',String(drawerOpen));
 }
 function closeDrawer({restoreFocus=false}={}){
   if(!drawerOpen)return;
   drawerOpen=false;
   doc.body.classList.remove('navigation-open');
   backdrop.hidden=true;
   sidebar.removeAttribute('role');
   sidebar.removeAttribute('aria-modal');
   for(const [node,wasInert] of previousInert)node.inert=wasInert;
   previousInert.clear();
   syncDrawerButton();
   if(restoreFocus){
     if(root.hasAttribute('data-max839'))top.drawer?.focus();
     else rail.nodes?.get(active)?.focus();
   }
 }
 function toggle(){
   if(drawerOpen){closeDrawer({restoreFocus:true});return;}
   if(!sidebar||!root.hasAttribute('data-max839'))return;
   closeContextMenu('navigation',{restoreFocus:false});
   drawerOpen=true;
   doc.body.classList.add('navigation-open');
   sidebar.setAttribute('role','dialog');
   sidebar.setAttribute('aria-modal','true');
   backdrop.hidden=false;
   syncDrawerButton();
   close.focus();
   for(const node of modalBackground){previousInert.set(node,node.inert);node.inert=true;}
 }
 const activate=id=>{closeDrawer({restoreFocus:true});onActivate(id);};
 const dismiss=()=>closeDrawer({restoreFocus:true});
 const backdrop=element('div',{class:'navigation-backdrop',hidden:true,'aria-hidden':'true',onclick:dismiss});doc.body.append(backdrop);
 const close=doc.createElement('button');close.type='button';close.className='navigation-drawer-close';close.textContent='×';close.addEventListener('click',dismiss);
 const configure=()=>{
   close.setAttribute('aria-label',localized(text('Close navigation','關閉導覽'),language));
   sidebar?.setAttribute('aria-label',localized(text('Main navigation','主要導覽'),language));
   rail.configure({labels,language,onActivate:activate,onQuit,onAddDrive,onNewDrive});
   top.configure({language,onCommands,onNewTab,onNotifications,onDrawer:toggle,onSearch:onSearch||(()=>onCommands?.()),drawerOpen});
   if(sidebar&&top.drawer&&'ariaControlsElements' in top.drawer)top.drawer.ariaControlsElements=[sidebar];
   rail.setActive(active);
   if(drawerOpen)close.focus();
 };
 if(sidebar){const pane=sidebar.querySelector?.('.folder-pane');sidebar.id='workspace-navigation-drawer';sidebar.replaceChildren(close,rail);if(pane){pane.slot='drives';rail.append(pane);}sidebar.append(build);}else{top.setAttribute('data-no-navigation','');host.insertBefore(build,shell);}
 // The page tab strip and the search tools live in the title bar; without one (a paired surface) they stay above the page.
 if(titleTools){titleTools.before(shell);titleTools.append(top);const help=doc.getElementById?.('help-mode-toggle');if(help){help.slot='';top.append(help);}}else host.insertBefore(top,shell);
 void titlebar;host.append(notifications);toolbar.remove();notifications.classList.add('workspace-notifications');configure();
 const escape=event=>{if(event.key==='Escape'&&drawerOpen&&!event.defaultPrevented){event.preventDefault();dismiss();}};doc.addEventListener('keydown',escape);
 const Observer=doc.defaultView?.MutationObserver;
 const viewportObserver=sidebar&&Observer?new Observer(()=>{if(!root.hasAttribute('data-max839'))closeDrawer({restoreFocus:true});}):null;
 viewportObserver?.observe(root,{attributes:true,attributeFilter:['data-max839']});
 return{rail,top,setOfflineCount(value){rail.setOfflineCount(value);},refreshNavigation(){rail.configure({labels,language,onActivate:activate,onQuit,onAddDrive,onNewDrive});rail.setActive(active);},setLogo(value){const valid=typeof value==='string'&&value.startsWith('data:image/png;base64,')&&value.length<8388608;const brand=doc.querySelector('.window-brand');if(!brand)return;let image=brand.querySelector('img[data-custom-logo]');const original=brand.querySelector('[data-icon]');if(!valid){image?.remove();if(original)original.hidden=false;return;}if(!image){image=doc.createElement('img');image.dataset.customLogo='true';image.alt='';image.width=20;image.height=20;brand.prepend(image);}image.src=value;if(original)original.hidden=true;},setActive(id){active=id;rail.setActive(id);intro.show(id,labels.get(id),language);if(top.titleNode)top.titleNode.textContent=localized(labels.get(id)||text('Workspace','工作區'),language);closeContextMenu('navigation',{restoreFocus:false});},setLanguage(value){language=value;configure();this.setActive(active);},destroy(){doc.removeEventListener('keydown',escape);viewportObserver?.disconnect();closeDrawer();intro.destroy();backdrop.remove();close.remove();top.remove();rail.remove();}};
}
