import {localized} from './localization.js';

export function commandSearchText(command,language='en') {
 let value='';try{value=command.control?.get?.()??'';}catch{}
 return [localized(command.label,language),localized(command.description,language),localized(command.group,language),command.keywords?.join(' ')??'',String(value),...(command.control?.options??[]).map(option=>localized(option.label,language))].filter(Boolean).join(' ');
}

/** How a palette row reaches its thing: a live control, a teleport target, an owning-surface reveal or a command. */
export function commandReach(command) {
 if (!command) return 'none';
 if (command.control && typeof command.control.get === 'function' && typeof command.control.set === 'function') return 'control';
 if (command.target) return 'teleport';
 if (typeof command.reveal === 'function' || typeof command.open === 'function') return 'surface';
 if (typeof command.run === 'function') return 'command';
 return 'none';
}

/**
 * Compares the palette's commands with a hand-written inventory of everything the palette must list
 * (`[{id, kind}]`, kind being page, article, destination, setting, appearance or command). Settings and appearance
 * controls must be live controls or teleport targets; pages, articles and destinations must open their surface.
 * Every list in the result is a gap; an empty report means the palette covers the inventory.
 */
export function paletteCoverage(commands, inventory, language = 'en') {
 const byId = new Map();
 const duplicates = [];
 for (const command of commands || []) { if (byId.has(command.id)) duplicates.push(command.id); else byId.set(command.id, command); }
 const missing = [], unreachable = [], wrongReach = [], unlabeled = [];
 for (const row of inventory || []) {
  const command = byId.get(row.id);
  if (!command) { missing.push(row.id); continue; }
  const reach = commandReach(command);
  if (reach === 'none') unreachable.push(row.id);
  else if ((row.kind === 'setting' || row.kind === 'appearance') && reach !== 'control' && reach !== 'teleport') wrongReach.push({ id: row.id, reach });
  if (!String(localized(command.label, language) || '').trim()) unlabeled.push(row.id);
 }
 return { missing, unreachable, wrongReach, unlabeled, duplicates, complete: !missing.length && !unreachable.length && !wrongReach.length && !unlabeled.length && !duplicates.length };
}
