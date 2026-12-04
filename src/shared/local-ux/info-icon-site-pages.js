import {buildSurfaceInventory} from './info-icon-inventory.js';

/**
 * Information icons for the generated website pages that are not the home page: the website Settings page, the
 * Features page filters, the interactive Examples (diagrams) page and every documentation article page.
 *
 * The home page and the controls every page shares (navigation, preferences, documentation search) are in
 * info-icon-site.js. Nothing here repeats one of those selectors, so a shared control never gets two icons.
 * Rows marked `repeat` describe a control drawn once per item (a chip per group, an editor per animation kind);
 * every copy gets its own icon. Selectors stay limited to an id or a single attribute so the template coverage check
 * can match them without a browser.
 */
const r = (selector, kind, en, yue, purposeEn, purposeYue, effectEn, effectYue, extra = {}) => [selector, kind, en, yue, purposeEn, purposeYue, effectEn, effectYue, extra];

const settingsPage = [
  r('#motion-mode', 'choice', 'Motion', '動畫',
    'Choose full, reduced or no animation for this website.', '為本網站揀完整、減少或者冇動畫。',
    'Pages change at once. Reduced and Off stop moving effects; your device setting for reduced motion is always honoured.', '頁面會即時改變；「減少」同「關閉」會停止動態效果，裝置嘅減少動態設定一定會被遵守。'),
  r('#motion-speed', 'number', 'Speed multiplier', '速度倍數',
    'Make every website animation slower or faster, from a quarter to twice the normal speed.', '令網站所有動畫變慢或變快，由正常速度嘅四分之一到兩倍。',
    'Applies at once to new animations. 1 is the normal speed.', '即時套用到新動畫，1 係正常速度。',
    {min: 0.25, max: 2, step: 0.05, sample: 1, integer: false, unit: '×'}),
  r('[data-profile]', 'choice', 'Motion profile', '動畫風格',
    'Pick a ready-made motion style (calm, standard, expressive or playful) that sets every animation kind at once.', '揀一個現成動畫風格（平靜、標準、豐富或者活潑），一次過設定所有動畫類型。',
    'The per-kind editors below take the profile values; you can still change any of them afterwards.', '下面每個類型嘅編輯器會用返風格嘅數值，之後仍然可以逐個修改。',
    {key: 'motion-profile', repeat: true}),
  r('[data-kind-on]', 'toggle', 'Animation kind on', '動畫類型開關',
    'Turn one kind of animation (for example page changes or menus) on or off on its own.', '單獨開關某一類動畫，例如轉頁或者選單。',
    'Only that kind changes. Other kinds keep their settings.', '只會改變嗰一類，其他類型保持設定。',
    {key: 'kind-on', repeat: true}),
  r('[data-kind-dur]', 'number', 'Animation duration', '動畫時長',
    'Set how long this kind of animation takes, in milliseconds.', '設定呢類動畫需要幾多毫秒。',
    'Values from 0 to 3000 are accepted; 0 makes the change instant.', '接受 0 至 3000，0 會令變化即時完成。',
    {key: 'kind-duration', repeat: true, min: 0, max: 3000, sample: 300, unit: ' ms'}),
  r('[data-kind-dist]', 'number', 'Animation distance', '動畫距離',
    'Set how far elements travel during this kind of animation, in pixels.', '設定呢類動畫入面元素移動幾多像素。',
    'Values from 0 to 80 are accepted; 0 keeps elements in place and only fades them.', '接受 0 至 80，0 會令元素原地淡入淡出。',
    {key: 'kind-distance', repeat: true, min: 0, max: 80, sample: 16, unit: ' px'}),
  r('[data-kind-ease]', 'choice', 'Animation easing', '動畫緩動',
    'Choose the speed curve of this kind of animation.', '揀呢類動畫嘅速度曲線。',
    'Only this kind changes; use Preview to see it.', '只會改變呢一類，可以用「預覽」睇效果。',
    {key: 'kind-ease', repeat: true}),
  r('[data-kind-preview]', 'button', 'Preview animation', '預覽動畫',
    'Play this kind of animation once with its current values.', '用目前數值播放一次呢類動畫。',
    'Only a sample box moves. Nothing on the page is saved or changed.', '只有一個樣本方塊會郁，頁面唔會儲存或改變任何嘢。',
    {key: 'kind-preview', repeat: true}),
  r('#sound-on', 'toggle', 'Sound effects', '音效',
    'Play short sounds for copying, dropping files and changing settings on this website.', '喺本網站複製、拖放檔案同改設定時播放短音效。',
    'Off by default. Sounds are generated in the page; nothing is downloaded.', '預設關閉，聲音喺頁面入面產生，唔會下載任何嘢。'),
  r('#sound-volume', 'number', 'Volume', '音量',
    'Set how loud the website sound effects are.', '設定網站音效有幾大聲。',
    'Applies to the next sound. 0 is silent.', '下一個聲音就會用，0 係靜音。',
    {min: 0, max: 1, step: 0.05, sample: 0.5, integer: false}),
  r('[data-cue-test]', 'button', 'Test sound', '試聽音效',
    'Play the success or invalid sound once so you can hear the current volume.', '播放一次成功或者無效音效，等你聽下目前音量。',
    'Only plays a sound. Nothing is saved.', '只會播放聲音，唔會儲存任何嘢。',
    {key: 'cue-test', repeat: true}),
  r('#reading-width', 'choice', 'Reading width', '閱讀寬度',
    'Choose standard or wide line length for article text.', '揀文章文字用標準定係較闊嘅行長。',
    'Article pages reflow at once. Tables and images keep their own width.', '文章頁會即時重新排版，表格同圖片保持自己嘅闊度。'),
  r('#reading-progress-on', 'toggle', 'Reading progress bar', '閱讀進度條',
    'Show a thin bar at the top of an article that fills as you scroll.', '喺文章頂部顯示一條隨捲動填滿嘅幼條。',
    'Only a visual aid; it is hidden from screen readers and stores nothing.', '只係視覺輔助，螢幕閱讀器唔會讀出，亦唔會儲存任何嘢。'),
  r('#wording-choose', 'file', 'Choose wording file', '揀用字檔案',
    'Pick a personal wording JSON file that renames words on this website.', '揀一個個人用字 JSON 檔案，用嚟改寫本網站嘅字詞。',
    'The file is checked first (size and depth limits); a rejected file changes nothing.', '會先檢查檔案（大小同層數限制），被拒絕嘅檔案唔會改變任何嘢。'),
  r('#wording-clear', 'button', 'Clear wording file', '清除用字檔案',
    'Remove the personal wording file and restore the original words.', '移除個人用字檔案，恢復原本用字。',
    'The original words return at once. The file on your computer is untouched.', '原本用字會即時恢復，你電腦上嘅檔案唔受影響。'),
  r('#open-preferences', 'button', 'Open preferences', '開啟偏好設定',
    'Open the language, theme and message tone preferences from the Settings page.', '由設定頁開啟語言、主題同訊息語氣偏好設定。',
    'The same dialog as the header button opens over the page.', '會喺頁面上開啟同頁首按鈕一樣嘅對話框。'),
  r('[data-reset-group]', 'button', 'Reset this group', '重設呢組',
    'Return every setting in one group of the Settings page to its default.', '將設定頁其中一組嘅所有設定還原為預設值。',
    'Only that group changes; the defaults are named beside each setting.', '只會改變嗰一組，每個設定旁邊都寫明預設值。',
    {key: 'reset-group', repeat: true}),
  r('#reset-all', 'button', 'Reset all settings on this page', '重設本頁所有設定',
    'Return every setting on the Settings page to its default at once.', '一次過將設定頁所有設定還原為預設值。',
    'Everything on this page returns to default. Notes and other records are not touched.', '本頁所有設定會還原，筆記同其他記錄唔受影響。')
];

const featuresPage = [
  r('[data-filter-status]', 'toggle', 'Feature status filter', '功能狀態篩選',
    'Show only features with this delivery status, such as built or in progress.', '只顯示屬於呢個交付狀態嘅功能，例如已完成或者進行中。',
    'Several chips combine. The count of shown features updates and an active filter is always named.', '可以同時揀幾個，顯示數目會更新，啟用中嘅篩選一定會列明。',
    {key: 'filter-status', repeat: true}),
  r('[data-filter-group]', 'toggle', 'Feature group filter', '功能組別篩選',
    'Show only features from this group of the product.', '只顯示產品呢個組別嘅功能。',
    'Combines with the status filter and the search.', '會同狀態篩選同搜尋一齊生效。',
    {key: 'filter-group', repeat: true})
];

const examplesPage = [
  r('[data-part-size]', 'number', 'Example part size', '示範分段大小',
    'Move the slider to see how a file would be split into encrypted parts of this size.', '拉動滑桿，睇下檔案會點樣切成呢個大小嘅加密分段。',
    'Only the diagram changes. It is an example; no file is read.', '只有圖表會變，只係示範，唔會讀取任何檔案。',
    {min: 1, max: 64, sample: 10, unit: ' MB'}),
  r('[data-offline-cache]', 'choice', 'Example offline cache', '示範離線快取',
    'Choose whether the example keeps a local copy, to see which files stay readable offline.', '揀示範有冇保留本機副本，睇下邊啲檔案離線時仍然讀到。',
    'Only the diagram changes.', '只有圖表會變。'),
  r('[data-offline-storage]', 'choice', 'Example storage state', '示範儲存狀態',
    'Choose whether the example storage is reachable or offline.', '揀示範儲存位置連唔連接到。',
    'The diagram marks which reads succeed. Nothing is contacted.', '圖表會標示邊啲讀取成功，唔會連接任何地方。'),
  r('[data-unlock-method]', 'choice', 'Example unlock method', '示範解鎖方法',
    'Choose a password or a key file for the unlock example.', '為解鎖示範揀密碼或者金鑰檔案。',
    'Only the explanation beside the diagram changes.', '只有圖表旁邊嘅解說會變。'),
  r('[data-unlock-toggle]', 'button', 'Unlock (example)', '解鎖（示範）',
    'Play the unlock example to see what becomes readable and what stays encrypted.', '播放解鎖示範，睇下邊啲變得讀到，邊啲仍然加密。',
    'Pressing again locks the example. It is never a real drive.', '再撳會鎖返示範，永遠唔係真磁碟。')
];

const articlePages = [
  r('[data-site-toc]', 'navigation', 'On this page', '本頁內容',
    'Open or close the list of headings of this article and jump to one.', '開啟或關閉本文嘅標題清單，並跳到其中一個。',
    'Only the scroll position changes. The list starts open on wide screens.', '只會改變捲動位置，闊螢幕上清單一開始係打開嘅。',
    {key: 'article-toc'}),
  r('[data-site-provenance]', 'navigation', 'Source and verification details', '來源同驗證資料',
    'Show where this article comes from and the checksum that proves the copy is complete.', '顯示本文嘅來源，同埋證明副本完整嘅校驗碼。',
    'Only extra text appears. The link opens the source article in the repository.', '只會顯示多啲文字，連結會喺儲存庫開啟來源文章。',
    {key: 'article-provenance'})
];

/**
 * The two article disclosures are <details> elements whose generated markup carries a class, not an attribute; the
 * website mount tags them (`data-site-toc`, `data-site-provenance`) before mounting. See tagArticleDisclosures.
 */
export const ARTICLE_DISCLOSURE_TAGS = Object.freeze([['details.toc > summary', 'data-site-toc'], ['details.provenance > summary', 'data-site-provenance']]);

export const SITE_PAGES_INFO_ICON_INVENTORY = buildSurfaceInventory('site-pages', [...settingsPage, ...featuresPage, ...examplesPage, ...articlePages], []);
