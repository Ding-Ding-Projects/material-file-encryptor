import {icon} from './icons.js';
import '../shared/surface/material.js';
import '../shared/surface/search.js';
// The tray card page. It renders the bounded view the main process hands it and asks for actions only by id.
const $=id=>document.getElementById(id);
const card=document.querySelector('.tray-card');
let current=null;
// The card's own filter field, with the shared anchored regex builder, at the head of the quick settings and commands.
const search=document.createElement('mfe-search');search.setAttribute('label','Filter actions');search.setAttribute('data-menu-search','');
document.querySelector('.tray-head').after(search);
async function applyFilter(){const nodes=[...document.querySelectorAll('.tray-toggle,.tray-action')];const rows=nodes.map((node,index)=>({id:String(index),text:node.textContent}));const kept=await search.filter?.(rows);if(!kept)return;const ids=new Set(kept.map(row=>row.id));nodes.forEach((node,index)=>{node.hidden=!ids.has(String(index));});requestAnimationFrame(()=>window.trayCard.resize(card.getBoundingClientRect().height));}
search.addEventListener('search-change',()=>void applyFilter());
search.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();event.stopPropagation();document.querySelector('.tray-toggle:not([hidden]),.tray-action:not([hidden])')?.focus();}});
function el(tag,attributes={},children=[]){const node=document.createElement(tag);for(const[name,value]of Object.entries(attributes))if(value!==undefined&&value!==null)node.setAttribute(name,String(value));node.append(...children);return node;}
function render(view){
 current=view;document.documentElement.dataset.theme=view.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
 if(view.language)document.documentElement.lang=view.language==='yue'?'zh-HK':view.language;
 card.dataset.unlocked=String(view.unlocked);card.dataset.origin=view.origin;
 $('tray-title').textContent=view.title;$('tray-status').textContent=view.status;
 $('tray-badge').replaceChildren(icon(view.unlocked?'lock_open':'encrypted',{filled:true}));
 $('tray-progress').replaceChildren(...view.progress.map(row=>{const bar=el('span');if(row.value!==null)bar.style.width=Math.round(row.value*100)+'%';return el('div',{class:'tray-progress-row'},[row.label,el('div',{class:'tray-bar',role:'progressbar','aria-label':row.label,...(row.value!==null?{'aria-valuenow':Math.round(row.value*100),'aria-valuemin':0,'aria-valuemax':100}:{})},[bar])]);}));
 $('tray-toggles').replaceChildren(...view.toggles.map((toggle,index)=>{const button=el('button',{type:'button',class:'tray-toggle','aria-pressed':toggle.on,'aria-disabled':!toggle.enabled},[icon(toggle.icon||'check',{filled:toggle.on}),toggle.label]);button.style.setProperty('--i',String(index));button.addEventListener('click',()=>{if(toggle.enabled)window.trayCard.act(view.nonce,toggle.id);});return button;}));
 const rows=[];let section;view.actions.forEach((action,index)=>{if(section!==undefined&&action.section!==section)rows.push(el('div',{class:'tray-divider',role:'separator'}));section=action.section;const button=el('button',{type:'button',class:'tray-action'+(action.danger?' danger':''),role:'menuitem','aria-disabled':!action.enabled},[icon(action.icon||'open'),el('span',{},[action.label]),...(action.detail?[el('small',{},[action.detail])]:[])]);button.style.setProperty('--i',String(index));button.addEventListener('click',()=>{if(action.enabled)window.trayCard.act(view.nonce,action.id);});rows.push(button);});
 $('tray-actions').replaceChildren(...rows);
 void applyFilter();
}
async function refresh(replay){try{const view=await window.trayCard.view();if(replay&&!matchMedia('(prefers-reduced-motion: reduce)').matches){card.style.animation='none';void card.offsetWidth;card.style.animation='';}render(view);}catch{/* the card was closed */}}
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();window.trayCard.close();return;}
 if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
 const items=[...document.querySelectorAll('.tray-toggle,.tray-action')].filter(node=>!node.hidden&&node.getAttribute('aria-disabled')!=='true');const at=items.indexOf(document.activeElement);
 event.preventDefault();items[(at+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
});
window.trayCard.onRefresh(()=>refresh(true));
refresh(false);
