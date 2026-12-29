import fs from 'node:fs/promises';
import path from 'node:path';
import dns from 'node:dns/promises';
import https from 'node:https';
import net from 'node:net';
import {randomUUID,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createForgeWorkflow} from './forge-workflow.js';
import {consumeBandwidth} from './bandwidth-limiter.js';

const TEXT_LIMIT=256*1024,DOWNLOAD_LIMIT=256*1024*1024;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
function ipv6Number(address){
 const halves=address.split('::'),left=halves[0]?halves[0].split(':'):[],right=halves[1]?halves[1].split(':'):[];
 const groups=halves.length===2?[...left,...Array(8-left.length-right.length).fill('0'),...right]:left;
 return groups.reduce((value,part)=>(value<<16n)|BigInt(parseInt(part,16)),0n);
}
const inPrefix=(value,prefix,bits)=>(value>>BigInt(128-bits))===(prefix>>BigInt(128-bits));
export function isPublicAddress(address){
 if(net.isIP(address)===4){const n=address.split('.').map(Number);return !(n[0]===0||n[0]===10||n[0]===127||n[0]>=224||n[0]===169&&n[1]===254||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&[0,168].includes(n[1])||n[0]===100&&n[1]>=64&&n[1]<=127||n[0]===198&&[18,19,51].includes(n[1])||n[0]===203&&n[1]===0);}
 if(net.isIP(address)===6){
  if(address.includes('.'))return false;
  const value=ipv6Number(address);
  return inPrefix(value,ipv6Number('2000::'),3)&&![[ '2001::',23],['2001:db8::',32],['2002::',16]].some(([prefix,bits])=>inPrefix(value,ipv6Number(prefix),bits));
 }
 return false;
}
const sameFile=(a,b)=>['dev','ino','size','mtimeMs','ctimeMs'].every(key=>a[key]===b[key]);
/** Hash with a bounded buffer and verify the opened file still has the same identity. */
export async function hashEditorFile(file,expected){
 const handle=await fs.open(file,'r');
 try{
  const before=await handle.stat();if(!before.isFile()||before.size>512*1024*1024||expected&&!sameFile(before,expected))throw new Error('The editor changed during verification.');
  const digest=createHash('sha256'),buffer=Buffer.alloc(64*1024);let size=0;
  for(;;){const {bytesRead}=await handle.read(buffer,0,buffer.length,null);if(!bytesRead)break;size+=bytesRead;if(size>512*1024*1024)throw new Error('The editor exceeds the verification limit.');digest.update(buffer.subarray(0,bytesRead));}
  if(size!==before.size||!sameFile(before,await handle.stat())||!sameFile(before,await fs.stat(file)))throw new Error('The editor changed during verification.');
  return digest.digest('hex');
 }finally{await handle.close();}
}
function publicUrl(value){if(typeof value!=='string'||value.length>2048)throw new Error('URL exceeds 2048 characters.');const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443')throw new Error('Use a public HTTPS URL on port 443 without credentials.');url.hash='';return url;}
async function nativeSignature(file){const {inspectAuthenticode}=await import('./ollama-host.js');return inspectAuthenticode(file);}
function responseFor(url,{address,signal}){return new Promise((resolve,reject)=>{const request=https.get(url,{signal,lookup:(_host,_options,done)=>done(null,address.address,address.family)},resolve);request.on('error',reject);});}

/** All filesystem and process actions require opaque grants created by native pickers. */
export function createWorkflowServices({dataDirectory,toolsDirectory,dialog,getWindow=()=>null,openExternal,openPath,emit=()=>{},signatureInspector=nativeSignature,lookup=hostname=>dns.lookup(hostname,{all:true}),request=responseFor,spawnEditor=spawn,forgeAccounts,forgeOwners,forgeService,protectedAccounts,env=process.env}={}){
 const forge=forgeService||createForgeWorkflow({dataDirectory,toolsDirectory,env,protectedAccounts,onAuthenticationChallenge:item=>emit('workflow',{type:'forge-authentication',item})});forgeAccounts||=()=>forge.accounts();forgeOwners||=(accountId,selection)=>forge.owners(accountId,selection);
 // Reads are not unfinished work: they never hold shutdown open.
 const READ_ACTIONS=new Set(['documents','templates','editors','downloads','accounts']);
 const documents=new Map(),editors=new Map(),downloads=new Map(),handoffs=new Map(),captures=new Map(),pending=new Set(),writing=new Set();let closed=false,activeDownload=null;
 const picker=async(method,options)=>{if(!dialog?.[method])throw new Error('Native picker unavailable.');const window=getWindow();return window?dialog[method](window,options):dialog[method](options);};
 const operation=async fn=>{if(closed)throw new Error('Workflow service is closed.');const promise=Promise.resolve().then(()=>{if(closed)throw new Error('Workflow service is closed.');return fn();});pending.add(promise);try{return await promise;}finally{pending.delete(promise);}};
 const grant=async(file,kind='file')=>{const parent=await fs.realpath(path.dirname(file)),target=path.join(parent,path.basename(file));let stat;try{stat=await fs.lstat(target);}catch(error){if(error.code!=='ENOENT')throw error;}
  if(stat?.isSymbolicLink()||stat&&(kind==='folder'?!stat.isDirectory():!stat.isFile()))throw new Error('Choose a regular file or folder.');const id=randomUUID();documents.set(id,{path:target,kind});return{id,name:path.basename(target),kind};};
 const get=id=>{const item=documents.get(id);if(!item)throw new Error('Select the file through the native picker again.');return item;};
 const readBounded=async target=>{const file=await fs.open(target,'r');try{const buffer=Buffer.alloc(TEXT_LIMIT+1);let size=0;while(size<buffer.length){const {bytesRead}=await file.read(buffer,size,buffer.length-size,size);if(!bytesRead)break;size+=bytesRead;}if(size>TEXT_LIMIT)throw new Error('Text exceeds 256 KiB.');return buffer.subarray(0,size);}finally{await file.close();}};
 const read=async id=>{const item=get(id),stat=await fs.lstat(item.path);if(item.kind!=='file'||!stat.isFile()||stat.isSymbolicLink()||stat.size>TEXT_LIMIT)throw new Error('Choose a regular UTF-8 text file no larger than 256 KiB.');const bytes=await readBounded(item.path);if(bytes.length>TEXT_LIMIT)throw new Error('Text exceeds 256 KiB.');return{id,name:path.basename(item.path),text:decode(bytes),revision:hash(bytes)};};
 async function atomicWrite(target,bytes,{revision,newOnly=false}={}){
  target=path.join(await fs.realpath(path.dirname(target)),path.basename(target));
  if(bytes.length>TEXT_LIMIT)throw new Error('Text exceeds 256 KiB.');let existing;try{const stat=await fs.lstat(target);if(stat.isSymbolicLink()||!stat.isFile())throw new Error('Destination is not a regular file.');existing=await readBounded(target);}catch(error){if(error.code!=='ENOENT')throw error;}
  if(existing&&(newOnly||!revision||hash(existing)!==revision))throw new Error('The destination changed. Reload it before saving.');
  if(writing.has(target))throw new Error('A save is already in progress.');writing.add(target);
  const temporary=path.join(path.dirname(target),`.workflow-${randomUUID()}.tmp`);try{await fs.writeFile(temporary,bytes,{flag:'wx',mode:0o600});if(existing){const current=await readBounded(target);if(hash(current)!==revision)throw new Error('The destination changed. Reload it before saving.');await fs.rename(temporary,target);}else{await fs.link(temporary,target);await fs.unlink(temporary);}}finally{writing.delete(target);await fs.rm(temporary,{force:true});}
 }
 const editorIdentity=async file=>{const real=await fs.realpath(file);const stat=await fs.stat(real);if(!stat.isFile()||stat.size>512*1024*1024)throw new Error('Choose a bounded regular editor executable.');if(!['code.exe','code - insiders.exe','notepad.exe'].includes(path.basename(real).toLowerCase()))throw new Error('Choose a supported editor executable.');const signature=await signatureInspector(real);if(!signature.valid||!/(?:^|,\s*)(?:O=Microsoft Corporation|CN=Microsoft Windows)(?:,|$)/i.test(signature.publisher||''))throw new Error('The editor requires a valid Microsoft publisher signature.');return{path:real,sha256:await hashEditorFile(real,stat),name:path.basename(real)};};
 const rememberEditor=async file=>{const identity=await editorIdentity(file);const old=[...editors].find(([,entry])=>entry.path===identity.path);if(old)return{id:old[0],name:identity.name};const id=hash(Buffer.from(identity.path)).slice(0,32);editors.set(id,identity);return{id,name:identity.name};};
 const downloadView=item=>({id:item.id,name:item.name,source:item.source,destination:item.destination,state:item.state,received:item.received,total:item.total??null,rate:item.rate??null,eta:item.eta??null,error:item.error||null,...(item.browserCaptureId?{browserCaptureId:item.browserCaptureId}:{})});
 const publish=item=>emit('workflow',{type:'download',item:downloadView(item)});
 async function runDownload(item){
  if(activeDownload)throw new Error('Another download is active.');activeDownload=item.id;item.controller=new AbortController();const signal=item.controller.signal;const timeout=setTimeout(()=>item.controller.abort(),120000);const temporary=path.join(path.dirname(item.destination),`.download-${randomUUID()}.tmp`);let file;
  try{item.state='downloading';item.received=0;item.error=null;item.total=null;item.rate=null;item.eta=null;publish(item);let url=item.url,response;
   for(let redirects=0;redirects<=3;redirects++){
    const addresses=await Promise.race([lookup(url.hostname),new Promise((_,reject)=>{if(signal.aborted)reject(new Error('Download cancelled.'));else signal.addEventListener('abort',()=>reject(new Error('Download cancelled.')),{once:true});})]);if(!addresses.length||addresses.some(row=>!isPublicAddress(row.address)))throw new Error('Downloads require public internet addresses.');
    response=await request(url,{address:addresses[0],signal});
    // A stream may abort while the destination handle is opening. The iterator
    // still observes its stored error; this listener prevents an unhandled event.
    response.on('error',()=>{});if(signal.aborted){response.destroy();throw new Error('Download cancelled.');}
    if([301,302,303,307,308].includes(response.statusCode)){response.destroy();if(redirects===3||!response.headers.location)throw new Error('Download redirect limit exceeded.');url=publicUrl(new URL(response.headers.location,url).href);continue;}break;
   }
   if(response.statusCode!==200){response.destroy();throw new Error('The download server did not return a file.');}
   const total=Number(response.headers['content-length']);if(Number.isFinite(total)&&total>DOWNLOAD_LIMIT){response.destroy();throw new Error('Download exceeds 256 MiB.');}item.total=Number.isFinite(total)&&total>0?total:null;
   file=await fs.open(temporary,'wx',0o600);const started=Date.now();let last=0;
   for await(const chunk of response){if(signal.aborted)throw new Error('Download cancelled.');await consumeBandwidth('download',chunk.length,signal);item.received+=chunk.length;if(item.received>DOWNLOAD_LIMIT){response.destroy();throw new Error('Download exceeds 256 MiB.');}let offset=0;while(offset<chunk.length){const {bytesWritten}=await file.write(chunk,offset,chunk.length-offset);if(!bytesWritten)throw new Error('Destination write made no progress.');offset+=bytesWritten;}const elapsed=Math.max(1,(Date.now()-started)/1000);item.rate=Math.round(item.received/elapsed);item.eta=item.total&&item.rate?Math.max(0,(item.total-item.received)/item.rate):null;if(Date.now()-last>200){publish(item);last=Date.now();}}
   await file.close();file=null;if(signal.aborted)throw new Error('Download cancelled.');if(item.total&&item.received!==item.total)throw new Error('The transfer ended before its declared size.');
   // A native destination grant does not authorize silently replacing a file.
   await fs.link(temporary,item.destination);await fs.unlink(temporary);item.state='completed';publish(item);
  }catch(error){item.state=signal.aborted?'cancelled':'failed';item.error=signal.aborted?'Download cancelled.':String(error.message);publish(item);}
  finally{clearTimeout(timeout);await file?.close();await fs.rm(temporary,{force:true});item.controller=null;activeDownload=null;}
  return downloadView(item);
 }
 const editorCopy=(language,en,yue)=>language==='yue'?yue:language==='bilingual'?en+' · '+yue:en;
 const actions={
  async documents(){return[...documents].map(([id,item])=>({id,name:path.basename(item.path),kind:item.kind}));},
  async pickDocument({language='en'}={}){const result=await picker('showOpenDialog',{title:editorCopy(language,'Open text document','開啟文字文件'),properties:['openFile']});return result.canceled?null:grant(result.filePaths[0]);},
  async pickProject(){const result=await picker('showOpenDialog',{title:'Open project folder',properties:['openDirectory']});return result.canceled?null:grant(result.filePaths[0],'folder');},
  async readDocument({id}){return read(id);},
  async saveDocument({id,text,revision}){if(typeof text!=='string')throw new Error('Text is required.');const item=get(id);await atomicWrite(item.path,Buffer.from(text,'utf8'),{revision});return read(id);},
  async createDocument({name='document.txt',text=''}){if(typeof name!=='string'||!name||name.length>200||/[\\/\x00-\x1f]/.test(name)||typeof text!=='string')throw new Error('Choose a valid file name and text.');const result=await picker('showSaveDialog',{title:'Create text document',defaultPath:name});if(result.canceled)return null;await atomicWrite(result.filePath,Buffer.from(text,'utf8'),{newOnly:true});const item=await grant(result.filePath);return read(item.id);},
  async templates(){return[{id:'blank',name:'Blank text',nameSuggestion:'document.txt',text:''},{id:'markdown',name:'Markdown notes',nameSuggestion:'notes.md',text:'# Notes\n\n'},{id:'json',name:'JSON object',nameSuggestion:'document.json',text:'{}\n'}];},
  async editors(){for(const file of [env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Programs','Microsoft VS Code','Code.exe'),env.ProgramFiles&&path.join(env.ProgramFiles,'Microsoft VS Code','Code.exe'),env['ProgramFiles(x86)']&&path.join(env['ProgramFiles(x86)'],'Microsoft VS Code','Code.exe'),...(env.PATH||'').split(path.delimiter).filter(Boolean).slice(0,128).map(folder=>path.join(folder,'Code.exe')),env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Programs','Microsoft VS Code Insiders','Code - Insiders.exe'),env.SystemRoot&&path.join(env.SystemRoot,'System32','notepad.exe')].filter(Boolean))try{await rememberEditor(file);}catch{}return[...editors].map(([id,item])=>({id,name:item.name}));},
  async pickEditor({language='en'}={}){const result=await picker('showOpenDialog',{title:editorCopy(language,'Select signed supported editor','揀選已簽署嘅支援編輯器'),properties:['openFile'],filters:[{name:editorCopy(language,'Editor executable','編輯器執行檔'),extensions:['exe']}]});return result.canceled?null:rememberEditor(result.filePaths[0]);},
  async openEditor({editorId,documentId},check=()=>{}){check();const editor=editors.get(editorId);if(!editor)throw new Error('Choose an installed editor first.');const identity=await editorIdentity(editor.path);if(identity.sha256!==editor.sha256)throw new Error('The editor changed. Detect it again.');const document=get(documentId);if(document.kind==='folder'&&path.basename(editor.path).toLowerCase()==='notepad.exe')throw new Error('Choose Visual Studio Code to open a project folder.');check();const child=spawnEditor(editor.path,[document.path],{shell:false,windowsHide:false,detached:false,stdio:'ignore'});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref?.();return{opened:true};},
  async openInCode({documentId}){await actions.editors();const editor=[...editors].find(([,item])=>/^code(?: - insiders)?\.exe$/i.test(item.name));if(!editor)throw new Error('Visual Studio Code is unavailable. Use Get Visual Studio Code.');return actions.openEditor({editorId:editor[0],documentId});},
  async editorDownload(){if(!openExternal)throw new Error('External browser unavailable.');await openExternal('https://code.visualstudio.com/download');return{opened:true};},
  async downloads(){return[...downloads.values()].map(downloadView);},
  async browserProposals(){return[...captures.values()].map(({id,filename,url})=>({id,filename,source:new URL(url).origin+new URL(url).pathname,state:'awaiting-confirmation'}));},
  async prepareCapturedDownload({id}){const capture=captures.get(id);if(!capture)throw new Error('Choose a pending browser proposal.');const result=await actions.prepareDownload({url:capture.url});if(result){const item=downloads.get(result.id);item.browserCaptureId=id;captures.delete(id);publish(item);return{...result,browserCaptureId:id};}return null;},
  async cancelBrowserProposal({id}){const removed=captures.delete(id);if(removed)emit('workflow',{type:'browser-proposal-cancelled',item:{id,state:'cancelled'}});return{cancelled:removed};},
  async prepareDownload({url}){const parsed=publicUrl(url);let name=path.basename(decodeURIComponent(parsed.pathname))||'download.bin';name=name.replace(/[\\/<>:"|?*\x00-\x1f]/g,'_').slice(0,180);const result=await picker('showSaveDialog',{title:'Choose download destination',defaultPath:name});if(result.canceled)return null;const parent=await fs.realpath(path.dirname(result.filePath));const destination=path.join(parent,path.basename(result.filePath));try{await fs.lstat(destination);throw new Error('Choose a new destination. Existing files are preserved.');}catch(error){if(error.code!=='ENOENT')throw error;}const id=randomUUID();const item={id,url:parsed,name:path.basename(destination),source:parsed.origin+parsed.pathname,destination,state:'ready',received:0};downloads.set(id,item);return downloadView(item);},
  async startDownload({id}){if(activeDownload)throw new Error('Another download is active.');const item=downloads.get(id);if(!item||!['ready','failed','cancelled'].includes(item.state))throw new Error('Choose a ready download.');const work=runDownload(item);pending.add(work);work.then(()=>pending.delete(work),()=>pending.delete(work));return{started:true,id};},
  async cancelDownload({id}){const item=downloads.get(id);if(!item)throw new Error('Download not found.');item.controller?.abort();if(item.state==='ready')item.state='cancelled';publish(item);return downloadView(item);},
  async accounts(){return(await forgeAccounts()).map(({id,label})=>({id,label}));},
  async accountState(){return forge.accounts();},
  async signInAccount(){return forge.signIn();},
  async refreshAccount(payload){return forge.refresh(payload);},
  async setActiveAccount(payload){return forge.setActive(payload);},
  async signOutAccount(payload){return forge.signOut(payload);},
  async preparePublication({documentId,...payload}){const document=get(documentId);if(document.kind!=='folder')throw new Error('Choose a project folder through the native picker.');return forge.prepare({...payload,folder:document.path});},
  async publishPublication(payload){return forge.publish(payload);},
  async cancelPublication(){forge.cancel();return{cancelled:true};},
  async owners({accountId,sourceKind,credentialRevision}){const accounts=await actions.accounts();if(!accounts.some(item=>item.id===accountId))throw new Error('Choose a signed-in account.');return(await forgeOwners(accountId,{sourceKind,credentialRevision})).map(({id,label,canFork})=>({id,label,canFork:canFork===true}));},
  async prepareHandoff({documentId,accountId,ownerId,route}){const owners=await actions.owners({accountId});const owner=owners.find(item=>item.id===ownerId);if(!owner||!['copy-push','fork'].includes(route)||route==='fork'&&!owner.canFork)throw new Error('Choose an available account, owner and route.');const document=get(documentId);const id=randomUUID(),summary=`Publication handoff\nDocument: ${path.basename(document.path)}\nAccount: ${accountId}\nOwner: ${owner.label}\nRoute: ${route}\nReview the source and destination before publishing. Never force-push, rewrite or drop existing commits, or switch branches to repair a rejected push.\n`;handoffs.set(id,{summary});return{id,summary};},
  async exportHandoff({id}){const item=handoffs.get(id);if(!item)throw new Error('Prepare a handoff first.');const result=await picker('showSaveDialog',{title:'Export publication handoff',defaultPath:'publication-handoff.txt'});if(result.canceled)return null;await atomicWrite(result.filePath,Buffer.from(item.summary),{newOnly:true});const document=await grant(result.filePath);return{exported:true,documentId:document.id};},
  async openHandoff({id}){const item=handoffs.get(id);if(!item||!dataDirectory||!openPath)throw new Error('Local handoff opening unavailable.');const folder=path.join(dataDirectory,'workflow-handoffs');await fs.mkdir(folder,{recursive:true,mode:0o700});const target=path.join(folder,`${id}.txt`);await fs.writeFile(target,item.summary,{flag:'wx',mode:0o600});const error=await openPath(target);if(error)throw new Error('The handoff could not be opened.');return{opened:true};}
 };
 async function openBrowserEditor({origin,signal,check,language='en'}){
  if(typeof check!=='function'||!signal||typeof origin!=='string'||!['en','yue','bilingual'].includes(language))throw Error('Native browser context required.');
  const text=(en,yue)=>editorCopy(language,en,yue);
  const live=()=>{if(closed||signal.aborted)throw Error('Browser editor request cancelled.');check();};
  return operation(async()=>{
   live();const allow=await picker('showMessageBox',{type:'question',buttons:[text('Cancel','取消'),text('Choose file','揀選檔案')],defaultId:0,cancelId:0,title:text('Browser editor request','瀏覽器編輯器要求'),message:text('Choose a local file and editor for this request?','為今次要求揀選本機檔案同編輯器？'),detail:origin+'\n'+text('Only your desktop selections are used. No file content or path is returned to the browser.','只使用你喺桌面揀選嘅項目，唔會將檔案內容或路徑傳返瀏覽器。')});live();if(allow.response!==1)return {outcome:'cancelled'};
   const document=await actions.pickDocument({language});
   try{live();if(!document)return {outcome:'cancelled'};
    const editor=await actions.pickEditor({language});live();if(!editor)return {outcome:'cancelled'};
    const answer=await picker('showMessageBox',{type:'question',buttons:[text('Cancel','取消'),text('Open editor','開啟編輯器')],defaultId:0,cancelId:0,title:text('Open selected file','開啟所選檔案'),message:text('Open this file in the selected editor?','用所選編輯器開啟呢個檔案？'),detail:text('File','檔案')+': '+get(document.id).path+'\n'+text('Editor','編輯器')+': '+editors.get(editor.id).path});live();if(answer.response!==1)return {outcome:'cancelled'};
    await actions.openEditor({editorId:editor.id,documentId:document.id},live);live();return {outcome:'opened'};
   }finally{if(document)documents.delete(document.id);}
  });
 }
 return{openBrowserEditor,actions:Object.freeze(Object.keys(actions)),receiveBrowserProposal(item){if(closed||captures.size>=64||typeof item?.id!=='string'||!/^[a-f0-9-]{36}$/.test(item.id))throw new Error('Browser proposal admission unavailable.');const url=publicUrl(item.url);captures.set(item.id,{id:item.id,filename:item.filename,url:url.href});emit('workflow',{type:'browser-proposal',item:{id:item.id,filename:item.filename,source:url.origin+url.pathname,state:'awaiting-confirmation'}});},dispatch(action,payload={}){if(!Object.hasOwn(actions,action)||!payload||typeof payload!=='object'||Array.isArray(payload))return Promise.reject(new Error('Unsupported workflow action.'));if(READ_ACTIONS.has(action))return Promise.resolve().then(()=>{if(closed)throw new Error('Workflow service is closed.');return actions[action](payload);});return operation(()=>actions[action](payload));},get pending(){return pending.size;},cancelAll(){captures.clear();forge.cancel();for(const item of downloads.values())item.controller?.abort();},async close(){closed=true;forge.close();for(const item of downloads.values())item.controller?.abort();while(pending.size){for(const item of downloads.values())item.controller?.abort();await Promise.allSettled([...pending]);}documents.clear();editors.clear();downloads.clear();handoffs.clear();captures.clear();}};
}
