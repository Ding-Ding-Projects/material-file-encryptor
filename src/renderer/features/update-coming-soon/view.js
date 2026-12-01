// Draws the "Update coming soon" block from its view model. Small and compact, sized for a narrow window first.
// It has no buttons: it never installs, downloads or restarts anything. It writes only into its own host element.
export const COMING_STYLE = '.coming{display:grid;gap:8px;padding:12px 16px;border-radius:12px;background:var(--md-sys-color-secondary-container,#e8def8);color:var(--md-sys-color-on-secondary-container,#1d192b)}.coming h3{margin:0;font-size:1rem}.coming p,.coming ul,.coming ol,.coming dl{margin:0}.coming dl{display:grid;grid-template-columns:minmax(96px,auto) minmax(0,1fr);gap:4px 12px}.coming dd{margin:0;overflow-wrap:anywhere}.coming ol{display:grid;gap:4px;padding:0;list-style:none}.coming li.stage{display:flex;gap:8px;justify-content:space-between;align-items:baseline;min-height:24px}.coming li.stage[data-state=failed]{color:var(--md-sys-color-error,#b3261e)}.coming .stage-state{flex:none;font-weight:500}.coming ul{padding-inline-start:20px}.coming .note{font-size:.875rem}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}@media (prefers-reduced-motion:reduce){.coming,.coming *{animation:none!important;transition:none!important}}';

/**
 * @param host the section element that owns this block
 * @param view the model from createComingModel(); `hidden` removes the block entirely
 * @returns a short signature of what is shown (for announcing stage changes), or '' when hidden
 */
export function renderComing(host, view, { element, labels }) {
  if (!view || view.hidden) { host.hidden = true; host.replaceChildren(); return ''; }
  host.hidden = false;
  const nodes = [element('h3', { id: 'coming-title', text: view.title })];
  if (view.message) nodes.push(element('p', { text: view.message }));
  if (view.kind === 'building' || view.kind === 'failed') {
    const rows = element('dl');
    const add = (label, value) => { if (value) rows.append(element('dt', { text: label }), element('dd', { text: value })); };
    add(labels.build, view.build); add(labels.started, view.started); add(labels.elapsed, view.elapsed); add(labels.estimate, view.estimate);
    if (rows.children.length) nodes.push(rows);
  }
  if (view.kind === 'building') {
    if (view.progress) { const bar = element('md-linear-progress', { value: view.progress.done / view.progress.total }); bar.setAttribute?.('aria-label', `${labels.stages} ${view.progress.done}/${view.progress.total}`); nodes.push(bar); }
    if (view.stages.length) {
      const list = element('ol', { 'aria-label': labels.stages });
      for (const stage of view.stages) {
        const row = element('li', { class: 'stage' }, [element('span', { text: stage.name }), element('span', { class: 'stage-state', text: stage.stateLabel })]);
        row.dataset.state = stage.state; list.append(row);
      }
      nodes.push(list);
    }
    if (view.stalled) nodes.push(element('p', { class: 'note', text: view.stalled }));
    if (view.replaced) nodes.push(element('p', { class: 'note', text: view.replaced }));
    nodes.push(element('h3', { text: labels.contents }));
    if (view.contents.length) nodes.push(element('ul', {}, view.contents.map(line => element('li', { text: line }))));
    else nodes.push(element('p', { class: 'note', text: view.contentsNote }));
  }
  host.replaceChildren(...nodes);
  return [view.kind, view.build, ...(view.stages || []).map(stage => `${stage.id}:${stage.state}`)].join('|');
}
