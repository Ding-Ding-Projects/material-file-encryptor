const terminal=new Set(['completed','cancelled','failed']);
export function operationNotification(record,{known=false}={}){
 const id=record?.operationId||record?.id,state=record?.state||record?.status;
 if(typeof id!=='string'||id.length>100||!['queued','running','cancelling','pausing','paused',...terminal].includes(state)||(!known&&terminal.has(state)))return null;
 const total=Number(record.totalBytes),bytes=Number(record.bytesCompleted);
 const value=Number.isFinite(total)&&total>0&&Number.isFinite(bytes)?Math.max(0,Math.min(100,bytes/total*100)):state==='completed'?100:0;
 return {title:'File operation',message:state==='failed'?'The file operation failed. Open Operations for details.':state==='cancelled'?'Unfinished work was cancelled. Completed files were retained.':state==='completed'?'The file operation completed.':state==='cancelling'?'Cancellation is waiting for the current bounded block.':state==='pausing'?'Pausing at the next safe point.':state==='paused'?'Paused. Completed files are kept. Resume carries on with the rest.':'File operation in progress.',level:state==='failed'?'error':state==='completed'?'success':'info',progress:{value,label:'Transfer progress'},recovery:[{id:'open-operations',label:'Open Operations'},...(state==='paused'?[{id:'resume-operation:'+id,label:'Resume'}]:['queued','running'].includes(state)?[{id:'pause-operation:'+id,label:'Pause'}]:[]),...(!terminal.has(state)?[{id:'cancel-operation:'+id,label:'Cancel unfinished work'}]:[])]};
}
const OPERATION_KINDS={import:'Import',export:'Export',copy:'Copy',move:'Move',delete:'Delete',restore:'Restore',sync:'Synchronize',pack:'Pack',packing:'Pack',split:'Split'};
const OPERATION_STATES={queued:'Queued',running:'Running',cancelling:'Cancelling',pausing:'Pausing',paused:'Paused',completed:'Completed',cancelled:'Cancelled',failed:'Failed'};
/**
 * One readable line for the Transfers list: what kind of work, its state and how many files. The operation id is an
 * internal handle and is never shown. translate receives English and returns the chosen language.
 */
export function operationLabel(record,translate=text=>text){
 const kind=record?.label||OPERATION_KINDS[record?.kind]||OPERATION_KINDS[record?.type]||'File operation';
 const state=OPERATION_STATES[record?.state||record?.status];
 const files=Number(record?.totalFiles),done=Number(record?.completedFiles);
 const parts=[translate(kind)+(state?`: ${translate(state)}`:'')];
 if(Number.isFinite(files)&&files>0)parts.push(translate('{done} of {total} files').replaceAll('{done}',String(Number.isFinite(done)?done:0)).replaceAll('{total}',String(files)));
 if(Number.isFinite(record?.progress))parts.push(`${record.progress}%`);
 if(record?.error)parts.push(String(record.error));
 return parts.join(' · ');
}
