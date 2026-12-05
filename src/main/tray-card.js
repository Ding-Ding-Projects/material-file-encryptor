import path from 'node:path';
import {randomUUID} from 'node:crypto';

// The tray menu as a Material card instead of the operating system's plain menu. It is a small frameless window owned
// by the main process; its page only reads a bounded view and asks for one of the actions in that view by id, with the
// card's one-time nonce. Clicking elsewhere hides it. If the window cannot be created, the caller keeps the native menu.

const clean=(value,limit)=>typeof value==='string'?value.slice(0,limit):'';
// The card is 392px wide with 28px corners, as the tray menu board draws it; the window itself is transparent.
const WIDTH=392;

/** Normalizes a card description into the bounded view the page may read. */
export function trayCardView(input={}){
 const actions=(Array.isArray(input.actions)?input.actions:[]).slice(0,12).map(action=>({id:clean(action.id,64),label:clean(action.label,120),icon:clean(action.icon,40),detail:clean(action.detail,80),enabled:action.enabled!==false,danger:Boolean(action.danger),section:Number.isInteger(action.section)?action.section:0}));
 const toggles=(Array.isArray(input.toggles)?input.toggles:[]).slice(0,4).map(toggle=>({id:clean(toggle.id,64),label:clean(toggle.label,60),icon:clean(toggle.icon,40),info:clean(toggle.info,200),on:Boolean(toggle.on),enabled:toggle.enabled!==false}));
 const number=(value,fallback)=>Number.isFinite(value)?value:fallback;
 const sliders=(Array.isArray(input.sliders)?input.sliders:[]).slice(0,2).map(slider=>{const min=number(slider.min,0),max=Math.max(min,number(slider.max,100));return{id:clean(slider.id,64),label:clean(slider.label,60),icon:clean(slider.icon,40),info:clean(slider.info,200),min,max,step:Math.max(1,number(slider.step,1)),value:Math.max(min,Math.min(max,number(slider.value,min))),enabled:slider.enabled!==false};});
 const footer=input.footer&&typeof input.footer.text==='string'?{icon:clean(input.footer.icon,40),text:clean(input.footer.text,120)}:null;
 return{title:clean(input.title,120)||'Material File Encryptor',status:clean(input.status,160),unlocked:Boolean(input.unlocked),progress:(Array.isArray(input.progress)?input.progress:[]).slice(0,4).map(row=>({label:clean(row.label,160),value:Number.isFinite(row.value)?Math.max(0,Math.min(1,row.value)):null})),toggles,sliders,actions,footer,theme:input.theme==='dark'||input.theme==='light'?input.theme:null,language:clean(input.language,16)};
}

/** Where the card goes: beside the tray icon, kept inside the work area of that display. */
export function trayCardBounds(trayBounds,workArea,height){
 const h=Math.max(160,Math.min(720,Math.ceil(height||480)));
 const area=workArea||{x:0,y:0,width:1280,height:800};
 const anchor=trayBounds&&trayBounds.width?trayBounds:{x:area.x+area.width,y:area.y+area.height,width:0,height:0};
 const below=anchor.y<area.y+area.height/2;
 let x=Math.round(anchor.x+anchor.width/2-WIDTH/2),y=below?anchor.y+anchor.height+8:anchor.y-h-8;
 x=Math.max(area.x+8,Math.min(x,area.x+area.width-WIDTH-8));y=Math.max(area.y+8,Math.min(y,area.y+area.height-h-8));
 return{x,y,width:WIDTH,height:h,origin:below?'top':'bottom'};
}

export function createTrayCard({BrowserWindow,ipcMain,screen,preloadPath,pagePath,getView,onAction,onSet,onError=()=>{}}){
 let window=null,nonce=randomUUID(),height=480,lastTray=null;
 const alive=()=>window&&!window.isDestroyed();
 const view=()=>({...trayCardView(getView?.()||{}),nonce,origin:trayCardBounds(lastTray,screen?.getDisplayMatching?.(lastTray||{x:0,y:0,width:1,height:1})?.workArea,height).origin});
 ipcMain.handle('tray-card:view',event=>{if(!alive()||event.sender.id!==window.webContents.id)throw new Error('The tray card is unavailable.');return view();});
 ipcMain.on('tray-card:action',(event,givenNonce,id)=>{
  if(!alive()||event.sender.id!==window.webContents.id||givenNonce!==nonce)return;
  const current=trayCardView(getView?.()||{});const known=[...current.actions,...current.toggles].find(item=>item.id===id&&item.enabled);if(!known)return;
  // Commands close the card; a quick toggle keeps it open so several can be changed in one visit.
  if(current.actions.some(action=>action.id===id))hide();
  Promise.resolve().then(()=>onAction?.(id)).catch(onError).finally(()=>refresh());
 });
 // A slider sends its new value; it must be one of the sliders in the current view, and the value is clamped to its range.
 ipcMain.on('tray-card:set',(event,givenNonce,id,value)=>{
  if(!alive()||event.sender.id!==window.webContents.id||givenNonce!==nonce||!Number.isFinite(value))return;
  const slider=trayCardView(getView?.()||{}).sliders.find(item=>item.id===id&&item.enabled);if(!slider)return;
  Promise.resolve().then(()=>onSet?.(id,Math.max(slider.min,Math.min(slider.max,Math.round(value))))).catch(onError).finally(()=>refresh());
 });
 ipcMain.on('tray-card:resize',(event,next)=>{if(!alive()||event.sender.id!==window.webContents.id||!Number.isFinite(next))return;height=next;place();});
 ipcMain.on('tray-card:close',event=>{if(alive()&&event.sender.id===window.webContents.id)hide();});
 function place(){if(!alive())return;const area=screen?.getDisplayMatching?.(lastTray||{x:0,y:0,width:1,height:1})?.workArea;const bounds=trayCardBounds(lastTray,area,height);window.setBounds({x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height});}
 function create(){
  window=new BrowserWindow({width:WIDTH,height,show:false,frame:false,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,alwaysOnTop:true,autoHideMenuBar:true,transparent:true,backgroundColor:'#00000000',hasShadow:false,title:'Material File Encryptor',
   webPreferences:{preload:preloadPath,contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}});
  window.webContents.on('will-navigate',event=>event.preventDefault());window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.on('blur',()=>hide());window.on('closed',()=>{window=null;});
  return window.loadFile(pagePath);
 }
 async function show(trayBounds){
  lastTray=trayBounds||null;nonce=randomUUID();
  try{if(!alive())await create();place();window.webContents.send('tray-card:refresh');window.show();window.focus();return true;}
  catch(error){onError(error);return false;}
 }
 function hide(){if(alive()&&window.isVisible())window.hide();}
 function refresh(){if(alive()&&window.isVisible())window.webContents.send('tray-card:refresh');}
 return{show,hide,refresh,toggle:trayBounds=>alive()&&window.isVisible()?(hide(),true):show(trayBounds),destroy(){if(alive())window.destroy();window=null;}};
}

export const trayCardPaths=directory=>({preloadPath:path.join(directory,'tray-card-preload.cjs'),pagePath:path.resolve(directory,'../renderer/tray-card.html')});
