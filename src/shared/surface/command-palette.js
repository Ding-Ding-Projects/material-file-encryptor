import { SurfaceElement, element, register, localized } from './registry.js';
import './search.js';
import {commandSearchText} from './command-search.js';
import {openContextMenu,closeContextMenu} from './overlay.js';
import {paletteCss} from './overlay-styles.js';
import {noMatchScene} from './overlay-scenes.js';
import {teleportTo} from './overlay-teleport.js';
import {renderQuickControl,QUICK_CONTROL_STYLE} from './menu-controls.js';
import {menuShortcut} from './menu-shortcuts.js';
import {mountPanelLayout} from './panel-layout.js';
import {icon as paletteIcon} from '../../renderer/icons.js';
const PALETTE_EXTRA_CSS='.result.locked .label strong::after{content:attr(data-locked-label);margin-inline-start:8px;padding:2px 8px;border-radius:var(--shape-corner-small,8px);font:500 11px/16px var(--mfe-font,system-ui);background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}.result .keys{font:500 12px/16px var(--mfe-font,system-ui);color:var(--md-sys-color-on-surface-variant);padding:2px 8px;border-radius:var(--shape-corner-small,8px);background:var(--md-sys-color-surface-container-highest,transparent)}.result:focus-within{background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}.result .quick-row{flex:1 1 auto;margin:0}';
/** Live control kinds rendered through the same engine as menu rows. */
const QUICK_KINDS=new Set(['choice','stepper','color','slider']);
export class CommandPalette extends SurfaceElement {
  constructor(){super();this.commands=[];this.full=false;}
  connectedCallback(){this.render();}
  disconnectedCallback(){this.commandRefresh=null;this.cancelPendingResults();}
  cancelPendingResults() {
    this.closing = true;
    this.openGeneration = (this.openGeneration || 0) + 1;
    this.resultGeneration = (this.resultGeneration || 0) + 1;
  }
  setCommands(commands) {
    this.commands = commands;
    this.resultGeneration = (this.resultGeneration || 0) + 1;
    if (this.commandRefresh) return;
    const refresh = this.commandRefresh = {};
    // Keep command availability synchronous, but never build hidden controls.
    // Opening the appearance editor registers hundreds of guidance commands.
    queueMicrotask(() => {
      if (this.commandRefresh !== refresh) return;
      this.commandRefresh = null;
      if (this.isConnected !== false && this.dialog?.open) this.renderResults();
    });
  }
  async open() {
    this.closing = false;
    this.returnFocus = document.activeElement;
    const generation = this.openGeneration = (this.openGeneration || 0) + 1;
    const dialog = this.dialog;
    this.commandRefresh = null;
    this.openingDialog = dialog;
    try {
      await dialog.show();
    } finally {
      if (generation === this.openGeneration) this.openingDialog = null;
    }
    if (generation !== this.openGeneration || dialog !== this.dialog || !dialog.open || this.closing) return;
    // The command list may have changed while the palette was closed.
    this.renderResults();
    this.search.input.focus();
  }
  close() {
    this.cancelPendingResults();
    closeContextMenu('palette-close', {restoreFocus: false});
    this.dialog.close();
    this.returnFocus?.focus();
  }
  render(){this.resultGeneration=(this.resultGeneration||0)+1;this.style(paletteCss+QUICK_CONTROL_STYLE+PALETTE_EXTRA_CSS);
    this.dialog=element('md-dialog',{'aria-label':this.t('Command palette','指令面板')});
    const dialog = this.dialog;
    dialog.addEventListener('open', () => {
      if (this.dialog === dialog) this.closing = false;
    });
    dialog.addEventListener('close', () => {
      if (this.dialog === dialog) this.cancelPendingResults();
    });
    // Language restoration can open the dialog without calling open().
    dialog.addEventListener('opened', () => {
      if (this.dialog === dialog && this.openingDialog !== dialog) this.renderResults();
    });
    this.search=element('mfe-search',{label:this.t('Search commands and settings','搜尋指令及設定'),scope:'command-palette'});this.search.language=this.language;
    this.results=element('div',{class:'list stagger','aria-live':'polite'});
    const size=element('md-text-button',{text:this.t('Change size','更改大小'),onclick:()=>{this.full=!this.full;this.dialog.classList.toggle('full',this.full);try{this.storage?.setItem('mfe.palette.size',this.full?'full':'card');}catch{}}});
    try{this.full=this.storage?.getItem('mfe.palette.size')==='full';}catch{}this.dialog.classList.toggle('full',this.full);
    this.dialog.append(element('div',{slot:'headline',class:'head'},[element('span',{text:this.t('Command palette','指令面板')}),size]),element('div',{slot:'content',class:'stack'},[this.search,this.results]),element('div',{slot:'actions',class:'hint-row'},[element('p',{class:'hint',text:this.t('Arrow keys move, Enter runs, Escape closes.','方向鍵移動，Enter 執行，Escape 關閉。')}),element('md-text-button',{text:this.t('Close','關閉'),onclick:()=>this.close()})]));
    this.shadowRoot.append(this.dialog);this.search.addEventListener('search-change',()=>this.renderResults());
    // The card resizes from its edges and corners, with keyboard resize and reset in its context menu; size persists.
    this.layout?.destroy?.();const stack=this.dialog.querySelector?.('.stack');if(stack){let storage=null;try{storage=this.storage||globalThis.localStorage;}catch{}import('./overlay.js').then(({registerContextActions})=>{if(this.dialog?.querySelector?.('.stack')!==stack)return;this.layout=mountPanelLayout(stack,{id:'command-palette',storage,language:this.language,movable:false,registerContextActions});}).catch(()=>{});}
    this.dialog.addEventListener('keydown',event=>{if(!['ArrowDown','ArrowUp'].includes(event.key))return;const controls=[...this.results.querySelectorAll('md-text-button,md-switch,md-slider,md-outlined-text-field,md-outlined-button,md-checkbox,.quick-row')].filter(c=>!c.disabled);if(!controls.length)return;const active=event.composedPath().find(node=>controls.includes(node));const index=controls.indexOf(active);controls[(index+(event.key==='ArrowDown'?1:controls.length-1))%controls.length].focus();event.preventDefault();});this.renderResults();
  }
  async renderResults() {
    if (this.closing || !this.dialog?.open || !this.results || !this.search) return;
    const generation = this.resultGeneration = (this.resultGeneration || 0) + 1;
    const commands = [...this.commands];
    const results = this.results;
    const search = this.search;
    const rows = await search.filter(commands.map(command => ({
      id: command.id,
      text: commandSearchText(command, this.language)
    })));
    // Closing or replacing a surface invalidates output already being filtered.
    if (!rows || this.closing || !this.dialog?.open || generation !== this.resultGeneration ||
        results !== this.results || search !== this.search) return;
    this.results.replaceChildren();
    // Results are grouped by where they live (pages, tools, settings), each group in the order it first matched.
    const groupOf=row=>{const found=commands.find(item=>item.id===row.id);const name=found?.group?localized(found.group,this.language):'';return name||this.t('Commands','指令');};
    const order=[...new Set(rows.map(groupOf))];rows.sort((a,b)=>order.indexOf(groupOf(a))-order.indexOf(groupOf(b)));
    if(rows.length)this.results.append(element('p',{class:'hint count',role:'status',text:this.t(`${rows.length} results in ${order.length} groups`,`${order.length} 組共 ${rows.length} 項結果`)}));
    let lastGroup=null;
    for(const row of rows){const command=commands.find(item=>item.id===row.id);if(!command)continue;const groupName=groupOf(row);if(groupName!==lastGroup){lastGroup=groupName;this.results.append(element('h3',{class:'group',text:groupName}));}const title=localized(command.label,this.language);const label=element('span',{class:'label'},[element('strong',{text:title}),element('span',{text:localized(command.description,this.language)})]);let control;
      if(QUICK_KINDS.has(command.control?.type)&&!(command.control.type==='slider'&&!command.control.step)){const quick=renderQuickControl({control:command.control,description:command.description,disabled:command.disabled,icon:command.icon},{label:title,language:this.language,icon:paletteIcon,onError:error=>this.emit('command-error',{error})});if(quick){quick.setAttribute('tabindex','0');quick.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();quick.quickStep?.(event.key==='ArrowRight'?1:-1);}else if(event.key===' '||event.key==='Enter'){event.preventDefault();if(event.key==='Enter'&&quick.quickOpen)quick.quickOpen();else quick.quickStep?.(1);}});const result=element('div',{class:'result','data-command-id':command.id},[quick]);if(command.reveal||command.target)result.append(element('md-text-button',{text:this.t('Show in page','在頁面中顯示'),onclick:()=>this.teleport(command)}));this.results.append(result);continue;}}
      if(command.control?.type==='switch'){control=element('md-switch',{'aria-label':title,selected:!!command.control.get(),onchange:()=>this.change(command,control.selected)});}
      else if(command.control?.type==='checkbox'){control=element('md-checkbox',{'aria-label':title,checked:!!command.control.get(),onchange:()=>this.change(command,control.checked)});}
      else if(command.control?.type==='range'){control=element('md-slider',{'aria-label':row.text,min:command.control.min??0,max:command.control.max??100,value:command.control.get(),onchange:()=>this.change(command,control.value)});}
      else if(command.control?.type==='text'){control=element('md-outlined-text-field',{label:row.text,value:command.control.get(),onchange:()=>this.change(command,control.value)});}
      else if(command.control?.type==='number'){control=element('md-outlined-text-field',{label:title,type:'number',min:command.control.min,max:command.control.max,value:String(command.control.get()),onchange:()=>{const value=Number(control.value);if(Number.isFinite(value)&&(command.control.min===undefined||value>=command.control.min)&&(command.control.max===undefined||value<=command.control.max))this.change(command,value);else{control.error=true;control.errorText=this.t('Value is outside the allowed range.','數值超出可用範圍。');}}});}
      else if(command.control?.type==='select'){const options=command.control.options||[];const selected=options.find(option=>option.value===command.control.get());control=element('md-outlined-button',{text:selected?localized(selected.label,this.language):this.t('Choose value','選擇數值'),onclick:event=>openContextMenu({anchor:control,event,target:control,language:this.language,onError:error=>this.emit('command-error',{error}),items:options.map(option=>({label:option.label,run:()=>this.change(command,option.value)}))})});}
      else control=element('md-text-button',{text:this.t('Open','開啟'),disabled:!!command.disabled,onclick:async()=>{if(!command.run&&(command.target||command.reveal))return this.teleport(command);this.close();try{await command.run();}catch(error){this.emit('command-error',{error});}}});
      control.disabled=!!command.disabled;
      const content=[label,control];if(command.reveal||command.target)content.push(element('md-text-button',{text:this.t('Show in page','在頁面中顯示'),onclick:()=>this.teleport(command)}));
      const keys=typeof menuShortcut==='function'?menuShortcut(command):null;if(keys)content.splice(1,0,element('span',{class:'keys','aria-hidden':'true',text:keys.label}));
      const result=element('div',{class:'result','data-command-id':command.id});if(keys)result.setAttribute('aria-keyshortcuts',keys.aria);
      if(command.locked===true||command.isLocked?.()===true){result.classList.add('locked');label.firstChild?.setAttribute?.('data-locked-label',this.t('Locked','已鎖定'));}
      result.append(...content);this.results.append(result);
    }if(!rows.length){const scene=noMatchScene(document);if(scene)this.results.append(scene);this.results.append(element('p',{role:'status',class:'empty',text:this.t('No matching commands','沒有相符指令')}));}}
  /** Selecting a result goes to the exact element: owning surface, tab or group, scroll, focus and a brief highlight.
   * A locked element prompts for its unlock instead. */
  async teleport(command){this.close();try{const outcome=await teleportTo(command,{doc:this.ownerDocument||document});this.emit('command-teleport',{id:command.id,...outcome});if(!outcome.ok&&outcome.reason==='missing')this.emit('command-error',{error:new Error(this.t('That item is not on screen right now.','呢個項目而家唔喺畫面上。'))});return outcome;}catch(error){this.emit('command-error',{error});return {ok:false,reason:'error'};}}
  async change(command,value){try{await command.control.set(value);}catch(error){this.emit('command-error',{error});}this.renderResults();}
}
register('mfe-command-palette',CommandPalette);
