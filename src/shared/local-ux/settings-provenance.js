/**
 * Settings that explain themselves, for surfaces that keep their settings as one stored record (the browser
 * extension and the website): a truthful per-setting provenance line, and a hand-written list of every settings
 * element with its full explanation.
 *
 * The provenance line says whether the value shown came from a record this browser actually saved, or whether the
 * compiled-in default is in use, and always names the real default value, never the bare word "default".
 */
export const PROVENANCE_COPY = Object.freeze({
  'Saved in this browser: {value}. Default: {default}.': '已儲存喺呢個瀏覽器：{value}。預設值：{default}。',
  'Saved in this browser, same as the default: {value}.': '已儲存喺呢個瀏覽器，同預設值一樣：{value}。',
  'Nothing saved yet, so the built-in default is used: {default}.': '仲未儲存任何嘢，所以用緊內置預設值：{default}。',
  'The saved record could not be read, so the built-in default is used: {default}.': '讀唔到已儲存記錄，所以用緊內置預設值：{default}。',
  'Applied on this page but not saved; the next visit uses {default} unless it saves. Shown now: {value}.': '已喺呢頁套用但未能儲存；除非儲存成功，下次會用 {default}。而家顯示：{value}。',
  'Empty': '空白', 'On': '開', 'Off': '關'
});

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
const show = (value, t) => value === '' || value === null || value === undefined ? t('Empty') : typeof value === 'boolean' ? t(value ? 'On' : 'Off') : String(value);

/**
 * @param state one of 'saved', 'default', 'unavailable', 'write-failed' (the states the extension store reports)
 * @param value the value in effect now
 * @param defaultValue the compiled-in default
 * @param format optional formatter for a value (for example a choice label)
 */
export function settingProvenance({state, value, defaultValue, t = text => text, format} = {}) {
  const shown = v => format ? format(v) : show(v, t);
  const values = {value: shown(value), default: shown(defaultValue)};
  if (state === 'saved') return fill(t(Object.is(value, defaultValue) ? 'Saved in this browser, same as the default: {value}.' : 'Saved in this browser: {value}. Default: {default}.'), values);
  if (state === 'unavailable') return fill(t('The saved record could not be read, so the built-in default is used: {default}.'), values);
  if (state === 'write-failed') return fill(t('Applied on this page but not saved; the next visit uses {default} unless it saves. Shown now: {value}.'), values);
  return fill(t('Nothing saved yet, so the built-in default is used: {default}.'), values);
}

/**
 * Every settings element of the browser extension that must carry an explanation and a provenance line, written
 * out by hand. `key` is the stored preference it controls; `selector` is the element in options.html. Adding a
 * settings element without a row here, or a row without an explanation, fails the guard test.
 */
export const EXTENSION_SETTINGS = Object.freeze([
  {selector: '#language-group', key: 'language', store: 'preferences',
    explain: ['Sets the language of every label and message in the extension: English, Cantonese, or both side by side.', '設定擴充功能所有標籤同訊息嘅語言：英文、廣東話，或者兩種並排。']},
  {selector: '#theme-group', key: 'theme', store: 'preferences',
    explain: ['Chooses light or dark colours, or follows the browser’s own setting when set to System.', '揀淺色或深色，揀「系統」就跟瀏覽器自己嘅設定。']},
  {selector: '#funnyEnglish', key: 'funnyEnglish', store: 'preferences',
    explain: ['How playful English messages are, from 1 (plain) to 5 (most playful). Facts in a message never change.', '英文訊息有幾活潑，由 1（平實）到 5（最活潑），訊息入面嘅事實唔會改變。']},
  {selector: '#funnyCantonese', key: 'funnyCantonese', store: 'preferences',
    explain: ['How playful Cantonese messages are, from 1 (plain) to 5 (most playful), set apart from English.', '廣東話訊息有幾活潑，由 1（平實）到 5（最活潑），同英文分開設定。']},
  {selector: '#emoji', key: 'emoji', store: 'preferences',
    explain: ['Adds emoji decoration to dialogs and messages. Turning it off never removes information.', '喺對話框同訊息加上表情符號裝飾，關閉唔會刪走任何資料。']},
  {selector: '#display-name', key: 'displayName', store: 'preferences',
    explain: ['Renames the extension in its own pages, up to 60 characters. The installed extension name in the browser stays the same.', '喺擴充功能自己嘅頁面改名，最多 60 個字元；瀏覽器入面嘅安裝名稱不變。']},
  {selector: '#accent-hex', key: 'accent', store: 'preferences',
    explain: ['Sets the accent colour that buttons and highlights are built from. Empty uses the built-in palette.', '設定按鈕同突顯顏色所用嘅強調色，留空就用內置配色。']},
  {selector: '#sound-enabled', key: 'enabled', store: 'sound',
    explain: ['Plays short sounds for actions in addition to what is shown on screen.', '喺畫面顯示之外，為操作播放短音效。']},
  {selector: '#sound-volume', key: 'volume', store: 'sound',
    explain: ['Sets how loud the action sounds are; 0 mutes them without turning them off.', '設定操作音效嘅音量，0 會靜音但唔會關閉。']},
  {selector: '#sound-quiet', key: 'quietEnabled', store: 'sound',
    explain: ['Keeps action sounds silent during the hours you choose.', '喺你揀嘅時段內保持操作音效靜音。']},
  {selector: '#sound-quiet-start', key: 'quietStart', store: 'sound',
    explain: ['The hour, on a 24-hour clock, when quiet hours begin.', '靜音時段開始嘅鐘數（24 小時制）。']},
  {selector: '#sound-quiet-end', key: 'quietEnd', store: 'sound',
    explain: ['The hour, on a 24-hour clock, when quiet hours end; it may be earlier than the start to cross midnight.', '靜音時段結束嘅鐘數（24 小時制），可以早過開始時間以跨越午夜。']},
  {selector: '#narration-voice', key: 'voice', store: 'narration',
    explain: ['Chooses which installed speech voice reads messages aloud, or lets the browser choose automatically.', '揀邊把已安裝聲音讀出訊息，或者由瀏覽器自動揀。']},
  {selector: '#narration-rate', key: 'rate', store: 'narration',
    explain: ['Sets how fast messages are read aloud.', '設定讀出訊息嘅速度。']},
  {selector: '#attention-focus', key: 'focus', store: 'attention',
    explain: ['Hides explanatory paragraphs so only the controls remain.', '隱藏說明段落，只保留控制項。']},
  {selector: '#attention-reduced', key: 'lowStimulation', store: 'attention',
    explain: ['Stops motion and emoji decoration for a calmer page.', '停止動畫同表情符號裝飾，令頁面更平靜。']},
  {selector: '#attention-time', key: 'timeAwareness', store: 'attention',
    explain: ['Shows how long the workspace has been open and idle.', '顯示工作區開咗同閒置咗幾耐。']},
  {selector: '#attention-one', key: 'oneThing', store: 'attention',
    explain: ['Keeps only the section you are working in on screen.', '只喺畫面保留你正在使用嘅區段。']},
  {selector: '#attention-momentum', key: 'momentum', store: 'attention',
    explain: ['Offers one gentle reminder of your next step after a long pause.', '停咗一段長時間之後，溫和咁提醒一次下一步。']}
]);

/**
 * Guard used by tests and by the extension at start-up in development builds: every listed element has an
 * explanation in both languages that does more than restate a label, every explanation is unique, and every
 * explanation names a key with a known default.
 */
export function assertSettingsExplained(rows, defaultsByStore) {
  const seen = new Set();
  for (const row of rows) {
    const [en, yue] = row.explain || [];
    if (!en || !yue || en.split(' ').length < 6) throw Error(`Missing explanation: ${row.selector}`);
    if (seen.has(en)) throw Error(`Repeated explanation: ${row.selector}`); seen.add(en);
    const defaults = defaultsByStore?.[row.store];
    if (defaults && !Object.hasOwn(defaults, row.key)) throw Error(`No default for ${row.store}.${row.key}`);
  }
  return true;
}
