import {element as el} from '../../../shared/surface/registry.js';
import {symbol} from '../../material-symbols.js';
import {addGroup, renameGroup, removeGroup, moveEntry, moveGroup, saveSidebar} from './sidebar-model.js';
import {sidebarDrag} from './sidebar-drag.js';

export function editSidebar({rail, groups, defaults, groupName, entryName, iconFor, available}) {
  const t = rail.t.bind(rail);
  const title = t('Edit sidebar', '編輯側欄');
  const dialog = el('md-dialog', {class:'sidebar-editor', 'aria-label':title});
  const content = el('div', {slot:'content', class:'editor-body'});
  const actions = el('div', {slot:'actions', class:'editor-actions'});
  const notice = el('div', {role:'status', class:'editor-notice', 'aria-live':'polite'});
  const cancel = t('Cancel','取消');
  const name = id => entryName(id) || id;
  let draft = groups;
  let saved = false;
  let back;
  const button = (label, onclick, primary = false) =>
    el(primary ? 'md-filled-button' : 'md-text-button', {text:label, onclick});
  const tool = (glyph, label, onclick, disabled = false) =>
    el('md-icon-button', {title:label, 'aria-label':label, onclick, disabled}, [symbol(glyph)]);
  const indexOf = id => draft.findIndex(group => group.id === id);
  const position = (label, i, length) => t(`${label}, position ${i + 1} of ${length}`, `${label}，第 ${i + 1} 位，共 ${length} 位`);
  const focus = node => requestAnimationFrame(() => {
    if (node?.isConnected) {
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'nearest'});
    }
  });

  function shift(id, delta) {
    draft = moveGroup(draft, id, delta);
    const index = indexOf(id);
    render(id, position(groupName(draft[index]), index, draft.length));
  }
  function move(id, groupId, index) {
    draft = moveEntry(draft, id, groupId, index);
    const group = draft[indexOf(groupId)];
    render(id, position(name(id) + ' · ' + groupName(group), group.entries.indexOf(id), group.entries.length), true);
  }
  const bind = sidebarDrag({
    moveGroupTo(id, target, after) {
      const from = indexOf(id), to = indexOf(target);
      shift(id, to - from + Number(after) - Number(from < to));
    },
    movePageTo(id, groupId, target, after) {
      if (target === id) return;
      const entries = draft[indexOf(groupId)].entries.filter(entry => entry !== id);
      move(id, groupId, target ? entries.indexOf(target) + Number(after) : entries.length);
    }
  });

  function editName(group) {
    const field = el('md-outlined-text-field', {
      label:t('Category name','分類名稱'), value:group ? groupName(group) : '', maxLength:48
    });
    const submit = () => {
      const next = group ? renameGroup(draft, group.id, field.value) : addGroup(draft, field.value);
      if (next === draft) {
        if (group && field.value.trim() === groupName(group)) return back();
        field.error = true;
        field.errorText = t('Enter a name of 1 to 48 characters.','請輸入 1 至 48 個字元嘅名稱。');
        return focus(field);
      }
      draft = next;
      const current = group ? draft[indexOf(group.id)] : draft.at(-1);
      render(current.id, groupName(current));
    };
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); submit(); }
    });
    back = () => render(group?.id);
    content.replaceChildren(field);
    actions.replaceChildren(button(cancel, back), button(t('Apply','套用'), submit, true));
    focus(field);
  }

  function chooseGroup(id, owner) {
    back = () => render(id, '', true);
    const choices = draft.filter(group => group.id !== owner).map(group =>
      button(groupName(group), () => move(id, group.id, group.entries.length)));
    content.replaceChildren(el('strong',{text:t('Move to','移至') + ' · ' + name(id)}), ...choices);
    actions.replaceChildren(button(cancel, back));
    focus(choices[0]);
  }

  function render(focusId, message = '', isEntry = false) {
    back = null;
    const add = button(t('Add category','新增分類'), () => editName());
    const list = el('div', {class:'editor-list'});
    let target = add;
    function line(group, index, id) {
      const label = id ? name(id) : groupName(group);
      const length = id ? group.entries.length : draft.length;
      const change = delta => id ? move(id, group.id, index + delta) : shift(group.id, delta);
      const tools = el('div', {class:'editor-tools'}, [
        tool('arrow_up', t('Move up','上移') + ' · ' + label, () => change(-1), index === 0),
        tool('arrow_down', t('Move down','下移') + ' · ' + label, () => change(1), index === length - 1)
      ]);
      const row = el('div', {class:'editor-line', tabIndex:0, role:'group', 'aria-label':position(label,index,length)}, [
        el('span', {class:'grip', 'aria-hidden':'true',text:'⠿'}),
        symbol(id ? iconFor(id) : 'folder'),
        el('span', {class:'editor-label',text:id && !available(id) ? label + t(' (unavailable)','（暫未提供）') : label}),
        tools
      ]);
      if (id) {
        row.dataset.entry = id;
        row.dataset.owner = group.id;
        tools.append(tool('group', t('Move to category','移至其他分類') + ' · ' + label, () => chooseGroup(id, group.id), draft.length < 2));
      } else {
        row.dataset.group = group.id;
        tools.append(tool('edit', t('Rename','重新命名') + ' · ' + label, () => editName(group)),
          tool('delete', t('Delete empty category','刪除空白分類') + ' · ' + label, () => {
            draft = removeGroup(draft, group.id);
            render(draft[Math.min(index, draft.length - 1)]?.id, t('Category removed','已移除分類'));
          }, Boolean(group.entries.length)));
      }
      if (focusId === (id || group.id) && isEntry === Boolean(id)) target = row;
      row.addEventListener('keydown', event => {
        if (event.altKey && ['ArrowUp','ArrowDown'].includes(event.key)) {
          event.preventDefault();
          change(event.key === 'ArrowUp' ? -1 : 1);
        }
      });
      bind(row);
      list.append(row);
    }
    draft.forEach((group, index) => {
      line(group, index);
      group.entries.forEach((id,i) => line(group,i,id));
      if (!group.entries.length) list.append(el('div',{class:'empty-category',text:t('Drop a page on the category above.','將頁面拖放到上面嘅分類。')}));
    });
    notice.textContent = message;
    const help = t('Drag rows or use Alt + ↑ / ↓. Move all pages out before deleting a category.',
      '拖動項目或按 Alt + ↑ / ↓。刪除分類前，請先移走所有頁面。');
    content.replaceChildren(el('div',{text:help}), add, list);
    actions.replaceChildren(button(t('Reset','重設'), () => {
      draft = defaults;
      render(null, t('Defaults restored. Save to keep them.','已還原預設排列。請儲存以保留更改。'));
    }), button(cancel, () => dialog.close()), button(t('Save','儲存'), () => {
      try { saveSidebar(draft); }
      catch {
        notice.textContent = t('Could not save. Your changes are still here.','儲存失敗。你嘅更改仍然保留喺度。');
        return;
      }
      saved = true;
      dialog.close();
    }, true));
    actions.prepend(notice);
    if (focusId !== undefined) focus(target);
  }

  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' && back) { event.preventDefault(); back(); }
  });
  dialog.addEventListener('closed', () => {
    dialog.remove();
    if (saved) rail.render();
    rail.shadowRoot.querySelector('.edit-sidebar')?.focus();
  }, {once:true});
  dialog.append(el('div',{slot:'headline', text:title}), content, actions);
  render();
  rail.shadowRoot.append(dialog);
  void dialog.show();
}
