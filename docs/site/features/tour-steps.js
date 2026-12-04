// Per-destination tours for the website. Each step names one or more selectors; the first one that is on screen is
// highlighted. Copy is ordinary English with a Hong Kong Cantonese twin.

const step = (id, targets, en, yue) => ({id, targets, title: {en: en[0], yue: yue[0]}, body: {en: en[1], yue: yue[1]}});

const COMMON_TAIL = [
  step('palette', ['#page-tools-toggle', 'mfe-workspace-shell'], ['Commands', 'Press Ctrl+Shift+F anywhere to search every page, setting and command, including this tour.'], ['指令', '喺任何地方撳 Ctrl+Shift+F，就可以搜尋所有頁面、設定同指令，包括呢個導覽。']),
  step('accessibility', ['#site-accessibility-toggle'], ['Accessibility tools', 'Text size, contrast, reduced motion, visible focus, larger targets, keyboard help and read aloud live here. Alt+Shift+A opens it.'], ['無障礙工具', '字體大小、對比、減少動畫、清楚焦點、加大按鈕、鍵盤說明同朗讀都喺呢度。Alt+Shift+A 可以打開。']),
];

export const SITE_TOURS = Object.freeze({
  home: [
    step('brand', ['.site-header .brand'], ['Welcome', 'This website documents Material File Encryptor. It does not open drives or touch your files.'], ['歡迎', '呢個網站係 Material File Encryptor 嘅說明文件，唔會開啟磁碟，亦唔會掂你啲檔案。']),
    step('provenance', ['#front-provenance'], ['Version and update time', 'The version this website was built from, with its update time in your own time zone.'], ['版本同更新時間', '呢個網站建置時用嘅版本，同埋以你所在時區顯示嘅更新時間。']),
    step('navigation', ['#navigation', '#menu-toggle'], ['Find your way', 'How it works, security and the documentation are one tap away. Explore lists every page.'], ['搵路', '使用方法、保安同說明文件一撳就到。「探索」列出所有頁面。']),
    step('preferences', ['#preferences-open'], ['Website preferences', 'Language, appearance, playfulness, your logo and personal wording. Everything stays in this browser.'], ['網站偏好設定', '語言、外觀、玩味程度、你嘅標誌同個人用詞。全部只會留喺呢個瀏覽器。']),
    step('workflow', ['#workflow'], ['How it works', 'An interactive walkthrough of how files move between the drive and the encrypted folder.'], ['使用方法', '互動示範檔案點樣喺磁碟同加密資料夾之間移動。']),
    step('download', ['#download'], ['Release status', 'The release this website documents and whether its installer is verified for download.'], ['版本狀態', '呢個網站記錄嘅版本，同埋安裝程式係咪已驗證可以下載。']),
    ...COMMON_TAIL,
  ],
  documents: [
    step('nav', ['.publication-nav'], ['Documentation pages', 'Move between the library, features, examples, wiki, gallery and settings.'], ['說明頁面', '喺文件庫、功能、示範、維基、畫面集同設定之間切換。']),
    step('search', ['mfe-search[data-site-search="content"]', '#doc-search'], ['Find in this page', 'Search this page. The regular expression builder sits beside the field.'], ['喺本頁搜尋', '搜尋呢一頁。正規表達式建立器就喺欄位旁邊。']),
    step('content', ['#main article', '#main'], ['Reading', 'Articles keep their headings, code and links. Reading width and text size follow your settings.'], ['閱讀', '文章保留標題、程式碼同連結。閱讀闊度同字體大小會跟你嘅設定。']),
    ...COMMON_TAIL,
  ],
  settings: [
    step('settings', ['#main .publication', '#main'], ['Settings', 'Every website setting, with search, reset per group and reset all.'], ['設定', '所有網站設定，可以搜尋、逐組重設或者全部重設。']),
    step('reminder', ['#clean-mess-settings'], ['Clean-up reminder', 'A small reminder at most once every 3 hours. Turn it off or change the gap here.'], ['執嘢提醒', '每 3 個鐘最多一次嘅細提醒。可以喺度關閉或者改間隔。']),
    step('dim-sum', ['#site-dim-sum-settings'], ['Dim sum surprise', 'Now and then a dim sum picture says hello.'], ['點心驚喜', '間中會有一張點心相同你打招呼。']),
    step('tour', ['#site-tour-settings'], ['Take a tour again', 'Start any tour again from here at any time.'], ['再睇導覽', '隨時喺度重新開始任何導覽。']),
    ...COMMON_TAIL,
  ],
  tools: [
    step('base64', ['#site-tool-base64'], ['Base64 toolkit', 'Encode and decode text and files of any size on this device. Nothing is uploaded.'], ['Base64 工具', '喺本機編碼同解碼任何大小嘅文字同檔案，唔會上載任何嘢。']),
    step('quicktype', ['#site-tool-quicktype'], ['Type generator', 'Turn JSON and schemas into typed code, and edit JSON visually.'], ['型別產生器', '將 JSON 同結構描述變成有型別嘅程式碼，仲可以視覺化編輯 JSON。']),
    step('update', ['#site-tool-update'], ['Update coming soon', 'Watch a newer build being made, step by step, from the public build record.'], ['更新即將推出', '由公開建置紀錄逐步睇住新版本點樣整。']),
    ...COMMON_TAIL,
  ],
  workspace: [
    step('sidebar', ['.sidebar'], ['Workspace', 'The browser workspace holds documentation and local tools in movable tabs.'], ['工作區', '瀏覽器工作區將說明文件同本機工具放喺可以移動嘅分頁。']),
    step('dock', ['#workspace-dock', 'mfe-workspace-shell'], ['Tabs and panes', 'Drag a tab to split the view, float it, or drag it back. Reset layout restores the default.'], ['分頁同窗格', '拖分頁可以分割畫面、浮動，或者拖返去。「重設版面」會還原預設。']),
    step('tools', ['#workspace-base64', '#workspace-quicktype'], ['Local tools', 'Base64 and the type generator run here too, entirely in your browser.'], ['本機工具', 'Base64 同型別產生器都可以喺度用，全部喺瀏覽器入面運行。']),
    ...COMMON_TAIL,
  ],
});

/** Which tour belongs to the page at this path. */
export function tourForPath(pathname = '') {
  const page = String(pathname).split('/').pop() || 'index.html';
  if (page === 'index.html' || page === '') return 'home';
  if (page === 'settings.html') return 'settings';
  if (page === 'tools.html') return 'tools';
  if (page === 'workspace.html') return 'workspace';
  return 'documents';
}
