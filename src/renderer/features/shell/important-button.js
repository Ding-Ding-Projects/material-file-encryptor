// Important button shine: exactly one main action per view carries data-important-button, which
// expressive-glass.css turns into the breathing glow and the sweeping sheen. A view is an open dialog, the
// unlock card, or the visible content panel. A button marked data-main-action wins; otherwise the first enabled
// filled button in the view is the main action. Disabled, danger and hidden buttons never carry it.
export const VIEW_SELECTOR='dialog[open],#unlock-card,mfe-content-panel.view:not([hidden])';
const CANDIDATE='md-filled-button';

function usable(button){
  if(!button||button.hidden||button.disabled)return false;
  if(button.getAttribute?.('aria-disabled')==='true')return false;
  if(button.matches?.('[data-danger],.danger,[data-destructive]'))return false;
  return !button.closest?.('[hidden]');
}

/** Picks the main action of one view, or null when the view has none. */
export function pickImportant(view){
  const explicit=[...view.querySelectorAll('[data-main-action]')].find(usable);
  if(explicit)return explicit;
  return [...view.querySelectorAll(CANDIDATE)].find(usable)||null;
}

/** Marks one important button per view under root and clears the mark everywhere else. Returns the marked buttons. */
export function markImportantButtons(root){
  const chosen=new Set();
  for(const view of root.querySelectorAll(VIEW_SELECTOR)){
    // A view nested inside another view (a dialog inside a panel) owns its own main action.
    const pick=pickImportant(view);
    if(pick&&pick.closest(VIEW_SELECTOR)===view)chosen.add(pick);
  }
  for(const node of root.querySelectorAll('[data-important-button]'))if(!chosen.has(node))node.removeAttribute('data-important-button');
  for(const node of chosen)node.setAttribute('data-important-button','');
  return [...chosen];
}

/** Keeps the marks current as views open, close and change. Returns a stop function. */
export function installImportantButtons(root,{win=root.ownerDocument?.defaultView||globalThis}={}){
  let queued=false;
  const run=()=>{queued=false;markImportantButtons(root);};
  const schedule=()=>{if(queued)return;queued=true;(win.requestAnimationFrame||setTimeout)(run);};
  const Observer=win.MutationObserver;
  const observer=Observer?new Observer(schedule):null;
  observer?.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','disabled','aria-disabled','data-main-action']});
  run();
  return ()=>observer?.disconnect();
}
