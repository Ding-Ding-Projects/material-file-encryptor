import { SurfaceElement, element, register } from './registry.js';
import { mountWorkbenchTools } from './workbench-tools.js';
import { createWarmWorkerRunner } from './warm-worker.js';
import { builderCss } from './regex/ui/styles.js';
import { builderCss as boardBuilderCss } from './overlay-styles.js';
import { symbol } from '../../renderer/material-symbols.js';

export class SurfaceSearch extends SurfaceElement {
  constructor() { super(); this.query = ''; this.regex = false; this.flags = 'iu'; this.pending = new Map(); this.generation = 0; }
  connectedCallback() { if(!this.hasAttribute('data-pill'))this.setAttribute?.('data-pill',''); this.render(); }
  disconnectedCallback() { this.builderLayout?.destroy?.();this.builderLayout=null;this.builderLayoutFor=null;this.closeBuilder();this.generation++; for (const stop of this.pending.values()) stop(); this.pending.clear(); this.releaseRunner(); }
  setLanguage(language) { this.language=language; this.render(); }
  render() {
    this.closeBuilder();this.generation++;for(const stop of this.pending.values())stop();this.pending.clear();
    this.style(`${builderCss}.regex-toggle{width:36px;height:36px;margin-inline-end:4px;--md-icon-button-state-layer-width:36px;--md-icon-button-state-layer-height:36px;--md-icon-button-state-layer-shape:var(--shape-corner-full,999px);border-radius:var(--shape-corner-full,999px);transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out),transform var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out)}.regex-toggle:active{transform:scale(.92)}.regex-glyph{font:600 13px/1 var(--mfe-mono,ui-monospace,Consolas,monospace);color:var(--md-sys-color-on-surface-variant,#444);transition:color var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out)}.regex-toggle[aria-expanded=true],:host([data-regex-on]) .regex-toggle{background:var(--md-sys-color-secondary-container,transparent)}.regex-toggle[aria-expanded=true] .regex-glyph,:host([data-regex-on]) .regex-glyph{color:var(--md-sys-color-on-secondary-container,var(--md-sys-color-primary,#2f6b4f))}md-outlined-text-field{--md-outlined-text-field-container-shape:var(--shape-corner-extra-large,28px);--md-outlined-text-field-leading-space:20px}:host([data-compact]) md-outlined-text-field{--md-outlined-text-field-container-shape:var(--shape-corner-large,16px);--md-outlined-text-field-leading-space:16px}.status{color:var(--md-sys-color-on-surface-variant,inherit);font-size:12px;margin:4px 16px 0}.status:empty{display:none}.builder{position:fixed;inset:auto;margin:0;width:min(760px,calc(100vw - 24px));z-index:11000;padding:16px;border-radius:var(--shape-corner-extra-large,28px);border:0;background:var(--md-sys-color-surface-container-high,#f0f1f7);max-height:65vh;overflow:auto}.builder[hidden]{display:none}.tokens{display:flex;flex-wrap:wrap;gap:6px}pre{white-space:pre-wrap;overflow-wrap:anywhere} .query{min-width:120px;flex:1} .row{align-items:center} h3{margin:0}:host([data-menu-search]) .query{min-width:min(240px,100%)}:host([data-compact]){--md-outlined-text-field-top-space:6px;--md-outlined-text-field-bottom-space:6px;--md-outlined-text-field-input-text-line-height:20px;--md-outlined-button-container-height:32px;--md-outlined-button-label-text-size:12px}:host([data-compact]) .row{flex-wrap:nowrap;gap:6px}:host([data-compact]) .status{font-size:12px;line-height:16px;margin:2px 12px 0}:host([data-menu-search]) .query{min-width:min(240px,100%)}:host([data-pill]) .row{display:flex;align-items:center;gap:4px;box-sizing:border-box;height:var(--search-height,48px);padding:0 6px 0 16px;border-radius:24px;background:var(--md-sys-color-surface-container-high);transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out),border-radius var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out)}:host([data-pill]) .row:hover{background:var(--md-sys-color-surface-container-highest)}:host([data-menu-search][data-pill]) .row{height:44px;padding:0 4px 0 12px;border-radius:22px;background:var(--board-sch,var(--md-sys-color-surface-container-high))}:host([data-menu-search][data-pill]) .row:is(:hover,:focus-within){border-radius:22px;box-shadow:none;background:var(--board-sch,var(--md-sys-color-surface-container-high))}:host([data-menu-search][data-pill]) .pill-icon{color:var(--board-onv,var(--md-sys-color-on-surface-variant))}:host([data-menu-search][data-pill]) .regex-toggle{width:36px;height:36px;--md-icon-button-state-layer-width:36px;--md-icon-button-state-layer-height:36px;--md-icon-button-icon-size:20px;color:var(--board-onv,var(--md-sys-color-on-surface-variant))}:host([data-menu-search][data-pill]) .regex-toggle .glyph{width:20px;height:20px}:host([data-pill]) .row:focus-within{border-radius:16px;background:var(--md-sys-color-surface-container-highest);box-shadow:inset 0 0 0 2px var(--md-sys-color-primary)}:host([data-pill]) .pill-icon{width:20px;height:20px;flex:none;fill:currentColor;color:var(--md-sys-color-on-surface-variant)}:host([data-pill]) .query{min-width:0;--md-outlined-text-field-container-shape:0px;--md-outlined-text-field-outline-width:0px;--md-outlined-text-field-hover-outline-width:0px;--md-outlined-text-field-focus-outline-width:0px;--md-outlined-text-field-top-space:9px;--md-outlined-text-field-bottom-space:9px;--md-outlined-text-field-leading-space:2px;--md-outlined-text-field-trailing-space:0px;--md-outlined-text-field-with-trailing-icon-trailing-space:0px;--md-outlined-text-field-input-text-size:14px;--md-outlined-text-field-input-text-line-height:20px;--md-outlined-text-field-input-text-placeholder-color:var(--md-sys-color-on-surface-variant)}:host([data-pill]) .regex-toggle{width:32px;height:32px;margin:0;--md-icon-button-state-layer-width:32px;--md-icon-button-state-layer-height:32px;--md-icon-button-icon-size:18px;color:var(--md-sys-color-on-surface-variant)}:host([data-pill]) .regex-toggle .glyph{width:18px;height:18px;fill:currentColor}${boardBuilderCss}`);
    // The 512-character limit is enforced on input; the counter only appears when the text is close to it.
    const pill=this.hasAttribute('data-pill'),label=this.getAttribute('label') || this.t('Search','搜尋');
    // The pill form shows its name as a placeholder, as a filled search field does; the accessible name is the same.
    this.input=element('md-outlined-text-field',{...(pill?{placeholder:label,'aria-label':label}:{label}),value:this.query,class:'query',oninput:()=> { if(this.input.value.length>512)this.input.value=this.input.value.slice(0,512); this.syncCounter(); this.query=this.input.value; this.emitChange(); }});
    // The regex builder opens from a compact .* toggle inside the field, as in the title bar search.
    this.toggle=element('md-icon-button',{class:'regex-toggle',slot:'trailing-icon','aria-label':this.t('Regex builder','正則表達式工具'),title:this.t('Regex builder','正則表達式工具'),'aria-expanded':'false',onclick:()=>this.builder.hidden?this.openBuilder():this.closeBuilder()});
    this.toggle.append(pill?symbol('regex',{className:'glyph'}):element('span',{class:'regex-glyph','aria-hidden':'true',text:'.*'}));
    this.input.append(this.toggle);this.syncCounter();
    const enabled=element('md-switch',{selected:this.regex,'aria-label':this.t('Use regular expression','使用正則表達式'),onchange:()=>{this.regex=enabled.selected;this.toggleAttribute('data-regex-on',this.regex);this.emitChange();}});
    const flags=element('md-outlined-text-field',{label:this.t('Flags (d g i m s u v)','旗標 (d g i m s u v)'),value:this.flags,maxLength:7,oninput:()=>{this.flags=flags.value;this.emitChange();}});this.flagsControl=flags;
    const escaped=element('md-text-button',{text:this.t('Escape query as literal','將查詢轉為純文字'),onclick:()=>{this.query=this.query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');this.input.value=this.query;this.emitChange();}});
    this.builder=element('section',{hidden:true,popover:'manual',class:'builder stack','aria-label':this.t('Regular expression workbench','正則表達式工作台')},[
      element('h3',{text:this.t('JavaScript RegExp · local worker · 1000 ms match budget','JavaScript RegExp · 本機 worker · 1000 毫秒運算上限')}),
      element('label',{class:'row'},[enabled,document.createTextNode(this.t('Use regular expression','使用正則表達式'))]), flags,escaped,
      element('p',{class:'muted',text:this.t('Create, analyze, test, replace, split, grep, debug, save and generate code for this field. Evaluation stops after 1000 ms of matching; complex expressions may time out. The Flavors section shows what this engine can and cannot do.','為此欄位建立、分析、測試、取代、分割、搜尋清單、除錯、儲存及產生程式碼。運算在匹配 1000 毫秒後停止，複雜表達式可能逾時。「風格」分頁顯示此引擎的功能與限制。')})]);
    this.status=element('div',{class:'status','aria-live':'polite'});
    this.shadowRoot.append(element('div',{class:'row'},pill?[symbol('search',{className:'pill-icon'}),this.input]:[this.input]),this.builder,this.status);
    this.workbench=mountWorkbenchTools(this,{enabled});
  }
  openBuilder(){
    this.builder.hidden=false;this.toggle.setAttribute('aria-expanded','true');const rect=this.toggle.getBoundingClientRect();this.builder.style.left=Math.max(12,Math.min(rect.left,innerWidth-Math.min(1040,innerWidth-24)-12))+'px';this.builder.style.top=Math.min(rect.bottom+8,Math.max(12,innerHeight-260))+'px';this.builder.style.maxHeight=Math.max(120,innerHeight-parseFloat(this.builder.style.top)-12)+'px';this.builder.showPopover?.();this.mountBuilderLayout();this.builderController?.abort();this.builderController=new AbortController();const options={capture:true,signal:this.builderController.signal};this.ownerDocument.addEventListener('pointerdown',event=>{if(!event.composedPath().includes(this.builder)&&!event.composedPath().includes(this.toggle))this.closeBuilder();},options);this.ownerDocument.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();this.closeBuilder();this.toggle.focus();}},options);
  }
  /** The anchored builder resizes from its edges and corners and drags by its heading; size and position persist per
   * search scope, with keyboard move, resize and reset in its context menu. */
  mountBuilderLayout(){
    const builder=this.builder;if(!builder||this.builderLayoutFor===builder)return;this.builderLayoutFor=builder;this.builderLayout?.destroy?.();this.builderLayout=null;
    const scope=this.getAttribute?.('scope')||this.getAttribute?.('data-search-scope')||this.getAttribute?.('label')||'search';
    let storage=null;try{storage=globalThis.localStorage;}catch{}
    Promise.all([import('./panel-layout.js'),import('./overlay.js')]).then(([{mountPanelLayout},{registerContextActions}])=>{if(this.builder!==builder)return;this.builderLayout=mountPanelLayout(builder,{id:'regex-builder:'+scope,storage,language:this.language,header:builder.querySelector?.('h3')||null,registerContextActions});}).catch(()=>{});
  }
  /** Empties the query, keeping the regex mode and flags, and tells listeners. */
  clear(){this.query='';if(this.input)this.input.value='';this.syncCounter();this.emitChange();}
  /** Shows the character counter only near the limit. */
  syncCounter(){if(!this.input)return;const near=String(this.input.value??'').length>=460;this.input.maxLength=near?512:-1;}
  closeBuilder(){this.builderController?.abort();this.builderController=null;if(this.builder){try{this.builder.hidePopover?.();}catch{}this.builder.hidden=true;}this.toggle?.setAttribute('aria-expanded','false');}
  emitChange(){this.generation++;this.workbench?.explain();this.emit('search-change',{query:this.query,regex:this.regex,flags:this.flags});}
  evaluate(extra) {
    if(this.query.length>512 || !/^[dgimsuv]*$/.test(this.flags) || new Set(this.flags).size!==this.flags.length) return Promise.resolve({error:this.t('Invalid pattern or flags.','表達式或旗標無效。')});
    // Result filtering and the builder's test button each own a worker, so one cannot cancel the other.
    const slot=extra&&extra.rows?'runner':'testRunner';
    this[slot]=this[slot]||createWarmWorkerRunner({createWorker:()=>new Worker(new URL('./regex-worker.js',import.meta.url),{type:'module'})});
    const runner=this[slot],key=Symbol();
    this.pending.set(key,()=>runner.cancel());
    return runner.run({pattern:this.query,flags:this.flags,...extra}).then(value=>value,error=>{
      if(error?.code==='superseded')return {error:'Search cancelled'};
      if(error?.code==='match-timeout')return {error:this.t('Expression took longer than 1000 ms to match. Simplify the pattern.','表達式匹配超過 1000 毫秒。請簡化。')};
      if(error?.code==='start-timeout'||error?.code==='start-failed')return {error:this.t('The search worker could not start. Try again.','搜尋 worker 未能啟動，請再試一次。')};
      return {error:this.t('Expression could not be evaluated.','未能運算表達式。')};
    }).finally(()=>{this.pending.delete(key);});
  }
  releaseRunner() { this.runner?.release(); this.testRunner?.release(); }
  async filter(rows, { reportOutcome = false } = {}) {
    const generation=this.generation,sequence=this.filterSequence=(this.filterSequence||0)+1;
    const output=(matched,outcome)=>reportOutcome?{rows:matched,outcome}:matched;
    const request=(matched,outcome)=>generation===this.generation?output(matched,outcome):output(null,'superseded');
    if(!this.regex) {if(this.status)this.status.textContent='';const q=this.query.toLocaleLowerCase();return request(rows.filter(row=>row.text.toLocaleLowerCase().includes(q)),'ready');}
    if(rows.length>10000){if(this.status)this.status.textContent=this.t('Too many rows for regex. Narrow the collection first.','資料太多，請先縮小範圍。');return request([],'unavailable');}
    const result=await this.evaluate({rows});
    if(generation!==this.generation)return output(null,'superseded');
    if(sequence!==this.filterSequence)return reportOutcome?output(null,'superseded'):(result.error?[]:rows.filter(row=>result.matches.includes(row.id)));
    if(this.status)this.status.textContent=result.error || this.t(`${result.matches.length} matches`,`${result.matches.length} 個結果`);
    return request(result.error?[]:rows.filter(row=>result.matches.includes(row.id)),result.error?'failed':'ready');
  }
}
register('mfe-search',SurfaceSearch);
