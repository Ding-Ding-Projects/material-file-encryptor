// "Update coming soon" in the extension. While a newer build of the desktop application is being made but not yet
// published, it shows the build number, every stage with its state, the start time, how long it has run, the one
// labelled estimate and what the build will contain. The record is the repository's public build record on
// api.github.com, the same host the extension already reads for releases (no new permission; the page policy already
// allows it). Like the release check, nothing is read until the person asks: Check build progress, or the opt-in
// switch that keeps checking every 3 minutes while an extension page is open. The view model, stage rules, estimate
// and wording are the desktop's own (vendor/features.js). Job logs and the live console are not read: GitHub serves
// them from hosts outside the page policy, and the card says so.
import {createComingModel,COMING_COPY,formatClock24,workflowRuns,stagesFromJobs,buildEstimate,commitSubject,HEX40} from './vendor/features.js';
import {element,pick,currentLanguage} from './feature-text.js';
import {featureIcon} from './feature-icons.js';

export const BUILD_API='https://api.github.com/repos/Ding-Ding-Projects/material-file-encryptor';
export const CACHE_KEY='mfe-extension-coming-v1';
export const AUTO_KEY='mfe-extension-coming-auto-v1';
export const POLL_MS=180_000;
const STALL_MS=30*60_000,STALE_MS=30*60_000,MAX_BYTES=1024*1024,TIMEOUT_MS=15_000;

const LOCAL={
 check:['Check build progress','檢查建置進度'],checking:['Reading the public build record…','讀緊公開建置記錄…'],
 auto:['Keep checking every 3 minutes while an extension page is open','擴充功能頁面開住嗰陣，每 3 分鐘檢查一次'],
 privacy:['Checking contacts GitHub (api.github.com) only, with no cookies or personal settings, the same way Check releases does.','檢查只會聯絡 GitHub（api.github.com），唔會傳送 cookie 或個人設定，同檢查發行版本一樣。'],
 missing:['Job logs and the live console are not shown here: GitHub serves them from its log storage hosts, which this extension is not allowed to contact. Open the build on GitHub to read them.','呢度唔會顯示工作記錄同即時主控台：GitHub 由佢嘅記錄儲存主機提供，呢個擴充功能唔可以聯絡嗰啲主機。喺 GitHub 打開建置就睇到。'],
 none:['No newer build is being made right now.','而家冇新版本製作緊。'],
 published:['The build that was being made has been published. Check releases to see it.','製作緊嗰個版本已經發佈，去檢查發行版本就睇到。'],
 notChecked:['Build progress has not been checked yet.','未檢查建置進度。'],
 open:['Open this build on GitHub','喺 GitHub 打開呢次建置'],
 lastRead:['Last read {time}','上次讀取 {time}'],
};

function readJson(storage,key){try{const value=JSON.parse(storage?.getItem(key)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}}
function writeJson(storage,key,value){try{storage?.setItem(key,JSON.stringify(value));}catch{}}

/** One anonymous, bounded read of the public build record. */
async function getJson(fetchImpl,path,signal){
 const response=await fetchImpl(BUILD_API+path,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal,headers:{Accept:'application/vnd.github+json'}});
 if(response.status===403||response.status===429){const error=new Error('RATE_LIMITED');error.code='RATE_LIMITED';throw error;}
 if(!response.ok){const error=new Error('HTTP_FAILED');error.code='HTTP_FAILED';throw error;}
 const text=await response.text();if(text.length>MAX_BYTES)throw new Error('TOO_LARGE');
 return JSON.parse(text);
}

/**
 * Reads the build record into the same shape the desktop reader returns. `memory` is the stored record of the run
 * being tracked (its id, stage signature and when that signature last changed), so a reopened popup keeps the stall
 * timer and knows when a newer run replaced the earlier one.
 */
export async function readComing({fetch:fetchImpl=globalThis.fetch,clock=()=>Date.now(),currentSourceCommit=null,memory=null,signal}={}){
 const runsBody=await getJson(fetchImpl,'/actions/runs?branch=main&per_page=20',signal);
 const {runs,live}=workflowRuns(runsBody);
 const now=clock();
 if(!live.length){
  const tracked=memory?.runId?runs.find(run=>run.id===memory.runId):null,newest=runs[0];
  if(tracked&&tracked.status==='completed'&&tracked.conclusion==='success')return {record:{state:'published',runId:tracked.id,runNumber:tracked.run_number,htmlUrl:tracked.html_url},memory:null};
  if(newest?.status==='completed'&&['failure','timed_out','startup_failure'].includes(newest.conclusion)&&newest.head_sha!==currentSourceCommit){
   let stages=[];try{stages=stagesFromJobs((await getJson(fetchImpl,'/actions/runs/'+newest.id+'/jobs?per_page=100',signal)).jobs);}catch{}
   return {record:{state:'failed',runId:newest.id,runNumber:newest.run_number,htmlUrl:newest.html_url,stages},memory:null};
  }
  return {record:{state:'none'},memory:null};
 }
 const run=live[0];
 const replacedPrevious=Boolean(memory?.runId&&memory.runId!==run.id);
 const jobs=(await getJson(fetchImpl,'/actions/runs/'+run.id+'/jobs?per_page=100',signal)).jobs;
 const stages=stagesFromJobs(jobs),signature=stages.map(stage=>stage.id+':'+stage.state).join('|');
 const since=memory?.runId===run.id&&memory.signature===signature&&Number.isFinite(memory.since)?memory.since:now;
 const startedAt=run.run_started_at||run.created_at,elapsedMs=Math.max(0,now-Date.parse(startedAt));
 let contents=memory?.runId===run.id&&Array.isArray(memory.contents)?memory.contents.map(String):[];
 if(!contents.length&&HEX40.test(String(currentSourceCommit||''))&&HEX40.test(String(run.head_sha||''))&&currentSourceCommit!==run.head_sha){
  try{const compare=await getJson(fetchImpl,'/compare/'+currentSourceCommit+'...'+run.head_sha+'?per_page=20',signal);for(const item of Array.isArray(compare.commits)?compare.commits:[]){const line=commitSubject(item.commit?.message);if(line)contents.push(line);}}catch{}
 }
 if(!contents.length){const line=commitSubject(run.head_commit?.message);if(line)contents.push(line);}
 const stalledFor=now-since;
 return {record:{state:'building',runId:run.id,runNumber:run.run_number,htmlUrl:run.html_url,headSha:run.head_sha,startedAt,elapsedMs,stages,stalled:stalledFor>=STALL_MS,stalledForMs:stalledFor>=STALL_MS?stalledFor:0,estimate:buildEstimate(runs,elapsedMs),contents,replacedPrevious},
  memory:{runId:run.id,signature,since,contents}};
}

const ONLY_GITHUB=url=>typeof url==='string'&&/^https:\/\/github\.com\/Ding-Ding-Projects\/material-file-encryptor\/actions\/runs\/\d+$/.test(url)?url:'';

/**
 * Mounts the card into `host`. `compact` is the popup's smaller card, which stays hidden unless something is coming.
 * Returns {check, render, state}.
 */
export function mountComingSoon({doc=globalThis.document,host,storage,fetch:fetchImpl=globalThis.fetch,clock=()=>Date.now(),provenance=null,compact=false,setTimer=(fn,ms)=>globalThis.setTimeout(fn,ms),clearTimer=id=>globalThis.clearTimeout(id)}={}){
 if(!host)return null;
 const language=()=>currentLanguage(storage),say=pair=>pick(pair,language());
 const t=key=>pick(COMING_COPY[key]||[key,key],language());
 let phase='idle',timer=null,lastSignature='';
 const commit=provenance&&provenance.sourceModified===false&&HEX40.test(String(provenance.sourceCommit||''))?provenance.sourceCommit:null;
 const cached=()=>readJson(storage,CACHE_KEY);
 const auto=()=>readJson(storage,AUTO_KEY)?.enabled===true;
 const live=element(doc,'p',{class:'sr-only',role:'status','aria-live':'polite'});

 function render(){
  const stored=cached(),record=stored?.record||null,full=record?createComingModel({t})(record):{hidden:true};
  // The popup's card shows only a build that is being made or just failed, and only from a read in the last 30 minutes.
  const view=compact&&(!['building','failed'].includes(full.kind)||clock()-(stored?.at||0)>STALE_MS)?{hidden:true}:full;
  const nodes=[];
  if(!view.hidden){
   const art=element(doc,'div',{class:'art','aria-hidden':'true'},['blob one','blob two','brick a','brick b','brick c'].map(name=>element(doc,'span',{class:name})));
   const heroText=element(doc,'div',{class:'hero-text'},[element(doc,'h3',{id:compact?'popup-coming-title':'coming-title',text:view.title}),...(view.message?[element(doc,'p',{text:view.message})]:[])]);
   nodes.push(element(doc,'div',{class:'hero'},[art,heroText]));
   if(view.kind==='building'||view.kind==='failed'){
    const tiles=[];const add=(label,value)=>{if(value)tiles.push(element(doc,'div',{class:'tile'},[element(doc,'dt',{text:label}),element(doc,'dd',{text:value})]));};
    add(t('comingBuild'),view.build);add(t('comingStarted'),view.started);add(t('comingElapsed'),view.elapsed);add(t('comingEstimate'),view.estimate);
    if(tiles.length)nodes.push(element(doc,'dl',{},tiles));
   }
   if(view.kind==='building'){
    if(view.progress){const bar=element(doc,'md-linear-progress',{'aria-label':t('comingStages')+' '+view.progress.done+'/'+view.progress.total});bar.value=view.progress.done/view.progress.total;nodes.push(bar);}
   }
   const stages=view.kind==='building'?view.stages:view.kind==='failed'&&Array.isArray(record.stages)?record.stages.map(stage=>({...stage,stateLabel:t('stage-'+stage.state)})):[];
   if(stages.length){
    const list=element(doc,'ol',{'aria-label':t('comingStages')});
    for(const stage of stages){const mark=element(doc,'span',{class:'stage-mark','aria-hidden':'true'});const icon={done:'check',failed:'close',skipped:'history'}[stage.state];if(icon)mark.append(featureIcon(doc,icon,'stage-symbol'));const row=element(doc,'li',{class:'stage','data-state':stage.state},[mark,element(doc,'span',{text:stage.name}),element(doc,'span',{class:'stage-state',text:stage.stateLabel})]);list.append(row);}
    nodes.push(element(doc,'section',{class:'card'},[element(doc,'h3',{text:t('comingStages')}),list]));
   }
   if(view.kind==='building'){
    if(view.stalled)nodes.push(element(doc,'p',{class:'note',text:view.stalled}));
    if(view.replaced)nodes.push(element(doc,'p',{class:'note',text:view.replaced}));
    const contents=[element(doc,'h3',{text:t('comingContents')})];
    contents.push(view.contents.length?element(doc,'ul',{},view.contents.map(line=>element(doc,'li',{text:line}))):element(doc,'p',{class:'note',text:view.contentsNote}));
    nodes.push(element(doc,'section',{class:'card'},contents));
   }
   const url=ONLY_GITHUB(record?.htmlUrl);
   if(url&&(view.kind==='building'||view.kind==='failed')){const link=element(doc,'md-text-button',{href:url,target:'_blank',rel:'noopener noreferrer',id:compact?'popup-coming-open':'coming-open'},[element(doc,'span',{text:say(LOCAL.open)})]);link.prepend(featureIcon(doc,'open'));link.firstChild.setAttribute('slot','icon');nodes.push(link);}
   if(view.kind==='building'||view.kind==='failed')nodes.push(element(doc,'p',{class:'note coming-missing',text:say(LOCAL.missing)}));
  }else if(!compact){
   nodes.push(element(doc,'p',{class:'note',text:say(record?.state==='published'?LOCAL.published:record?LOCAL.none:LOCAL.notChecked)}));
  }
  if(!compact||!view.hidden){
   const controls=[];
   const check=element(doc,'md-outlined-button',{type:'button',id:compact?'popup-coming-check':'coming-check'},[element(doc,'span',{text:say(phase==='loading'?LOCAL.checking:LOCAL.check)})]);
   check.prepend(featureIcon(doc,'refresh'));check.firstChild.setAttribute('slot','icon');check.disabled=phase==='loading';check.addEventListener('click',()=>void runCheck());controls.push(check);
   if(!compact){const toggle=element(doc,'md-switch',{id:'coming-auto','aria-label':say(LOCAL.auto)});toggle.selected=auto();toggle.addEventListener('change',()=>{writeJson(storage,AUTO_KEY,{enabled:toggle.selected===true});schedule();if(toggle.selected)void runCheck();});controls.push(element(doc,'label',{class:'feature-row'},[element(doc,'span',{class:'feature-row-label',text:say(LOCAL.auto)}),toggle]));}
   nodes.push(element(doc,'div',{class:'actions coming-actions'},controls));
   if(stored?.at)nodes.push(element(doc,'p',{class:'note',text:say(LOCAL.lastRead).replace('{time}',formatClock24(new Date(stored.at).toISOString()))}));
   if(!compact)nodes.push(element(doc,'p',{class:'note',text:say(LOCAL.privacy)}));
  }
  nodes.push(live);
  host.hidden=compact&&view.hidden;
  host.replaceChildren(element(doc,'div',{class:'coming'+(compact?' coming-compact':'')},nodes));
  // Announce a change of stage once, not every redraw.
  const signature=view.hidden?'':[view.kind,view.build,...(view.stages||[]).map(stage=>stage.id+':'+stage.state)].join('|');
  if(signature&&signature!==lastSignature&&lastSignature)live.textContent=view.title+'. '+(view.message||'');
  lastSignature=signature;
 }

 async function runCheck(){
  if(phase==='loading')return;
  phase='loading';render();
  const controller=new AbortController(),abort=setTimer(()=>controller.abort(),TIMEOUT_MS);
  try{
   const previous=cached();
   const {record,memory}=await readComing({fetch:fetchImpl,clock,currentSourceCommit:commit,memory:previous?.memory||null,signal:controller.signal});
   writeJson(storage,CACHE_KEY,{at:clock(),record,memory});
  }catch(error){
   const reason=error?.code==='RATE_LIMITED'?'RATE_LIMITED':error?.code==='HTTP_FAILED'?'HTTP_FAILED':'OFFLINE';
   const previous=cached();
   writeJson(storage,CACHE_KEY,{at:clock(),record:{state:reason==='OFFLINE'?'offline':'unknown',reason},memory:previous?.memory||null});
  }finally{clearTimer(abort);phase='idle';render();}
 }
 function schedule(){
  if(timer!==null)clearTimer(timer);timer=null;
  if(!auto())return;
  const stored=cached(),wait=stored?.at?Math.max(1000,POLL_MS-(clock()-stored.at)):1000;
  timer=setTimer(async()=>{timer=null;if(!doc.hidden)await runCheck();schedule();},wait);timer?.unref?.();
 }
 doc.defaultView?.addEventListener?.('storage',event=>{if(event.key===CACHE_KEY||event.key===AUTO_KEY||event.key===null)render();});
 render();schedule();
 return {check:runCheck,render,get phase(){return phase;}};
}
