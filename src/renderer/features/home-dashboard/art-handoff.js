/**
 * Opening a drive from its Home card hands the card's picture to the page header: the browser's view transition names
 * the card picture in the old state and the header picture in the new one, so the picture grows into place. It runs
 * only when motion is allowed and the browser offers view transitions; otherwise the drive just opens. The names are
 * set through the style object (never an inline style attribute) and are removed again when the transition ends.
 */
export const HANDOFF_NAME = 'drive-art';

export function motionAllowed(doc) {
  const root = doc.documentElement;
  if (root?.dataset?.motion === 'off' || root?.dataset?.motion === 'reduced' || root?.dataset?.lowStimulation === 'true') return false;
  return !doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

// Rendering is held while the browser waits for the new page, so animation frames never fire there: wait on a timer.
const settle = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Runs `open`, and when possible animates `source` into the page header picture. Always resolves; never throws. */
export async function handDriveArtToHeader(doc, source, open, {timeout = 500} = {}) {
  if (!source || typeof doc.startViewTransition !== 'function' || !motionAllowed(doc)) return open();
  let target = null;
  const clear = () => { try { source.style.viewTransitionName = ''; if (target) target.style.viewTransitionName = ''; } catch { /* the element may be gone */ } };
  try {
    source.style.viewTransitionName = HANDOFF_NAME;
    const transition = doc.startViewTransition(async () => {
      source.style.viewTransitionName = '';
      let opened;
      try { opened = Promise.resolve(open()); } catch (error) { opened = Promise.reject(error); }
      // A slow open must not hold the old picture frozen.
      await Promise.race([opened.catch(() => {}), new Promise(resolve => setTimeout(resolve, timeout))]);
      await settle(80);
      target = doc.querySelector('.page-intro-art');
      if (target) target.style.viewTransitionName = HANDOFF_NAME;
    });
    transition.finished.then(clear, clear);
    transition.ready?.catch?.(clear);
  } catch {
    clear();
    return open();
  }
}
