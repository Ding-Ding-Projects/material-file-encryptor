// Live setting rows for context menus and the menu bar (ui-contract: "Context menus carry live interactive controls").
// Every row drives the real control on the Settings page and fires the event that control's own listener handles, so
// the menu changes, saves and announces the value through exactly the same code path as Settings does.

const fire=(node,type)=>node.dispatchEvent(new Event(type,{bubbles:true,composed:true}));

/** Reads and writes one Settings control by element id. */
export function settingDriver(doc,id,kind){
 const node=()=>doc.getElementById(id);
 if(kind==='switch')return{get:()=>Boolean(node()?.selected??node()?.checked),set:value=>{const el=node();if(!el)throw new Error('This setting is not available yet.');el.selected=Boolean(value);if('checked' in el)el.checked=Boolean(value);fire(el,'change');}};
 if(kind==='slider')return{get:()=>Number(node()?.value),set:value=>{const el=node();if(!el)throw new Error('This setting is not available yet.');el.value=Number(value);fire(el,'input');fire(el,'change');}};
 return{get:()=>node()?.value,set:value=>{const el=node();if(!el)throw new Error('This setting is not available yet.');el.value=String(value);fire(el,'change');}};
}

/** The Motion values Personalization offers, in its order. */
export const MOTION_CHOICES=Object.freeze([
 {value:'system',label:{en:'System',yue:'系統'}},
 {value:'full',label:{en:'Full',yue:'完整'}},
 {value:'reduced',label:{en:'Reduced',yue:'減少'}}
]);

/**
 * The workspace quick settings, in the order the menu board lists them, followed by the workspace commands.
 *   motion    {get, set} the same Motion preference the Personalization Motion control and the accessibility tools write
 *   plain     {get, set} plain mode on or off, through the same local personalization store as Settings
 *   commands  {newDrive, openEveryTab, openSettings} the workspace actions under the settings
 */
export function workspaceQuickToggles({doc=document,helpMode,motion,plain,commands={}}={}){
 const items=[
  {id:'quick-theme',section:0,icon:'contrast',label:{en:'Theme',yue:'主題'},control:{type:'choice',options:[{value:'system',label:{en:'System',yue:'系統'}},{value:'light',label:{en:'Light',yue:'淺色'}},{value:'dark',label:{en:'Dark',yue:'深色'}}],...settingDriver(doc,'theme-setting','select')}},
  {id:'quick-density',section:0,icon:'density',label:{en:'Row density',yue:'列密度'},info:{en:'Compact fits more rows on screen; Comfortable gives each row more room.',yue:'緊密可以喺畫面放多啲列；寬鬆會俾每列多啲空間。'},control:{type:'choice',options:[{value:'compact',label:{en:'Compact',yue:'緊密'}},{value:'comfortable',label:{en:'Comfortable',yue:'寬鬆'}}],...settingDriver(doc,'density-setting','select')}},
  {id:'quick-text-size',section:0,icon:'text_size',label:{en:'Text size',yue:'文字大小'},info:{en:'Scales every text in the app. Layouts reflow; nothing is cut off.',yue:'放大或縮細程式入面所有文字；版面會重新排，唔會切走內容。'},control:{type:'slider',min:90,max:200,step:5,format:value=>`${value}%`,...settingDriver(doc,'text-scale-setting','slider')}},
  {id:'quick-contrast',section:0,icon:'visibility',label:{en:'High contrast',yue:'高對比'},control:{type:'switch',...settingDriver(doc,'high-contrast-setting','switch')}}
 ];
 if(helpMode)items.push({id:'quick-help-mode',section:0,icon:'help',label:{en:'Help mode',yue:'說明模式'},info:{en:'Shows a short explanation when you point at or focus a control.',yue:'指住或者揀中一個控制項嗰陣，會顯示簡短說明。'},control:{type:'switch',get:()=>doc.documentElement.dataset.helpMode==='on',set:value=>{if((doc.documentElement.dataset.helpMode==='on')!==Boolean(value))helpMode.toggle();}}});
 items.push(
  {id:'quick-sound',section:0,icon:'volume',label:{en:'Sound effects',yue:'音效'},control:{type:'switch',...settingDriver(doc,'soundEffects-setting','switch')}},
  {id:'quick-volume',section:0,icon:'volume',label:{en:'Sound volume',yue:'音量'},control:{type:'slider',min:0,max:100,step:5,format:value=>`${value}%`,...settingDriver(doc,'soundVolume-setting','slider')}}
 );
 if(motion&&typeof motion.get==='function'&&typeof motion.set==='function')items.push({id:'quick-motion',section:0,icon:'motion',label:{en:'Motion',yue:'動態'},info:{en:'System follows the Windows animation setting. Reduced keeps only short fades.',yue:'「系統」跟 Windows 嘅動畫設定；「減少」只保留短嘅淡入淡出。'},control:{type:'choice',wide:true,options:MOTION_CHOICES,get:()=>motion.get(),set:value=>motion.set(value)}});
 if(plain&&typeof plain.get==='function'&&typeof plain.set==='function')items.push({id:'quick-plain-mode',section:0,icon:'contrast',label:{en:'Plain mode',yue:'樸素模式'},info:{en:'Uses your system\'s own colours and fonts, with no glass, shadows or animation. Every feature stays.',yue:'用系統自己嘅顏色同字型，冇玻璃、陰影或者動畫。所有功能都會保留。'},control:{type:'switch',get:()=>Boolean(plain.get()),set:value=>plain.set(Boolean(value))}});
 if(typeof commands.newDrive==='function')items.push({id:'quick-new-drive',section:1,icon:'add',label:{en:'New drive…',yue:'新磁碟…'},run:()=>commands.newDrive()});
 if(typeof commands.openEveryTab==='function')items.push({id:'quick-open-every-tab',section:1,icon:'newtab',label:{en:'Open every tab',yue:'開啟所有分頁'},run:()=>commands.openEveryTab()});
 if(typeof commands.openSettings==='function')items.push({id:'quick-settings',section:1,icon:'settings',label:{en:'Settings',yue:'設定'},run:()=>commands.openSettings()});
 return items;
}
