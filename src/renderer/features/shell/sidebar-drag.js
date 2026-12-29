/** Translate only drags started in this editor. A dropped file or external text is never a page. */
export function sidebarDrag({moveGroupTo, movePageTo}) {
  let source, marker;
  function clear() {
    if (marker) delete marker.dataset.insert;
    marker = null;
  }
  function end() {
    clear();
    source?.removeAttribute('data-dragging');
    source = null;
  }
  return function bind(row) {
    row.draggable = true;
    row.addEventListener('dragstart', event => {
      source = row;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', 'sidebar');
      row.dataset.dragging = '';
    });
    row.addEventListener('dragend', end);
    row.addEventListener('dragover', event => {
      if (!source || (source.dataset.group && !row.dataset.group)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (marker !== row) clear();
      marker = row;
      const box = row.getBoundingClientRect();
      row.dataset.insert = row.dataset.group && source.dataset.entry ? 'inside'
        : event.clientY < box.top + box.height / 2 ? 'before' : 'after';
    });
    row.addEventListener('dragleave', event => {
      if (marker === row && !row.contains(event.relatedTarget)) clear();
    });
    row.addEventListener('drop', event => {
      if (!source || marker !== row) return;
      event.preventDefault();
      event.stopPropagation();
      const {entry, group} = source.dataset;
      const {insert, owner, entry: target, group: category} = row.dataset;
      end();
      if (entry) movePageTo(entry, category || owner, target, insert === 'after');
      else moveGroupTo(group, category, insert === 'after');
    });
  };
}
