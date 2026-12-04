import {element,localized} from './registry.js';
// Live controls inside menus (ui-contract: "Context menus carry live interactive controls"). A menu item that stands for
// a value or state carries `control`, and its row shows the real control for it:
//   {type:'switch', get():boolean, set(boolean)}
//   {type:'choice', options:[{value,label,icon?}], get():value, set(value)}
//   {type:'slider', min, max, step, get():number, set(number), format?(number):string}
// `set` is the owning surface's own writer, so the menu changes, persists and announces the value exactly as that surface
// does. The menu stays open so several values can be adjusted in one visit. A control that cannot change for this target
// carries `disabledReason` and is shown disabled with that reason, never hidden.

export const QUICK_CONTROL_STYLE=
 '.quick-row{display:flex;align-items:center;gap:12px;min-height:52px;margin-inline:6px;padding:6px 16px;border-radius:12px;outline:none;cursor:default;position:relative;color:var(--md-sys-color-on-surface);transition:background-color var(--motion-control-duration,160ms) var(--motion-emphasized,cubic-bezier(.2,0,0,1))}'
 +'.quick-row:hover{background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}.quick-row:focus-visible{background:color-mix(in srgb,var(--md-sys-color-on-surface) 12%,transparent);box-shadow:inset 0 0 0 3px var(--md-sys-color-secondary,var(--md-sys-color-primary))}'
 +'.quick-row[aria-disabled=true]{opacity:.5}.quick-row .item-icon{flex:none}.quick-text{flex:1 1 auto;min-width:0;display:grid}.quick-label{font:500 14px/20px var(--mfe-font,system-ui);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
 +'.quick-sub{font-size:12px;line-height:16px;color:var(--md-sys-color-on-surface-variant)}.quick-row .shortcut{margin-inline-start:4px}'
 +'.quick-switch{pointer-events:none;flex:none;--md-switch-track-width:44px;--md-switch-track-height:26px;--md-switch-selected-handle-width:20px;--md-switch-selected-handle-height:20px;--md-switch-handle-width:14px;--md-switch-handle-height:14px}'
 +'.quick-row.switch{cursor:pointer}'
 +'.segmented{display:inline-flex;flex:none;border:1px solid var(--md-sys-color-outline);border-radius:999px;overflow:hidden;height:32px}'
 +'.segmented button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;padding:0 12px;font:500 12px/1 var(--mfe-font,system-ui);color:var(--md-sys-color-on-surface);cursor:pointer;transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized,cubic-bezier(.2,0,0,1)),color var(--motion-control-duration,180ms) var(--motion-emphasized,cubic-bezier(.2,0,0,1))}'
 +'.segmented button+button{border-inline-start:1px solid var(--md-sys-color-outline)}.segmented button:hover{background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}'
 +'.segmented button[aria-checked=true]{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}.segmented button svg{width:16px;height:16px}'
 +'.segmented button .tick{width:0;overflow:hidden;transition:width var(--motion-control-duration,180ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}.segmented button[aria-checked=true] .tick{width:16px}'
 +'.quick-slider{flex:0 1 150px;min-width:110px;--md-slider-handle-width:16px;--md-slider-handle-height:16px}.quick-value{flex:none;min-width:44px;text-align:end;font:500 12px/16px var(--mfe-font,system-ui);font-variant-numeric:tabular-nums;color:var(--md-sys-color-on-surface-variant)}'
 +'@keyframes quick-flash{from{background:color-mix(in srgb,var(--md-sys-color-primary) 18%,transparent)}to{background:transparent}}.quick-row.changed{animation:quick-flash 420ms var(--motion-emphasized-decelerate,cubic-bezier(.05,.7,.1,1))}'
 +'@media (prefers-reduced-motion:reduce){.quick-row,.segmented button,.segmented button .tick{transition:none}.quick-row.changed{animation:none}}';

const text=(value,language)=>typeof value==='string'?value:localized(value,language);

/** Builds one live control row, or returns null when the control description is not usable. */
export function renderQuickControl(item,{label,language='en',icon,onError=()=>{},admitted=()=>true,alive=()=>true}={}){
 const control=item?.control;if(!control||typeof control.get!=='function'||typeof control.set!=='function')return null;
 const kind=control.type;if(!['switch','choice','slider'].includes(kind))return null;
 const disabled=Boolean(item.disabled||control.disabledReason);
 const row=element('div',{class:`quick-row ${kind}`,tabindex:'-1','aria-disabled':String(disabled)});
 if(item.icon&&icon){const glyph=icon(item.icon);glyph.setAttribute('class','item-icon');row.append(glyph);}
 const words=element('div',{class:'quick-text'});words.append(element('span',{class:'quick-label',text:label}));
 const sub=control.disabledReason?text(control.disabledReason,language):item.description?text(item.description,language):'';
 if(sub){words.append(element('span',{class:'quick-sub',text:sub}));row.setAttribute('aria-description',sub);}
 row.append(words);
 if(item.shortcut){row.setAttribute('aria-keyshortcuts',item.shortcut);row.append(element('span',{class:'shortcut','aria-hidden':'true',text:item.shortcut}));}
 let busy=false;
 const read=()=>{try{return control.get();}catch{return undefined;}};
 const commit=async value=>{if(disabled||busy||!alive()||!admitted())return;busy=true;try{await control.set(value);row.classList.remove('changed');void row.offsetWidth;row.classList.add('changed');}catch(error){onError(error);}finally{busy=false;if(alive())paint();}};
 let paint=()=>{};
 if(kind==='switch'){
  row.setAttribute('role','menuitemcheckbox');row.setAttribute('aria-label',label);
  const toggle=element('md-switch',{class:'quick-switch','aria-hidden':'true',tabindex:'-1'});toggle.disabled=disabled;row.append(toggle);
  paint=()=>{const on=Boolean(read());row.setAttribute('aria-checked',String(on));toggle.selected=on;};
  row.quickStep=()=>commit(!read());row.addEventListener('click',event=>{event.stopPropagation();row.quickStep();});
 }
 if(kind==='choice'){
  const options=(control.options||[]).filter(option=>option&&'value' in option);if(!options.length)return null;
  row.setAttribute('role','radiogroup');row.setAttribute('aria-label',label);
  const group=element('div',{class:'segmented'});
  const buttons=options.map(option=>{const name=text(option.label??String(option.value),language);const button=element('button',{type:'button',role:'radio',tabindex:'-1','aria-label':name});const tick=icon?icon('check'):null;if(tick){tick.setAttribute('class','tick');button.append(tick);}button.append(element('span',{text:name}));button.disabled=disabled;button.addEventListener('click',event=>{event.stopPropagation();commit(option.value);});group.append(button);return button;});
  row.append(group);
  paint=()=>{const current=read();options.forEach((option,index)=>buttons[index].setAttribute('aria-checked',String(option.value===current)));};
  row.quickStep=direction=>{const at=options.findIndex(option=>option.value===read());commit(options[(Math.max(at,0)+direction+options.length)%options.length].value);};
 }
 if(kind==='slider'){
  const min=Number(control.min??0),max=Number(control.max??100),step=Number(control.step??1);
  const format=value=>typeof control.format==='function'?String(control.format(value)):String(value);
  row.setAttribute('role','slider');row.setAttribute('aria-label',label);row.setAttribute('aria-valuemin',String(min));row.setAttribute('aria-valuemax',String(max));
  const slider=element('md-slider',{class:'quick-slider','aria-hidden':'true',tabindex:'-1'});slider.min=min;slider.max=max;slider.step=step;slider.disabled=disabled;
  const output=element('span',{class:'quick-value','aria-hidden':'true'});row.append(slider,output);
  paint=()=>{const value=Number(read());if(!Number.isFinite(value))return;slider.value=value;output.textContent=format(value);row.setAttribute('aria-valuenow',String(value));row.setAttribute('aria-valuetext',format(value));};
  slider.addEventListener('input',event=>{event.stopPropagation();output.textContent=format(Number(slider.value));});
  slider.addEventListener('change',event=>{event.stopPropagation();commit(Number(slider.value));});
  slider.addEventListener('click',event=>event.stopPropagation());
  row.quickStep=direction=>{const value=Number(read());commit(Math.min(max,Math.max(min,(Number.isFinite(value)?value:min)+direction*step)));};
 }
 paint();return row;
}
