import {defineTour} from './model.js';

/**
 * The tours of the desktop app. Targets are CSS selectors; `a >>> b` looks for `b` inside the shadow root of `a`, and
 * `a || b` tries each in turn. `view` opens that page before the step looks for its element. `reveal` names the way
 * to show an element that is not on screen, which the page layer carries out.
 */
const s = (id, target, en, yue, bodyEn, bodyYue, extra = {}) => ({id, target, title: {en, yue}, body: {en: bodyEn, yue: bodyYue}, ...extra});

export const APP_TOUR = defineTour({
  id: 'app',
  title: {en: 'Tour of the app', yue: '程式導覽'},
  steps: [
    s('brand', 'mfe-titlebar .window-brand', 'The title bar', '標題列', 'This is the app’s own title bar. Drag it to move the window; the buttons on the right minimise, maximise and close it.', '呢個係程式自己嘅標題列。拖住佢可以移動視窗，右邊啲掣可以縮細、放大同關閉。'),
    s('drives', '#drive-switcher || #drive-tabs-host', 'Your drives', '你嘅磁碟', 'Each encrypted drive has its own tab here. Switch drives, open one you already have, or create a new one.', '每個加密磁碟喺度都有自己嘅分頁。可以轉磁碟、開返已有嘅，或者整個新嘅。'),
    s('add-drive', '#drive-tab-add', 'Add a drive', '加磁碟', 'Open an existing encrypted drive or create a new one.', '開一個已有嘅加密磁碟，或者整個新嘅。'),
    s('search', 'mfe-top-bar >>> .search', 'Search everything', '搜尋所有嘢', 'Search pages, commands and settings. Ctrl+Shift+F opens the same search as the command palette, with a regular-expression builder.', '搜尋頁面、指令同設定。Ctrl+Shift+F 會開同一個指令面板搜尋，仲有正則表達式產生器。'),
    s('navigation', 'mfe-navigation-rail || .sidebar', 'Every page', '所有頁面', 'Every page of the app is listed here. Choose one to open it.', '程式所有頁面都列喺度，揀一個就會打開。', {reveal: 'navigation'}),
    s('tabs', '#workspace-dock .dv-tabs-and-actions-container || mfe-workspace-shell', 'Workspace tabs', '工作區分頁', 'Every page starts open as a tab. Drag tabs to split the workspace, right-click a tab for pin, lock, group and layout actions, and use Open every tab to bring closed ones back.', '每個頁面一開始都係分頁。拖分頁可以分割工作區，右擊分頁有固定、鎖定、分組同版面操作，用「開啟所有分頁」可以開返已關閉嘅分頁。'),
    s('new-tab', '#workspace-dock .dock-new || mfe-top-bar >>> .newtab', 'New tab', '新分頁', 'Opens the catalogue of every page, setting and tool, with its own search. Ctrl+T does the same.', '打開所有頁面、設定同工具嘅目錄，有自己嘅搜尋。Ctrl+T 都得。'),
    s('help-mode', '#help-mode-toggle', 'Help mode', '說明模式', 'Turn on help mode to show a short explanation under every control.', '開咗說明模式，每個控制項下面都會有簡短解釋。'),
    s('accessibility', '#accessibility-button', 'Accessibility tools', '無障礙工具', 'Text size, contrast, reduced motion, stronger focus, larger targets, keyboard help and read aloud are all in this menu.', '文字大小、對比、減少動畫、更明顯嘅焦點、更大嘅按鈕、鍵盤說明同朗讀都喺呢個選單。', {reveal: 'accessibility'}),
    s('window', 'mfe-titlebar .window-controls', 'Window controls', '視窗控制', 'Minimise, maximise or close. Closing keeps the app in the tray while a drive is mounted.', '縮細、放大或者關閉。有磁碟掛載緊嘅時候，關閉會將程式收埋喺系統匣。')
  ]
});

export const DESTINATION_TOURS = Object.freeze([
  defineTour({
    id: 'drive', view: 'drive', title: {en: 'Tour of My drive', yue: '「我嘅磁碟」導覽'},
    steps: [
      s('unlock', '#unlock-card', 'Unlock the drive', '解鎖磁碟', 'Enter the password or choose the key file, then unlock. The drive mounts in File Explorer.', '輸入密碼或者揀鑰匙檔，然後解鎖。磁碟會喺檔案總管掛載。', {view: 'drive', when: 'locked'}),
      s('commands', '#command-bar', 'Drive commands', '磁碟指令', 'Upload, open, export a readable copy, keep files offline, delete and sync. Commands that need a selected file stay disabled until you select one.', '上載、打開、匯出可讀副本、保留離線、刪除同同步。要揀檔案先用得嘅指令，會等你揀咗先啟用。', {view: 'drive', when: 'unlocked', reveal: 'unlock'}),
      s('file-search', '#file-search', 'Search files', '搜尋檔案', 'Filters the files in this folder by name.', '按名稱篩選呢個資料夾入面嘅檔案。', {view: 'drive', when: 'unlocked', reveal: 'unlock'}),
      s('details', '#inspector-toggle || #inspector', 'Details', '詳細資料', 'Shows the selected file’s encrypted parts, versions, backup state and where the drive is mounted.', '顯示所揀檔案嘅加密部分、版本、備份狀態同磁碟掛載位置。', {view: 'drive', when: 'unlocked', reveal: 'unlock'}),
      s('transfers', '#transfers-strip', 'Transfers', '傳輸', 'Running and finished operations appear here with their progress.', '進行中同完成咗嘅操作會連進度喺度顯示。', {view: 'drive', when: 'unlocked', reveal: 'unlock'})
    ]
  }),
  defineTour({
    id: 'history', view: 'history', title: {en: 'Tour of History', yue: '「歷史記錄」導覽'},
    steps: [
      s('header', '#view-history .page-header', 'History', '歷史記錄', 'Earlier saved versions of your files, newest first.', '你啲檔案之前儲存嘅版本，新嘅排先。', {view: 'history'}),
      s('options', '#history-actions', 'How far back', '睇幾耐之前', 'Choose how many days of history to show and select versions in bulk.', '揀顯示幾多日嘅歷史，同埋一次過揀多個版本。', {view: 'history'}),
      s('search', '#history-search-host', 'Search history', '搜尋歷史', 'Find a version by name, with the regular-expression builder beside the field.', '按名稱搵版本，旁邊有正則表達式產生器。', {view: 'history'}),
      s('list', '#history-list', 'Versions', '版本', 'Each row can be restored or exported. Restoring never overwrites without asking.', '每一行都可以還原或者匯出。還原之前一定會問你。', {view: 'history'})
    ]
  }),
  defineTour({
    id: 'recycle', view: 'recycle', title: {en: 'Tour of the Recycle Bin', yue: '「資源回收筒」導覽'},
    steps: [
      s('header', '#view-recycle .page-header', 'Recycle Bin', '資源回收筒', 'Deleted files wait here until you restore them or empty the bin.', '刪除咗嘅檔案會喺度等，直至你還原或者清空。', {view: 'recycle'}),
      s('search', '#recycle-search-host', 'Search deleted files', '搜尋已刪除檔案', 'Find a deleted file by name.', '按名稱搵已刪除嘅檔案。', {view: 'recycle'}),
      s('list', '#recycle-list', 'Deleted files', '已刪除檔案', 'Restore a file, or remove it for good after a confirmation.', '還原檔案，或者確認之後永久刪除。', {view: 'recycle'})
    ]
  }),
  defineTour({
    id: 'settings', view: 'settings', title: {en: 'Tour of Settings', yue: '「設定」導覽'},
    steps: [
      s('header', '#view-settings .page-header', 'Settings', '設定', 'Every setting explains itself, saves at once and can be searched.', '每個設定都有解釋，即刻儲存，仲可以搜尋。', {view: 'settings'}),
      s('storage', '#storage-settings', 'Encrypted storage', '加密儲存', 'Choose how large each encrypted part is for new files.', '揀新檔案每個加密部分有幾大。', {view: 'settings'}),
      s('accessibility', '#accessibility-settings', 'Accessibility', '無障礙', 'Show or hide the accessibility button, and open the accessibility tools.', '顯示或者收埋無障礙掣，同埋打開無障礙工具。', {view: 'settings'}),
      s('sound', '#sound-settings', 'Sound effects', '音效', 'Turn the short action sounds on or off and set their volume.', '開關短音效同調音量。', {view: 'settings'})
    ]
  }),
  defineTour({
    id: 'help', view: 'help', title: {en: 'Tour of How it works', yue: '「使用方法」導覽'},
    steps: [
      s('guide', '#open-setup-guide', 'Setup guide', '設定指南', 'Runs the first-run setup again: language, WinFsp, drive and browser pairing.', '再行一次初次設定：語言、WinFsp、磁碟同瀏覽器配對。', {view: 'help'}),
      s('tour', '#take-tour-button', 'Take a tour', '導覽', 'Starts this tour again whenever you like.', '你想幾時再睇導覽都得。', {view: 'help'})
    ]
  })
]);

/** A short tour for a page that has no tour of its own: its tab, then the page itself. */
export function pageTour(id, label) {
  const name = typeof label === 'object' ? label : {en: String(label ?? id), yue: String(label ?? id)};
  return defineTour({
    id: 'page:' + String(id).replace(/[^a-z0-9._-]/gi, '-').slice(0, 58), view: id, title: {en: `Tour of ${name.en}`, yue: `「${name.yue}」導覽`},
    steps: [
      s('tab', `#workspace-dock [data-dock-tab="${id}"] || #view-${id}`, name.en, name.yue, `This tab opens ${name.en}. Right-click it to pin, lock, group or close it.`, `呢個分頁會打開「${name.yue}」。右擊佢可以固定、鎖定、分組或者關閉。`, {view: id}),
      s('page', `#view-${id}`, `${name.en} page`, `「${name.yue}」頁面`, `The working area of ${name.en}. Its controls carry info icons and right-click menus.`, `「${name.yue}」嘅工作區。入面啲控制項有資訊圖示同右擊選單。`, {view: id})
    ]
  });
}

export function tourFor(id, labels = new Map()) {
  if (id === 'app') return APP_TOUR;
  const known = DESTINATION_TOURS.find(tour => tour.id === id || tour.view === id);
  if (known) return known;
  const page = String(id).replace(/^page:/, '');
  return pageTour(page, labels.get?.(page) ?? page);
}
