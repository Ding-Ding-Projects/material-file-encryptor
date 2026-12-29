// Registry of every destructive action in the desktop application, the browser extension and the documentation site.
//
// A destructive action deletes, empties, overwrites, resets, revokes, disconnects, stops, restarts, uninstalls,
// installs over existing files, or otherwise changes stored data or a running service in a way the user cannot
// simply undo. Every such action must pass the two-key super confirmation before it acts.
//
// Rules the audit (scripts/audit-destructive-actions.mjs) enforces against this file:
//   - every entry whose route is 'super-confirmation' must be referenced in its source file by a literal
//     `destructiveId: '<id>'` option or by `confirmDestructiveAction(<host>, '<id>', ...)`, and its `invokes`
//     token must still exist in that file;
//   - every destructive-looking handler or request name found in the source must appear in an entry's `invokes`
//     list, or in EXEMPT_ACTIONS with a written reason.
//
// Copy is bilingual and fixed. Playfulness settings never rewrite a safety fact.

export const CONFIRMATION_ROUTES = Object.freeze({
  superConfirmation: 'super-confirmation',
  nativeBoundary: 'native-consent-boundary'
});

// sites is how many places in the file start this action (a button, a palette command, a menu item). The guard requires
// at least that many confirmation references, so a bypass added to one of several entry points is still caught.
const entry = (id, surfaces, file, invokes, title, affected, route = CONFIRMATION_ROUTES.superConfirmation, sites = 1) => Object.freeze({
  id, surfaces: Object.freeze([...surfaces]), file, invokes: Object.freeze([...invokes]), title: Object.freeze([...title]), affected: Object.freeze([...affected]), route, sites
});

const D = ['desktop'];
const DS = ['desktop', 'site'];
const E = ['extension'];
const S = ['site'];

export const DESTRUCTIVE_ACTIONS = Object.freeze([
  // ---- Desktop: drive and files -------------------------------------------------------------------------------
  entry('desktop.force-lock', D, 'src/renderer/app.js', ['forceLock'], ['Force lock the drive', '強制鎖定磁碟'], ['The drive unmounts at once. Open files may lose unsaved changes.', '磁碟會即時卸載，未儲存嘅更改可能會遺失。'], undefined, 3),
  entry('desktop.empty-recycle-bin', D, 'src/renderer/app.js', ['emptyRecycleBin'], ['Empty the Recycle Bin', '清空資源回收筒'], ['All entries are removed from the Recycle Bin. Saved versions remain in History.', '所有項目會喺資源回收筒移除。已儲存嘅版本會留喺歷史記錄。']),
  entry('desktop.restore-version', DS, 'src/renderer/app.js', ['restoreVersion'], ['Restore an older version', '還原舊版本'], ['The chosen version becomes the current content of the file.', '揀咗嘅版本會變成檔案嘅目前內容。'], undefined, 2),
  entry('desktop.release-offline-copy', D, 'src/renderer/app.js', ['releaseOffline'], ['Remove the offline copy', '移除離線副本'], ['The unneeded encrypted cache for this file is deleted from this device.', '呢個檔案用唔著嘅加密快取會由本機刪除。']),
  entry('desktop.delete-files', D, 'src/renderer/app.js', ['deleteFile','deleteFiles'], ['Delete the selected files', '刪除所選檔案'], ['The selected files move to the drive Recycle Bin. They are removed for good when the Recycle Bin is emptied.', '所選檔案會移去磁碟資源回收筒，清空資源回收筒之後就會永久刪除。']),
  entry('desktop.delete-files-without-recycle-bin', D, 'src/renderer/app.js', ['deleteFiles'], ['Delete the selected files without the Recycle Bin', '略過資源回收筒刪除所選檔案'], ['The selected files are removed from the drive without creating Recycle Bin entries. Earlier saved versions remain in History under the existing retention settings. This does not securely erase encrypted parts.', '所選檔案會直接從磁碟移除，不會新增資源回收筒項目。較早儲存嘅版本仍會按現有保留設定留喺歷史記錄。加密分段唔會因此安全抹除。']),
  entry('desktop.resplit-files', D, 'src/renderer/app.js', ['resplit'], ['Re-split every file', '重新分割所有檔案'], ['Replacement encrypted parts are written for every file using the current part size.', '會用目前嘅分段大小為所有檔案寫入新嘅加密分段。']),
  entry('desktop.forget-saved-credential', D, 'src/renderer/app.js', ['forgetSavedCredential', 'setAutoUnlock'], ['Turn off automatic unlock', '關閉自動解鎖'], ['The protected drive key saved on this device is forgotten.', '儲存喺本機嘅受保護磁碟金鑰會被忘記。'], undefined, 2),
  entry('desktop.pack-storage', D, 'src/renderer/app.js', ['startPacking'], ['Pack encrypted storage', '整合加密儲存'], ['Encrypted storage parts are rewritten with the chosen part size.', '加密儲存分段會按揀選嘅大小重寫。']),
  entry('desktop.remove-drive', D, 'src/renderer/app.js', ['removeSession'], ['Remove the drive from the list', '由清單移除磁碟'], ['The application forgets this drive and any saved unlock. Its encrypted folders stay on this computer.', '程式會忘記呢個磁碟同已儲存嘅解鎖；加密資料夾會留喺本機。']),
  entry('desktop.clear-duplicate-cache', D, 'src/renderer/app.js', ['clearDuplicateCache'], ['Clear duplicate cache', '清除重複快取'], ['Only verified duplicate encrypted parts are permanently removed from this device. Originals, cache-only parts and protected copies are kept.', '只會永久移除呢部裝置上已核實嘅重複加密分段。原件、只喺快取入面嘅分段同受保護副本都會保留。']),
  entry('desktop.clear-unfinished-copies', D, 'src/renderer/app.js', ['clearUnfinishedCopies'], ['Clear unfinished copies', '清除未完成副本'], ['Cache files that no file or saved version uses are permanently deleted from this device.', '冇任何檔案或者已儲存版本用緊嘅快取檔案，會由本機永久刪除。']),
  entry('desktop.replace-converter-output', DS, 'src/renderer/app.js', ['confirmOverwrite'], ['Replace the output file', '取代輸出檔案'], ['The selected output file is overwritten. Source files stay unchanged.', '揀選嘅輸出檔案會被覆寫，來源檔案保持不變。']),
  entry('desktop.install-update', D, 'src/renderer/app.js', ['updates'], ['Install the update and restart', '安裝更新並重新啟動'], ['Installed application files are replaced and the application restarts.', '已安裝嘅程式檔案會被取代，程式會重新啟動。']),
  entry('desktop.reset-vocabulary', D, 'src/renderer/app.js', ['parseVocabulary'], ['Reset personal wording', '重設個人用詞'], ['The imported wording file is removed from this device and the original wording returns.', '匯入嘅用詞檔會由本機移除，原本用詞會恢復。']),
  entry('desktop.import-vocabulary', D, 'src/renderer/app.js', ['vocabulary-file'], ['Import wording over the current wording', '匯入用詞覆蓋目前用詞'], ['The current personal wording is replaced by the imported file.', '目前嘅個人用詞會被匯入檔案取代。']),
  entry('desktop.sign-out-account', DS, 'src/shared/surface/publication-panel.js', ['signOutAccount'], ['Sign out the selected account', '登出揀選嘅帳戶'], ['The saved sign-in for this account is removed from this device.', '呢個帳戶儲存咗嘅登入會由本機移除。']),
  entry('desktop.discard-unsaved-text', DS, 'src/shared/surface/workflow-tools.js', ['discard'], ['Discard unsaved text', '捨棄未儲存嘅文字'], ['Unsaved text in the editor is lost.', '編輯器入面未儲存嘅文字會遺失。']),
  // ---- Desktop: local models ---------------------------------------------------------------------------------
  entry('desktop.ollama-delete-model', DS, 'src/renderer/features/ollama/index.js', ['deleteModel'], ['Delete the installed model', '刪除已安裝嘅模型'], ['The installed model files are removed from this device.', '已安裝嘅模型檔案會由本機移除。']),
  entry('desktop.ollama-delete-session', DS, 'src/renderer/features/ollama/index.js', ['deleteSession'], ['Delete the saved chat session', '刪除已儲存嘅對話'], ['Every message in the session is permanently removed.', '呢個對話入面所有訊息會永久移除。']),
  entry('desktop.ollama-stop-runtime', D, 'src/renderer/features/ollama/index.js', ['runtimeStop'], ['Stop the local model runtime', '停止本機模型執行環境'], ['The managed runtime stops and running chats end.', '受管理嘅執行環境會停止，進行中嘅對話會結束。']),
  // ---- Desktop: virtual disks ----------------------------------------------------------------------------------
  entry('desktop.virtual-disk-detach', D, 'src/renderer/features/virtual-disks/index.js', ['detach'], ['Detach the virtual disk', '中斷虛擬磁碟連接'], ['The disk is disconnected from Windows. Files open on it may lose unsaved changes.', '磁碟會同 Windows 中斷連接，喺度開住嘅檔案可能會失去未儲存嘅更改。']),
  entry('desktop.virtual-disk-resize-shrink', D, 'src/renderer/features/virtual-disks/index.js', ['resize'], ['Shrink the virtual disk', '縮小虛擬磁碟'], ['Data past the new end of the disk is lost unless its partition was shrunk first.', '如果冇先縮小分割區，磁碟新結尾之後嘅資料會遺失。']),
  entry('desktop.virtual-disk-compact', D, 'src/renderer/features/virtual-disks/index.js', ['compact'], ['Compact the virtual disk file', '壓縮虛擬磁碟檔案'], ['The disk file is rewritten in place. An interruption can leave it needing repair.', '磁碟檔案會就地重寫，中途中斷可能令檔案需要修復。']),
  entry('desktop.virtual-disk-merge', D, 'src/renderer/features/virtual-disks/index.js', ['merge'], ['Merge a differencing disk', '合併差異磁碟'], ['The child is merged into its parent or an ancestor. Other children of the changed disks stop working.', '子磁碟會合併入父磁碟或者祖先磁碟，被改動磁碟嘅其他子磁碟會失效。']),
  entry('desktop.virtual-disk-set-apply', D, 'src/renderer/features/virtual-disks/index.js', ['setApply'], ['Apply a VHD Set checkpoint', '套用 VHD 集檢查點'], ['The set goes back to the checkpoint. Changes made since then are lost.', '集會返去檢查點，之後嘅改動會冇咗。']),
  entry('desktop.virtual-disk-set-delete', D, 'src/renderer/features/virtual-disks/index.js', ['setDelete'], ['Delete a VHD Set checkpoint', '刪除 VHD 集檢查點'], ['The checkpoint is deleted and can no longer be applied or attached.', '檢查點會被刪除，之後唔可以再套用或者連接。']),
  entry('desktop.remote-quick-pack', D, 'src/renderer/features/virtual-disks/index.js', ['remoteStart'], ['Pack on a GitHub-hosted runner', '喺 GitHub 託管執行器打包'], ['A temporary public repository is created under your GitHub account. The encrypted parts and the run logs are public until the app deletes it. Logs show only counts, sizes and steps.', '會喺你嘅 GitHub 帳戶建立一個臨時公開儲存庫。加密分段同執行紀錄喺程式刪除之前係公開嘅，紀錄只顯示數量、大小同步驟。']),
  entry('desktop.vm-restore', D, 'src/renderer/features/vm-manager/index.js', ['restore'], ['Restore the machine to a snapshot', '將機器還原到快照'], ['The machine returns to the chosen snapshot. Its current state is kept as a new snapshot first.', '機器會返去所揀嘅快照，目前狀態會先保存做新快照。']),
  entry('desktop.vm-remove', D, 'src/renderer/features/vm-manager/index.js', ['remove'], ['Remove the virtual machine', '移除虛擬機器'], ['The machine and its disks are deleted. Machines this app did not create are never touched.', '機器同佢嘅磁碟會被刪除，唔係呢個程式建立嘅機器唔會被郁。']),
  entry('desktop.installer-trust-tool', D, 'src/renderer/features/installer-builder/index.js', ['trustTool'], ['Trust a changed build tool', '信任有改動嘅建置工具'], ['The tool no longer matches the SHA-256 it was pinned with. Later builds use the new copy.', '工具已經唔再符合釘選嘅 SHA-256，之後嘅建置會用新版本。']),
  entry('desktop.api-collection-delete', D, 'src/renderer/features/api-machine/index.js', ['deleteCollection'], ['Delete an API collection', '刪除 API 集合'], ['The collection and all its requests, scripts and saved examples are deleted from this computer.', '集合同入面所有請求、腳本同範例會由呢部電腦刪除。']),
  entry('desktop.api-environment-delete', D, 'src/renderer/features/api-machine/index.js', ['deleteEnvironment'], ['Delete an API environment', '刪除 API 環境'], ['The environment and its saved values, secrets included, are deleted.', '環境同佢儲存嘅值（包括秘密）會被刪除。']),
  entry('desktop.site-delete', D, 'src/renderer/features/site-builder/index.js', ['remove'], ['Delete a website project', '刪除網站項目'], ['The project, all its versions and its local deployments are deleted from this computer.', '項目、所有版本同本機部署會由呢部電腦刪除。']),
  entry('desktop.site-restore', D, 'src/renderer/features/site-builder/index.js', ['restore'], ['Restore an earlier website version', '還原較早嘅網站版本'], ['Unsaved changes are replaced; every saved version stays in the history.', '未儲存嘅改動會被取代；所有已儲存版本會保留。']),
  // ---- Desktop: game servers ---------------------------------------------------------------------------------
  entry('desktop.server-stop', D, 'src/renderer/features/server-manager/targets-panel.js', ['stopServer'], ['Stop the server', '停止伺服器'], ['Players are disconnected and the server process ends.', '玩家會斷線，伺服器程序會結束。']),
  entry('desktop.server-restart', D, 'src/renderer/features/server-manager/targets-panel.js', ['restartServer'], ['Restart the server', '重新啟動伺服器'], ['Players are disconnected while the server stops and starts again.', '伺服器停止同再啟動期間，玩家會斷線。']),
  entry('desktop.server-change-setting', D, 'src/renderer/features/server-manager/targets-panel.js', ['changeServerSetting'], ['Change a server setting', '更改伺服器設定'], ['The server configuration file is overwritten with the new value.', '伺服器設定檔會被新數值覆寫。']),
  entry('desktop.server-whitelist-revoke', D, 'src/renderer/features/server-manager/targets-panel.js', ['revokePlayer'], ['Remove a player from the whitelist', '將玩家移出白名單'], ['The player can no longer join this server until they are approved again.', '玩家要再獲批准先可以加入呢個伺服器。']),
  entry('desktop.server-install-plugin', D, 'src/renderer/features/server-manager/targets-panel.js', ['installExtension'], ['Install a server plugin', '安裝伺服器外掛'], ['Plugin files are written into the server folder and can replace existing files.', '外掛檔案會寫入伺服器資料夾，可能取代現有檔案。'], undefined, 2),
  // ---- Desktop and site: local access ------------------------------------------------------------------------
  entry('desktop.access-remove-lock', DS, 'src/renderer/features/access/index.js', ['controller.remove'], ['Remove the lock', '移除鎖定'], ['The lock on this element is removed.', '呢個元素嘅鎖定會被移除。']),
  entry('desktop.access-remove-authenticators', DS, 'src/renderer/features/access/index.js', ['removeAuthenticators'], ['Remove authenticators', '移除驗證器'], ['The selected authenticators are deleted from the local profile.', '揀選嘅驗證器會由本機設定檔刪除。']),
  entry('desktop.access-remove-ticket', DS, 'src/renderer/features/access/index.js', ['tickets.splice'], ['Remove a local ticket', '移除本機個案'], ['The ticket is deleted from this device.', '呢個個案會由本機刪除。']),
  entry('desktop.access-remove-selected-tickets', DS, 'src/renderer/features/access/index.js', ['selectedTickets'], ['Remove selected local tickets', '移除揀選嘅本機個案'], ['Every selected ticket is deleted from this device.', '所有揀選嘅個案會由本機刪除。']),
  entry('desktop.access-history-retention', DS, 'src/renderer/features/access/history-view.js', ['historyRetention'], ['Change history retention', '更改記錄保留期'], ['Entries older than the new period can be removed.', '比新保留期舊嘅項目可能會被移除。']),
  entry('desktop.access-history-prune', DS, 'src/renderer/features/access/history-view.js', ['historyPrune'], ['Prune expired history', '清理過期記錄'], ['Expired history entries are permanently removed.', '過期嘅記錄項目會永久移除。']),
  entry('desktop.access-history-restore', DS, 'src/renderer/features/access/history-view.js', ['historyRestore'], ['Restore a history record', '還原記錄項目'], ['Live local records are replaced by the chosen history record.', '現有本機記錄會被揀選嘅記錄項目取代。']),
  // ---- Desktop and site: personalization ---------------------------------------------------------------------
  // ---- Desktop: file hosting ---------------------------------------------------------------------------------------
  entry('desktop.file-hosting-remove', D, 'src/renderer/features/file-hosting/dialog.js', ['hostingAction'], ['Remove the file hosting instance', '移除檔案寄存執行個體'], ['Its containers, encrypted cache and saved links are deleted. Every link on it stops working. Docker Hub shares are not touched.', '佢嘅容器、加密緩存同已存連結會被刪除，上面所有連結都會失效。Docker Hub 嘅分享唔受影響。']),
  entry('desktop.file-hosting-stop', D, 'src/renderer/features/file-hosting/dialog.js', ['hostingAction'], ['Stop the file hosting server', '停止檔案寄存伺服器'], ['Every link on it stops working until the server is started again.', '伺服器重新啟動之前，上面所有連結都用唔到。']),
  entry('desktop.file-hosting-restart', D, 'src/renderer/features/file-hosting/dialog.js', ['hostingAction'], ['Restart or update the file hosting server', '重新啟動或者更新檔案寄存伺服器'], ['Downloads in progress are cut off. A quick tunnel gets a new public address, so links made on the old one stop working.', '進行中嘅下載會斷。快速隧道會換新公開地址，用舊地址整嘅連結會失效。']),
  entry('desktop.file-hosting-end-link', D, 'src/renderer/features/file-hosting/dialog.js', ['hostingEndLink'], ['End a download link now', '即刻結束下載連結'], ['Nobody can download through this link any more. If you chose so, the file is also removed from Docker Hub.', '之後冇人可以用呢條連結下載。如果你揀咗，檔案亦會喺 Docker Hub 移除。']),
  entry('desktop.reset-settings', DS, 'src/shared/local-ux/settings-reset.js', ['store.reset'], ['Reset preferences', '重設偏好設定'], ['All local appearance, language, attention and schedule preferences return to their defaults.', '所有本機外觀、語言、專注同排程偏好會恢復預設值。']),
  entry('desktop.import-settings', DS, 'src/renderer/features/personalization/index.js', ['settings imported'], ['Import settings over the current ones', '匯入設定覆蓋目前設定'], ['Current local preferences are replaced by the imported file.', '目前嘅本機偏好會被匯入檔案取代。']),
  entry('desktop.reset-display-name', DS, 'src/renderer/features/personalization/index.js', ['resetName'], ['Reset the display name', '重設顯示名稱'], ['The custom display name returns to the original name.', '自訂嘅顯示名稱會恢復原本名稱。']),
  entry('desktop.remove-schedule', DS, 'src/renderer/features/personalization/index.js', ['schedules.filter'], ['Remove a schedule rule', '移除排程規則'], ['The schedule rule is deleted.', '呢條排程規則會被刪除。']),
  entry('desktop.clear-schedule-credential', D, 'src/renderer/features/personalization/index.js', ['clearScheduleCredential'], ['Clear a schedule credential', '清除排程憑證'], ['The protected credential for this schedule source is deleted.', '呢個排程來源嘅受保護憑證會被刪除。']),
  entry('desktop.remove-local-snapshot', DS, 'src/renderer/features/personalization/index.js', ['removeSnapshot'], ['Remove a local snapshot', '移除本機快照'], ['The snapshot bytes are removed from this device.', '快照資料會由本機移除。']),
  entry('desktop.history-prune', DS, 'src/renderer/features/personalization/history.js', ['manager.prune'], ['Prune expired local history', '清理過期本機記錄'], ['Entries older than the selected retention period are removed.', '比揀選保留期舊嘅項目會被移除。']),
  entry('desktop.history-restore', DS, 'src/renderer/features/personalization/history.js', ['restore'], ['Restore a history entry', '還原記錄項目'], ['Current preferences are replaced by the chosen history entry.', '目前偏好會被揀選嘅記錄項目取代。']),
  entry('desktop.reset-appearance', DS, 'src/renderer/features/personalization/appearance.js', ['defaultAppearance'], ['Reset all appearance', '重設所有外觀'], ['Every saved appearance edit returns to the default style.', '所有已儲存嘅外觀編輯會恢復預設樣式。']),
  entry('desktop.import-appearance', DS, 'src/renderer/features/personalization/appearance.js', ['validateAppearance'], ['Import appearance over the current one', '匯入外觀覆蓋目前外觀'], ['The current appearance is replaced by the imported file.', '目前外觀會被匯入檔案取代。']),
  entry('desktop.reset-logo', DS, 'src/renderer/features/personalization/logo.js', ['reset'], ['Reset the logo', '重設標誌'], ['The custom logo is removed and the original logo returns.', '自訂標誌會被移除，原本標誌會恢復。']),

  // ---- Browser extension -------------------------------------------------------------------------------------
  entry('extension.reset-settings', E, 'browser-extension/options.js', ['confirmReset'], ['Reset browser settings', '重設瀏覽器設定'], ['Language, theme, playfulness, emoji, product name and accent return to their defaults.', '語言、主題、趣味程度、表情符號、產品名稱同強調色會恢復預設值。']),
  entry('extension.clear-history', E, 'browser-extension/options.js', ['clearHistory'], ['Clear history', '清除記錄'], ['The list of recent setting changes is removed. Current settings stay as they are.', '最近設定改動嘅清單會被移除，目前設定保持不變。']),
  entry('extension.delete-notes', E, 'browser-extension/options.js', ['deleteNotes'], ['Delete notes', '刪除筆記'], ['The selected notes are deleted from this browser.', '揀選嘅筆記會由呢個瀏覽器刪除。']),
  entry('extension.delete-ticket', E, 'browser-extension/options.js', ['deleteTicket'], ['Delete a ticket', '刪除個案'], ['The ticket is deleted from this browser.', '呢個個案會由呢個瀏覽器刪除。']),
  entry('extension.delete-model', E, 'browser-extension/options.js', ['modelCall'], ['Delete a local model', '刪除本機模型'], ['The model files are removed from the paired desktop.', '模型檔案會由已配對嘅桌面程式移除。']),
  entry('extension.clear-chat', E, 'browser-extension/options.js', ['chat-clear'], ['Clear the conversation', '清除對話'], ['Every message in this conversation is removed from this page.', '呢個對話入面所有訊息會由本頁移除。']),
  entry('extension.clear-wording', E, 'browser-extension/options.js', ['clearVocabulary'], ['Clear wording', '清除用詞'], ['The saved wording file is removed and the original wording returns.', '儲存咗嘅用詞檔會被移除，原本用詞會恢復。']),
  entry('extension.import-wording', E, 'browser-extension/options.js', ['saveVocabulary'], ['Import wording over the saved wording', '匯入用詞覆蓋已儲存用詞'], ['The saved wording is replaced by the imported file.', '已儲存嘅用詞會被匯入檔案取代。']),
  entry('extension.remove-logo', E, 'browser-extension/options.js', ['logo-reset'], ['Remove the logo', '移除標誌'], ['The local logo is removed from this browser.', '本機標誌會由呢個瀏覽器移除。']),
  entry('extension.discard-recording', E, 'browser-extension/options.js', ['recording-discard'], ['Discard the recording', '捨棄錄影'], ['The unsaved recording is deleted.', '未儲存嘅錄影會被刪除。']),
  entry('extension.disconnect', E, 'browser-extension/options.js', ['observe'], ['Disconnect from the desktop', '同桌面程式中斷連線'], ['The pairing is revoked. Pair again to use native actions.', '配對會被撤銷，需要重新配對先可以使用原生操作。']),
  entry('extension.popup-disconnect', E, 'browser-extension/popup.js', ['disconnect'], ['Disconnect from the desktop', '同桌面程式中斷連線'], ['The pairing is revoked. Pair again to use native actions.', '配對會被撤銷，需要重新配對先可以使用原生操作。']),
  entry('extension.cancel-editor-request', E, 'browser-extension/options.js', ['editor-cancel'], ['Cancel the request and disconnect', '取消要求並中斷連線'], ['The pending editor request is dropped and the pairing is revoked.', '等待緊嘅編輯器要求會被放棄，配對會被撤銷。']),
  entry('extension.converter-disconnect', E, 'browser-extension/converter.js', ['disconnect'], ['Stop waiting and disconnect', '停止等候並中斷連線'], ['The pairing is revoked. Jobs already accepted stay on the desktop.', '配對會被撤銷，已接受嘅工作會留喺桌面程式。']),
  entry('extension.server-stop', E, 'browser-extension/servers.js', ['stop'], ['Stop the server', '停止伺服器'], ['Players are disconnected and the server process ends.', '玩家會斷線，伺服器程序會結束。']),
  entry('extension.server-restart', E, 'browser-extension/servers.js', ['restart'], ['Restart the server', '重新啟動伺服器'], ['Players are disconnected while the server stops and starts again.', '伺服器停止同再啟動期間，玩家會斷線。']),
  entry('extension.server-change-setting', E, 'browser-extension/servers.js', ['change-setting'], ['Change a server setting', '更改伺服器設定'], ['The server configuration file is overwritten with the new value.', '伺服器設定檔會被新數值覆寫。']),
  entry('extension.server-install-plugin', E, 'browser-extension/servers.js', ['install-plugin'], ['Install a server plugin', '安裝伺服器外掛'], ['Plugin files are written into the server folder and can replace existing files.', '外掛檔案會寫入伺服器資料夾，可能取代現有檔案。']),
  entry('extension.cancel-schedule', E, 'browser-extension/options.js', ['cancelSchedule'], ['Cancel a scheduled change', '取消預定改動'], ['The scheduled change is deleted from this browser.', '預定改動會由呢個瀏覽器刪除。']),
  entry('extension.discard-operation', E, 'browser-extension/operations-panel.js', ['discardOperation'], ['Discard a saved operation', '捨棄已儲存嘅操作'], ['The saved operation is deleted. Nothing was sent or changed.', '已儲存嘅操作會被刪除，之前冇傳送或更改任何嘢。']),
  entry('extension.discard-all-operations', E, 'browser-extension/operations-panel.js', ['discardAll'], ['Discard all saved operations', '捨棄所有已儲存嘅操作'], ['Every saved operation is deleted. Nothing was sent or changed.', '所有已儲存嘅操作都會被刪除，之前冇傳送或更改任何嘢。']),

  // ---- Desktop: split storage --------------------------------------------------------------------------------
  entry('desktop.split-storage-safety-off', D, 'src/renderer/features/split-storage/panel.js', ['safetyBackup'], ['Turn off Safety backup', '關閉安全備份'], ['Each part is removed from the main disk as soon as its new copy verifies, so the main disk no longer holds a full copy while the split runs. An unplugged drive or a lost connection midway can leave some files unavailable until that location is connected again.', '每個分段一驗證到新副本就會即時由主磁碟移除，分散期間主磁碟唔再有完整副本。如果中途拔走磁碟或者連線中斷，部分檔案要等嗰個位置重新連接先打開到。']),

  // ---- Documentation site ------------------------------------------------------------------------------------
  entry('site.clear-vocabulary', S, 'docs/site/site.js', ['clearPrivateVocabulary'], ['Clear personal wording', '清除個人用詞'], ['The stored wording file is removed from this browser and the original wording returns.', '儲存咗嘅用詞檔會由呢個瀏覽器移除，原本用詞會恢復。']),
  entry('site.clear-workspace-vocabulary', S, 'docs/site/workspace.js', ['private-wording'], ['Clear private wording', '清除私人用詞'], ['The stored private wording is removed from this browser and the original wording returns.', '儲存咗嘅私人用詞會由呢個瀏覽器移除，原本用詞會恢復。']),
  entry('site.reset-visitor-records', S, 'docs/site/visitor-access.js', ['resetOwned'], ['Reset visitor records', '重設訪客記錄'], ['The local visitor profile, locks and history are deleted from this browser.', '本機訪客設定檔、鎖定同記錄會由呢個瀏覽器刪除。'])
]);

/**
 * Names that look destructive but are not. Every entry carries the reason, so a reviewer can disagree with it.
 * The audit refuses a destructive-looking name that is neither registered nor listed here.
 */
export const EXEMPT_ACTIONS = Object.freeze({
  cancel: 'Cancels an in-flight transient job or closes a dialog. Committed data is never removed.',
  cancelOperation: 'Cancels an in-flight transient operation. Committed data is never removed.',
  deleteGroup: 'Removes a virtual machine list group only. Its machines stay recorded and unchanged and show under No group; the page asks a second time before it acts.',
  pauseOperation: 'Pauses an in-flight transfer at a safe point. Finished files stay and the rest can be resumed.',
  cancelDownload: 'Cancels a queued download. Nothing stored is removed.',
  cancelBrowserProposal: 'Dismisses an unaccepted proposal. Nothing stored is removed.',
  cancelPublication: 'Cancels an unfinished publication review. Nothing is published or removed.',
  cancelServer: 'Cancels a preparation that has not become a server. Prepared files are retained for recovery.',
  cancelRuntime: 'Cancels a runtime preparation. Retained files are kept for explicit recovery.',
  cancelFontMetadata: 'Cancels a font scan. Nothing stored is removed.',
  cancelSplitStorage: 'Stops a split storage job after the current part. Every part keeps a verified copy and the main copies stay while Safety backup holds the job.',
  cancelled: 'A state name, not an action.',
  canceled: 'A state name, not an action.',
  cancelling: 'A state name, not an action.',
  stopped: 'A state name, not an action.',
  restore: 'Restoring deleted entries only brings data back and never removes data.',
  restoreDeleted: 'Restoring deleted entries only brings data back and never removes data.',
  removeFromCart: 'Edits a download wish list that has not started and holds no stored data.',
  clear: 'Clears a transient field, search box, draft input or the temporary on-screen pairing code. No stored data is removed.',
  clearScheduleCredential: 'Registered separately as desktop.clear-schedule-credential.',
  resetAxes: 'Resets font axes in an unsaved editor draft.',
  renameSession: 'Renames a saved chat session and removes nothing.',
  copyModel: 'Creates a copy and removes nothing.',
  stopCamera: 'Stops the camera used for scanning a registration code. Nothing stored is removed.',
  narrationStop: 'Stops reading aloud. Nothing stored is removed.',
  stopRecording: 'Ends a recording so it can be reviewed. The recording is kept until discarded.',
  chatStop: 'Stops a streaming reply. The messages stay.',
  runtimeInstallCancel: 'Cancels a runtime download. Retained files are kept for explicit recovery.',
  resetEnglish: 'Resets one playfulness slider to its default. Nothing else is touched and it is set again in one gesture.',
  resetCantonese: 'Resets one playfulness slider to its default. Nothing else is touched and it is set again in one gesture.',
  accentReset: 'Returns one accent colour picker to its default and loses no other data.',
  attentionReset: 'Turns off optional attention modes. No data is removed.',
  resetForm: 'Clears an unsaved publishing request form before anything is sent.',
  hidePairingCode: 'Hides the one-time pairing code on screen. Existing pairings are untouched.',
  unmount: 'Locks the drive normally with open files flushed. The abrupt variant is registered as desktop.force-lock.'
});

/** A destructive-looking name that is allowed in exactly one file, with the reason. Narrower than EXEMPT_ACTIONS on purpose. */
export const EXEMPT_IN_FILES = Object.freeze([
  Object.freeze({file: 'src/features/ollama/service.js', name: 'delete', reason: 'The Ollama HTTP verb beneath deleteModel and deleteSession, which are registered and confirmed in the interface before this call can be reached.'}),
  Object.freeze({file: 'src/features/ollama/service.js', name: 'cancelAll', reason: 'The service method that cancels in-flight model operations when the host shuts down or the feature is torn down. It removes no stored data.'}),
  Object.freeze({file: 'browser-extension/options.js', name: 'delete', reason: 'The local model delete request that extension.delete-model runs only after the two-key confirmation completes.'}),
  Object.freeze({file: 'src/main/main.js', name: 'delete', reason: 'The main process side of the file delete action. The renderer runs desktop.delete-files through the two-key confirmation before it sends this request.'}),
  Object.freeze({file: 'src/main/browser-native-host.js', name: 'unpair', reason: 'The native host side of Disconnect. The extension confirms with extension.disconnect or extension.popup-disconnect before it sends this message.'}),
  Object.freeze({file: 'src/main/browser-native-host.js', name: 'disconnected', reason: 'A connection state name, not an action.'}),
  Object.freeze({file: 'browser-extension/background.js', name: 'revoked', reason: 'A pairing state name, not an action.'}),
  Object.freeze({file: 'docs/site/visitor-records.js', name: 'delete', reason: 'The record store method beneath the access removals. It refuses the local profile record, and every interface caller is registered as a desktop.access-remove action or site.reset-visitor-records.'})
]);

/** Browser-native consent prompts and the quit dialog are the user's own consent to a request from outside or a choice already made. */
export const NATIVE_BOUNDARIES = Object.freeze([
  Object.freeze({id: 'native.browser-pairing', file: 'src/main/browser-native-host.js', reason: 'The pairing and Confirm prompts are the desktop owner consenting to a request that came from the browser, so they stay native.'}),
  Object.freeze({id: 'native.quit-dialog', file: 'src/main/main.js', reason: 'Stopping servers while the application quits is part of the quit dialog the user already chose.'}),
  Object.freeze({id: 'native.driver-install', file: 'src/main/main.js', reason: 'Installing the file system driver launches the native installer, which shows its own elevation consent. It adds a component and removes nothing.'}),
  Object.freeze({id: 'native.tray-menu', file: 'src/main/main.js', reason: 'The tray menu is an operating-system menu that cannot host the confirmation. Its Lock drive item is the ordinary lock, its Quit item opens the quit dialog, and Cancel unfinished transfers only cancels in-flight work.'})
]);

const byId = new Map(DESTRUCTIVE_ACTIONS.map(item => [item.id, item]));

export function destructiveAction(id) {
  return byId.get(id) ?? null;
}

export function destructiveActionIds() {
  return DESTRUCTIVE_ACTIONS.map(item => item.id);
}

/** Pick the registered wording for a language mode: 'en', 'yue' or 'bilingual'. */
export function localizedPair(pair, language = 'en') {
  if (language === 'yue') return pair[1];
  if (language === 'bilingual') return `${pair[0]} · ${pair[1]}`;
  return pair[0];
}
