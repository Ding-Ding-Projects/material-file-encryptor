import test from 'node:test';
import assert from 'node:assert/strict';
import {operationNotification} from '../src/renderer/operation-notifications.js';
test('operation notifications retain progress and cancellation without source paths',()=>{
 const record={operationId:'synthetic',state:'running',bytesCompleted:25,totalBytes:100,label:'C:/private/source',error:'private detail'};
 const value=operationNotification(record);assert.equal(value.progress.value,25);assert.ok(value.recovery.some(item=>item.id==='cancel-operation:synthetic'));assert.ok(!JSON.stringify(value).includes('private'));
 assert.equal(operationNotification({...record,state:'completed'}),null);assert.equal(operationNotification({...record,state:'completed'},{known:true}).recovery.length,1);
 assert.equal(operationNotification({...record,state:'cancelled'},{known:true}).message,'Unfinished work was cancelled. Completed files were retained.');
});
test('invalid operation state cannot create a persistent notice',()=>{
 assert.equal(operationNotification({operationId:'synthetic',state:'arbitrary'}),null);assert.equal(operationNotification({operationId:'x'.repeat(101),state:'running'}),null);
});
test('pause keeps the remaining work and offers resume',()=>{
 const record={operationId:'synthetic',state:'running',bytesCompleted:40,totalBytes:100};
 assert.deepEqual(operationNotification(record).recovery.map(item=>item.id),['open-operations','pause-operation:synthetic','cancel-operation:synthetic']);
 assert.equal(operationNotification({...record,state:'pausing'}).message,'Pausing at the next safe point.');
 const paused=operationNotification({...record,state:'paused'});
 assert.equal(paused.message,'Paused. Completed files are kept. Resume carries on with the rest.');
 assert.deepEqual(paused.recovery.map(item=>item.id),['open-operations','resume-operation:synthetic','cancel-operation:synthetic']);
 assert.equal(paused.progress.value,40);
});
