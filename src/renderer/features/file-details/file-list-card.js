import {formatAdded} from '../shell/drive-added.js';
import {icon} from '../../icons.js';
import {control} from '../../../shared/surface/controls.js';

const identity=file=>String(file?.id||file?.entryId||'');
const basename=file=>String(file?.name||file?.path||'').split(/[\\/]/).at(-1)||'';
export function mountDetailsFileList({doc,translate,onPick,formatDate,formatBytes}){
 const make=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;};
 const root=make('section','details-file-card'),title=make('h2','details-file-heading');
 const empty=make('p','details-file-empty');
 const list=make('table'),head=make('thead'),body=make('tbody'),columns=make('tr');
 head.append(columns);list.append(head,body);root.append(title,empty,list);
 const headers=['Name','Size','Availability'].map(()=>make('th'));for(const header of headers){header.scope='col';columns.append(header);}
 let entries=[],current='',locked=true,stamp='';
 function update(next,{selected=current,locked:isLocked=locked}={}){
  current=selected;locked=isLocked;entries=locked?[]:Array.isArray(next)?next.slice(0,500):[];
  const text=translate('Files');
  title.textContent=text;list.setAttribute('aria-label',text);
  for(const [i,label] of ['Name','Size','Availability'].entries())headers[i].textContent=translate(label);
  const signature=JSON.stringify([text,locked,...entries.map(f=>[identity(f),f.path,f.name,f.size,f.modifiedUtc,f.modified,f.addedUtc,f.offline,f.isDirectory,f.availability])]);
  if(stamp!==signature){
   stamp=signature;const rows=doc.createDocumentFragment();
   for(const file of entries){
    const id=identity(file);if(!id)continue;
    const row=make('tr'),name=basename(file);
    const nameCell=make('td','details-file-name');
    const pick=control('md-text-button',{class:'details-file-select',type:'button'},[],doc);
    const emblem=make('span','details-file-symbol');emblem.setAttribute('aria-hidden','true');emblem.append(icon(file.isDirectory?'folder':'file'));
    const labels=make('span','details-file-labels');
    const nameLabel=make('strong','',name);nameLabel.setAttribute('data-private-wording-ignore','');labels.append(nameLabel);
    const modified=file.modifiedUtc||file.modified;
    if(modified)labels.append(make('small','',translate('Modified')+' · '+formatDate(modified)));
    labels.append(make('small','',translate('Added to drive')+' · '+(formatAdded(file.addedUtc) ?? translate('Unknown'))));
    if(file.path&&file.path!==name)nameLabel.title=String(file.path);
    pick.dataset.entryId=id;pick.append(emblem,labels);pick.addEventListener('click',()=>{if(!locked&&entries.some(f=>identity(f)===id))onPick(id);});
    nameCell.append(pick);
    const size=make('td','details-file-size',file.isDirectory?translate('Folder'):formatBytes(file.size));
    const ready=make('td','details-file-availability',translate(file.offline?'On this PC':'Online only'));
    row.append(nameCell,size,ready);rows.append(row);
   }
   body.replaceChildren(rows);list.hidden=!body.children.length;empty.hidden=!list.hidden;
  }
  for(const row of body.rows){const button=row.querySelector('[data-entry-id]');const active=button?.dataset.entryId===current;row.dataset.selected=String(active);if(active)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');}
  empty.textContent=translate(locked?'Unlock a drive to view its files.':'No files in the current listing.');
 }
 return {root,update,select(id){update(entries,{selected:id});},refresh(){stamp='';update(entries);}};
}
