import {element,localized,text} from '../../../shared/surface/registry.js';
import {renderDriveArt} from '../../../shared/drive-art.js';

/**
 * One visible header for every page: what this place is, and one line saying what it is for. Pages used to carry
 * their own headings at different sizes, hide them for screen readers only, or have none, so a person could not tell
 * where they were. The header is the page's level-one heading; the pages' own level-one headings step aside.
 */
export const PAGE_PURPOSE=Object.freeze({
  home:[['Home','首頁'],['Your drives, what needs attention and what changed lately.','你嘅磁碟、要處理嘅事同最近嘅變動。']],
  drive:[['Drives','磁碟'],['Open a drive and work with its files.','開啟磁碟，處理入面嘅檔案。']],
  offline:[['Available offline','可離線使用'],['Files kept on this PC so they open without the storage folder.','留喺呢部電腦嘅檔案，冇儲存資料夾都開得到。']],
  history:[['History','歷史'],['Earlier versions of this drive and its files.','呢個磁碟同檔案嘅舊版本。']],
  recycle:[['Recycle Bin','資源回收筒'],['Deleted files you can still bring back.','仲可以還原嘅已刪除檔案。']],
  storage:[['Docker Hub backup','Docker Hub 備份'],['Keep encrypted copies of your drives on Docker Hub.','喺 Docker Hub 保留磁碟嘅加密副本。']],
  'split-storage':[['Split storage','分散存放'],['Spread or mirror encrypted parts across several places.','將加密分段分散或者鏡像到幾個地方。']],
  shared:[['Shared files','已分享檔案'],['Files you have shared and the links they use.','你分享咗嘅檔案同連結。']],
  tools:[['Local tools','本機工具'],['Extra tools that work on this PC.','喺呢部電腦運作嘅額外工具。']],
  settings:[['Settings','設定'],['How the app starts, looks, sounds and saves.','程式點樣啟動、顯示、發聲同儲存。']],
  updates:[['Updates','更新'],['The installed version and what is available.','已安裝嘅版本同可用更新。']],
  personalization:[['Personalization','個人化'],['Words, colours, motion and sound, your way.','文字、顏色、動態同聲音，照你鍾意。']],
  access:[['Local access','本機存取'],['Local locks and profiles. They do not encrypt files.','本機鎖同個人檔案，唔會加密檔案。']],
  help:[['How it works','運作方式'],['What the app does to your files, step by step.','程式點樣處理你嘅檔案，一步一步講。']],
  documentation:[['Documentation','說明文件'],['Every article, searchable and offline.','所有文章，可以搜尋，離線都睇得到。']],
  changelog:[['What is new','新功能'],['What changed in each version.','每個版本改咗啲乜。']]
});

export function createPageIntro({doc=globalThis.document}={}){
  // The open drive's picture sits behind the title; without an open drive the band stays plain.
  const band=element('div',{class:'page-intro-art','aria-hidden':'true'}),drift=()=>element('div',{class:'page-intro-drift','aria-hidden':'true'});
  const showArt=()=>{const key=doc.documentElement?.dataset?.driveArt;band.replaceChildren(...(key?[renderDriveArt(doc,key)]:[]));};
  doc.addEventListener?.('mfe:drive-identity',showArt);
  const title=element('h1',{class:'page-intro-title'}),purpose=element('p',{class:'page-intro-purpose'}),slot=element('div',{class:'page-intro-action'});
  const root=element('header',{id:'page-intro',class:'page-intro'},[drift(),drift(),band,title,purpose,slot]);
  // A page may offer its one main action to the header: the control carries data-header-action and is moved here while
  // the page is open (never copied), then handed back. Only one control is claimed per page.
  let current='',moved=null;
  const release=()=>{if(!moved)return;const {node,parent,next}=moved;moved=null;if(parent?.isConnected){if(next?.parentNode===parent)parent.insertBefore(node,next);else parent.append(node);}else node.remove();};
  const claim=()=>{const page=current&&doc.getElementById?.('view-'+current);const node=page?.querySelector?.('[data-header-action]');
    if(moved&&moved.page===current&&moved.parent?.isConnected)return;release();
    if(node&&!slot.contains(node)){moved={node,page:current,parent:node.parentNode,next:node.nextSibling};slot.append(node);}
    slot.hidden=!slot.firstChild;root.dataset.hasAction=String(!slot.hidden);};
  doc.addEventListener?.('mfe:header-action',claim);
  slot.hidden=true;
  showArt();
  return{root,destroy(){doc.removeEventListener?.('mfe:drive-identity',showArt);doc.removeEventListener?.('mfe:header-action',claim);release();root.remove();},
    /** Unknown pages still get their own name; a purpose line is never made up for them. */
    show(id,label,language){const entry=PAGE_PURPOSE[id];
      title.textContent=localized(entry?text(...entry[0]):label||text('Workspace','工作區'),language);
      purpose.textContent=entry?localized(text(...entry[1]),language):'';purpose.hidden=!entry;
      current=id;claim();
      if(root.dataset.page!==id){root.dataset.page=id;root.classList.remove('is-entering');void root.offsetWidth;root.classList.add('is-entering');}}};
}
