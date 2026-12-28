import '../../../shared/surface/compositions.js';
import {getContextOverlay,openContextMenu,closeContextMenu,registerContextActions} from '../../../shared/surface/overlay.js';
import {mountNavigationFrame} from './navigation.js';
import {registerOwnedCommands} from '../../../shared/surface/control-guidance.js';
import '../../../shared/surface/material.js';
import {installShadowReducedMotion} from '../../../shared/surface/reduced-motion.js';
import {installExpressiveSelection} from '../../../shared/surface/selection-expressive.js';
import {createSurfaceModel} from '../../../shared/surface/model.js';
import {element,localized,text} from '../../../shared/surface/registry.js';
import '../../../shared/surface/workspace-shell.js';
import '../../../shared/surface/provenance.js';
import {homeEntries,flagshipEntries,toolsSummary,isNewTabShortcut,HOME_ID,HOME_LABEL} from '../../../shared/surface/home.js';
import '../../../shared/surface/command-palette.js';
import '../../../shared/surface/notification-center.js';
import {createNotificationAudio} from '../../../shared/surface/notification-audio.js';
import {mountPanelLayout} from '../../../shared/surface/panel-layout.js';
import {captureSurfaceState,restoreSurfaceState} from '../../../shared/surface/transient-state.js';
import {offerRegisteredViews} from '../../../shared/surface/view-registration.js';

if(typeof document!=='undefined'){installShadowReducedMotion(document);installExpressiveSelection(document);}

/** Mounts reusable chrome without mutating host content or acquiring host capabilities. */
export function mountSurfaceFoundation({host,before=null,storage,language='en',provenance,tabs=[],onActivate=()=>{},commands=[],onExport,renderText=value=>value,onNotificationAction,onNotification,onQuit,onAddDrive,onNewDrive,navigationHost,sounds,homeStatus,homeActivity,homeDashboard,dockWorkspace,areas=false}={}) {
  if(!(host instanceof HTMLElement))throw new TypeError('A host element is required');
  tabs=[...tabs];
  const model=createSurfaceModel({storage,storageKey:'mfe.surface.tabs.v1',tabs:tabs.slice(0,1).map(tab=>({...tab,label:localized(tab.label,'en')}))});
  const labels=new Map(tabs.map(tab=>[tab.id,typeof tab.label==='object'?tab.label:{en:tab.label,yue:tab.labelYue??tab.label}]));
  const shell=element('mfe-workspace-shell');const build=element('mfe-build-provenance');
  const context=getContextOverlay(host.ownerDocument).menu;const palette=element('mfe-command-palette');palette.storage=storage;
  const notifications=element('mfe-notification-center',{hidden:true});
  const toolbar=element('mfe-surface-actions');
  const panels=new Map();
  const registerPanel=(id,root)=>{if(panels.has(id))return panels.get(id);const panel=mountPanelLayout(root,{id,storage,language:activeLanguage,registerContextActions});panels.set(id,panel);return panel;};
  const views=new Map();let activeLanguage=language;let hostCommands=commands;
  // Home lists every destination as a card; it is a view of the shell like any other and opens only when asked.
  const homeRoot=element('section',{id:'view-home',class:'home-view',hidden:true});const homeGrid=element('mfe-home-grid');homeRoot.append(homeGrid);
  // The desktop shows Home as a status dashboard; the card grid stays for surfaces that do not provide one.
  const dashboard=typeof homeDashboard?.mount==='function'?homeDashboard.mount(homeRoot):null;if(dashboard)homeGrid.hidden=true;
  views.set(HOME_ID,{id:HOME_ID,root:homeRoot,label:HOME_LABEL,layout:false});labels.set(HOME_ID,HOME_LABEL);model.registerCanonicalTab(HOME_ID,'Home');
  let recentRows=null,recentRequest=0;
  const renderHome=()=>{homeRoot.setAttribute('aria-label',localized(HOME_LABEL,activeLanguage));let status={};try{status=homeStatus?.()||{};}catch{status={};}if(dashboard){try{dashboard.render({language:activeLanguage,state:homeDashboard.state?.()||null,status,recent:recentRows});}catch(error){console.error(error);}}homeGrid.configure({layout:'flagship',entries:flagshipEntries(labels,model.getState(),status),tools:toolsSummary(labels),recent:recentRows,language:activeLanguage,onOpen:entry=>{model.openTab({id:entry.id,label:localized(labels.get(entry.id),'en')});shell.activate(entry.id);}});};
  // Recent activity comes from real history and notification data, read each time Home is shown. A failed read is an empty list.
  const refreshRecent=()=>{if(typeof homeActivity!=='function')return;const request=++recentRequest;Promise.resolve().then(()=>homeActivity()).then(rows=>Array.isArray(rows)?rows:[],()=>[]).then(rows=>{if(request!==recentRequest)return;recentRows=rows;homeGrid.setRecent(rows);if(dashboard&&!homeRoot.hidden)renderHome();});};
  // Every destination opens by default the first time it is offered. A tab the person closed stays closed, and a
  // destination added by a later update opens once. Offered ids are remembered so this never repeats.
  const offerViews=list=>offerRegisteredViews(model,list,view=>localized(labels.get(view.id)||view.label,'en'));
  offerViews(tabs);
  let frame,dock=null;
  const audio=createNotificationAudio({calm:()=>document.documentElement.dataset.lowStimulation==='true'});
  let messageTimer;
  const live=element('mfe-live-notification',{role:'status','aria-live':'polite'});
  if(!customElements.get('mfe-surface-actions'))customElements.define('mfe-surface-actions',class extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'});}});
  if(!customElements.get('mfe-live-notification'))customElements.define('mfe-live-notification',class extends HTMLElement{});
  // Upgrade newly defined elements before accessing their component internals.
  customElements.upgrade(toolbar);
  const showView=id=>{closeContextMenu('navigation',{restoreFocus:false});frame?.setActive(id);if(id===HOME_ID){renderHome();refreshRecent();}dock?.sync();if(!dock?.place())for(const [key,view]of views){view.root.hidden=key!==id;}dashboard?.setActive?.(id===HOME_ID||Boolean(dock?.shows?.(HOME_ID)));onActivate(id);if(!dock?.passive)if(id===HOME_ID)homeGrid.focusFirst?.();};
  // Guidance lifetimes change commands without replacing the surrounding UI.
  const refreshCommands=()=>palette.setCommands([{id:'view:home',label:HOME_LABEL,run:()=>shell.openHome()},{id:'tab:new',label:text('New tab','新分頁'),shortcut:'Control+t',run:()=>shell.openNewTab()},...tabs.map(tab=>({id:`view:${tab.id}`,label:labels.get(tab.id),run:()=>{model.openTab({id:tab.id,label:localized(labels.get(tab.id),'en')});shell.activate(tab.id);}})),...(dock?.commands()||[]),...hostCommands]);
  const getCommands=()=>hostCommands;
  const reportCommandError=error=>api.notify({title:localized(text('Command failed','指令未能完成'),activeLanguage),message:error.message,level:'error'});
  const configure=()=>{
    shell.configure({model,language:activeLanguage,labels,onActivate:showView,onContext:openContextMenu,getCommands,onCommandError:reportCommandError,onQuit});
    build.language=activeLanguage;build.value=provenance;
    palette.language=activeLanguage;palette.render();renderHome();refreshCommands();
    notifications.configure({model,language:activeLanguage,onExport,renderText,onAction:onNotificationAction,onAudio:enabled=>audio.enable(enabled)});
    const sheet=new CSSStyleSheet();sheet.replaceSync(':host{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}');toolbar.shadowRoot.adoptedStyleSheets=[sheet];
    toolbar.shadowRoot.replaceChildren(element('md-outlined-button',{text:localized(text('Commands · Ctrl+Shift+F','指令 · Ctrl+Shift+F'),activeLanguage),onclick:()=>palette.open()}),element('md-outlined-button',{text:localized(text('Notifications','通知'),activeLanguage),onclick:()=>{notifications.hidden=!notifications.hidden;}}));
  };
  host.insertBefore(shell,before);host.insertBefore(homeRoot,shell.nextSibling);host.append(live);document.body.append(palette);configure();frame=mountNavigationFrame({areas,navigationHost,host,shell,build,toolbar,notifications,labels,language:activeLanguage,onActivate:id=>shell.activate(id),onCommands:()=>palette.open(),onNewTab:()=>shell.openNewTab(shell.newButton),onSearch:search=>openSearch(search),onAddDrive:()=>onAddDrive?.(),onNewDrive:onNewDrive?(anchor,event)=>onNewDrive(anchor,event):undefined,onNotifications:()=>{notifications.hidden=!notifications.hidden;},onQuit});frame.setActive(model.getState().activeTabId);
  // The docked workspace goes underneath the same tabs and pages. When it cannot be created the plain workspace stays.
  if(typeof dockWorkspace==='function'){
    try{
      dock=dockWorkspace({host,model,shell,storage,getLanguage:()=>activeLanguage,labelFor:(id,language=activeLanguage)=>localized(labels.get(id)||model.getState().tabs.find(tab=>tab.id===id)?.label||id,language),viewFor:id=>views.get(id)?.root||host.querySelector(`:scope > #view-${CSS.escape(id==='offline'?'drive':id)}`),activate:id=>shell.activate(id),openMenu:openContextMenu});
      shell.dock=dock;shell.render();refreshCommands();
    }catch(error){dock=null;shell.dock=null;console.error('The docked workspace could not be created. The plain workspace stays open.',error);shell.render();}
  }
  // A page shown beside the active one may need its content without becoming active.
  const revealed=event=>{if(event.detail?.id===HOME_ID){dashboard?.setActive?.(true);renderHome();refreshRecent();}};document.addEventListener('mfe:dock-reveal',revealed);
  // The title bar search hands its text and its regular-expression choice to the command palette, which searches
  // drives, pages and commands with the full regex builder beside it.
  const openSearch=({query='',regex=false}={})=>Promise.resolve(palette.open()).then(()=>{const search=palette.search;if(!search)return;search.regex=regex===true;search.query=String(query).slice(0,512);if(search.input)search.input.value=search.query;search.emitChange?.();});
  const keydown=event=>{
    if(!(event.ctrlKey||event.metaKey))return;
    if(event.shiftKey&&event.key.toLowerCase()==='f'){event.preventDefault();palette.open();}
    else if(isNewTabShortcut(event)){event.preventDefault();shell.openNewTab(shell.newButton);}
    else if(event.shiftKey&&event.key.toLowerCase()==='t'){event.preventDefault();shell.restoreTab();}
    else if(!event.shiftKey&&event.key.toLowerCase()==='w'){event.preventDefault();if(dock)dock.closePanel(model.getState().activeTabId);else if(model.closeTab(model.getState().activeTabId)){showView(model.getState().activeTabId);shell.render();}}
    else {const match=hostCommands.find(c=>c.shortcut?.toLowerCase()===[event.ctrlKey?'control':'meta',event.shiftKey?'shift':null,event.key.toLowerCase()].filter(Boolean).join('+'));if(match&&!match.disabled){event.preventDefault();Promise.resolve(match.run()).catch(error=>api.notify({title:'Command failed',message:error.message,level:'error'}));}}
  };
  document.addEventListener('keydown',keydown);
  const api={get dock(){return dock;},get rail(){return frame?.rail;},model,shell,home:homeGrid,palette,notifications,context,openContextMenu,closeContextMenu,
    notify(input){const id=model.addNotification(input);if(model.getState().notificationAudio){if(sounds)sounds.play({error:'error',warning:'warning',success:'success'}[input.level]||'toggle');else audio.play();}notifications.renderEntries();live.textContent=`${renderText(input.title)}: ${renderText(input.message||'')}`;clearTimeout(messageTimer);messageTimer=setTimeout(()=>{live.textContent='';},8000);const record=model.getState().notifications.find(row=>row.id===id);onNotification?.(record,{narrate:input.narration!==false});return id;},
    /** Plays an installation cue through the sound service, or the notification beep when that service is absent. Returns false when sound is off. */
    playCue(kind){const name={success:'installSuccess',failure:'installError'}[kind]||kind;if(sounds){try{return sounds.play(name);}catch{return false;}}return model.getState().notificationAudio?audio.play():false;},
    updateNotification(id,patch){const changed=model.updateNotification(id,patch);if(changed){notifications.renderEntries();onNotification?.(model.getState().notifications.find(row=>row.id===id),{narrate:patch.narration!==false});}return changed;},
    setLanguage(value){const next=['en','yue','bilingual'].includes(value)?value:'en';if(next===activeLanguage)return;const roots=[shell,palette,notifications];const states=roots.map(captureSurfaceState);activeLanguage=next;configure();frame?.setLanguage(next);roots.forEach((root,index)=>restoreSurfaceState(root,states[index]));shell.renderTabs();dock?.setLanguage();palette.renderResults();notifications.renderEntries();for(const panel of panels.values())panel.setLanguage(next);},
    registerPanel,
    setLogo(value){frame?.setLogo(value);},
    setOfflineCount(value){frame?.setOfflineCount(value);},
    setProvenance(value){provenance=value;build.value=value;},
    registerCommands(value){return registerOwnedCommands({get:()=>hostCommands,set:value=>{hostCommands=value;},refresh:refreshCommands},value);},
    refreshHome(){if(!homeRoot.hidden)renderHome();},
    registerViews(value){const active=model.getState().activeTabId;for(const view of value){if(!view.id||!(view.root instanceof HTMLElement))throw new TypeError('A view id and root are required');views.set(view.id,view);if(view.layout!==false)registerPanel(view.id,view.root);if(!tabs.some(t=>t.id===view.id))tabs.push(view);labels.set(view.id,view.label);model.registerCanonicalTab(view.id,localized(view.label,'en'));}offerViews(value);model.activateTab(active);configure();frame?.refreshNavigation();showView(model.getState().activeTabId);},
    destroy(){document.removeEventListener('mfe:dock-reveal',revealed);shell.dock=null;dock?.destroy();dock=null;frame?.destroy();getContextOverlay(host.ownerDocument).destroy();audio.destroy();for(const panel of panels.values())panel.destroy();panels.clear();clearTimeout(messageTimer);document.removeEventListener('keydown',keydown);for(const node of[homeRoot,shell,build,toolbar,notifications,live,palette,context])node.remove();}
  };
  context.addEventListener('context-action-error',event=>api.notify({title:localized(text('Action unavailable','操作無法使用'),activeLanguage),message:event.detail.error.message,level:'warning'}));
  palette.addEventListener('command-error',event=>api.notify({title:localized(text('Command failed','指令未能完成'),activeLanguage),message:event.detail.error.message,level:'error'}));
  return api;
}
