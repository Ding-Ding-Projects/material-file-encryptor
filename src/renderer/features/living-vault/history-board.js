import {icon} from '../../icons.js';

/** Compose the History board around its existing, live controls. No archive authority lives here. */
export function mountHistoryBoard({host, timeline, filters, statistics, label}) {
 const doc=host.ownerDocument;
 const make=(tag,className)=>{const node=doc.createElement(tag);node.className=className;return node;};
 const words=(tag,source)=>{const node=doc.createElement(tag);label(node,source);return node;};
 const card=(className,symbol,title,description)=>{
  const root=make('section','history-card '+className),head=make('header','history-card-head');
  const badge=make('span','history-card-symbol');badge.setAttribute('aria-hidden','true');badge.append(icon(symbol));
  const copy=make('div','history-card-copy'),heading=words('h2',title);
  heading.id=className+'-title';copy.append(heading,words('p',description));head.append(badge,copy);
  root.setAttribute('aria-labelledby',heading.id);root.append(head);return root;
 };
 const actions=host.querySelector('#history-actions'),table=host.querySelector('mfe-data-table'),bulk=actions.nextElementSibling;
 const board=make('div','history-board'),side=make('div','history-board-side');
 const activity=card('history-activity','history','Version activity','Choose a saved version to see its details.');
 const fileHistory=card('history-care','lock','File history','Every save is a version you can restore.');
 const saved=table.querySelector('thead th:nth-child(3)'),name=table.querySelector('thead th:nth-child(2)');
 if(saved&&name)name.before(saved);
 table.classList.add('history-board-table');
 table.querySelector('table').setAttribute('role','table');
 for(const group of table.querySelectorAll('thead,tbody'))group.setAttribute('role','rowgroup');
 for(const row of table.querySelectorAll('thead tr'))row.setAttribute('role','row');
 for(const column of table.querySelectorAll('thead th'))column.setAttribute('role','columnheader');
 const status=host.querySelector('#history-message'),details=host.querySelector('[data-history-details]');
 activity.append(filters,bulk,status,table,timeline);
 fileHistory.append(actions,statistics);
 side.append(fileHistory,details);board.append(activity,side);host.append(board);
 return board;
}

/** Keep path and date text literal, and add decorative identity without changing row selection. */
export function decorateHistoryName(cell,record) {
 const doc=cell.ownerDocument,badge=doc.createElement('span'),name=doc.createElement('span');
 badge.className='history-entry-symbol';badge.setAttribute('aria-hidden','true');badge.append(icon(record.isDirectory?'folder':'file'));
 name.textContent=String(record.path??'');cell.className='history-entry-name';cell.replaceChildren(badge,name);
}
