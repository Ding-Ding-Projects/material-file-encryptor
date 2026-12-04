// Draws the "Update coming soon" block from its view model. Small and compact, sized for a narrow window first.
// It has no buttons: it never installs, downloads or restarts anything. It writes only into its own host element.
export const COMING_STYLE = '.coming{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;padding:0;background:none;color:var(--md-sys-color-on-surface,#1d1b20)}.coming>*{grid-column:1/-1;min-width:0}.coming .hero{display:grid;grid-template-columns:minmax(0,200px) minmax(0,1fr);gap:12px 28px;align-items:center;padding:24px 28px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-primary-container,#aff1ce);color:var(--md-sys-color-on-primary-container,#002114)}.coming .hero-text{display:grid;gap:8px}.coming h3{margin:0;font-size:1rem;font-weight:600}.coming .hero h3{font-size:clamp(1.5rem,3.4vw,2.25rem);line-height:1.15;font-weight:500;font-variation-settings:\'wdth\' 110}.coming p,.coming ul,.coming ol,.coming dl{margin:0}.coming .art{position:relative;width:100%;max-width:200px;aspect-ratio:1;justify-self:center}.coming .art>span{position:absolute;display:block;animation:coming-in var(--motion-card-duration,420ms) var(--motion-list-easing,ease-out) both;animation-delay:calc(var(--n,0)*var(--motion-card-stagger,50ms))}.coming .art .blob{border-radius:38% 62% 55% 45%/52% 42% 58% 48%;background:color-mix(in srgb,var(--md-sys-color-primary,#2b6a4e) 35%,transparent)}.coming .art .one{--n:0;inset:2% 34% 38% 2%}.coming .art .two{--n:1;inset:8% 4% 52% 52%;border-radius:58% 42% 40% 60%/45% 58% 42% 55%}.coming .art .brick{border-radius:22%;background:color-mix(in srgb,var(--md-sys-color-on-primary-container,#002114) 18%,var(--md-sys-color-primary-container,#aff1ce))}.coming .art .a{--n:2;inset:46% 36% 30% 26%}.coming .art .b{--n:3;inset:62% 54% 12% 12%}.coming .art .c{--n:4;inset:62% 12% 12% 56%}.coming dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:12px}.coming .tile{display:grid;gap:2px;padding:14px 18px;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container,#f3edf7);min-width:0;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-control-duration,180ms) var(--motion-emphasized)}.coming .tile:hover{border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-high,#ece6f0)}.coming dt{font-size:.8125rem;color:var(--md-sys-color-on-surface-variant,#49454f)}.coming dd{margin:0;font-size:1.375rem;line-height:1.3;font-weight:500;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.coming .card{display:grid;gap:10px;align-content:start;padding:20px 22px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container,#f3edf7);grid-column:auto;animation:coming-rise var(--motion-medium,400ms) var(--motion-emphasized-decelerate) both}.coming ol{display:grid;gap:6px;padding:0;list-style:none}.coming li.stage{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;min-height:36px}.coming li.stage::before{content:"\\2026";display:grid;place-items:center;width:32px;height:32px;border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-surface-container-highest,#e6e0e9);font-weight:600;transition:border-radius var(--motion-medium,400ms) var(--motion-spring),background-color var(--motion-medium,400ms) var(--motion-emphasized)}.coming li.stage[data-state=done]::before{content:"\\2713";background:var(--md-sys-color-secondary-container,#cfe9d9)}.coming li.stage[data-state=running]::before{content:"";border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-primary,#2b6a4e);box-shadow:inset 0 0 0 9px var(--md-sys-color-primary-container,#aff1ce);color:var(--md-sys-color-on-primary,#fff);animation:coming-pulse calc(var(--motion-medium,400ms) * 4) ease-in-out infinite alternate}.coming li.stage[data-state=failed]{color:var(--md-sys-color-error,#b3261e)}.coming li.stage[data-state=failed]::before{content:"!";background:var(--md-sys-color-error-container,#f9dedc)}.coming li.stage[data-state=skipped]::before{content:"\\2013"}.coming .stage-state{flex:none;font-weight:500;color:var(--md-sys-color-on-surface-variant,#49454f)}.coming ul{padding-inline-start:20px}.coming .note{font-size:.875rem;color:var(--md-sys-color-on-surface-variant,#49454f)}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}@keyframes coming-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes coming-in{from{opacity:0;transform:scale(.3)}}@keyframes coming-pulse{from{transform:scale(.92)}to{transform:scale(1.06)}}@media (max-width:560px){.coming .hero{grid-template-columns:minmax(0,1fr);padding:18px}.coming .art{max-width:140px}}@media (prefers-reduced-motion:reduce){.coming,.coming *,.coming ::before{animation:none!important;transition:none!important}}:host-context(html[data-motion=off]) .coming *,:host-context(html[data-motion=reduced]) .coming *,:host-context(html[data-low-stimulation=true]) .coming *,:host-context(html[data-motion=off]) .coming ::before,:host-context(html[data-motion=reduced]) .coming ::before,:host-context(html[data-low-stimulation=true]) .coming ::before{animation:none!important;transition:none!important}@media (forced-colors:active){.coming .hero,.coming .tile,.coming .card{border:1px solid CanvasText}}';

/**
 * @param host the section element that owns this block
 * @param view the model from createComingModel(); `hidden` removes the block entirely
 * @returns a short signature of what is shown (for announcing stage changes), or '' when hidden
 */
export function renderComing(host, view, { element, labels }) {
  if (!view || view.hidden) { host.hidden = true; host.replaceChildren(); return ''; }
  host.hidden = false;
  // The hero: a drawn picture (decoration only) beside the title and the one sentence that says what is happening.
  const art = element('div', { class: 'art', 'aria-hidden': 'true' }, ['blob one', 'blob two', 'brick a', 'brick b', 'brick c'].map(name => element('span', { class: name })));
  const text = [element('h3', { id: 'coming-title', text: view.title })];
  if (view.message) text.push(element('p', { text: view.message }));
  const nodes = [element('div', { class: 'hero' }, [art, element('div', { class: 'hero-text' }, text)])];
  if (view.kind === 'building' || view.kind === 'failed') {
    const tiles = [];
    const add = (label, value) => { if (value) tiles.push(element('div', { class: 'tile' }, [element('dt', { text: label }), element('dd', { text: value })])); };
    add(labels.build, view.build); add(labels.started, view.started); add(labels.elapsed, view.elapsed); add(labels.estimate, view.estimate);
    if (tiles.length) nodes.push(element('dl', {}, tiles));
  }
  if (view.kind === 'building') {
    if (view.progress) { const bar = element('md-linear-progress', { value: view.progress.done / view.progress.total }); bar.setAttribute?.('aria-label', `${labels.stages} ${view.progress.done}/${view.progress.total}`); nodes.push(bar); }
    if (view.stages.length) {
      const list = element('ol', { 'aria-label': labels.stages });
      for (const stage of view.stages) {
        const row = element('li', { class: 'stage' }, [element('span', { text: stage.name }), element('span', { class: 'stage-state', text: stage.stateLabel })]);
        row.dataset.state = stage.state; list.append(row);
      }
      nodes.push(element('section', { class: 'card' }, [element('h3', { text: labels.stages }), list]));
    }
    if (view.stalled) nodes.push(element('p', { class: 'note', text: view.stalled }));
    if (view.replaced) nodes.push(element('p', { class: 'note', text: view.replaced }));
    const contents = [element('h3', { text: labels.contents })];
    if (view.contents.length) contents.push(element('ul', {}, view.contents.map(line => element('li', { text: line }))));
    else contents.push(element('p', { class: 'note', text: view.contentsNote }));
    nodes.push(element('section', { class: 'card' }, contents));
  }
  host.replaceChildren(...nodes);
  return [view.kind, view.build, ...(view.stages || []).map(stage => `${stage.id}:${stage.state}`)].join('|');
}
