import {icon} from './icons.js';
import '../shared/surface/material.js';
import '../shared/surface/search.js';
// The tray card page. It renders the bounded view the main process hands it and asks for actions only by id (and, for a
// slider, a number), always with the card's one-time nonce.
const $=id=>document.getElementById(id);
const card=document.querySelector('.tray-card');
let current=null,openInfo=null;
// The card's own filter field, with the shared anchored pattern builder, at the head of the tiles and commands.
const search=document.createElement('mfe-search');search.setAttribute('label','Filter tray actions');search.setAttribute('data-menu-search','');search.setAttribute('data-pill','');
document.querySelector('.tray-head').after(search);
const resize=()=>requestAnimationFrame(()=>window.trayCard.resize(Math.ceil(card.getBoundingClientRect().height)));
/** Filters tiles, slider rows and commands by their label; a divider is kept only between two visible groups. */
async function applyFilter(){
 const nodes=[...document.querySelectorAll('.tray-tile,.tray-row,.tray-action')];
 const rows=nodes.map((node,index)=>({id:String(index),text:node.dataset.label||node.textContent}));
 const kept=await search.filter?.(rows);if(!kept)return;
 const ids=new Set(kept.map(row=>row.id));nodes.forEach((node,index)=>{node.hidden=!ids.has(String(index));});
 const actions=[...$('tray-actions').children];
 actions.forEach((node,index)=>{if(!node.classList.contains('tray-divider'))return;if(node.classList.contains('lead')){node.hidden=Boolean(search.query);return;}const before=actions.slice(0,index).some(other=>other.classList.contains('tray-action')&&!other.hidden),after=actions.slice(index+1).some(other=>other.classList.contains('tray-action')&&!other.hidden);node.hidden=Boolean(search.query)||!before||!after;});
 $('tray-empty').hidden=!search.query||ids.size>0;
 resize();
}
search.addEventListener('search-change',()=>void applyFilter());
search.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();event.stopPropagation();focusables()[0]?.focus();}});
function el(tag,attributes={},children=[]){const node=document.createElement(tag);for(const[name,value]of Object.entries(attributes))if(value!==undefined&&value!==null)node.setAttribute(name,String(value));node.append(...children);return node;}
const focusables=()=>[...document.querySelectorAll('.tray-toggle,.tray-row input,.tray-action')].filter(node=>!node.closest('[hidden]')&&node.getAttribute('aria-disabled')!=='true');
/** An info button: it shows the explanation in a note and says whether it is open. */
function infoButton(key,label,text,note){
 const button=el('button',{type:'button',class:'tray-info','aria-label':`About ${label}`,'aria-expanded':openInfo===key},[icon('info',{filled:openInfo===key})]);
 button.addEventListener('click',()=>{openInfo=openInfo===key?null:key;render(current);});
 if(openInfo===key){note.textContent=text;note.hidden=false;}
 return button;
}
function render(view){
 current=view;document.documentElement.dataset.theme=view.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
 if(view.language)document.documentElement.lang=view.language==='yue'?'zh-HK':view.language;
 card.dataset.unlocked=String(view.unlocked);card.dataset.origin=view.origin;
 $('tray-title').textContent=view.title;$('tray-status').textContent=view.status;
 $('tray-badge').replaceChildren(icon('shield',{filled:true}));
 $('tray-progress').replaceChildren(...view.progress.map(row=>{const bar=el('span');if(row.value!==null)bar.style.width=Math.round(row.value*100)+'%';return el('div',{class:'tray-progress-row'},[row.label,el('div',{class:'tray-bar',role:'progressbar','aria-label':row.label,...(row.value!==null?{'aria-valuenow':Math.round(row.value*100),'aria-valuemin':0,'aria-valuemax':100}:{})},[bar])]);}));
 const tileNote=$('tray-tile-note');tileNote.hidden=true;
 $('tray-toggles').replaceChildren(...view.toggles.map((toggle,index)=>{
  const button=el('button',{type:'button',class:'tray-toggle',role:'switch','aria-checked':toggle.on,'aria-disabled':!toggle.enabled},[icon(toggle.icon||'check',{filled:toggle.on}),el('span',{},[toggle.label])]);
  button.addEventListener('click',()=>{if(toggle.enabled)window.trayCard.act(view.nonce,toggle.id);});
  const tile=el('div',{class:'tray-tile','data-label':toggle.label},[button]);tile.style.setProperty('--i',String(index));
  if(toggle.info)tile.append(infoButton('tile:'+toggle.id,toggle.label,toggle.info,tileNote));
  return tile;}));
 $('tray-sliders').replaceChildren(...(view.sliders||[]).map((slider,index)=>{
  const input=el('input',{type:'range',min:slider.min,max:slider.max,step:slider.step,value:slider.value,'aria-label':slider.label,...(slider.enabled?{}:{disabled:''})});
  const output=el('output',{},[`${slider.value}%`]);
  input.addEventListener('input',()=>{output.textContent=`${input.value}%`;});
  input.addEventListener('change',()=>{if(slider.enabled)window.trayCard.set(view.nonce,slider.id,Number(input.value));});
  const note=el('p',{class:'tray-note',role:'note',hidden:''});
  const row=el('div',{class:'tray-row','data-label':slider.label},[icon(slider.icon||'volume'),el('span',{class:'label'},[slider.label])]);
  if(slider.info)row.append(infoButton('slider:'+slider.id,slider.label,slider.info,note));
  row.append(el('span',{class:'tray-slider'},[input,output]),note);row.style.setProperty('--i',String(index));
  return row;}));
 const rows=[];let section;
 view.actions.forEach((action,index)=>{
  if(section!==undefined&&action.section!==section)rows.push(el('hr',{class:'tray-divider',role:'separator'}));section=action.section;
  const button=el('button',{type:'button',class:'tray-action'+(action.danger?' danger':''),role:'menuitem','aria-disabled':!action.enabled,'data-label':action.label},[icon(action.icon||'open'),el('span',{class:'label'},[action.label]),...(action.detail?[el('kbd',{},[action.detail])]:[])]);
  button.style.setProperty('--i',String(index+(view.sliders||[]).length));
  button.addEventListener('click',()=>{if(action.enabled)window.trayCard.act(view.nonce,action.id);});
  rows.push(button);});
 // A divider separates the slider from the commands, as the board draws it.
 if((view.sliders||[]).length&&rows.length)rows.unshift(el('hr',{class:'tray-divider lead',role:'separator'}));
 $('tray-actions').replaceChildren(...rows);
 const foot=$('tray-foot');foot.hidden=!view.footer;if(view.footer)foot.replaceChildren(icon(view.footer.icon||'cloud_done'),el('span',{},[view.footer.text]));
 void applyFilter();
}
async function refresh(replay){try{const view=await window.trayCard.view();if(replay&&!matchMedia('(prefers-reduced-motion: reduce)').matches){card.style.animation='none';void card.offsetWidth;card.style.animation='';}render(view);}catch{/* the card was closed */}}
document.addEventListener('keydown',event=>{
 // Ctrl+Q quits from the card too, as the Quit row's key says.
 if(event.ctrlKey&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='q'){const quit=current?.actions.find(action=>action.id==='quit'&&action.enabled);if(quit){event.preventDefault();window.trayCard.act(current.nonce,quit.id);}return;}
 if(event.key==='Escape'){event.preventDefault();if(search.query&&typeof search.clear==='function'){search.clear();search.input?.focus?.();return;}window.trayCard.close();return;}
 if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
 if(document.activeElement?.type==='range')return;
 const items=focusables();const at=items.indexOf(document.activeElement);
 event.preventDefault();items[(at+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
});
window.trayCard.onRefresh(()=>refresh(true));
refresh(false);
