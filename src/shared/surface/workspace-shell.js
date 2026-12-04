import { SurfaceElement, element, register, localized, text } from './registry.js';
import { controlIcon } from './controls.js';
import { symbol } from '../../renderer/material-symbols.js';
import './context-menu.js';
import './group-manager.js';
import './workspace-layouts-dialog.js';
import './new-tab-catalog.js';
import {homeGlyph,HOME_ID} from './home.js';
import {buildCatalog,destinationsToOpen} from './new-tab-catalog-model.js';
export class WorkspaceShell extends SurfaceElement {
  connectedCallback(){this.render();}
  configure({model,language,labels,onActivate,onContext,onQuit,getCommands,onCommandError}){Object.assign(this,{model,language,labels,onActivate,onContext,onQuit,getCommands,onCommandError});this.render();}
  render(){
    const offset=this.tabsHost?.scrollLeft||0;
    this.style(`.tab-name{display:inline-flex;align-items:center;gap:4px}.tab-mark{flex:none;width:16px;height:16px;fill:currentColor;color:var(--md-sys-color-primary)}mfe-new-tab-catalog,mfe-group-manager{visibility:visible}.bar{display:flex;align-items:center;gap:2px;min-width:0}.tabs{flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}.tabs::-webkit-scrollbar{display:none}md-tabs{min-width:max-content}md-primary-tab{max-width:240px} .tab-name{display:block;max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}md-text-button{flex:none;min-width:40px}md-icon-button{flex:none}md-icon-button[hidden]{display:none}.tabs[data-empty]{min-height:48px}:host([data-docked]) .bar{display:none}`);
    if(!this.model)return;
    this.selected??=new Set();
    this.tabsHost=element('div',{class:'tabs'});
    this.manager=element('mfe-group-manager');this.manager.model=this.model;this.manager.language=this.language;this.manager.changed=()=>this.renderTabs();
    this.previous=element('md-icon-button',{'aria-label':this.t('Scroll workspace tabs left','向左捲動工作區分頁'),title:this.t('Scroll workspace tabs left','向左捲動工作區分頁'),onclick:()=>this.scrollTabs(-1)});
    this.next=element('md-icon-button',{'aria-label':this.t('Scroll workspace tabs right','向右捲動工作區分頁'),title:this.t('Scroll workspace tabs right','向右捲動工作區分頁'),onclick:()=>this.scrollTabs(1)});this.previous.append(controlIcon('chevron-left',document));this.next.append(controlIcon('chevron-right',document));
    this.homeButton=element('md-icon-button',{class:'home-button',hidden:true,'aria-label':this.t('Home','首頁'),title:this.t('Home: every section in one place','首頁：所有區段集中一頁'),onclick:()=>this.openHome()});this.homeButton.append(homeGlyph(HOME_ID));
    this.newButton=element('md-icon-button',{class:'new-tab','aria-label':this.t('New tab','新分頁'),title:this.t('New tab (Ctrl+T)','新分頁 (Ctrl+T)'),'aria-haspopup':'dialog','aria-keyshortcuts':'Control+T',onclick:event=>this.openNewTab(event.currentTarget,event)});this.newButton.append(homeGlyph('add'));
    this.tabsHost.addEventListener('scroll',()=>this.updateOverflow());
    this.layouts=element('mfe-workspace-layouts');
    this.catalog=element('mfe-new-tab-catalog');this.catalog.language=this.language;
    this.shadowRoot.append(element('div',{class:'bar'},[this.homeButton,this.previous,this.tabsHost,this.next,this.newButton]),this.manager,this.catalog,this.layouts);
    this.renderTabs();this.tabsHost.scrollLeft=offset;this.toggleAttribute('data-docked',Boolean(this.dock));
    this.resizeObserver?.disconnect();if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(()=>this.updateOverflow());this.resizeObserver.observe(this.tabsHost);}
  }
  disconnectedCallback(){this.resizeObserver?.disconnect();}
  label(tab){return localized(this.labels?.get(tab.id)||tab.label,this.language);}
  activate(id){
    const state=this.model.getState();
    if(!state.tabs.some(tab=>tab.id===id)){
      const saved=state.closedTabs.find(tab=>tab.id===id),label=this.labels?.get(id)||saved?.label;
      if(!label||!this.model.openTab({...saved,id,label:localized(label,'en')}))return false;
    }
    if(!this.model.activateTab(id))return false;
    this.onActivate?.(id);this.render();return true;
  }
  viewRows(state,all=false){
    const open=new Map(state.tabs.map(tab=>[tab.id,tab]));
    const rows=all?[...new Set([...open.keys(),...state.closedTabs.map(tab=>tab.id),...(this.labels?.keys()||[])])].map(id=>open.get(id)||state.closedTabs.find(tab=>tab.id===id)||{id,label:this.labels.get(id),group:'',pinned:false}):state.tabs;
    return rows.map(tab=>({...tab,closed:!open.has(tab.id),text:this.label(tab)}));
  }
  /** Opens the page closed last again, as a tab. */
  restoreTab(){const id=this.model.restoreTab();if(!id)return false;if(this.dock)this.model.addToStrip([id]);return this.activate(id);}
  activateView(tab){this.pendingFocusId=tab.id;return this.activate(tab.id);}
  scrollTabs(direction){this.tabsHost.scrollBy({left:direction*Math.max(120,this.tabsHost.clientWidth*.75),behavior:'auto'});this.updateOverflow();}
  updateOverflow(){if(!this.tabsHost)return;const max=this.tabsHost.scrollWidth-this.tabsHost.clientWidth,overflowing=max>1;if(this.previous){this.previous.disabled=this.tabsHost.scrollLeft<=1;this.previous.hidden=!overflowing;}if(this.next){this.next.disabled=this.tabsHost.scrollLeft>=max-1;this.next.hidden=!overflowing;}}
  /** Opens or focuses the Home tab, which lists every destination as a card. */
  openHome(){if(this.labels&&!this.labels.has(HOME_ID))this.labels.set(HOME_ID,HOME_LABEL);return this.activateView({id:HOME_ID});}
  /** Every destination, tool, settings page and menu option, for the New tab catalog. */
  catalogEntries(){return buildCatalog({labels:this.labels,state:this.model.getState(),commands:this.getCommands?.()||[],management:this.managementItems(this.model.getState())});}
  /** Opens the searchable New tab catalog dialog. The New tab button, Ctrl+T and the command palette all come here. */
  openNewTab(){
    const entries=this.catalogEntries();
    this.catalog?.open({entries,language:this.language,onChoose:entry=>this.chooseCatalogEntry(entry),onOpenAll:()=>{this.openEveryTab();this.catalog.configure({entries:this.catalogEntries()});}});
    return entries;
  }
  chooseCatalogEntry(entry){
    // A page chosen in the New tab catalog opens as a tab in the title bar; the tree keeps every page one click away.
    if(entry.destination===HOME_ID){const done=this.openHome();this.model.addToStrip?.([HOME_ID]);this.renderTabs();return done;}
    if(entry.destination){const done=this.activateView({id:entry.destination});this.model.addToStrip?.([entry.destination]);this.renderTabs();return done;}
    try{Promise.resolve(entry.run?.()).catch(error=>this.onCommandError?.(error));}catch(error){this.onCommandError?.(error);}
  }
  /** Opens every destination that is not open yet and keeps the current tab selected. */
  openEveryTab(){
    const active=this.model.getState().activeTabId;let opened=0;
    for(const id of destinationsToOpen(this.catalogEntries())){
      if(this.model.getState().tabs.some(tab=>tab.id===id))continue;
      const label=this.labels?.get(id);if(label&&this.model.openTab({id,label:localized(label,'en')}))opened++;
    }
    this.model.addToStrip?.(destinationsToOpen(this.catalogEntries()));
    this.model.activateTab(active);this.renderTabs();
    return opened;
  }
  managementItems(state){return [
      {label:text('Restore closed tab','還原已關閉分頁'),disabled:!state.closedTabs.length,run:()=>this.restoreTab()},
      {label:text('Manage groups','管理群組'),run:()=>this.manager.open()},
      ...(typeof this.model.getWorkspaceLayouts==='function'?[{label:text('Saved workspace layouts','已儲存工作區版面'),description:text('Save or restore the order and visibility of open tabs.','儲存或還原已開啟分頁嘅次序同顯示狀態。'),run:()=>this.dock?this.dock.run('layouts'):this.openLayouts()}]:[]),
      {label:text('Close selected tabs','關閉所選分頁'),disabled:!this.selected.size,run:()=>{this.model.closeTabs([...this.selected]);this.selected.clear();this.onActivate?.(this.model.getState().activeTabId);this.render();}},
      ...state.groups.map(group=>({label:text(`${group.collapsed?'Expand':'Collapse'} group: ${group.label}`,`${group.collapsed?'展開':'收合'}群組：${group.label}`),run:()=>{this.model.collapseGroup(group.id,!group.collapsed);this.renderTabs();}})),
      ...(typeof this.onQuit==='function'?[{label:text('Quit Material File Encryptor','結束 Material File Encryptor'),description:text('Close the application completely instead of hiding it in the tray.','完全結束程式，而唔係收埋入系統匣。'),shortcut:'Ctrl+Q',run:()=>this.onQuit()}]:[])
  ];}
  renderTabs(){
    if(!this.model||!this.tabsHost)return;
    // The docked workspace draws the tabs when it is there; this strip then stays empty.
    if(this.dock){this.dock.sync();return;}
    const state=this.model.getState(),offset=this.tabsHost.scrollLeft;
    const tabs=element('md-tabs',{'aria-label':this.t('Open workspace tabs','已開啟工作區分頁')});
    // Only pages the person opened as tabs appear here. Pages are reached from the navigation tree.
    const strip=new Set(state.stripTabIds||[]);
    for(const tab of this.viewRows(state)){
      if(Array.isArray(state.stripTabIds)&&!strip.has(tab.id))continue;
      if(state.groups.find(group=>group.id===tab.group)?.collapsed&&tab.id!==state.activeTabId)continue;
      const label=this.label(tab),name=element('span',{class:'tab-name',text:label});
      // Pinned and selected tabs lead with filled Material Symbols, not text marks.
      if(this.selected.has(tab.id))name.prepend(symbol('check',{filled:true,className:'tab-mark',doc:this.ownerDocument||document}));
      if(tab.pinned)name.prepend(symbol('pin',{filled:true,className:'tab-mark',doc:this.ownerDocument||document}));
      const node=element('md-primary-tab',{active:tab.id===state.activeTabId,'aria-label':label,title:label},[name]);
      node.setAttribute('data-tab-id',tab.id);
      node.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey){if(this.selected.has(tab.id))this.selected.delete(tab.id);else this.selected.add(tab.id);this.renderTabs();}else this.activateView(tab);});
      node.addEventListener('contextmenu',event=>{event.preventDefault();this.openTabMenu(tab,node,event);});
      node.addEventListener('keydown',event=>{if((event.shiftKey&&event.key==='F10')||event.key==='ContextMenu'){event.preventDefault();this.openTabMenu(tab,node,event);}});
      tabs.append(node);
    }
    this.tabsHost.replaceChildren(tabs);this.tabsHost.scrollLeft=offset;
    if(this.pendingFocusId){const node=[...tabs.children].find(tab=>tab.dataset?.tabId===this.pendingFocusId);node?.focus();node?.scrollIntoView?.({block:'nearest',inline:'nearest'});this.pendingFocusId=null;}
    this.updateOverflow();
  }
  openLayouts(){
    this.layouts?.open({model:this.model,language:this.language,onRestore:()=>{
      this.onActivate?.(this.model.getState().activeTabId);
      this.renderTabs();
    }});
  }
  openAllTabs(anchor,event){
    const state=this.model.getState();
    this.onContext?.({anchor,event,target:this,language:this.language,items:[
      ...this.viewRows(state,true).map(tab=>({label:text(`${localized(this.labels?.get(tab.id)||tab.label,'en')} · ${tab.closed?'Closed':'Open'}`,`${localized(this.labels?.get(tab.id)||tab.label,'yue')} · ${tab.closed?'已關閉':'已開啟'}`),run:()=>this.activateView(tab)})),
      ...this.managementItems(state)
    ]});
  }
  openTabMenu(tab,anchor,event){this.onContext?.({anchor,event,target:tab,language:this.language,items:[
    {label:tab.pinned?text('Unpin tab','取消固定分頁'):text('Pin tab','固定分頁'),run:()=>{this.model.pinTab(tab.id,!tab.pinned);this.render();}},
    {label:text('Close tab','關閉分頁'),disabled:tab.pinned,run:()=>{this.model.removeFromStrip?.(tab.id);this.render();}},
    {label:text('Restore closed tab','還原已關閉分頁'),shortcut:'Control+Shift+t',disabled:!this.model.getState().closedTabs.length,run:()=>this.restoreTab()},
    {label:text('Select or deselect tab','選取或取消選取分頁'),run:()=>{if(this.selected.has(tab.id))this.selected.delete(tab.id);else this.selected.add(tab.id);this.renderTabs();}},
    {label:text('Move tab left','將分頁向左移'),run:()=>{this.model.moveTab(tab.id,this.model.getState().tabs.findIndex(t=>t.id===tab.id)-1);this.render();}},
    {label:text('Move tab right','將分頁向右移'),run:()=>{this.model.moveTab(tab.id,this.model.getState().tabs.findIndex(t=>t.id===tab.id)+1);this.render();}},
    {label:text('Close other unpinned tabs','關閉其他未固定分頁'),run:()=>{this.model.closeOtherTabs(tab.id);this.onActivate?.(this.model.getState().activeTabId);this.render();}},
    {label:text('Close unpinned tabs to the right','關閉右方未固定分頁'),run:()=>{this.model.closeTabsToRight(tab.id);this.onActivate?.(this.model.getState().activeTabId);this.render();}},
    ...this.model.getState().groups.map(group=>({label:text(`Move to ${group.label}`,`移至 ${group.label}`),run:()=>{this.model.groupTab(tab.id,group.id);this.render();}})),
    {label:text('Create or rename groups','建立或重新命名群組'),run:()=>this.manager.open()},
    {label:text('Remove from group','移出群組'),disabled:!tab.group,run:()=>{this.model.groupTab(tab.id,'');this.render();}}
  ]});}
}
register('mfe-workspace-shell',WorkspaceShell);
