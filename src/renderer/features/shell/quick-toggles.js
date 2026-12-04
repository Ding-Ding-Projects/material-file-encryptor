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

/** The workspace quick settings, in the order the Settings page lists them. */
export function workspaceQuickToggles({doc=document,helpMode}={}){
 const items=[
  {id:'quick-theme',section:0,icon:'contrast',label:{en:'Theme',yue:'主題'},control:{type:'choice',options:[{value:'system',label:{en:'System',yue:'系統'}},{value:'light',label:{en:'Light',yue:'淺色'}},{value:'dark',label:{en:'Dark',yue:'深色'}}],...settingDriver(doc,'theme-setting','select')}},
  {id:'quick-density',section:0,icon:'density',label:{en:'Row density',yue:'列密度'},control:{type:'choice',options:[{value:'compact',label:{en:'Compact',yue:'緊密'}},{value:'comfortable',label:{en:'Comfortable',yue:'寬鬆'}}],...settingDriver(doc,'density-setting','select')}},
  {id:'quick-text-size',section:0,icon:'text_size',label:{en:'Text size',yue:'文字大小'},control:{type:'slider',min:90,max:200,step:5,format:value=>`${value}%`,...settingDriver(doc,'text-scale-setting','slider')}},
  {id:'quick-contrast',section:0,icon:'visibility',label:{en:'High contrast',yue:'高對比'},control:{type:'switch',...settingDriver(doc,'high-contrast-setting','switch')}},
  {id:'quick-sound',section:1,icon:'volume',label:{en:'Sound effects',yue:'音效'},control:{type:'switch',...settingDriver(doc,'soundEffects-setting','switch')}},
  {id:'quick-volume',section:1,icon:'volume',label:{en:'Sound volume',yue:'音量'},control:{type:'slider',min:0,max:100,step:5,format:value=>`${value}%`,...settingDriver(doc,'soundVolume-setting','slider')}}
 ];
 if(helpMode)items.push({id:'quick-help-mode',section:1,icon:'help',label:{en:'Help mode',yue:'說明模式'},control:{type:'switch',get:()=>doc.documentElement.dataset.helpMode==='on',set:value=>{if((doc.documentElement.dataset.helpMode==='on')!==Boolean(value))helpMode.toggle();}}});
 return items;
}
