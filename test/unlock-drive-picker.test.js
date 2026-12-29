import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {startupDrives, mountUnlockDrivePicker} from '../src/renderer/features/settings-layout/unlock-drive.js';
import {cantonese} from '../src/renderer/i18n.js';

const state = () => ({
  sessionId:'main', locked:false, autoUnlock:false,
  sessions:[
    {sessionId:'other', driveName:'Archive', driveLetter:'T:', locked:true, storageDir:'private-location'},
    {sessionId:'main', driveName:'Work', driveLetter:'M:', locked:false, mounted:true, storageDir:'first-location'},
    {sessionId:'blank', driveName:'Empty session'}
  ]
});
const t = (text, options) => text.replace('{drive}', options?.values?.drive);

test('startup choices show configured drive metadata and restrict both controls to the primary drive', () => {
  const data = state();
  const primary = startupDrives(data,t);
  assert.deepEqual(primary.rows, [
    {id:'other',text:'Archive · T: · Locked'},
    {id:'main',text:'Work · M: · Mounted · Primary drive'}
  ]);
  assert.equal(primary.canEnable, true);
  assert.equal(startupDrives({...data, locked:true},t).canEnable, false);
  const other = startupDrives({...data, sessionId:'other', autoUnlock:true},t);
  assert.equal(other.saved, false);
  assert.equal(other.canEnable, false);
  assert.equal(other.name, 'Archive · T:');
  assert.deepEqual(startupDrives(null,t).rows, []);
  assert.match(startupDrives(data,key=>cantonese[key] || key).rows[1].text,/主要磁碟/);
});

test('drive filtering and keyboard focus do not select, unlock, or alter the committed action target', async () => {
  function node() {
    const attrs = new Map();
    return {
      dataset:{}, children:[], listeners:{},
      getAttribute:key=>attrs.get(key), setAttribute:(key,value)=>attrs.set(key,value),
      hasAttribute:key=>attrs.has(key), removeAttribute:key=>attrs.delete(key),
      querySelector(){return this.children.find(option=>option.hasAttribute('data-active'));},
      replaceChildren(...options){this.children=options;},
      addEventListener(key,handler){this.listeners[key]=handler;}, scrollIntoView(){}
    };
  }
  const parts = new Map();
  const get = key => {if (!parts.has(key)) parts.set(key,node()); return parts.get(key);};
  const doc = {getElementById:get,createElement:node};
  const list = get('unlock-drive-list'), search = get('unlock-drive-search'), calls = [];
  const update = mountUnlockDrivePicker(doc,t,id=>calls.push(id));
  const data = state();
  update(data,'en',false);
  const key = key=>list.listeners.keydown({key,preventDefault(){},stopPropagation(){}});
  key('Home');
  assert.deepEqual(calls,[]);
  key('Enter');
  assert.deepEqual(calls,['other']);
  assert.equal(list.children[1].getAttribute('aria-selected'),'true');
  assert.equal(get('unlock-drive-target').textContent,'Automatically unlock Work · M:');
  search.filter = async rows=>({outcome:'ready',rows:rows.filter(row=>row.text.includes(search.query))});
  search.query='Archive';
  await search.listeners['search-change']();
  assert.equal(list.children.length,1);
  assert.equal(list.children[0].getAttribute('aria-selected'),'false');
  search.query='missing';
  await search.listeners['search-change']();
  assert.equal(list.hidden,true);
  assert.equal(get('unlock-drive-empty').textContent,'No matching drives.');
  assert.deepEqual(calls,['other']);
  data.sessionId='other';
  update(data,'en',false);
  assert.equal(get('auto-unlock-setting').disabled,true);
  assert.equal(get('forget-credential').disabled,true);
  assert.match(get('unlock-drive-target').textContent,/Archive · T:/);
});

test('changing drive or replacing the primary while confirming cancels the save and forget actions', async () => {
  const source = await readFile(new URL('../src/renderer/app.js',import.meta.url),'utf8');
  const action = source.slice(source.indexOf('async function changeStartupUnlock('),source.indexOf("listen('auto-unlock-setting'"));
  for (const forget of [false,true]) {
    for (const changed of ['session','storage','none']) {
      const data = {...state(),autoUnlock:forget}, calls=[];
      const confirm = async () => {
        if (changed==='session') data.sessionId='other';
        if (changed==='storage') data.sessions[1].storageDir='replacement';
        return true;
      };
      const invoke = vm.runInNewContext(action+'\nchangeStartupUnlock',{
        state:data, startupDrives, t, busy:false, $:id=>id, render(){}, superConfirm:confirm, confirmAction:confirm,
        run:(_,task)=>task(),api:{setAutoUnlock:value=>calls.push(value),forgetSavedCredential:()=>calls.push('forget')}
      });
      await invoke(!forget,forget);
      assert.deepEqual(calls,changed==='none'?[forget?'forget':true]:[]);
    }
  }
});

test('both disable routes use the original control as the confirmation anchor and respect cancellation', async () => {
  const source = await readFile(new URL('../src/renderer/app.js',import.meta.url),'utf8');
  const action = source.slice(source.indexOf('async function changeStartupUnlock('),source.indexOf("listen('auto-unlock-setting'"));
  for (const forget of [false,true]) {
    const data = {...state(),autoUnlock:true}, calls=[];
    const invoke = vm.runInNewContext(action+'\nchangeStartupUnlock',{
      state:data, startupDrives, t, busy:false, $:id=>id, render(){},
      superConfirm:async (id,drive,anchor)=>{ calls.push([id,drive,anchor]); return false; },
      run:()=>assert.fail('cancelled changes must not reach the native host')
    });
    await invoke(false,forget);
    assert.deepEqual(calls,[['desktop.forget-saved-credential','Work · M:',forget?'forget-credential':'auto-unlock-setting']]);
  }
});
