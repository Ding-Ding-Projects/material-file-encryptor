import {withIcon} from '../../icons.js';
import {control} from '../../../shared/surface/controls.js';
import {textQrMatrix} from '../access/qr.js';
import {adoptPageSheet, iconTile, PAGE_SHEET_BASE} from '../status/page-sheet.js';

// The code card: the grouped code in a large tonal tile beside a QR code that stays dark on white for every camera.
const PAIRING_SHEET = PAGE_SHEET_BASE + `
.browser-pairing-display{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:16px 24px;padding:24px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);animation:m3-page-pop var(--motion-medium,400ms) var(--motion-spring) both}
.browser-pairing-display[hidden]{display:none}
.browser-pairing-display>p{color:inherit}
.browser-pairing-code{grid-column:1;font:500 clamp(32px,6vw,48px)/1.1 var(--mfe-mono,ui-monospace,monospace)!important;letter-spacing:.12em;color:inherit!important;user-select:all}
.browser-pairing-qr-host{grid-column:2;grid-row:1/span 2;display:grid;place-items:center;padding:10px;border-radius:var(--shape-corner-large,16px);background:white}
.browser-pairing-qr{display:block;inline-size:min(200px,40vw);block-size:auto;border-radius:var(--shape-corner-medium,12px)}
.browser-pairing-remaining{grid-column:1;display:inline-flex;justify-self:start;align-items:center;min-block-size:32px;padding:0 14px;border-radius:var(--shape-corner-full,999px);background:color-mix(in srgb,currentColor 12%,transparent);font-variant-numeric:tabular-nums;font-weight:500}
.browser-pairing-remaining:empty{display:none}
@media(max-width:560px){.browser-pairing-display{grid-template-columns:minmax(0,1fr)}.browser-pairing-qr-host{grid-column:1;grid-row:auto;justify-self:start}}`;

const SVG='http://www.w3.org/2000/svg';
const grouped=code=>code.length===8?`${code.slice(0,4)} ${code.slice(4)}`:code;

function qrElement(code,label){
  const matrix=textQrMatrix(code),size=matrix.length+8;let path='';
  for(let y=0;y<matrix.length;y++)for(let x=0;x<matrix.length;x++)if(matrix[y][x])path+=`M${x+4},${y+4}h1v1h-1z`;
  const svg=document.createElementNS(SVG,'svg');svg.setAttribute('viewBox',`0 0 ${size} ${size}`);svg.setAttribute('width',String(size*6));svg.setAttribute('height',String(size*6));svg.setAttribute('role','img');svg.setAttribute('aria-label',label);svg.setAttribute('class','browser-pairing-qr');
  const background=document.createElementNS(SVG,'rect');background.setAttribute('width',String(size));background.setAttribute('height',String(size));background.setAttribute('fill','#fff');
  const modules=document.createElementNS(SVG,'path');modules.setAttribute('d',path);modules.setAttribute('fill','#000');
  svg.append(background,modules);return svg;
}

/**
 * Shows the one-time browser pairing code the main process issued. The code is
 * held only in this view's memory, cleared on hide, expiry and destroy, and
 * never written to storage, a log or a notification.
 */
export function mountBrowserPairing(host,{translate=value=>value,request,now=Date.now,setInterval:interval=globalThis.setInterval,clearInterval:stop=globalThis.clearInterval,subscribeLanguage=null}={}){
  host.replaceChildren();
  const title=document.createElement('h2');title.textContent=translate('Pair a browser');
  const help=document.createElement('p');help.textContent=translate('Show a one-time code here, then type it or scan it in the browser extension. You still approve the pairing on this desktop.');
  // The status line is stored as a source phrase (plus an optional detail) so it can be translated again when the language changes.
  const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  let statusSource='',statusDetail=null,validSeconds=null,qrCode=null;
  const setStatus=(source='',detail=null)=>{statusSource=source;statusDetail=detail;status.textContent=source?(detail===null?translate(source):`${translate(source)}: ${translate(detail)}`):'';};
  const display=document.createElement('div');display.className='browser-pairing-display';display.hidden=true;
  const text=document.createElement('p');text.className='browser-pairing-code';
  const remaining=document.createElement('p');remaining.className='browser-pairing-remaining';
  const qr=document.createElement('div');qr.className='browser-pairing-qr-host';
  display.append(text,qr,remaining);
  const actions=document.createElement('div');actions.className='actions';
  const show=withIcon(control('button',{type:'button'}),'link');show.textContent=translate('Show pairing code');
  const hide=withIcon(control('button',{type:'button'}),'close');hide.textContent=translate('Hide pairing code');hide.hidden=true;
  actions.append(show,hide);
  // Material 3 Expressive layout: a tonal hero with a filled link tile, then the code card and the pill actions.
  adoptPageSheet(host,'browser-pairing',PAIRING_SHEET);
  const copy=document.createElement('div');copy.className='m3-page-copy';copy.append(title,help);
  const hero=document.createElement('section');hero.className='m3-page-hero';hero.append(iconTile('link'),copy);
  const page=document.createElement('div');page.className='m3-page browser-pairing-page';page.append(hero,status,display,actions);
  host.append(page);
  let expires=0,timer=null,generation=0,disposed=false;
  function clearDisplay(){if(timer!==null){stop(timer);timer=null;}expires=0;validSeconds=null;qrCode=null;text.textContent='';text.removeAttribute('aria-label');qr.replaceChildren();remaining.textContent='';display.hidden=true;hide.hidden=true;}
  const renderRemaining=()=>{if(validSeconds!==null)remaining.textContent=`${translate('Valid for')} ${validSeconds} ${translate('seconds')}`;};
  function tick(){
    const seconds=Math.ceil((expires-now())/1000);
    if(seconds<=0){clearDisplay();setStatus('The code expired. Show a new one.');return;}
    validSeconds=seconds;renderRemaining();
  }
  /** Re-applies every visible label in the currently selected interface language. The code itself is never touched. */
  function relabel(){
    if(disposed)return;
    title.textContent=translate('Pair a browser');
    help.textContent=translate('Show a one-time code here, then type it or scan it in the browser extension. You still approve the pairing on this desktop.');
    show.textContent=translate('Show pairing code');hide.textContent=translate('Hide pairing code');
    setStatus(statusSource,statusDetail);renderRemaining();
    if(qrCode!==null&&!display.hidden)qr.replaceChildren(qrElement(qrCode,translate('Browser pairing QR code')));
  }
  const unsubscribe=typeof subscribeLanguage==='function'?subscribeLanguage(relabel):null;
  show.addEventListener('click',async()=>{
    const own=++generation;show.disabled=true;clearDisplay();setStatus('');
    try{
      const issued=await request('issue');
      if(disposed||own!==generation){void request('clear').catch(()=>{});return;}
      if(!issued||typeof issued.code!=='string'||!Number.isSafeInteger(issued.expiresAt))throw new Error('Invalid pairing code response.');
      expires=issued.expiresAt;text.textContent=grouped(issued.code);text.setAttribute('aria-label',issued.code.split('').join(' '));
      qrCode=issued.code;qr.replaceChildren(qrElement(issued.code,translate('Browser pairing QR code')));
      display.hidden=false;hide.hidden=false;setStatus('Enter this code in the extension, or scan it. Approve the request when this desktop asks.');
      tick();timer=interval(tick,1000);
    }catch(error){clearDisplay();if(!disposed&&own===generation)setStatus('Pairing code unavailable',String(error?.message||'Unavailable'));}
    finally{if(!disposed&&own===generation)show.disabled=false;}
  });
  hide.addEventListener('click',()=>{generation++;clearDisplay();setStatus('Pairing code hidden and cleared.');show.disabled=false;void request('clear').catch(()=>{});});
  return{
    get visible(){return !display.hidden;},
    relabel,
    destroy(){disposed=true;if(typeof unsubscribe==='function')unsubscribe();generation++;const wasShown=!display.hidden;clearDisplay();host.replaceChildren();if(wasShown)void request('clear').catch(()=>{});},
  };
}
