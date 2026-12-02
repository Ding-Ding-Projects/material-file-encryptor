import { SurfaceElement, element, register } from './registry.js';

const messages = {
  exists: ['A layout with this name already exists.', '已有同名版面。'],
  limit: ['The limit is 20 saved layouts. Remove one before saving another.', '最多可儲存 20 個版面。移除一個先可以再儲存。'],
  storage: ['Local settings are unavailable. No layout was changed.', '本機設定暫時用唔到。冇變更版面。'],
  invalid: ['Enter a layout name of up to 64 characters.', '請輸入最多 64 個字元嘅版面名稱。'],
  missing: ['This layout is no longer available.', '呢個版面已經唔再可用。'],
};

export class WorkspaceLayoutsDialog extends SurfaceElement {
  connectedCallback(){ this.render(); }
  open({model, language, onRestore}){
    Object.assign(this,{model,language,onRestore});
    this.render();
    this.dialog.show();
  }
  render(){
    this.style(`md-dialog{width:min(600px,calc(100vw - 24px));max-height:90vh}.saved-layouts{display:grid;gap:8px;margin:0;padding:0;list-style:none}.layout-row,.save-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.layout-row{padding:8px 0;border-block-end:1px solid var(--md-sys-color-outline-variant,#bbb)}.layout-name{flex:1 1 12ch;overflow-wrap:anywhere}.layout-status{min-block-size:1.5em;margin:0}md-outlined-text-field{flex:1 1 16ch;min-width:0}`);
    const title=this.t('Saved workspace layouts','已儲存工作區版面');
    this.dialog=element('md-dialog',{'aria-label':title});
    this.nameField=element('md-outlined-text-field',{label:this.t('Layout name','版面名稱'),maxLength:64});
    const save=element('md-filled-button',{text:this.t('Save layout','儲存版面'),onclick:()=>this.save()});
    this.nameField.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();this.save();}});
    this.status=element('p',{class:'layout-status',role:'status','aria-live':'polite'});
    this.list=element('ul',{class:'saved-layouts','aria-label':this.t('Saved layouts','已儲存版面')});
    this.dialog.append(
      element('span',{slot:'headline',text:title}),
      element('div',{slot:'content',class:'stack'},[
        element('p',{text:this.t('Save the order, visibility and active tab of your workspace. Restoring does not reopen closed tabs or change vault data.','儲存工作區分頁嘅次序、顯示狀態同使用中嘅分頁。還原唔會重開已關閉分頁，亦唔會更改保管庫資料。')}),
        element('div',{class:'save-row'},[this.nameField,save]),this.status,this.list
      ]),
      element('md-text-button',{slot:'actions',text:this.t('Close','關閉'),onclick:()=>this.dialog.close()})
    );
    this.shadowRoot.append(this.dialog);
    this.refresh();
  }
  report(result, success){
    this.status.textContent=result==='ok'?this.t(...success):this.t(...(messages[result]||messages.invalid));
  }
  save(){
    const result=this.model?.saveWorkspaceLayout(this.nameField.value)||'storage';
    if(result==='ok'){ this.nameField.value=''; this.refresh(); }
    this.report(result,['Layout saved.','已儲存版面。']);
  }
  refresh(){
    const names=this.model?.getWorkspaceLayouts?.()||[];
    this.list.replaceChildren(...(names.length?names.map(name=>{
      const restore=element('md-outlined-button',{text:this.t('Restore','還原'),'aria-label':`${this.t('Restore','還原')}: ${name}`,onclick:()=>{
        const restored=this.model.restoreWorkspaceLayout(name);
        this.status.textContent=restored?this.t('Layout restored.','已還原版面。'):this.t('No tabs in this layout are still open.','呢個版面嘅分頁已全部關閉。');
        if(restored) this.onRestore?.();
      }});
      const remove=element('md-text-button',{text:this.t('Remove','移除'),'aria-label':`${this.t('Remove layout','移除版面')}: ${name}`,onclick:()=>{
        const result=this.model.removeWorkspaceLayout(name);
        if(result==='ok'){ this.refresh(); this.nameField.focus(); }
        this.report(result,['Saved layout removed. No tabs were closed.','已移除儲存版面，冇關閉任何分頁。']);
      }});
      return element('li',{class:'layout-row'},[element('span',{class:'layout-name',text:name}),restore,remove]);
    }):[element('li',{text:this.t('No saved layouts.','未有儲存版面。')})]));
  }
}
register('mfe-workspace-layouts',WorkspaceLayoutsDialog);
