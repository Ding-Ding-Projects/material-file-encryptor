import {element,localized} from './registry.js';
// Live controls inside menus (ui-contract: "Context menus carry live interactive controls"). A menu item that stands for
// a value or state carries `control`, and its row shows the real control for it:
//   {type:'switch', get():boolean, set(boolean)}
//   {type:'choice', options:[{value,label,icon?}], get():value, set(value)}
//   {type:'slider', min, max, step, get():number, set(number), format?(number):string}
//   {type:'stepper', min, max, step, get():number, set(number), format?(number):string}
//   {type:'swatches', options:[{value,label,color}], get():value, set(value)}  (a row of round colour choices)
//   {type:'color', get():string, set(string), options?:[{value,label}], open?():void}  (swatch; Left and Right step
//     through the preset colours, Enter or a click opens the full picker through `open`)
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
 +'.segmented{display:inline-flex;flex:none;gap:2px;padding:2px;border-radius:999px;background:var(--md-sys-color-surface-container-high)}'
 +'.segmented button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:0 14px;border-radius:var(--shape-corner-small,8px);font:500 14px/20px var(--mfe-font,system-ui);color:var(--md-sys-color-on-surface-variant);cursor:pointer;transition:background-color var(--motion-control-duration,180ms) var(--motion-emphasized,cubic-bezier(.2,0,0,1)),color var(--motion-control-duration,180ms) var(--motion-emphasized,cubic-bezier(.2,0,0,1)),border-radius var(--motion-medium,400ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1)),transform var(--motion-control-duration,180ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}'
 +'.segmented button:first-child{border-start-start-radius:999px;border-end-start-radius:999px}.segmented button:last-child{border-start-end-radius:999px;border-end-end-radius:999px}'
 +'.segmented button:hover{background:color-mix(in srgb,var(--md-sys-color-primary) 10%,transparent)}.segmented button:active{transform:scale(.95);background:color-mix(in srgb,var(--md-sys-color-primary) 16%,transparent)}'
 +'.segmented button:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:2px}'
 +'.segmented button[aria-checked=true]{border-radius:999px;background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}.segmented button svg{width:18px;height:18px;fill:currentColor}'
 +'.segmented button .tick{display:inline-flex;width:0;overflow:hidden;transition:width var(--motion-control-duration,180ms) var(--motion-spring,cubic-bezier(.34,1.3,.64,1))}.segmented button[aria-checked=true] .tick{width:18px}'
 +'.quick-slider{flex:0 1 150px;min-width:110px;--md-slider-handle-width:16px;--md-slider-handle-height:16px}.quick-value{flex:none;min-width:44px;text-align:end;font:500 12px/16px var(--mfe-font,system-ui);font-variant-numeric:tabular-nums;color:var(--md-sys-color-on-surface-variant)}'
 +'.stepper{display:inline-flex;align-items:center;gap:2px;flex:none}.stepper button{all:unset;box-sizing:border-box;display:inline-grid;place-items:center;width:32px;height:32px;border-radius:var(--shape-corner-full,999px);color:var(--md-sys-color-on-surface-variant);cursor:pointer}.stepper button:hover{background:color-mix(in srgb,var(--md-sys-color-on-surface) 8%,transparent)}.stepper button:focus-visible{outline:3px solid var(--md-sys-color-secondary);outline-offset:1px}.stepper button svg{width:18px;height:18px;fill:currentColor}'
 +'.swatch{flex:none;width:28px;height:28px;border-radius:var(--shape-corner-medium,12px);border:1px solid var(--md-sys-color-outline);box-shadow:inset 0 0 0 2px var(--md-sys-color-surface-container,#fff)}.quick-row.color{cursor:pointer}'
 +'@keyframes quick-flash{from{background:color-mix(in srgb,var(--md-sys-color-primary) 18%,transparent)}to{background:transparent}}.quick-row.changed{animation:quick-flash 420ms var(--motion-emphasized-decelerate,cubic-bezier(.05,.7,.1,1))}'
 +':host-context(html[data-motion=off]) :is(.segmented button,.segmented button .tick),:host-context(html[data-motion=reduced]) :is(.segmented button,.segmented button .tick),:host-context(html[data-low-stimulation=true]) :is(.segmented button,.segmented button .tick){transition:none;transform:none}'
 +'@media (prefers-reduced-motion:reduce){.quick-row,.segmented button,.segmented button .tick{transition:none}.segmented button:active{transform:none}.quick-row.changed{animation:none}}';

const text=(value,language)=>typeof value==='string'?value:localized(value,language);
// A pointer target inside a control row. The row owns focus and the keys, so an option is a plain element with its role
// set directly (registry element() would turn a native button into a Material button and move its role to data-role).
const pointerTarget=(doc,className,attributes={})=>{const node=doc.createElement('span');node.className=className;for(const[key,value]of Object.entries(attributes))node.setAttribute(key,value);return node;};

/** Builds one live control row, or returns null when the control description is not usable. */
export function renderQuickControl(item,{label,shortcut,language='en',icon,child=false,onError=()=>{},admitted=()=>true,alive=()=>true}={}){
 const control=item?.control;if(!control||typeof control.get!=='function'||typeof control.set!=='function')return null;
 const kind=control.type;if(!['switch','choice','slider','stepper','color','swatches'].includes(kind))return null;
 const disabled=Boolean(item.disabled||control.disabledReason);
 // A slider, a row of swatches and a wide choice take the full width under their label, as the menu boards draw them.
 const wide=kind==='slider'||kind==='swatches'||(kind==='choice'&&control.wide===true);
 const row=element('div',{class:`quick-row ${kind}${wide?' wide':''}${child?' child':''}`,tabindex:'-1','aria-disabled':String(disabled)});
 if(item.icon&&icon){const glyph=icon(item.icon);glyph.setAttribute('class','item-icon');row.append(glyph);}
 const words=element('div',{class:'quick-text'});words.append(element('span',{class:'quick-label',text:label}));
 const sub=control.disabledReason?text(control.disabledReason,language):item.description?text(item.description,language):'';
 if(sub){words.append(element('span',{class:'quick-sub',text:sub}));row.setAttribute('aria-description',sub);}
 row.append(words);
 // The shortcut comes from the shortcut registry through the menu; a bare written one is shown only as a fallback.
 const keys=shortcut===undefined?(item.shortcut?{label:String(item.shortcut),aria:String(item.shortcut)}:null):shortcut;
 if(keys){row.setAttribute('aria-keyshortcuts',keys.aria);row.append(element('span',{class:'shortcut','aria-hidden':'true',text:keys.label}));}
 // An optional explanation sits behind an info button and opens under the row, as the menu boards draw it.
 let note=null;
 if(item.info){note=element('p',{class:'quick-note',role:'note',text:text(item.info,language)});note.hidden=true;const about=pointerTarget(row.ownerDocument,'quick-info',{role:'button','aria-expanded':'false','aria-label':`${text({en:'About',yue:'關於'},language)} ${label}`});const glyph=icon?icon('info'):null;if(glyph)about.append(glyph);else about.textContent='i';about.addEventListener('click',event=>{event.stopPropagation();const open=note.hidden;note.hidden=!open;about.setAttribute('aria-expanded',String(open));});row.append(about);row.quickInfo=()=>about.click();}
 let busy=false;
 const read=()=>{try{return control.get();}catch{return undefined;}};
 const commit=async value=>{if(disabled||busy||!alive()||!admitted())return;busy=true;try{await control.set(value);row.classList.remove('changed');void row.offsetWidth;row.classList.add('changed');}catch(error){onError(error);}finally{busy=false;if(alive())paint();}};
 let paint=()=>{};
 if(kind==='switch'){
  row.setAttribute('role','menuitemcheckbox');row.setAttribute('aria-label',label);
  // The board switch (board-system.css): a 52 by 32 track with a thumb that grows when on. The row is the control.
  const toggle=element('span',{class:'board-sw quick-switch','aria-hidden':'true'});const track=element('span',{class:'board-tr'});track.append(element('span',{class:'board-th'}));toggle.append(track);row.append(toggle);
  paint=()=>{const on=Boolean(read());row.setAttribute('aria-checked',String(on));toggle.setAttribute('aria-checked',String(on));};
  row.quickStep=()=>commit(!read());row.addEventListener('click',event=>{event.stopPropagation();row.quickStep();});
 }
 if(kind==='choice'){
  const options=(control.options||[]).filter(entry=>entry&&'value' in entry);if(!options.length)return null;
  row.setAttribute('role','radiogroup');row.setAttribute('aria-label',label);
  const group=element('div',{class:'board-seg'});
  const buttons=options.map(option=>{const name=text(option.label??String(option.value),language);const button=pointerTarget(row.ownerDocument,'seg-option',{role:'radio','aria-label':name,'aria-disabled':String(disabled)});const tick=icon?icon('check'):null;if(tick){tick.setAttribute('class','tick');button.append(tick);}button.append(element('span',{text:name}));button.addEventListener('click',event=>{event.stopPropagation();commit(option.value);});group.append(button);return button;});
  row.append(group);
  paint=()=>{const current=read();options.forEach((option,index)=>buttons[index].setAttribute('aria-checked',String(option.value===current)));};
  row.quickStep=direction=>{const at=options.findIndex(option=>option.value===read());commit(options[(Math.max(at,0)+direction+options.length)%options.length].value);};
 }
 if(kind==='slider'){
  const min=Number(control.min??0),max=Number(control.max??100),step=Number(control.step??1);
  const format=value=>typeof control.format==='function'?String(control.format(value)):String(value);
  row.setAttribute('role','slider');row.setAttribute('aria-label',label);row.setAttribute('aria-valuemin',String(min));row.setAttribute('aria-valuemax',String(max));
  // A native range under the label, as the board draws it; the row carries the slider semantics.
  const slider=row.ownerDocument.createElement('input');slider.type='range';slider.className='quick-slider';slider.setAttribute('aria-hidden','true');slider.tabIndex=-1;slider.min=String(min);slider.max=String(max);slider.step=String(step);slider.disabled=disabled;
  const output=element('span',{class:'quick-value','aria-hidden':'true'});const range=element('span',{class:'quick-range'});range.append(slider,output);row.append(range);
  paint=()=>{const value=Number(read());if(!Number.isFinite(value))return;slider.value=value;output.textContent=format(value);row.setAttribute('aria-valuenow',String(value));row.setAttribute('aria-valuetext',format(value));};
  slider.addEventListener('input',event=>{event.stopPropagation();output.textContent=format(Number(slider.value));});
  slider.addEventListener('change',event=>{event.stopPropagation();commit(Number(slider.value));});
  slider.addEventListener('click',event=>event.stopPropagation());
  row.quickStep=direction=>{const value=Number(read());commit(Math.min(max,Math.max(min,(Number.isFinite(value)?value:min)+direction*step)));};
 }
 if(kind==='stepper'){
  const min=Number(control.min??0),max=Number(control.max??100),step=Number(control.step??1);
  const format=value=>typeof control.format==='function'?String(control.format(value)):String(value);
  row.setAttribute('role','spinbutton');row.setAttribute('aria-label',label);row.setAttribute('aria-valuemin',String(min));row.setAttribute('aria-valuemax',String(max));
  const box=element('div',{class:'stepper'});const output=element('span',{class:'quick-value','aria-hidden':'true'});
  const press=(name,direction,words)=>{const button=element('button',{type:'button',tabindex:'-1','aria-hidden':'true',title:text(words,language)});const glyph=icon?icon(name):null;if(glyph)button.append(glyph);else button.textContent=direction>0?'+':'−';button.disabled=disabled;button.addEventListener('click',event=>{event.stopPropagation();row.quickStep(direction);});return button;};
  box.append(press('remove',-1,{en:'Decrease',yue:'減少'}),output,press('add',1,{en:'Increase',yue:'增加'}));row.append(box);
  paint=()=>{const value=Number(read());if(!Number.isFinite(value))return;output.textContent=format(value);row.setAttribute('aria-valuenow',String(value));row.setAttribute('aria-valuetext',format(value));};
  row.quickStep=direction=>{const value=Number(read());commit(Math.min(max,Math.max(min,(Number.isFinite(value)?value:min)+direction*step)));};
 }
 if(kind==='swatches'){
  const options=(control.options||[]).filter(entry=>entry&&'value' in entry);if(!options.length)return null;
  row.setAttribute('role','radiogroup');row.setAttribute('aria-label',label);
  const group=element('div',{class:'swatch-group'});
  const buttons=options.map(option=>{const name=text(option.label??String(option.value),language);const button=pointerTarget(row.ownerDocument,'swatch-option',{role:'radio','aria-label':name,title:name,'data-swatch':String(option.value),'aria-disabled':String(disabled)});if(option.color)button.style.setProperty('--swatch',option.color);const tick=icon?icon('check'):null;if(tick){tick.setAttribute('class','tick');button.append(tick);}button.addEventListener('click',event=>{event.stopPropagation();commit(option.value);});group.append(button);return button;});
  row.append(group);
  paint=()=>{const current=read();options.forEach((option,index)=>buttons[index].setAttribute('aria-checked',String(option.value===current)));};
  row.quickStep=direction=>{const at=options.findIndex(option=>option.value===read());commit(options[(Math.max(at,0)+direction+options.length)%options.length].value);};
 }
 if(kind==='color'){
  const presets=(control.options||[]).filter(option=>option&&typeof option.value==='string');
  row.setAttribute('role','menuitem');row.setAttribute('aria-haspopup','dialog');
  const swatch=element('span',{class:'swatch','aria-hidden':'true'});row.append(swatch);
  paint=()=>{const value=String(read()??'');swatch.style.background=value||'transparent';const preset=presets.find(option=>option.value.toLowerCase()===value.toLowerCase());row.setAttribute('aria-label',`${label}, ${preset?text(preset.label??preset.value,language):value||text({en:'no colour',yue:'冇顏色'},language)}`);};
  const openPicker=()=>{if(disabled||!alive()||!admitted())return;try{control.open?.();}catch(error){onError(error);}};
  row.quickStep=direction=>{if(!presets.length){if(direction>0)openPicker();return;}const at=presets.findIndex(option=>option.value.toLowerCase()===String(read()??'').toLowerCase());commit(presets[(Math.max(at,0)+direction+presets.length)%presets.length].value);};
  row.quickOpen=openPicker;row.addEventListener('click',event=>{event.stopPropagation();openPicker();});
 }
 if(note)row.append(note);
 paint();return row;
}
