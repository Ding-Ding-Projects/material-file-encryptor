// Frequently asked questions: the one source for the in-app FAQ page, the website FAQ page and home section, and the
// README FAQ section. Every answer is short and states only what the documentation in docs/features says the product
// does. `page` names the app page the answer talks about (an id the desktop app mounts); `article` names the
// documentation article (a source path in docs/), opened in the app's Documentation page and on the website.
// `home: true` marks the questions the website home page shows in its short "Before you begin" list.
// After editing, run `node scripts/refresh-faq.mjs` so the README and the website home page match again.

/** Labels for the app pages an answer can open, in English and Cantonese (Hong Kong). */
export const FAQ_PAGE_LABELS = Object.freeze({
  drive: ['My drive', '我嘅磁碟'],
  offline: ['Available offline', '可離線使用'],
  history: ['History', '歷史記錄'],
  recycle: ['Recycle Bin', '資源回收筒'],
  settings: ['Settings', '設定'],
  updates: ['Updates', '更新'],
  storage: ['Docker Hub storage', 'Docker Hub 儲存'],
  onboarding: ['Setup guide', '設定指南'],
  help: ['How it works', '使用方法'],
});

/** Category chips, in display order. */
export const FAQ_TOPICS = Object.freeze({
  basics: ['Getting started', '入門'],
  unlock: ['Unlocking and keys', '解鎖同鎖匙'],
  storage: ['Folders, sync and offline', '資料夾、同步同離線'],
  recovery: ['History and recovery', '歷史同復原'],
  install: ['Installing and updates', '安裝同更新'],
});

const item = (id, topic, question, answer, {page = null, article = null, home = false} = {}) => Object.freeze({id, topic, question: Object.freeze({en: question[0], yue: question[1]}), answer: Object.freeze({en: answer[0], yue: answer[1]}), page, article, home});

const ITEMS = [
  item('cloud-account', 'basics',
    ['Do I need a cloud account?', '我需要雲端帳戶嗎？'],
    ['No. The storage folder can be local. OneDrive and Google Drive are examples of services that can synchronize the encrypted folder; the design does not depend on either provider.',
     '唔需要。儲存資料夾可以放喺本機。OneDrive 同 Google Drive 只係可以同步加密資料夾嘅服務例子，設計唔依賴任何一間供應商。'],
    {page: 'drive', article: 'docs/features/drive/README.md', home: true}),
  item('website-is-not-the-app', 'basics',
    ['Is the website the encryption app?', '個網站係咪就係加密程式？'],
    ['No. The website is the project’s public documentation. The application is a separate Windows desktop program. The website cannot open, unlock, or encrypt a drive.',
     '唔係。網站係項目嘅公開說明文件，應用程式係獨立嘅 Windows 桌面程式。網站開唔到、解鎖唔到、亦加密唔到磁碟。'],
    {page: 'help', article: 'docs/features/README.md', home: true}),
  item('encrypted-is-not-uploaded', 'storage',
    ['Does encrypted mean uploaded?', '加密咗係咪即係上載咗？'],
    ['No. Encryption describes the stored file contents. Your sync service manages cloud upload and reports its own progress, errors, and conflicts.',
     '唔係。加密講嘅係儲存落嚟嘅檔案內容。雲端上載由你嘅同步服務負責，進度、錯誤同衝突都由佢自己報告。'],
    {page: 'drive', article: 'docs/features/storage/transfer-lifecycle.md', home: true}),
  item('free', 'basics',
    ['Does it cost anything?', '要唔要錢？'],
    ['No. Material File Encryptor is free. There are no purchases, subscriptions or paid features, and nothing in it asks for payment details.',
     '唔使。Material File Encryptor 係免費嘅，冇購買、冇訂閱、冇收費功能，亦唔會問你要付款資料。'],
    {page: 'help'}),
  item('requirements', 'install',
    ['What do I need to install?', '我要裝啲乜？'],
    ['Windows 10 or 11 on x64, and the WinFsp driver, which mounts the drive in Explorer. If the driver is missing, the app says so and leaves the drive unmounted. The setup guide checks for it without changing anything.',
     'x64 嘅 Windows 10 或 11，加上 WinFsp 驅動程式，佢負責喺檔案總管掛載磁碟。冇驅動程式嘅話，程式會話你知，磁碟就唔會掛載。設定指南會檢查佢，但唔會改任何嘢。'],
    {page: 'onboarding', article: 'docs/features/drive/README.md'}),
  item('unlock', 'unlock',
    ['How do I unlock a drive?', '點樣解鎖磁碟？'],
    ['Choose the drive and enter its password or choose its key file. The drive is then mounted as an ordinary Explorer drive. Lock unmounts it and clears the key; if a program keeps a file open, Lock refuses and Force lock is the way out.',
     '揀個磁碟，輸入佢嘅密碼或者揀佢嘅鎖匙檔。之後磁碟會好似普通磁碟咁喺檔案總管掛載。鎖定會卸載磁碟同清走鎖匙；如果有程式仲開住檔案，鎖定會拒絕，咁就用強制鎖定。'],
    {page: 'drive', article: 'docs/features/drive/README.md'}),
  item('password-or-key-file', 'unlock',
    ['Password or key file: which should I use?', '用密碼定鎖匙檔好？'],
    ['Either one protects the drive’s random master key, through PBKDF2-HMAC-SHA-256 with 600,000 iterations and AES-256-GCM. A password is something you type; a key file is a file of 32 bytes to 1 MiB whose exact contents are the credential. A drive uses one of the two. Keep a safe copy of it outside the drive’s storage and cache folders.',
     '兩樣都會保護磁碟隨機產生嘅主鎖匙，用 PBKDF2-HMAC-SHA-256（600,000 次迭代）同 AES-256-GCM。密碼係你打出嚟嘅字；鎖匙檔係一個 32 bytes 至 1 MiB 嘅檔案，佢嘅內容本身就係憑證。每個磁碟用其中一樣。記住喺儲存同快取資料夾以外安全咁留一份。'],
    {page: 'drive', article: 'docs/features/storage/native-vault.md'}),
  item('lost-credential', 'unlock',
    ['What if I lose my password or key file?', '唔見咗密碼或者鎖匙檔點算？'],
    ['There is no recovery service and no back door: without the password or key file, the drive’s contents cannot be decrypted. Automatic unlock, if you turned it on, is tied to your Windows account on this computer and does not replace the password or key file. Keep a recovery copy somewhere safe, outside the storage and cache folders.',
     '冇復原服務，亦冇後門：冇咗密碼或者鎖匙檔，磁碟內容就解唔到密。如果你開咗自動解鎖，佢只係綁定呢部電腦上面你嘅 Windows 帳戶，唔可以代替密碼或者鎖匙檔。請喺儲存同快取資料夾以外，安全咁留一份復原用嘅副本。'],
    {page: 'settings', article: 'docs/features/storage/native-vault.md'}),
  item('automatic-unlock', 'unlock',
    ['What does automatic unlock do, and is it safe?', '自動解鎖做乜嘢？安唔安全？'],
    ['It is optional, under Settings, Startup and unlocking. It saves the drive key protected by Windows DPAPI for your Windows account, so that account can open the drive without the password; the password and key-file path are not saved. It protects the saved key at rest, not an already signed-in Windows session. Starting with Windows is a separate setting. Turning automatic unlock off deletes the saved key; do that before uninstalling, because uninstalling keeps it.',
     '自動解鎖係可選嘅，喺設定入面「啟動同解鎖」。佢會用 Windows DPAPI 為你嘅 Windows 帳戶保護住磁碟鎖匙，等呢個帳戶唔使密碼都開到磁碟；密碼同鎖匙檔路徑唔會儲存。佢保護嘅係存起咗嘅鎖匙，唔係已經登入咗嘅 Windows 工作階段。開機啟動係另一個設定。關閉自動解鎖會刪除存起咗嘅鎖匙；解除安裝前記得先咁做，因為解除安裝會保留佢。'],
    {page: 'settings', article: 'docs/features/drive/README.md'}),
  item('two-folders', 'storage',
    ['Why are there two folders, storage and cache?', '點解有儲存同快取兩個資料夾？'],
    ['The storage folder holds only encrypted objects and is the one a sync service may copy. The cache folder holds this computer’s encrypted copies and the encrypted journal. They must be separate and must not overlap, and symbolic links or junctions there are refused. Neither ever holds decrypted files.',
     '儲存資料夾只有加密物件，係可以俾同步服務複製嗰個。快取資料夾放呢部電腦嘅加密副本同加密日誌。兩個一定要分開、唔可以重疊，喺度用符號連結或者連接點都會被拒絕。兩個資料夾都永遠唔會有解密咗嘅檔案。'],
    {page: 'drive', article: 'docs/features/storage/native-vault.md'}),
  item('cloud-sync-folder', 'storage',
    ['Can I keep the storage folder in a cloud sync folder?', '可唔可以將儲存資料夾放喺雲端同步資料夾？'],
    ['Yes. Choose a folder your sync service watches, for example OneDrive or Google Drive, as the storage folder, and keep the cache folder outside it. Each computer publishes its own encrypted changes instead of overwriting one file, and edits made on two computers at once keep both versions, with one marked as a conflict copy.',
     '可以。揀一個你嘅同步服務會同步嘅資料夾做儲存資料夾，例如 OneDrive 或者 Google Drive，快取資料夾就放喺佢外面。每部電腦會發佈自己嘅加密變更，唔會覆蓋同一個檔案；兩部電腦同時改嘅話，兩個版本都會保留，其中一個會標示做衝突副本。'],
    {page: 'drive', article: 'docs/features/storage/native-vault.md'}),
  item('what-is-readable', 'storage',
    ['What can someone see in the storage folder while the drive is locked?', '磁碟鎖住嗰陣，人哋喺儲存資料夾睇到啲乜？'],
    ['File and folder names, contents, file lengths, timestamps and history are encrypted. The drive’s configuration file stays readable: its identifier, credential type, key-derivation settings and wrapped key. The sizes of the encrypted objects, how many there are and when they change are not hidden.',
     '檔案同資料夾名、內容、檔案長度、時間同歷史都係加密嘅。磁碟嘅設定檔係睇得到嘅：包括佢嘅識別碼、憑證類型、鎖匙衍生設定同包住咗嘅鎖匙。加密物件嘅大小、數量同幾時改變就冇隱藏。'],
    {page: 'help', article: 'docs/features/storage/native-vault.md'}),
  item('offline', 'storage',
    ['Can I use my files offline?', '可唔可以離線用我啲檔案？'],
    ['Yes, for content that is on this computer. Content downloads on demand; Keep offline pins chosen files so their encrypted bytes stay in the local cache, and you read them through the unlocked drive. Changes made while the storage folder is unreachable stay queued until it is back. Pinning cannot bring back bytes that were never downloaded.',
     '可以，只要內容喺呢部電腦度。內容係有需要先下載；「保留離線」會釘住揀咗嘅檔案，等佢哋嘅加密內容留喺本機快取，你就經解鎖咗嘅磁碟讀。儲存資料夾連唔到嗰陣做嘅變更會排住隊，等返連得到先發佈。釘住都變唔出從來冇下載過嘅內容。'],
    {page: 'offline', article: 'docs/features/storage/transfer-lifecycle.md'}),
  item('part-size', 'storage',
    ['What is the part size, and should I change it?', '分塊大小係乜？使唔使改？'],
    ['Files are stored as encrypted parts. New drives use an 80 MiB cap per part (83,886,080 bytes); the largest allowed is 90,000,000 bytes, including encryption framing. A changed cap applies to new and edited files. Existing files keep theirs until you pack or resplit them, and their history stays protected.',
     '檔案會分成加密分塊儲存。新磁碟每塊上限係 80 MiB（83,886,080 bytes）；最大可以去到 90,000,000 bytes，已計埋加密框架。改咗上限之後，只會用喺新檔案同改過嘅檔案。現有檔案會保留原本嘅上限，直至你重新打包或者重新分塊，佢哋嘅歷史都會保住。'],
    {page: 'storage', article: 'docs/features/storage/physical-packing.md'}),
  item('copy-out-is-plain', 'storage',
    ['Is a file I copy out of the drive still encrypted?', '由磁碟複製出去嘅檔案仲係咪加密？'],
    ['No. Programs read plaintext through the unlocked drive, so copying a file somewhere outside it creates an ordinary unencrypted copy. Windows and other programs may also keep temporary data of their own.',
     '唔係。程式經解鎖咗嘅磁碟讀到嘅係明文，所以將檔案複製去磁碟以外，就會整出一份普通、冇加密嘅副本。Windows 同其他程式亦可能會自己留低暫存資料。'],
    {page: 'drive', article: 'docs/features/drive/README.md'}),
  item('older-version', 'recovery',
    ['How do I get back an older version of a file?', '點樣攞返檔案嘅舊版本？'],
    ['A version is kept after a file has been unchanged for 30 seconds, or when you choose Save version now, and versions are kept forever by default. Open History, pick a version and restore it: it becomes the current content as a new version, and the replaced content is kept too.',
     '檔案停咗修改 30 秒，或者你揀「立即儲存版本」，就會保留一個版本，預設會永遠保留。打開歷史，揀個版本還原：佢會變成新嘅目前版本，被取代嗰個都會保留。'],
    {page: 'history', article: 'docs/features/storage/history-and-recycle-bin.md'}),
  item('recycle-bin', 'recovery',
    ['Does emptying the Recycle Bin delete files for good?', '清空資源回收筒係咪永久刪除？'],
    ['No. Deleted files and folders go to the app’s Recycle Bin, where you can search and restore them; restoring into an occupied place keeps both copies. Emptying the bin removes its entries, but their versions stay recoverable through History. It does not promise permanent erasure or reclaimed space.',
     '唔係。刪除咗嘅檔案同資料夾會入程式嘅資源回收筒，可以搜尋同還原；還原去有嘢佔住嘅位置會保留兩份。清空回收筒只係移走筒入面嘅項目，佢哋嘅版本仍然可以喺歷史救返。佢唔保證永久清除，亦唔保證騰返空間。'],
    {page: 'recycle', article: 'docs/features/storage/history-and-recycle-bin.md'}),
  item('power-loss', 'recovery',
    ['What happens if my computer restarts or loses power while a drive is unlocked?', '磁碟解鎖緊嗰陣電腦重啟或者斷電會點？'],
    ['A write is acknowledged only after its encrypted data and journal entry are on disk. On a clean Windows shutdown the app locks the drive first. After a crash or power loss, the next unlock replays the journal, so acknowledged writes are kept; a write that was not yet acknowledged may be missing, but a half-written one is never shown.',
     '每次寫入都要等加密資料同日誌記錄寫落磁碟先會確認。Windows 正常關機嗰陣，程式會先鎖定磁碟。如果當機或者斷電，下次解鎖會重播日誌，已確認嘅寫入都會保留；未確認嘅寫入可能冇咗，但寫咗一半嘅內容永遠唔會出現。'],
    {page: 'drive', article: 'docs/features/drive/README.md'}),
  item('docker-hub-visibility', 'recovery',
    ['What can other people see in a Docker Hub backup?', '人哋喺 Docker Hub 備份睇到啲乜？'],
    ['Backups go to a public repository. Only encrypted data is uploaded, but anyone can see that the repository exists, how many drives and snapshots it holds, their sizes, backup times and drive labels. File names and contents are never visible. Nothing is uploaded automatically until you turn on automatic backup.',
     '備份會放去公開嘅儲存庫。上載嘅只有加密資料，但任何人都睇到個儲存庫存在、入面有幾多個磁碟同快照、佢哋嘅大小、備份時間同磁碟標籤。檔案名同內容永遠睇唔到。你未開啟自動備份之前，乜都唔會自動上載。'],
    {page: 'storage', article: 'docs/features/storage/automatic-backup.md'}),
  item('download-release', 'install',
    ['Where do I download a release?', '喺邊度下載發佈版本？'],
    ['From the project’s GitHub releases page, where each release names its exact source revision. The installer is an unsigned Squirrel.Windows preview. Keep independent backups of files you use for evaluation.',
     '喺項目嘅 GitHub 發佈頁面，每個發佈版本都寫明佢嘅確實原始碼版本。安裝程式係未簽署嘅 Squirrel.Windows 預覽版。用嚟試用嘅檔案記得另外備份。'],
    {page: 'updates', article: 'docs/features/release/preview-delivery.md', home: true}),
  item('updates', 'install',
    ['How do updates work?', '更新點運作？'],
    ['In the installed app, check from Settings, Updates or the command palette. An update is downloaded and checked against the published hashes, then a banner offers Restart to install update or Later. Nothing restarts unless you choose it, and the update waits while work is running. A copy that was not installed with Setup cannot update itself.',
     '喺已安裝嘅程式，可以喺設定嘅「更新」或者指令選擇區檢查。更新會下載落嚟，同發佈嘅雜湊值核對，之後橫額會俾你揀「重新啟動以安裝更新」或者「稍後」。你唔揀就唔會重新啟動，有工作進行緊嘅話更新會等。唔係用安裝程式裝嘅副本冇辦法自己更新。'],
    {page: 'updates', article: 'docs/features/release/native-update-controller.md'}),
  item('unsigned-warning', 'install',
    ['Why does Windows warn about an unknown publisher?', '點解 Windows 會警告發行者不明？'],
    ['The installer and its updates are not code-signed, so Windows may show an unknown-publisher warning. The update check proves a package matches the published release hashes, not who made it. Download only from the project’s releases page.',
     '安裝程式同佢嘅更新都冇程式碼簽署，所以 Windows 可能會警告發行者不明。更新檢查只證明套件同發佈嘅雜湊值一樣，唔證明係邊個整。請只喺項目嘅發佈頁面下載。'],
    {page: 'updates', article: 'docs/features/release/preview-delivery.md'}),
];

/** Every question, grouped by topic in FAQ_TOPICS order (the order is stable within a topic). */
const TOPIC_ORDER = Object.keys(FAQ_TOPICS);
export const FAQ_ITEMS = Object.freeze(ITEMS.map((entry, index) => [entry, index]).sort((a, b) => TOPIC_ORDER.indexOf(a[0].topic) - TOPIC_ORDER.indexOf(b[0].topic) || a[1] - b[1]).map(([entry]) => entry));

/** Pick the English or Cantonese side of a pair; bilingual shows both. */
export function faqText(pair, language = 'en') {
  const en = Array.isArray(pair) ? pair[0] : pair.en, yue = Array.isArray(pair) ? pair[1] : pair.yue;
  if (language === 'yue') return yue;
  if (language === 'bilingual') return `${en} · ${yue}`;
  return en;
}

/** The documentation catalogue id of an article (its source path without .md), as the app's Documentation page opens it. */
export const faqArticleId = article => (article ? article.replace(/\.md$/i, '') : null);

/** The website route of an article, matching docs/site/publication.mjs. */
export const faqArticleRoute = article => (article ? `articles/${article.replace(/\.md$/i, '').replaceAll('/', '--')}.html` : null);

/** The text one question is searched by: both languages of the question and answer, and the page it opens. */
export function faqSearchText(entry) {
  return [entry.question.en, entry.question.yue, entry.answer.en, entry.answer.yue, ...(FAQ_PAGE_LABELS[entry.page] || [])].join(' ');
}

/** The README heading the generated section sits under; it runs to the next level-two heading. */
export const FAQ_README_HEADING = '## Frequently asked questions';

/** The README FAQ section body: every question, its answer, the app page and the guide. */
export function faqMarkdown(items = FAQ_ITEMS) {
  const lines = ['The same questions appear in the app (Help, FAQ) and on the [website FAQ page](https://ding-ding-projects.github.io/material-file-encryptor/faq.html).', ''];
  for (const [topic, [label]] of Object.entries(FAQ_TOPICS)) {
    const list = items.filter(entry => entry.topic === topic);
    if (!list.length) continue;
    lines.push(`### ${label}`, '');
    for (const entry of list) {
      const where = [entry.page ? `In the app: **${FAQ_PAGE_LABELS[entry.page][0]}**` : '', entry.article ? `[Read the guide](${entry.article})` : ''].filter(Boolean).join(' · ');
      lines.push('<details>', `<summary>${entry.question.en}</summary>`, '', entry.answer.en + (where ? ` ${where}` : ''), '', '</details>', '');
    }
  }
  return lines.join('\n').trimEnd();
}
