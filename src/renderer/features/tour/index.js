import {createTourSession, readTourProgress, markOffered, shouldOfferTour} from './model.js';
import {APP_TOUR, DESTINATION_TOURS, tourFor} from './steps.js';
import {createCoach, resolveTarget, isShown} from './coach.js';
import {tourText, localize} from './copy.js';
import {symbol} from '../../material-symbols.js';

/**
 * Take a tour in the desktop app. Offered once after the setup guide, always reachable from Help, Settings and the
 * Ctrl+Shift+F command palette, with one tour for the whole app and one per page.
 *   activate(id)       opens a page through the shell
 *   labels()           Map of page id -> {en, yue} for pages that have no tour of their own
 *   isLocked()         whether the selected drive is locked
 *   reveal[name]()     shows an element that is not on screen: navigation, accessibility, unlock
 */
export function mountTour({doc = globalThis.document, storage = globalThis.localStorage, getLanguage = () => 'en', activate = () => {}, labels = () => new Map(), isLocked = () => true, reveal = {}, reducedMotion = () => false, isBlocked = () => false} = {}) {
  const win = doc.defaultView;
  let session = null, stop = null, offer = null, returnFocus = null, settle = 0;
  const words = (key, values) => tourText(key, getLanguage(), values);

  function locate(step) {
    if (step.when === 'unlocked' && isLocked()) return {state: 'missing', reason: 'missing:locked', reveal: step.reveal ?? 'unlock'};
    if (step.when === 'locked' && !isLocked()) return {state: 'missing', reason: 'missing:unlocked'};
    const node = resolveTarget(doc, step.target);
    if (node && isShown(node)) return {state: 'ready', node};
    return {state: 'missing', reveal: step.reveal ?? (step.view ? 'page' : null)};
  }

  const coach = createCoach({
    doc, localize: value => localize(value, getLanguage()), reducedMotion,
    copy: (key, values) => words(key, values),
    onBack: () => session?.back(), onNext: () => session?.next(), onSkip: () => session?.skip(), onClose: () => close(),
    onReveal: () => {
      const step = session?.step; if (!step) return;
      const where = locate(step), name = where.reveal;
      if (name === 'page' && step.view) activate(step.view);
      else if (name === 'unlock') { activate('drive'); }
      else reveal[name]?.();
      win.setTimeout(paint, 60);
    }
  });

  function paint() {
    if (!session || session.status !== 'running') return;
    const step = session.step;
    if (step.view) activate(step.view);
    win.cancelAnimationFrame(settle);
    // The page draws on the next frame after it opens; look for the element then.
    settle = win.requestAnimationFrame(() => {
      if (!session || session.status !== 'running') return;
      const where = locate(step), snapshot = session.snapshot();
      coach.show(snapshot, step, where.node ?? null, {reason: where.reason ? words(where.reason) : null});
    });
  }

  function changed(snapshot) {
    if (snapshot.status === 'running') { paint(); return; }
    win.cancelAnimationFrame(settle);
    coach.hide(words(snapshot.status === 'finished' ? 'finished' : 'closed'));
    stop?.(); stop = null; session = null;
    const back = returnFocus; returnFocus = null;
    if (back?.isConnected) back.focus?.({preventScroll: true});
  }

  /** Starts a tour: 'app', a page id, or 'page:<id>'. Resumes a tour that was closed part-way unless fromStart. */
  function start(id = 'app', {fromStart = false} = {}) {
    if (session) { session.close(); stop?.(); }
    hideOffer();
    returnFocus = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
    session = createTourSession({tour: tourFor(id, labels()), storage, locate});
    stop = session.subscribe(changed);
    session.start({fromStart});
    return session.snapshot();
  }
  function close() { if (session) session.close(); }

  function hideOffer() { offer?.remove(); offer = null; }
  /** Offers the tour once, after the setup guide was finished or skipped. Never takes focus and never blocks. */
  function offerIfDue(onboardingStatus, {school = false} = {}) {
    const progress = readTourProgress(storage);
    if (offer || session || !shouldOfferTour({progress, onboardingStatus, school, busy: isBlocked()})) return false;
    markOffered(storage);
    offer = doc.createElement('aside');
    offer.className = 'tour-offer'; offer.setAttribute('role', 'region'); offer.setAttribute('aria-label', words('offerTitle'));
    const heading = doc.createElement('h2'); heading.textContent = words('offerTitle');
    const text = doc.createElement('p'); text.textContent = words('offerBody');
    const go = doc.createElement('md-filled-button'); go.append(Object.assign(symbol('help', {filled: true, className: 'tour-glyph', doc}), {slot: 'icon'})); go.setAttribute('has-icon', ''); go.append(words('offerStart')); go.addEventListener('click', () => start('app', {fromStart: true}));
    const later = doc.createElement('md-text-button'); later.textContent = words('offerLater'); later.addEventListener('click', hideOffer);
    const row = doc.createElement('div'); row.className = 'tour-actions'; row.append(later, go);
    offer.append(heading, text, row);
    offer.refresh = () => { offer.setAttribute('aria-label', words('offerTitle')); heading.textContent = words('offerTitle'); text.textContent = words('offerBody'); go.lastChild.textContent = words('offerStart'); later.textContent = words('offerLater'); };
    doc.body.append(offer);
    return true;
  }

  /** Palette entries: the whole app, every page with its own tour, and a short tour for every other page. */
  function commands() {
    const group = {en: tourText('paletteGroup', 'en'), yue: tourText('paletteGroup', 'yue')};
    const description = {en: tourText('paletteDescription', 'en'), yue: tourText('paletteDescription', 'yue')};
    const rows = [{id: 'tour:app', label: {en: tourText('takeTour', 'en'), yue: tourText('takeTour', 'yue')}, description, group, keywords: ['tour', 'guide', 'walkthrough', 'help', '導覽'], run: () => start('app')}];
    const covered = new Set(DESTINATION_TOURS.map(tour => tour.view));
    for (const tour of DESTINATION_TOURS) rows.push({id: 'tour:' + tour.id, label: tour.title, description, group, keywords: ['tour', '導覽'], run: () => start(tour.id)});
    for (const [id, label] of labels()) if (!covered.has(id) && id !== 'home') {
      const name = typeof label === 'object' ? label : {en: String(label), yue: String(label)};
      rows.push({id: 'tour:page:' + id, label: {en: tourText('takeTourOf', 'en', {name: name.en}), yue: tourText('takeTourOf', 'yue', {name: name.yue})}, description, group, keywords: ['tour', '導覽'], run: () => start('page:' + id)});
    }
    return rows;
  }

  /** A "Take a tour" button for Help, Settings or any page; it starts the tour of `id`. */
  function button(id = 'app', {variant = 'md-outlined-button', elementId = ''} = {}) {
    const item = doc.createElement(variant);
    if (elementId) item.id = elementId;
    item.className = 'tour-start';
    const glyph = symbol('help', {filled: true, className: 'tour-glyph', doc}); glyph.setAttribute('slot', 'icon'); item.setAttribute('has-icon', '');
    const label = doc.createElement('span'); label.textContent = words('takeTour');
    item.append(glyph, label);
    item.addEventListener('click', () => start(id));
    item.refresh = () => { label.textContent = words('takeTour'); };
    return item;
  }

  return {
    start, close, offerIfDue, commands, button,
    tours: () => [APP_TOUR, ...DESTINATION_TOURS],
    get running() { return session?.snapshot() ?? null; },
    setLanguage() { if (session?.status === 'running') paint(); offer?.refresh?.(); },
    destroy() { session?.close(); stop?.(); hideOffer(); coach.destroy(); }
  };
}
