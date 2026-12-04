import { SurfaceElement, element, register } from './registry.js';
import { withIcon } from '../../renderer/icons.js';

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
    this.style(`md-dialog{width:min(600px,calc(100vw - 24px));max-height:90vh;--md-dialog-container-shape:var(--shape-corner-extra-large,28px);--md-dialog-container-color:var(--md-sys-color-surface-container-high,var(--m3-surface-high));--md-dialog-headline-size:24px;--md-dialog-headline-weight:500}.stack{display:grid;gap:12px}.stack>p{margin:0;color:var(--md-sys-color-on-surface-variant,inherit);line-height:20px}.saved-layouts{display:grid;gap:4px;margin:0;padding:0;list-style:none}.layout-row,.save-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.save-row{padding:12px;border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container,var(--m3-surface-container))}.layout-row{min-block-size:56px;padding:8px 8px 8px 16px;box-sizing:border-box;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container,var(--m3-surface-container));transition:border-radius var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out),background-color var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out);animation:layouts-row-in var(--motion-medium,400ms) var(--motion-emphasized-decelerate,ease-out) both}.layout-row:hover{border-radius:var(--shape-corner-extra-large,28px);background:var(--md-sys-color-surface-container-highest,var(--m3-surface-highest))}.saved-layouts>li:not(.layout-row){padding:16px;border-radius:var(--shape-corner-large,16px);color:var(--md-sys-color-on-surface-variant,inherit);background:var(--md-sys-color-surface-container-low,transparent);text-align:center}.layout-name{flex:1 1 12ch;font-weight:500;overflow-wrap:anywhere}.layout-status{min-block-size:1.5em;margin:0;color:var(--md-sys-color-on-surface-variant,inherit)}.layout-status:empty{min-block-size:0}md-outlined-text-field{flex:1 1 16ch;min-width:0;--md-outlined-text-field-container-shape:var(--shape-corner-medium,12px)}:is(md-filled-button,md-outlined-button,md-text-button){--md-filled-button-container-shape:var(--shape-corner-full,999px);--md-outlined-button-container-shape:var(--shape-corner-full,999px);--md-text-button-container-shape:var(--shape-corner-full,999px);transition:transform var(--motion-control-duration,180ms) var(--motion-emphasized,ease-out)}:is(md-filled-button,md-outlined-button,md-text-button):active{transform:scale(.96)}[data-icon]>svg{fill:currentColor}@keyframes layouts-row-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}:host-context([data-motion=off]) *,:host-context([data-motion=reduced]) *,:host-context([data-low-stimulation=true]) *{animation:none!important;transition:none!important}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`);
    const title=this.t('Saved workspace layouts','已儲存工作區版面');
    this.dialog=element('md-dialog',{'aria-label':title});
    this.nameField=element('md-outlined-text-field',{label:this.t('Layout name','版面名稱'),maxLength:64});
    const save=withIcon(element('md-filled-button',{text:this.t('Save layout','儲存版面'),onclick:()=>this.save()}),'save');
    this.nameField.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();this.save();}});
    this.status=element('p',{class:'layout-status',role:'status','aria-live':'polite'});
    this.list=element('ul',{class:'saved-layouts','aria-label':this.t('Saved layouts','已儲存版面')});
    this.dialog.append(
      element('span',{slot:'headline',text:title}),
      element('div',{slot:'content',class:'stack'},[
        element('p',{text:this.t('Save the order, visibility and active tab of your workspace. Restoring does not reopen closed tabs or change vault data.','儲存工作區分頁嘅次序、顯示狀態同使用中嘅分頁。還原唔會重開已關閉分頁，亦唔會更改保管庫資料。')}),
        element('div',{class:'save-row'},[this.nameField,save]),this.status,this.list
      ]),
      withIcon(element('md-text-button',{slot:'actions',text:this.t('Close','關閉'),onclick:()=>this.dialog.close()}),'close')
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
      const restore=withIcon(element('md-outlined-button',{text:this.t('Restore','還原'),'aria-label':`${this.t('Restore','還原')}: ${name}`,onclick:()=>{
        const restored=this.model.restoreWorkspaceLayout(name);
        this.status.textContent=restored?this.t('Layout restored.','已還原版面。'):this.t('No tabs in this layout are still open.','呢個版面嘅分頁已全部關閉。');
        if(restored) this.onRestore?.();
      }}),'restore');
      const remove=withIcon(element('md-text-button',{text:this.t('Remove','移除'),'aria-label':`${this.t('Remove layout','移除版面')}: ${name}`,onclick:()=>{
        const result=this.model.removeWorkspaceLayout(name);
        if(result==='ok'){ this.refresh(); this.nameField.focus(); }
        this.report(result,['Saved layout removed. No tabs were closed.','已移除儲存版面，冇關閉任何分頁。']);
      }}),'delete');
      return element('li',{class:'layout-row'},[element('span',{class:'layout-name',text:name}),restore,remove]);
    }):[element('li',{text:this.t('No saved layouts.','未有儲存版面。')})]));
  }
}
register('mfe-workspace-layouts',WorkspaceLayoutsDialog);
