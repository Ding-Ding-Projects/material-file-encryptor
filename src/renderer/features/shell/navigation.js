import {SurfaceElement,element,register,localized,text} from '../../../shared/surface/registry.js';
import {openContextMenu,closeContextMenu} from '../../../shared/surface/overlay.js';
import {createPageIntro} from './page-intro.js';
import {editSidebar} from './sidebar-editor.js';
import {loadSidebar} from './sidebar-model.js';
import {drawerStyle,iconFor} from './sidebar-style.js';
import {symbol} from '../../material-symbols.js';
import {areaOf,availableAreas,areaTarget} from './areas.js';
function glyphIcon(name,{filled=false,className='glyph'}={}){return symbol(name,{className,filled});}
const PRIMARY=[['drive','Drive','磁碟','drive'],['offline','Offline','離線','offline'],['history','History','歷史','history'],['recycle','Recycle Bin','資源回收筒','recycle'],['storage','Docker Hub storage','Docker Hub 儲存','storage'],['tools','Local tools','本機工具','tools']];
// Local tools is a destination of its own; these destinations keep its tree entry highlighted while they are open.
const TOOL_MEMBERS=new Set(['converter','workflow','ollama','server-manager','quicktype','virtual-disks','vm-manager','installer-builder','api-machine','site-builder','extensions','status','details','base64-tools','live-charts','split-storage','screen-recording','drawing','dimsum','browser-pairing']);
const GROUPS={settings:['settings','personalization','access','updates','problem-log'],help:['help','onboarding','faq','workflow','documentation','changelog','dimsum']};
// The Areas after Drive and Keep safe: every tool, builder and machine page has a row of its own in the drawer.
const AREAS=[['Tools','工具',['tools','converter','base64-tools','quicktype','live-charts','screen-recording','drawing']],['Build','建置',['installer-builder','site-builder','api-machine','server-manager','extensions']],['Machines','機器',['virtual-disks','vm-manager','ollama']],['🐤','🐤',['confusion','status']]];
export function navigationDestinations(labels){const rows=[...PRIMARY,['settings','Settings','設定','settings'],['help','Help','說明','help']];if(labels.has('connection'))rows.unshift(['connection','Connection','連線','connection']);return rows.filter(([id])=>GROUPS[id]?GROUPS[id].some(key=>labels.has(key)):labels.has(id));}
// Tree labels for the destinations a person reads in the left tree.
const TREE_LABELS={drive:['Drives','磁碟'],offline:['Available offline','可離線使用'],storage:['Docker Hub backup','Docker Hub 備份'],shared:['Shared files','已分享檔案']};
const CHILD_LABELS={personalization:['Personalization','個人化'],access:['Local access','本機存取'],updates:['Updates','更新'],documentation:['Documentation','說明文件'],changelog:['What is new','新功能'],faq:['Frequently asked questions','常見問題']};

// The collapsed navigation rail (Material 3 Expressive): 88 px wide, each destination an icon over its label, the
// current one marked by a 56 x 32 filled pill that springs open. Above 839 px it is the default; the expand button
// turns it into the full drawer with every drive, folder and sub-page, and a narrow window always uses the drawer.
const R=':host-context(html:not([data-max839]):not([data-nav-expanded=true]))';
const RAIL_STYLE=[
 `.expand{flex:none;width:48px;height:48px;margin:4px 0 0 8px;--md-icon-button-icon-size:24px;color:var(--md-sys-color-on-surface-variant,currentColor);transition:transform var(--motion-control-duration,180ms) var(--motion-emphasized)}.expand:active{transform:scale(.92)}.expand .glyph{width:24px;height:24px;color:inherit}:host-context(html[data-max839]) .expand{display:none}`,
 `${R}{align-items:center;padding:4px 0 10px;gap:4px}`,
 `${R} .expand{width:40px;height:40px;margin:0 auto;--md-icon-button-icon-size:20px;--md-icon-button-state-layer-height:40px;--md-icon-button-state-layer-width:40px}${R} .expand .glyph{width:20px;height:20px}`,
 `${R} .group{display:contents}`,
 `${R} .sep{display:none}`,
 // The rail lists the eight places the app window design shows. Settings and Help stay one click away in the workspace tabs,
 // the expanded drawer, the command search and the group menu.
 `${R} .row:is([data-destination=settings],[data-destination=help]){display:none}`,
 `${R} :is(.group-label,.depth-1,.heading .add,slot[name=drives]){display:none}`,
 `${R} .heading{display:contents}`,
 `${R} .row,${R} .heading .row{flex:none;width:80px;min-height:0;margin:0 auto;letter-spacing:0;text-transform:none;--md-text-button-container-height:0px;--md-text-button-container-shape:16px;--md-text-button-leading-space:0px;--md-text-button-trailing-space:0px;--md-text-button-label-text-size:12px;--md-text-button-label-text-weight:500;--md-text-button-label-text-color:var(--md-sys-color-on-surface-variant,currentColor);--md-text-button-hover-label-text-color:var(--md-sys-color-on-surface,currentColor);--md-text-button-focus-label-text-color:var(--md-sys-color-on-surface,currentColor);--md-text-button-pressed-label-text-color:var(--md-sys-color-on-surface,currentColor);--md-text-button-hover-state-layer-opacity:0;--md-text-button-pressed-state-layer-opacity:0;border-radius:16px;background:none}`,
 `${R} .row.active{background:none;--md-text-button-label-text-weight:700;--md-text-button-label-text-color:var(--md-sys-color-on-surface,currentColor)}`,
 `${R} .row .content,${R} .heading .row .content{position:relative;width:80px;flex-direction:column;justify-content:flex-start;gap:4px;padding-block:2px;text-align:center}`,
 `${R} .row .content::before{content:'';position:absolute;top:2px;left:50%;width:56px;height:32px;margin-left:-28px;border-radius:16px;background:var(--md-sys-color-secondary-container);opacity:0;transform:scaleX(.4);transition:transform var(--motion-medium,400ms) var(--motion-spring),opacity var(--motion-control-duration,180ms) var(--motion-emphasized),background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}`,
 `${R} .row:hover:not(.active) .content::before,${R} .row:focus-within:not(.active) .content::before{opacity:1;transform:none;background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}`,
 `${R} .row.active .content::before{opacity:1;transform:none}`,
 `${R} .row:active .content::before{background:color-mix(in srgb,var(--md-sys-color-on-surface) 12%,var(--md-sys-color-secondary-container))}`,
 `${R} .row .glyph,${R} .heading .row .glyph{position:relative;display:block;width:22px;height:22px;margin:5px 0;transform:none}`,
 `${R} .row .glyph.on,${R} .row.active .glyph:not(.on){display:none}`,
 `${R} .row.active .glyph.on{display:block;color:var(--md-sys-color-on-secondary-container,currentColor)}`,
 `${R} .row:hover .glyph,${R} .row.active .glyph{transform:none}`,
 `${R} .label{display:block;max-width:76px;font-size:12px;line-height:15px;overflow-wrap:anywhere;hyphens:auto}`,
 // With Areas the rail lists the nine Areas and nothing else; every page row waits in the expanded drawer.
 `.area{display:none}`,
 `:host([data-areas]) .areas-rail{display:contents}`,
 `${R}:host([data-areas]) .row:not(.area){display:none}`,
 `${R} .row.area{display:flex}`,
 `${R} .areas-end{margin-top:auto;display:contents}`,
 `${R} .areas-gap{flex:1 1 0;min-height:4px}`,
 `.areas-gap{display:none}${R} .areas-gap{display:block}`,
 `${R} .area-mark{position:relative;display:grid;place-items:center;height:22px;margin:5px 0;font-size:20px;line-height:22px}`,
 `${R} .count[hidden]{display:none}${R} .count{position:absolute;top:0;right:12px;left:auto;margin:0;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary);font-size:11px;line-height:16px;font-weight:600;text-align:center}`,
 `${R} .fab{width:56px;min-height:56px;margin:4px auto 8px;border-radius:16px;background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);box-shadow:0 3px 8px var(--m3-shadow,rgba(0,0,0,.3));--md-text-button-container-height:56px;--md-text-button-container-shape:16px;--md-text-button-label-text-color:var(--md-sys-color-on-primary-container);--md-text-button-icon-color:var(--md-sys-color-on-primary-container);--md-text-button-leading-space:0px;--md-text-button-trailing-space:0px;transition:transform var(--motion-control-duration,180ms) var(--motion-spring),border-radius var(--motion-control-duration,180ms) var(--motion-emphasized)}`,
 `${R} .fab:hover{border-radius:20px}${R} .fab:active{transform:scale(.94)}`,
 `${R} .fab .label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}`,
 `@media(prefers-reduced-motion:reduce){.row .content::before,.expand,.fab{transition:none!important;transform:none!important}}`,
 `:host-context(html:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])) .row .content::before,:host-context(html:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])) .expand,:host-context(html:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])) .fab{transition:none!important;transform:none!important}`
].join('');

/**
 * The left navigation tree. Home first, then the drives (each drive with its folders, slotted in from the
 * workspace chrome), then the places every drive shares and the app's own pages. Every page is one click away here,
 * so the title bar keeps tabs only for what the person opened as a tab. The expanded drawer groups all pages by the saved layout.
 * The element name and the data-destination hooks stay stable for automation and tests.
 */
export class NavigationRail extends SurfaceElement {
  configure(options){Object.assign(this,options);this.render();}
  // Updates is a Settings category rather than a page of its own, so its row exists whenever Settings does.
  hasChild(id){return Boolean(this.labels?.has(id)||(id==='updates'&&this.labels?.has('settings')));}
  row(id,label,{depth=0,glyph=id,count=null}={}){const content=element('span',{class:'content'},[glyphIcon(glyph),glyphIcon(glyph,{filled:true,className:'glyph on'}),element('span',{class:'label',text:label})]);if(count!==null)content.append(element('span',{class:'count','aria-hidden':'true'}));const button=element('md-text-button',{class:`row depth-${depth}`,'aria-label':label,title:label,onclick:event=>this.navigate(id,event.currentTarget,event)},[content]);button.dataset.destination=id;this.nodes.set(id,button);return button;}
  render(){
    this.setAttribute('role','navigation');this.setAttribute('aria-label',this.t('Main navigation','主要導覽'));
    this.style(':host{container-type:inline-size;display:flex;flex-direction:column;min-height:0;padding:6px 6px 8px;gap:1px;font-size:13px;color:var(--v2-text,var(--md-sys-color-on-surface))}.group{display:grid;gap:1px}.sep{height:1px;margin:6px 4px;background:var(--v2-line,var(--md-sys-color-outline-variant))}.row{display:flex;width:100%;padding-block:0;min-height:var(--v2-nav-row,30px);--md-text-button-container-height:var(--v2-nav-row,30px);--md-text-button-container-shape:999px;--md-text-button-label-text-size:14px;--md-text-button-label-text-weight:500;--md-text-button-label-text-color:var(--v2-text,currentColor);--md-text-button-hover-label-text-color:var(--v2-text,currentColor);--md-text-button-focus-label-text-color:var(--v2-text,currentColor);--md-text-button-pressed-label-text-color:var(--v2-text,currentColor);--md-text-button-leading-space:8px;--md-text-button-trailing-space:8px;position:relative;border-radius:999px;transition:transform var(--motion-control-duration,180ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}.row:active{transform:scale(.97)}.row .glyph{transition:transform var(--motion-medium,320ms) var(--motion-spring)}.row:hover .glyph,.row.active .glyph{transform:scale(1.14) rotate(-4deg)}.content{display:flex;align-items:center;gap:10px;width:calc(100cqi - 28px);min-width:0;text-align:start;white-space:normal;padding-block:6px}.depth-1 .content{width:calc(100cqi - 54px)}.heading .content{width:calc(100cqi - 56px)}.heading .row.active{background:none}.heading .row.active::before{display:none}.row.active{background:var(--v2-selected,var(--md-sys-color-secondary-container));--md-text-button-label-text-weight:600}.row.active::before{display:none}.row.active{--md-text-button-label-text-color:var(--md-sys-color-on-secondary-container,currentColor)}.fab{display:flex;width:100%;margin:4px 0 6px;padding-block:0;--md-text-button-container-height:56px;--md-text-button-container-shape:16px;--md-text-button-label-text-color:var(--md-sys-color-on-primary-container,currentColor);--md-text-button-hover-label-text-color:var(--md-sys-color-on-primary-container,currentColor);--md-text-button-focus-label-text-color:var(--md-sys-color-on-primary-container,currentColor);--md-text-button-pressed-label-text-color:var(--md-sys-color-on-primary-container,currentColor);min-height:56px;border-radius:16px;background:var(--md-sys-color-primary-container,transparent);box-shadow:none}.fab .content{width:auto;justify-content:center}.fab .glyph{width:24px;height:24px;color:inherit}.row.depth-1{--md-text-button-leading-space:34px}.glyph{width:20px;height:20px;fill:currentColor;stroke:none;flex:none;color:var(--v2-text2,currentColor)}.glyph.on,.row.active .glyph:not(.on){display:none}.row.active .glyph.on{display:block;color:inherit}.depth-1 .glyph{width:16px;height:16px}.label{min-width:0;overflow-wrap:anywhere;line-height:1.3}.group-label{margin:0;padding:8px 16px 2px;font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--v2-text3,var(--md-sys-color-on-surface-variant))}.count{margin-inline-start:auto;font-size:12px;color:var(--v2-text3,var(--md-sys-color-on-surface-variant))}.heading{display:flex;align-items:center;gap:4px;margin-top:4px}.heading .row{flex:1;--md-text-button-label-text-size:11px;--md-text-button-label-text-weight:700;--md-text-button-label-text-color:var(--v2-text3,var(--md-sys-color-on-surface-variant));--md-text-button-container-height:32px;min-height:32px;letter-spacing:.06em;text-transform:uppercase}.heading .row .glyph{display:none}.add{width:32px;height:32px;--md-icon-button-state-layer-width:32px;--md-icon-button-state-layer-height:32px;--md-icon-button-icon-size:18px;--md-icon-button-state-layer-shape:16px;flex:none}.add .glyph{width:18px;height:18px}::slotted([slot=drives]){display:block}@media(prefers-reduced-motion:reduce){.row,.row .glyph{transition:none;transform:none!important}}:host-context(html:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])) :is(.row,.row .glyph){transition:none;transform:none!important}'+RAIL_STYLE+drawerStyle(R));
    this.nodes=new Map();this.offlineBadge=null;
    const destinations=navigationDestinations(this.labels||new Map());const has=id=>destinations.some(row=>row[0]===id);
    this.toggleAttribute('data-areas',Boolean(this.areas));this.areaNodes=new Map();const areaRail=element('div',{class:'areas-rail'});
    if(this.areas){const list=availableAreas(id=>this.labels?.has(id)||has(id),[...(this.labels?.keys()||[])]);const start=list.filter(area=>!area.end),end=list.filter(area=>area.end);const draw=area=>{const label=this.t(area.en,area.yue);const content=element('span',{class:'content'},area.icon?[symbol(area.icon,{className:'glyph'}),symbol(area.icon,{className:'glyph on',filled:true}),element('span',{class:'label',text:label})]:[element('span',{class:'area-mark','aria-hidden':'true',text:label})]);if(area.pages.includes('offline'))content.append(element('span',{class:'count area-count','aria-hidden':'true',hidden:true}));const button=element('md-text-button',{class:'row area','aria-label':label,title:label,onclick:event=>this.navigate(areaTarget(area,this.lastPages),event.currentTarget,event)},[content]);button.dataset.area=area.id;this.areaNodes.set(area.id,button);return button;};areaRail.append(...start.map(draw),element('span',{class:'areas-gap'}),...end.map(draw));}
    const sections=[
      ['home','Home','首頁',['connection','home']],
      ['drives','Drive','磁碟',['drive','offline','history','recycle','details']],
      ['safe','Keep safe','保護',['storage','split-storage','shared','file-hosting','browser-pairing']],
      ...AREAS.map(([en,yue,ids],index)=>[['tools','build','machines','now'][index],en,yue,ids]),
      ['you','You','你',GROUPS.settings],
      ['learn','Learn','學習',GROUPS.help]
    ];
    const names=new Map(sections.map(([id,en,yue])=>[id,this.t(en,yue)]));
    const defaults=sections.map(([id,,,entries])=>({id,name:null,entries}));
    const groups=loadSidebar(defaults);
    const groupName=group=>group.name??names.get(group.id);
    const visible=new Set(['home',...(this.labels?.keys()||[]),...destinations.map(([id])=>id)]);
    for(const group of ['settings','help'])if(has(group)){
      for(const child of GROUPS[group].slice(1))if(this.hasChild(child))visible.add(child);
    }
    const available=id=>visible.has(id);
    const entryName=id=>{
      if(id==='home')return this.t('Home','首頁');
      if(TREE_LABELS[id])return this.t(...TREE_LABELS[id]);
      if(id==='faq')return this.t(...CHILD_LABELS.faq);
      const fallback=destinations.find(([key])=>key===id)?.slice(1,3)||CHILD_LABELS[id]||[id,id];
      return localized(this.labels?.get(id)||text(...fallback),this.language);
    };
    const edit=element('md-text-button',{class:'edit-sidebar',onclick:()=>editSidebar({
      rail:this,groups,defaults,groupName,entryName,iconFor,available
    })},[element('span',{slot:'icon'},[glyphIcon('edit')]),element('span',{text:this.t('Edit sidebar','編輯側欄')})]);
    edit.dataset.action='edit-sidebar';
    const drawer=[];
    for(const group of groups){
      const name=groupName(group);
      const section=element('div',{class:'group',role:'group','aria-label':name});
      section.dataset.category=group.id;
      const entries=group.entries.filter(available);
      if(!entries.length&&group.entries.length)continue;
      section.append(element('p',{class:'group-label',text:name}));
      for(const id of entries){
        const depth=['home','connection','drive','offline','history','recycle','storage','split-storage','shared','tools','settings','help'].includes(id)?0:1;
        const row=this.row(id,entryName(id),{depth,glyph:iconFor(id),count:id==='offline'?0:null});
        if(id!=='drive'){section.append(row);continue;}
        const add=element('md-icon-button',{class:'add','aria-label':this.t('Add a drive','新增磁碟'),title:this.t('Add a drive','新增磁碟'),onclick:()=>this.onAddDrive?.()},[glyphIcon('add')]);
        add.dataset.action='add-drive';
        section.append(element('div',{class:'heading'},[row,add]),element('slot',{name:'drives'}));
      }
      drawer.push(section);
    }
    this.offlineBadge=this.nodes.get('offline')?.querySelector('.count')||null;
    const fab=element("md-text-button",{class:"fab","aria-label":this.t("Add a drive","新增磁碟"),title:this.t("Add a drive","新增磁碟"),onclick:event=>{if(this.onNewDrive)this.onNewDrive(event.currentTarget,event);else this.onAddDrive?.();}},[element("span",{class:"content"},[glyphIcon("add"),element("span",{class:"label",text:this.t("New drive","新增磁碟")})])]);fab.dataset.action="fab-add-drive";this.expandButton=element('md-icon-button',{class:'expand',onclick:()=>this.onToggleExpanded?.()},[symbol(this.areas?'navigation':'panelLeft',{className:'glyph'})]);this.expandButton.dataset.action='toggle-navigation-rail';this.setExpanded(Boolean(this.expanded));const parts=[this.expandButton,fab,...(this.areas?[areaRail]:[]),edit,...drawer];
    this.shadowRoot.append(...parts);
    this.setActive(this.active||'drive');this.setOfflineCount(this.offlineCount||0);
  }
  /** Marks the expand button with the rail's state; the frame keeps the state itself on the document root. */
  setExpanded(value){this.expanded=Boolean(value);const button=this.expandButton;if(!button)return;const label=this.expanded?this.t('Collapse navigation to a rail','收埋導覽做窄欄'):this.t('Expand navigation to show every drive and page','展開導覽，顯示所有磁碟同頁面');button.setAttribute('aria-expanded',String(this.expanded));button.setAttribute('aria-label',label);button.setAttribute('title',label);}
  setOfflineCount(value){this.offlineCount=Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;if(!this.offlineBadge)return;this.offlineBadge.textContent=String(this.offlineCount);this.offlineBadge.hidden=this.offlineCount===0;const button=this.nodes.get('offline');button.setAttribute('aria-label',this.t('Available offline','可離線使用')+': '+this.offlineCount);}
  navigate(id,anchor,event){if(id==='quit'&&typeof this.onQuit==='function'){this.onQuit();return;}
    // Updates under Settings opens the Settings Updates category, the same place its category row selects.
    if(id==='updates'&&this.labels?.has('settings')){this.onActivate('settings');queueMicrotask(()=>this.ownerDocument?.querySelector?.('.settings-category[data-category="updates"]')?.click());this.setActive('updates');return;}
    this.onActivate(id);void anchor;void event;}
  /** Opens the old grouped menu for Settings or Help, with Quit, for a keyboard or context-menu request on that row. */
  openGroupMenu(id,anchor,event){if(!GROUPS[id])return;const ids=GROUPS[id].filter(key=>this.hasChild(key));openContextMenu({anchor,event,target:this,language:this.language,items:[...ids.map(key=>({id:key,label:this.labels.get(key)||text(...CHILD_LABELS[key]),run:()=>this.onActivate(key)})),...(typeof this.onQuit==='function'?[{id:'quit',label:text('Quit Material File Encryptor','結束 Material File Encryptor'),description:text('Close the application completely instead of hiding it in the tray.','完全結束程式，而唔係收埋入系統匣。'),shortcut:'Ctrl+Q',run:()=>this.onQuit()}]:[])]});}
  setActive(id){this.active=id;if(this.areas){const area=areaOf(id);(this.lastPages??=new Map()).set(area,id);for(const [name,button]of this.areaNodes||[]){const on=name===area;button.classList.toggle('active',on);if(on)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');}}const key=this.nodes?.has(id)?id:(TOOL_MEMBERS.has(id)?'tools':Object.keys(GROUPS).find(group=>GROUPS[group].includes(id))||id);for(const [node,button]of this.nodes||[]){const on=node===key;button.classList.toggle('active',on);if(on)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}}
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
    const interactiveTitleControls = ':host-context(mfe-titlebar) :is(.search,md-icon-button){-webkit-app-region:no-drag;app-region:no-drag}';
    this.style(interactiveTitleControls+'.newtab{display:none}:host-context([data-max839]) .newtab{display:inline-flex}.glyph{width:20px;height:20px;fill:currentColor;stroke:none;flex:none}:host{display:flex;align-items:center;gap:8px;min-width:0}:host-context(html[data-max839]){gap:4px}.title{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.search{display:flex;align-items:center;gap:6px;flex:var(--top-search-flex,0 1 auto);max-width:var(--top-search-max,none);margin-inline:var(--top-search-margin,0);box-sizing:border-box;width:var(--top-search-width,clamp(180px,26vw,372px));height:var(--top-search-height,40px);padding:0 6px 0 14px;border:0;border-radius:20px;background:var(--md-sys-color-surface-container-high,var(--v2-surface));color:var(--md-sys-color-on-surface-variant,var(--v2-text2));box-sizing:border-box;transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized),box-shadow var(--motion-control-duration,180ms) var(--motion-emphasized),border-radius var(--motion-control-duration,180ms) var(--motion-emphasized)}.search:hover{background:var(--md-sys-color-surface-container-highest,var(--v2-surface))}.search:focus-within{border-radius:16px;background:var(--md-sys-color-surface-container-highest,var(--v2-surface));box-shadow:inset 0 0 0 2px var(--md-sys-color-primary,var(--v2-accent))}.search .field{flex:1;min-width:0;--md-outlined-text-field-top-space:3px;--md-outlined-text-field-bottom-space:3px;--md-outlined-text-field-input-text-size:14px;--md-outlined-text-field-input-text-line-height:20px;--md-outlined-text-field-outline-width:0px;--md-outlined-text-field-focus-outline-width:0px;--md-outlined-text-field-hover-outline-width:0px;--md-outlined-text-field-leading-space:2px;--md-outlined-text-field-trailing-space:2px}.hint{flex:none;font-family:inherit;padding:3px 8px;border:1px solid var(--md-sys-color-outline-variant,currentColor);border-radius:8px;font-size:11px;line-height:13px;font-weight:500;color:var(--md-sys-color-on-surface-variant,var(--v2-text3));white-space:nowrap}.regex{flex:none;width:32px;height:32px;--md-icon-button-state-layer-width:32px;--md-icon-button-state-layer-height:32px;--md-icon-button-state-layer-shape:16px;--md-icon-button-icon-size:18px;color:var(--md-sys-color-on-surface-variant,currentColor)}.regex .glyph{width:18px;height:18px}.regex{border-radius:16px;transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}.regex[aria-pressed=true]{background:var(--md-sys-color-secondary-container,var(--v2-accent));color:var(--md-sys-color-on-secondary-container,currentColor)}.icon{width:40px;height:40px;--md-icon-button-state-layer-width:40px;--md-icon-button-state-layer-height:40px;--md-icon-button-state-layer-shape:20px;--md-icon-button-icon-size:20px;color:var(--md-sys-color-on-surface-variant,var(--v2-text2))}.icon .glyph{width:20px;height:20px}.drawer{display:none}::slotted(*){flex:none}@media(prefers-reduced-motion:reduce){.search,.regex{transition:none}}:host-context(html:is([data-motion=off],[data-motion=reduced],[data-low-stimulation=true])) :is(.search,.regex){transition:none}@media(max-width:1100px){.hint{display:none}}@media(max-width:560px){.icon{width:32px;height:40px}}:host-context(html[data-max839]) .drawer{display:grid}:host-context(html[data-max839]) .search{width:32px;padding:0;border:0;background:none;justify-content:center}:host-context(html[data-max839]) :is(.search .field,.search .hint,.search .regex){display:none}:host([data-no-navigation]) .drawer{display:none!important}');
    this.titleNode=element('span',{class:'title',text:this.t('Workspace','工作區')});
    const drawer=element('md-icon-button',{class:'icon drawer','aria-label':this.t('Open navigation','開啟導覽'),title:this.t('Open navigation','開啟導覽'),onclick:this.onDrawer},[glyphIcon('menu')]);
    drawer.setAttribute('aria-expanded',String(Boolean(this.drawerOpen)));this.drawer=drawer;
    this.input=element('md-outlined-text-field',{class:'field',type:'text',placeholder:this.t('Search pages and commands','搜尋頁面同指令'),'aria-label':this.t('Search pages, commands and settings. Files are searched inside an open drive.','搜尋頁面、指令同設定。檔案要喺開咗嘅磁碟入面搜尋。')});this.input.setAttribute('data-no-clear','');this.input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();this.submit();}});
    this.regex=element('md-icon-button',{class:'regex','aria-pressed':'false','aria-label':this.t('Use a regular expression','使用正則表達式'),title:this.t('Use a regular expression','使用正則表達式'),onclick:()=>{const on=this.regex.getAttribute('aria-pressed')!=='true';this.regex.setAttribute('aria-pressed',String(on));}});
    const search=element('div',{class:'search',title:this.t('Search · Ctrl+Shift+F','搜尋 · Ctrl+Shift+F'),onclick:event=>{if(event.target===search&&getComputedStyle(this.input).display==='none')this.submit();}},[glyphIcon('search'),this.input,this.regex,element('kbd',{class:'hint',text:'Ctrl+Shift+F'})]);
    // The pattern toggle sits after the field, before the shortcut, as the app window design places it.
    this.regex.append(glyphIcon('regex'));
    const newTab=element('md-icon-button',{class:'icon newtab','aria-label':this.t('New tab','新分頁'),title:this.t('New tab','新分頁'),'aria-haspopup':'dialog',onclick:()=>this.onNewTab?.()},[glyphIcon('newtab')]);
    const bell=element('md-icon-button',{class:'icon','aria-label':this.t('Notifications','通知'),title:this.t('Notifications','通知'),onclick:this.onNotifications},[glyphIcon('notifications')]);
    this.shadowRoot.append(drawer,this.titleNode,search,element('slot'),newTab,bell);
  }
  submit(){this.onSearch?.({query:this.input?.value||'',regex:this.regex?.getAttribute('aria-pressed')==='true'});}
}
register('mfe-top-bar',TopBar);
export function mountNavigationFrame({host,shell,build,toolbar,notifications,labels,language,onActivate,onCommands,onNewTab,onSearch,onNotifications,onQuit,onAddDrive,onNewDrive,navigationHost,areas=false,onExpanded}){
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
 const close=element('md-icon-button',{class:'navigation-drawer-close',type:'button'},[glyphIcon('close',{className:'icon'})]);close.addEventListener('click',dismiss);
 // Above 839 px the navigation is an 88 px rail unless the person expanded it into the full drawer; the choice is kept.
 const store=(()=>{try{return doc.defaultView?.localStorage||null;}catch{return null;}})();
 // The rail of Areas is the desktop default; a surface without Areas starts with the full drawer. Either choice is kept.
 let expanded=!areas;try{const saved=store?.getItem('mfe.navigation.expanded');if(saved==='true'||saved==='false')expanded=saved==='true';}catch{/* the default stays */}
 function applyExpanded(){if(root?.dataset){if(expanded)root.dataset.navExpanded='true';else delete root.dataset.navExpanded;}rail.setExpanded?.(expanded);onExpanded?.(expanded);}
 function toggleExpanded(){expanded=!expanded;try{store?.setItem('mfe.navigation.expanded',String(expanded));}catch{/* the choice still applies to this session */}applyExpanded();}
 const configure=()=>{
   close.setAttribute('aria-label',localized(text('Close navigation','關閉導覽'),language));
   sidebar?.setAttribute('aria-label',localized(text('Main navigation','主要導覽'),language));
   rail.configure({labels,language,areas,onActivate:activate,onQuit,onAddDrive,onNewDrive,expanded,onToggleExpanded:toggleExpanded});applyExpanded();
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
 return{rail,top,setOfflineCount(value){rail.setOfflineCount(value);},refreshNavigation(){rail.configure({labels,language,areas,onActivate:activate,onQuit,onAddDrive,onNewDrive,expanded,onToggleExpanded:toggleExpanded});rail.setActive(active);},setLogo(value){const valid=typeof value==='string'&&value.startsWith('data:image/png;base64,')&&value.length<8388608;const brand=doc.querySelector('.window-brand');if(!brand)return;let image=brand.querySelector('img[data-custom-logo]');const original=brand.querySelector('[data-icon]');if(!valid){image?.remove();if(original)original.hidden=false;return;}if(!image){image=doc.createElement('img');image.dataset.customLogo='true';image.alt='';image.width=20;image.height=20;brand.prepend(image);}image.src=value;if(original)original.hidden=true;},setActive(id){active=id;rail.setActive(id);intro.show(id,labels.get(id),language);if(top.titleNode)top.titleNode.textContent=localized(labels.get(id)||text('Workspace','工作區'),language);closeContextMenu('navigation',{restoreFocus:false});},setLanguage(value){language=value;configure();this.setActive(active);},destroy(){doc.removeEventListener('keydown',escape);viewportObserver?.disconnect();closeDrawer();intro.destroy();backdrop.remove();close.remove();top.remove();rail.remove();}};
}
