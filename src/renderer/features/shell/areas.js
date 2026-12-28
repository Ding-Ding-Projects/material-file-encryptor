/**
 * The nine Areas of the desktop navigation rail. Every page belongs to exactly one Area; the rail picks the Area and
 * the tab strip of the workspace shows the pages of that Area. The full page list stays one click away in the expanded
 * drawer, in Search tabs and in the command search. This file holds the grouping only; it never touches the page.
 */
export const AREAS = Object.freeze([
  {id: 'home', en: 'Home', yue: '首頁', icon: 'home', pages: ['home', 'connection']},
  {id: 'drives', en: 'Drives', yue: '磁碟', icon: 'drive', pages: ['drive', 'offline', 'history', 'recycle', 'details']},
  {id: 'safe', en: 'Keep safe', yue: '保護', icon: 'shield', pages: ['storage', 'split-storage', 'shared', 'file-hosting', 'browser-pairing']},
  {id: 'tools', en: 'Tools', yue: '工具', icon: 'area_tools', pages: ['tools', 'converter', 'base64-tools', 'quicktype', 'live-charts', 'screen-recording', 'drawing']},
  {id: 'build', en: 'Build', yue: '建置', icon: 'area_build', pages: ['installer-builder', 'site-builder', 'api-machine', 'server-manager', 'extensions']},
  {id: 'machines', en: 'Machines', yue: '機器', icon: 'area_machines', pages: ['virtual-disks', 'vm-manager', 'ollama']},
  {id: 'now', en: '🐤', yue: '🐤', icon: '', pages: ['confusion', 'status']},
  {id: 'learn', en: 'Learn', yue: '學習', icon: 'area_learn', end: true, pages: ['help', 'onboarding', 'faq', 'workflow', 'documentation', 'changelog', 'dimsum']},
  {id: 'you', en: 'You', yue: '你', icon: 'tune', end: true, pages: ['settings', 'personalization', 'access', 'problem-log', 'updates']}
]);
/** A page nobody grouped yet (an extension's page, for example) belongs to Tools, so it is never unreachable. */
const FALLBACK = 'tools';
const OWNER = new Map(AREAS.flatMap(area => area.pages.map(page => [page, area.id])));

export const areaOf = page => OWNER.get(page) ?? FALLBACK;

/** The Areas that have at least one available page, each with those pages in order. */
export function availableAreas(has, extra = []) {
  const unknown = extra.filter(page => !OWNER.has(page));
  return AREAS.map(area => ({...area, pages: [...area.pages, ...(area.id === FALLBACK ? unknown : [])].filter(page => page === 'home' || has(page))})).filter(area => area.pages.length);
}

/** The page an Area opens: the one last used in it, or its first page. */
export function areaTarget(area, last) {
  const remembered = last?.get?.(area.id);
  return area.pages.includes(remembered) ? remembered : area.pages[0];
}
