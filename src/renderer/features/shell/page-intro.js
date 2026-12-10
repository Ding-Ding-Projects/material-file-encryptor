import {element,localized,text} from '../../../shared/surface/registry.js';
import {renderDriveArt} from '../../../shared/drive-art.js';

/**
 * One visible header for every page: what this place is, and one line saying what it is for. Pages used to carry
 * their own headings at different sizes, hide them for screen readers only, or have none, so a person could not tell
 * where they were. The header is the page's level-one heading; the pages' own level-one headings step aside.
 */
export const PAGE_PURPOSE=Object.freeze({
  onboarding:[['Setup guide','設定指南'],['First run and setup, one step at a time.','首次使用同設定，一步一步完成。']],
  home:[['Home','首頁'],['Your drives, what needs attention and what changed lately.','你嘅磁碟、要處理嘅事同最近嘅變動。']],
  drive:[['Drives','磁碟'],['Open a drive and work with its files.','開啟磁碟，處理入面嘅檔案。']],
  offline:[['Available offline','可離線使用'],['Files kept on this PC so they open without the storage folder.','留喺呢部電腦嘅檔案，冇儲存資料夾都開得到。']],
  history:[['History','歷史'],['Earlier versions of this drive and its files.','呢個磁碟同檔案嘅舊版本。']],
  details:[['File details','檔案詳情'],['Properties, versions and activity for the files in a drive.','查看磁碟檔案嘅屬性、版本同活動記錄。']],
  recycle:[['Recycle Bin','資源回收筒'],['Deleted files you can still bring back.','仲可以還原嘅已刪除檔案。']],
  storage:[['Docker Hub backup','Docker Hub 備份'],['Keep encrypted copies of your drives on Docker Hub.','喺 Docker Hub 保留磁碟嘅加密副本。']],
  'split-storage':[['Split storage','分散存放'],['Spread or mirror encrypted parts across several places.','將加密分段分散或者鏡像到幾個地方。']],
  shared:[['Shared files','已分享檔案'],['Files you have shared and the links they use.','你分享咗嘅檔案同連結。']],
  'file-hosting':[['File hosting','檔案寄存'],['Turn shared files into web links from a small server you run.','用你自己運行嘅小型伺服器，將分享咗嘅檔案變成網頁連結。']],
  tools:[['Local tools','本機工具'],['Extra tools that work on this PC.','喺呢部電腦運作嘅額外工具。']],
  settings:[['Settings','設定'],['How the app starts, looks, sounds and saves.','程式點樣啟動、顯示、發聲同儲存。']],
  updates:[['Updates','更新'],['The installed version and what is available.','已安裝嘅版本同可用更新。']],
  personalization:[['Personalization','個人化'],['Words, colours, motion and sound, your way.','文字、顏色、動態同聲音，照你鍾意。']],
  access:[['Local access','本機存取'],['Local locks and profiles. They do not encrypt files.','本機鎖同個人檔案，唔會加密檔案。']],
  help:[['How it works','運作方式'],['What the app does to your files, step by step.','程式點樣處理你嘅檔案，一步一步講。']],
  documentation:[['Documentation','說明文件'],['Every article, searchable and offline.','所有文章，可以搜尋，離線都睇得到。']],
  'virtual-disks':[['Virtual disks','虛擬磁碟'],['Create, attach, resize and mount VHD, VHDX and ISO files.','建立、連接、調整大小同掛載 VHD、VHDX 同 ISO 檔案。']],
  'site-builder':[['Website builder','網站建置器'],['Build websites from elements and data, keep every version, and deploy with rollback.','用元素同資料建網站，保留每個版本，部署之後可以還原。']],
  'api-machine':[['API machine','API 機'],['Send requests, run collections and scripts, mock and import APIs like Postman.','好似 Postman 咁傳送請求、運行集合同腳本、模擬同匯入 API。']],
  'installer-builder':[['Installer builder','安裝程式建置器'],['Build every installer for an app from one project, unsigned.','由一個項目建置程式所有安裝程式，唔簽署。']],
  'vm-manager':[['Virtual machines','虛擬機器'],['Create, run and snapshot test guests, including domain controllers.','建立、運行同快照測試客體，包括網域控制站。']],
  extensions:[['Extensions','擴充功能'],['Small programs that add actions, each allowed only what it asks for.','加入動作嘅細程式，每個只可以做你批准嘅嘢。']],
  'server-manager':[['Server preparation','伺服器準備'],['Game servers and the world generator.','遊戲伺服器同世界產生器。']],
  ollama:[['Local models','本機模型'],['Use language models that run on this computer.','用喺呢部電腦運行嘅語言模型。']],
  quicktype:[['Type generator','型別產生器'],['Turn JSON samples or a schema into typed code.','將 JSON 範例或者結構描述變成有型別嘅程式碼。']],
  'base64-tools':[['Base64 toolkit','Base64 工具'],['Encode and decode text and files, and inspect bytes.','編碼同解碼文字同檔案，再檢視位元組。']],
  drawing:[['Sketch board','繪圖板'],['Draw and annotate, then export PNG or SVG or save into the unlocked drive.','繪圖同註解，再匯出 PNG 或 SVG，或者儲存到已解鎖嘅磁碟。']],
  'screen-recording':[['Screen recording','螢幕錄影'],['Record a screen or window to a local file. Nothing is uploaded.','將螢幕或者視窗錄成本機檔案，唔會上載。']],
  workflow:[['Documents and downloads','文件與下載'],['Choose where documents and downloads are kept.','揀文件同下載放喺邊度。']],
  'live-charts':[['Live charts','即時圖表'],['Drive space and operation progress as they change.','磁碟空間同操作進度，隨變隨睇。']],
  status:[['Status','狀態'],['Whether status updates reach the status service.','狀態更新有冇送到狀態服務。']],
  dimsum:[['Dim sum','點心'],['Browse the dim sum catalogue and keep your own list.','瀏覽點心目錄，整理你自己嘅清單。']],
  changelog:[['What is new','新功能'],['What changed in each version.','每個版本改咗啲乜。']]
});

export function createPageIntro({doc=globalThis.document}={}){
  // The open drive's picture sits behind the title; without an open drive the band stays plain.
  const band=element('div',{class:'page-intro-art','aria-hidden':'true'}),drift=()=>element('div',{class:'page-intro-drift','aria-hidden':'true'});
  // The open drive's own picture also stands beside the title as a large rounded avatar, as the boards draw it.
  const avatar=element('span',{class:'page-intro-avatar','aria-hidden':'true'});
  const showArt=()=>{const key=doc.documentElement?.dataset?.driveArt;band.replaceChildren(...(key?[renderDriveArt(doc,key)]:[]));
    avatar.replaceChildren(...(key?[renderDriveArt(doc,key,{className:'drive-art page-intro-avatar-art',animated:false})]:[]));avatar.hidden=!key;if(root)root.dataset.hasAvatar=String(Boolean(key));};
  doc.addEventListener?.('mfe:drive-identity',showArt);
  const title=element('h1',{class:'page-intro-title'}),purpose=element('p',{class:'page-intro-purpose'}),slot=element('div',{class:'page-intro-action'});
  const root=element('header',{id:'page-intro',class:'page-intro'},[drift(),drift(),band,avatar,title,purpose,slot]);
  // A page may offer its one main action to the header: the control carries data-header-action and is moved here while
  // the page is open (never copied), then handed back. Only one control is claimed per page.
  let current='',moved=null;
  const release=()=>{if(!moved)return;const {node,parent,next}=moved;moved=null;if(parent?.isConnected){if(next?.parentNode===parent)parent.insertBefore(node,next);else parent.append(node);}else node.remove();};
  const claim=()=>{const page=current&&doc.getElementById?.('view-'+current);const node=page?.querySelector?.('[data-header-action]');
    if(moved&&moved.page===current&&moved.parent?.isConnected)return;release();
    if(node&&!slot.contains(node)){moved={node,page:current,parent:node.parentNode,next:node.nextSibling};slot.append(node);}
    slot.hidden=!slot.firstChild;root.dataset.hasAction=String(!slot.hidden);};
  doc.addEventListener?.('mfe:header-action',claim);
  // On the Files page the open drive's own name replaces the generic title, with the board's purpose line for its state.
  let drive={name:'',locked:true},lastLabel='',lastLanguage='en';
  const render=()=>{const entry=PAGE_PURPOSE[current],named=current==='drive'&&drive.name;
    title.textContent=named?drive.name:localized(entry?text(...entry[0]):lastLabel||text('Workspace','工作區'),lastLanguage);
    const named_purpose=drive.locked?text('Locked. Unlock it to see what is inside.','已鎖定，解鎖先睇到入面有乜。'):text('Files you can open, add to and organise','可以開啟、加入同整理嘅檔案。');
    purpose.textContent=named?localized(named_purpose,lastLanguage):entry?localized(text(...entry[1]),lastLanguage):'';purpose.hidden=!purpose.textContent;};
  const hearDrive=event=>{const next={name:String(event?.detail?.name||''),locked:event?.detail?.locked!==false};if(next.name===drive.name&&next.locked===drive.locked)return;drive=next;if(current==='drive')render();};
  doc.addEventListener?.('mfe:drive-heading',hearDrive);
  slot.hidden=true;
  showArt();
  return{root,destroy(){doc.removeEventListener?.('mfe:drive-identity',showArt);doc.removeEventListener?.('mfe:header-action',claim);doc.removeEventListener?.('mfe:drive-heading',hearDrive);release();root.remove();},
    /** Unknown pages still get their own name; a purpose line is never made up for them. */
    show(id,label,language){current=id;lastLabel=label;lastLanguage=language;render();claim();
      if(root.dataset.page!==id){root.dataset.page=id;root.classList.remove('is-entering');void root.offsetWidth;root.classList.add('is-entering');}}};
}
