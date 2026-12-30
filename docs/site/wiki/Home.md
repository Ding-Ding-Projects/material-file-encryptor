## Large backups and finding your files

In **My drive**, sort by **Added to drive** to find recent copies. An older entry can show **Unknown** because the original modification date does not tell you when it entered the drive.

A backup records a fixed set of encrypted parts. Later changes stay queued for the next automatic run. Registry backup has no fixed total upload quota. At 1,000 tags the next changed backup uses a numbered continuation with the same visibility. Existing snapshots stay in the previous repository. Keep the local cache intact while a move is in progress. After writing finishes, use the drive's cache controls to release verified duplicates. See [storage and progress reports](https://github.com/Ding-Ding-Projects/material-file-encryptor/blob/main/docs/features/storage/registry-sync.md).

**Cancel** stops the current backup. **Continue backup** checks for completed parts and resumes unfinished parts when the service still recognizes the saved position. An expired upload may need to send that part again. Only a verified snapshot is ready to restore.

**Personal wording** applies to the current title, description, tabs and navigation drawer. If a saved file seems inactive, check Settings for School mode or a locked local profile. [Wording guide](https://github.com/Ding-Ding-Projects/material-file-encryptor/blob/main/docs/features/interface/personal-vocabulary.md)

Use **Edit sidebar** to move tools and make your own categories. Open **Tab colour** for a custom colour or rainbow. Search [Frequently asked questions](https://ding-ding-projects.github.io/material-file-encryptor/faq.html) across all 18 topics or within one topic.

### 廣東話

個人用詞會套用到當前標題、說明、分頁同側欄。如果已儲存嘅用詞未顯示，請喺設定睇吓學校模式係咪開咗，或者本機個人檔案係咪未解鎖。

按「取消」會停止今次備份。「繼續備份」會先核對已上載嘅分段。如果服務仍然認得上次嘅位置，就可以由嗰度繼續。上載過期可能要重傳嗰個分段。快照通過驗證先可以還原。

喺「我嘅磁碟」按加入日期排序，就可以搵返最近複製嘅檔案。舊檔案冇加入紀錄會顯示未知。備份期間新增嘅改動會排隊等下一次自動備份。儲存庫備份冇固定上載總量限制。去到 1,000 個標籤，下次有改動就會用相同公開設定嘅續接儲存庫，舊備份會保留喺原本位置。搬檔期間唔好刪快取，寫完先用磁碟嘅快取功能釋放已驗證副本。用「編輯側欄」自訂分類，亦可以揀分頁顏色同彩虹。「常見問題」可以一次過搜尋 18 個主題，或者只搵其中一個。

## Restore and manage drives

In **My drive**, select **Choose storage folder** if no folder is set. When the window is short, scroll inside the locked drive to reach the drive list and folder actions above the status bar. If **Details** is open beside the list, scroll that panel separately. In a narrow pane, the drive letter is part of the name and the folder actions move below it.

To open a backup, choose **Open a drive from Docker Hub**, select its snapshot, and follow the restore and unlock steps. The application shows progress, avoids repeated unlock requests, and reuses a completed automatic local restore when the same snapshot is opened again. Closing the main window during a restore or mount keeps it open until the action finishes; once idle, closing the window normally hides it in the tray.

On Home, **Remove from list** is available for locked, idle drives. It asks for confirmation and keeps the encrypted folders on the computer. A different drive may stay mounted while a locked drive is removed. For Cheap LFS, the application offers assisted GitHub CLI sign-in, searchable accounts and organizations, and repository selection or creation with a visibility choice.

See the [restore walkthrough](https://ding-ding-projects.github.io/material-file-encryptor/articles/docs--features--storage--docker-hub-drive.html) and [multiple-drive guide](https://ding-ding-projects.github.io/material-file-encryptor/articles/docs--features--drive--multiple-vaults.html) for details and limitations.

## Installed icon repair verification, 2026-10-17 UTC

The product logo repair is implemented at source `ca91b0209c3aa0bf0f378f62a60cefc778ef869a`. The existing folder-and-lock mark now supplies nine ICO sizes (16, 20, 24, 32, 40, 48, 64, 128 and 256), executable and root-launcher resources, shared native windows, tray, Setup and updater packaging. The immutable icon URL was retrieved and matched to the committed ICO.

Exact `build.bat /s` and `build-installer.bat /s` both exited 0 on this source. Package CRC, final Setup embedded-file checks and all 909 extracted payload files passed. Reassembly reads the branded updater from the exact package, preserves the payload bytes, and moves primary icon frames to unused resource IDs while restoring pristine auxiliary groups 107 and 108. A real vendor/rcedit negative regression failed before repair and passed afterward. The installer remains unsigned.

The local packaged 0.2.0 shell launched on an isolated hidden desktop. All three WM_GETICON variants and both class icon handles matched the expected decoded product pixels. The genuine 1180 by 850 English/light initial setup capture is retained in the reviewed gallery. This is local packaged-shell evidence, not an installed-copy, tray/taskbar rendering, complete setup workflow or fresh-machine acceptance claim. The owned process exited gracefully and its hidden desktop closed. Console observation covers only the capture interval.

[Release v1.821.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.821.1) is a normal release from this exact source. Its four downloads, immutable tag, provenance, package contents and final icon resources are independently verified before installation. See issue #14 and Discussion #15 for the exact delivery and current-installation handoff.

The user confirmed that the independent update from 1.607.1 to 1.810.1 was intentional. Version 1.810.1 remains running. No installer has been executed by this task, and active work has not been closed. The remaining action is to save work and quit the application including its tray, then apply the verified release through the supported installer and inspect installed version, launcher, updater, shortcuts and runtime. Rendered Explorer, taskbar and tray acceptance and a disposable fresh-install run remain unverified.

Preservation review found 88 remote heads: 82 earlier scoped branches are exact-tip ancestors of main; main, the active task branch, three evidence-bearing branches and one divergent branch are retained pending the final archive-backed pass. Keep `fix/renderer-runtime-identity-20261014` at `cc874090956d4ffc16f81389bc07511bf136be61`. The foundation, inventory and mediation checkouts contain unique ignored evidence and must remain. No stashes exist. Final cleanup must recheck activity, source-tip ancestry and complete archive readback before each deletion. Branch-deletion workflow events now skip release production.

Unrelated open issues #1 and #3 and the broader required-feature/runtime backlog remain outside this icon repair. Existing historical evidence below retains its original source and limitations.

### 繁體廣東話

圖示修正已寫入上述來源，沿用資料夾加鎖頭標誌，涵蓋九個尺寸、主程式、啟動器、視窗、安裝程式同更新器。兩個正式建置入口退出碼都係 0，封裝 CRC、嵌入檔案及 909 個解壓檔案核對通過。原生視窗圖示像素符合預期，真實擷取已保留；呢份證據只屬本機封裝程式，唔會冒充已安裝版本、工作列或通知區驗收。

使用者確認 1.810.1 更新係有意進行，現有程式仍然開住。今次未執行安裝器，亦冇強制關閉工作。下一步係儲存並完全退出程式，再安裝已核對版本及驗證捷徑。三個含獨有證據嘅工作目錄同未合併分支會保留；其餘清理先核實備份、活動狀態同祖先關係。

# Native packing acceptance and current limits, 2026-10-11 UTC

Product main `f6990e24e8e17958079e0a7a5cd0f09a3338a0c4` contains independently verified native source `e06df2a14643932f5f23289ae4eea2d8e45b3676`. Exact `build.bat /s` exited 0 and 43/43 core checks passed. The packaged native helper and WinFsp synthetic mounted lifecycle passed for 167,895,616 logical bytes, 64 KiB and 1 MiB writes, two writable descriptors, a retained mapped writer, three current parts and authenticated reopen. Detach settled in 26.8498 ms after the workload and 11.471 ms after reopen, each on its first attempt under the unchanged 60,000 ms deadline. Helper and mapped writer exited normally without forced termination; the synthetic drive was absent and owned fixtures removed.

A separate unmounted synthetic probe measured physical parts of 83,866,588, 83,866,588 and 254,672 bytes, all below the 83,886,080-byte cap, and verified authenticated export. It is a different fixture and is not a per-part measurement from the mounted run. [Exact evidence and limitations](https://github.com/Ding-Ding-Projects/material-file-encryptor/blob/f6990e24e8e17958079e0a7a5cd0f09a3338a0c4/docs/evidence/storage-packing-e06df2a.json) and [complete storage behavior](https://github.com/Ding-Ding-Projects/material-file-encryptor/blob/f6990e24e8e17958079e0a7a5cd0f09a3338a0c4/docs/features/storage/physical-packing.md) retain source and binary bindings. Earlier incomplete `1fd3581` settlement evidence remains failed and preserved.

The real vault remains untouched. Production migration awaits active-copy completion and ownership verification. All 4,176 packaged-interface matrix tuples remain unverified. Installed actions are currently deferred; installation, update and removal acceptance is not established by synthetic native results. Earlier sections retain historical source-specific observations and do not supersede these current limits.

Exact f699 documentation deployment 38172067379 completed successfully. Live verification checked 214 referenced files, 51,455,995 bytes and 15,514 internal references with no HTTP failures or missing anchors. All 165 complete articles matched immutable source hashes and full rendered content, including both native packing articles. Provenance bookends matched f699, and the stored About homepage matched the deployed home. This verifies content delivery, not complete rendered-interface acceptance. This new wiki section still needs import and deployment before it appears in that verified website snapshot.

## 繁體廣東話

主線 f699 已包含獨立驗證嘅 e06 原生修正。精確建置退出碼係 0，43 項核心檢查通過。真實封裝輔助程序加 WinFsp 合成掛載流程完成 167,895,616 邏輯位元組、兩種寫入大小、兩個可寫描述符、映射寫入者、三個目前分塊同認證重新開啟。兩次卸載分別係 26.8498 ms 同 11.471 ms，一次完成，維持原有 60,000 ms 門檻。程序正常退出，冇強制終止，合成磁碟及資料已移除。

另一份冇掛載合成資料嘅三個實體分塊係 83,866,588、83,866,588、254,672 位元組，全部低於上限，認證匯出通過，唔可以冒充掛載流程嘅逐分塊量度。舊 1fd 失敗紀錄保留。真實保險庫冇改動，遷移要等現有複製完成同擁有權確認；4,176 組封裝介面矩陣未驗收，安裝、更新同移除動作目前延期。

f699 文件部署及實際網站核對通過，165 篇完整文章符合來源及完整內容，但呢個新 wiki 段落仍要匯入再部署。內容上線唔代表完整介面交貨。

Earlier sections below remain historical evidence.

# Current delivery and unfinished interface acceptance, 2026-10-11 UTC

The active goal still requires pure Material Design 3 across every visible desktop and website surface. All 105 canonical features and all 210 complete-surface acceptance rows remain unverified. Source/component checks and package or documentation delivery do not establish rendered, installed, startup or updater acceptance.

Independently verified normal release [v1.219.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.219.1) is bound to source `94f39313da02394a2236f399853346f1853ea5e2` and production run [38139085128](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38139085128). Both draft/prerelease flags are false. All five downloaded assets passed source, size and hash checks; all 763 package archive entries passed CRC/decompression; 664 Squirrel payload files and exact Setup embedding passed; 6,269 privacy entries had zero rejected. The renderer archive has 5,518 entries, with 201 compared source files matching the immutable source under the recorded newline projection. The files remain unsigned. Serialized promotion is restricted to verified current main, with stale or task releases remaining download-only; an earlier running publisher and the separate main-read/promotion interval are not made atomic by that source correction.

Source 94 passed documentation deployment [38139085147](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38139085147): 223 exact files, 60,549,739 bytes and 8,050 internal references, zero missing files or anchors. Current main `7af86621d60b87c6f3c1da8dd9188bccef72154d` passed production [38140488226](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38140488226); independent acceptance of its new package remains pending. Its documentation deployment [38140488168](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38140488168) passed complete cloud-to-live verification: 225 exact files, 60,613,583 bytes, 8,272 internal references, zero missing targets, 161 complete articles including 158 feature articles, both complete wiki pages, stable provenance and the exact stored [About homepage](https://ding-ding-projects.github.io/material-file-encryptor/).

Capture workflow [38140563614](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38140563614) failed during startup. Its error/hash evidence does not contain accepted current screenshots. The capture author identified a shell/full-browser configuration mismatch and is preparing a corrected run; the runtime cause and rendered repair remain unproven. No historical image is promoted to current evidence. Full image, typography, animation/transition, settings, guidance and four-target server acceptance remain unfinished, as do installation, automatic startup, ready/Later and update/restart continuity.

Next: preserve the capture correction, run its exact source-bound evidence workflow, inspect genuine results, and integrate only reviewed contributions. Import this complete wiki revision into the documentation website after the capture merge; this wiki update itself does not deploy the imported snapshot. Retain all earlier receipts, historical images, working trees and ignored evidence. No destructive cleanup is qualified. Status Hub authentication and Projects remain unavailable.

目前仍然要喺桌面程式同網站每個可見畫面做到純 Material Design 3。105 項功能、210 行完整畫面驗收全部維持未驗證，唔可以攞原始碼測試、封裝或者文件上線當作介面完成。v1.219.1 嘅下載檔案同封裝已獨立核對；目前 7af 主線文件亦已逐檔核對，但新封裝仍待獨立驗收。擷取流程喺啟動失敗，只有錯誤同雜湊證據，冇新介面圖片可以交貨。設定不一致嘅修正仍待新流程同真實畫面證明，唔好俾歷史圖片換件衫就扮今日完成。

Earlier sections below retain their exact historical source and verification boundaries.

# Verified typography and workbench delivery, 2026-10-11 UTC

Source 7271108f98e12be41281c0e8e0d5c40a88cd29b3 is delivered as normal v1.205.1, with both draft/prerelease flags false and a direct source tag. Exact root build.bat /s and build-installer.bat /s passed production run 38131720855; CI runs no tests or lint. Independent download acceptance passed all five assets, 763 archive CRC/decompression entries, 664 Squirrel payload files, exact Setup package/feed/updater embedding, unsigned targets and 6,249 privacy entries with zero rejected. ASAR has 5,498 entries and 191 compared source files match immutable source under recorded LF/CRLF projection. Verification-only components remain excluded.

Live deployment 38131805527 passed independent verification of 213 exact files, 59,942,993 bytes and 7,084 internal references, with zero missing files or anchors, stable provenance and exact About homepage. Both complete bilingual typography/workbench article pairs and the complete retained wiki snapshot were verified. These checks prove package and content delivery, not installed or rendered acceptance.

Typed typography, Material font controls and optional workbench guidance retain original validation, locks, mutation, history and storage routes. Independent review confirmed and repaired inherited-size stepping, visible enhanced-search integration and guide retry after storage rollback. All 60 focused consumer/documentation checks passed, with independent final merge review dry. README and CHANGELOG now pin this independently verified delivery. Release Announcement: https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/4 . Progress remains in Discussion 2 and issues 1 and 3. Discussion pinning is unavailable through the inspected supported CLI/API schema.

The original development objective remains active. All 210 complete-surface rows remain unverified. Pure Material Design 3 is required throughout, but the reported mobile preferences picture remains unresolved pending genuine rendered diagnosis. Physical-memory pressure holds browser and installed-observer admission. The direct installed cheap-route native backend status succeeded with owned normal process settlement; it is not GUI proof. Full color-picker implementation and an owned local Java server preparation workflow are underway in separate branches. Full Photoshop-depth editing, motion, four-target server operation, installed startup/update/restart and genuine replacement captures remain incomplete.

All eight working trees, original receipts and ignored announcement variants remain retained. The verified 20261011T091950Z recovery archive predates the latest units and images; cloud synchronization remains unverified. No destructive cleanup is qualified. Prior automatic profile deletion was blocked by policy and no alternate deletion route was attempted. Status Hub authentication and Projects remain unavailable.

Next actions: complete and independently refute the bounded color and server-preparation units, integrate each coherent unit into main, build/package through exact root cloud entrypoints, and resume genuine rendered/installed acceptance only after resource and identity admission. Preserve historical source-bound evidence and never infer full completion from these delivery receipts.

# Current verified delivery and preservation, 2026-10-11 UTC

Main source `738b22c8174cb88cd2fdd6802e7beb97e5f695e2` passed GitHub Actions run `38127125436` through exact root `build.bat /s` and `build-installer.bat /s`. Production CI runs no tests or lint. Normal release `v1.194.1` has both draft/prerelease flags false and its direct tag and provenance identify that source. All five independently downloaded assets matched their hosted sizes/hashes. Complete acceptance passed all 763 archive CRC/decompression entries, 664 actual Squirrel payload files, exact Setup package/feed/updater embedding, unsigned targets and 6,242 privacy entries with zero rejected. Verification-only server and mounted-lifecycle components and verification output are absent from both package and renderer archive. This is package acceptance, not installed behavior.

The same source passed live deployment `38127125454`: 209 files, 59,646,363 bytes and 6,666 internal references, with zero missing files/anchors, stable provenance and exact About homepage. Complete wiki snapshot `03afffe1d8d13a750ae954a0f26720e11fe2e8a9` is imported. These are content and link results; rendered layout, current screenshots and full browser interaction remain unverified.

A new private dated recovery archive covers all eight working trees, their Git administration and 150 retained announcement files. Its 8,328 files passed complete CRC/decompression and exact inventory verification, with zero missing or unexpected files. All 8,327 source/snapshot files matched before compression. Archive size is 262,896,295 bytes. Owner-only access passed across 9,204 archive, receipt and staging entries with zero non-owner allow rules. Cloud synchronization is unverified. Another 118,404 ignored files remain excluded and preserved in their owning trees. No deletion is qualified or performed.

The continuation goal was explicitly restarted without a fixed goal-local token cap, retaining the full unfinished scope. Begin preservation at a verified 10% account allowance remaining; a successor does not reset account allowance. All 210 complete-surface acceptance rows remain unverified. Full settings, image and typography editors, animation/transition controls, contextual optional guidance and four-target server workflows remain incomplete. Material Design 3 conformance applies to every visible nested surface and must be demonstrated through the real rendered result.

Current user-reported mobile visitor-personalization presentation has a dark outer dialog around a light child panel, inconsistent typography and overly tall navigation. Diagnosis is assigned to an isolated existing runtime working tree. Physical-memory admission currently prevents a new browser launch. No cause or repair is accepted from source inspection alone. The README revamp is assigned separately.

Installed startup preflight verified the pinned observer/controller and seven helper identities, both installed aliases identifying the same files, and the existing installed v1.133.1/source6b payload. The unchanged 1,572,864 KiB physical-memory launch requirement is not met in the latest observations. Automatic startup/download/ready/Later remains unrun. The observer admits the candidate actually reported by the updater; a changed latest release requires separate candidate admission. Apply/restart remains excluded from that observer, and initial source6b lacks the later restart isolation guard. Corrective installation/removal and native update/restart still need their own safe source-bound workflow.

Retain the pinned native observer at `5d8bb980135cfa1600a360b8b9afeef6e5983032`, stopped shell-probe evidence, rejected-profile-deletion state, all eight working trees and all original runtime evidence. A prior automatic deletion rejection was `blocked by policy`; no alternate deletion route is attempted. Status Hub authentication and Projects remain unavailable. Earlier sections below preserve their historical source-specific observations.

# Cloud production and bounded native lease acceptance, 2026-10-11 UTC

Production builds use GitHub Actions exact root build.bat /s and build-installer.bat /s, without CI tests or lint. Main 10bfb0813961b58f2f1d38c77e98bb23e87cc55a passed run 38124909972 and produced normal v1.192.1. Its direct source tag, both false draft/prerelease flags and all five expected assets are verified. Independently downloaded provenance and RELEASES agree with source, version and run. This is publication metadata proof; complete independent package acceptance remains specifically v1.190.1 at 6f85edfd.

Exact 10bfb081 live documentation passed independent cloud-to-live comparison: all 207 files, 59,589,948 bytes and 6,596 internal references, zero missing files/anchors, stable provenance and exact stored About homepage. Historical screenshots remain historical. No current rebuilt capture is promoted.

Native sharing-lease source 66b21b892276e4509a9389a37dc554d4eca46e00 passed both exact root entrypoints in run 38125667681 and produced normal v1.193.1 with its direct source tag and five assets. Two independent source review lenses are dry after child-free junction, BOM-free receipt and expected-source admission corrections. Four actual package privacy consumer checks passed. Original history and rejected fixture outputs are retained.

The separately downloaded verifier DLL was independently admitted before its first normal execution. DLL SHA-256 783280a99479810ffe940e7f3929c8da4ca551ebfe20de2869d8dfbc3e2c8f79; pinned .NET host SHA-256 111da7b604cd196b49167cfeecdaef4034b58cc7de71a91cbf9e162c9e8b0931. Actual cloud source hashes match explicitly recorded CRLF projections of immutable LF source blobs. Actual compiled consumer passed 1/1 with normal exit and eight synthetic boundaries: held files/ancestors, retained unknown ownership, idempotent release, partial-acquisition release, existing writers, runtime root, junction rejection and preexisting mapping admission rejection on this host. All fixtures and source-specific receipts remain retained.

This is a sharing primitive, not a usable server provider. Trusted host IPC admission, runtime approval, ownership retention across IPC and full four-target server management remain pending. The mapping result on this host does not establish general immutable-byte protection. Product runtimeAcceptance remains not-run and ipcIntegration remains pending.

The current main integration contains this verified bounded unit, both complete wiki pages and factual records. Its own cloud production, release, downloaded package and live verdicts remain pending a new source-bound run. Earlier results are never relabelled as evidence for this integration.

Installed automatic startup/download/ready/Later remains unrun. The latest observed free physical memory was 964,448 KiB against the unchanged 1,572,864 KiB launch requirement. Native restart continuity and the stopped shell probe remain separate unresolved boundaries; no execution-policy override or alternate probe retry is authorized. Full settings, image/typography editors, animation, guidance, current captures and all 210 complete-surface acceptance rows remain unfinished.

All eight worktrees, unmerged branches, unknown-outcome profiles, historical captures and ignored announcement variants remain retained. A previous profile deletion was automatically rejected as blocked by policy; no alternative deletion is attempted. Full archive, ownership and ancestry qualification remain incomplete, so no deletion is claimed. Status Hub authentication and Projects remain unavailable as previously recorded.

The main checkout owns integration; immutable native observer source 5d8bb980 remains pinned. Server 66b21b8, docs 91af93dc, runtime 3aa6eb6, installer dd56c45, lock b516d3e and PNG fd259295 remain recoverable. Public issue 3 and rolling Discussion 2 carry source-specific milestones. The active goal remains unfinished. Continue the existing verification queue, preserve coherent work by the 95% goal boundary and start no new lane or external operation after 90%.

Earlier entries below retain their original source and observation boundaries.

# Material File Encryptor wiki

## Cloud build repair and historical capture labels, 2026-10-11 UTC

Main 6f85edfd6dd36acb0216ab5b8f15001cd69b7a01 includes the independently reviewed downloader and Framework output correction, plus historical screenshot presentation and its negative regression coverage. Production uses Windows GitHub Actions exact build.bat /s and build-installer.bat /s; no CI tests or lint run. Corrected transport source e3b0fc1 is building in run 38123676422, and combined main 6f is building in run 38123945653. Neither in-progress build is reported successful.

Earlier main 0222da9 run 38123361793 failed in build.bat because an actual Framework asynchronous copy emitted VoidTaskResult into a portable executable path. Packaging and release were skipped. A real asynchronous Framework fixture reproduces the old value; the corrected downloader emits zero values and actual portable activation emits exactly one verified string path. The unchanged SDK pin and rejected-byte preservation remain enforced. The diagnostic upload step found no matching download evidence on that failed run, so only the small build receipt was uploaded. Earlier 617 SDK digest rejection retains an unknown corruption cause because the old downloader removed those bytes.

Exact main 6f documentation deployment 38123945673 succeeded. Independent readback matched all 207 cloud files, totaling 59,590,965 bytes, and 6,596 internal references with zero missing files or anchors. Before/after provenance remained bound to 6f, and the stored homepage equals https://ding-ding-projects.github.io/material-file-encryptor/. This proves live content/assets/routes, not rendered complete-feature acceptance.

The homepage now labels original Linux and Windows captures historical, removes false current accessible labels, and explicitly states current rebuilt capture acceptance is pending. All original image bytes, dates, hashes and provenance remain unchanged. All 14 approved gallery records remain historical. Thirteen damaged-markup cases are rejected, and 17 focused site/presentation checks pass with zero skipped. The reviewed publication consumer binds display references, roles and explicit intended UI source; this is bounded canonical-serialization proof, not a general HTML-parser claim.

Independently downloaded normal v1.179.1 binds exact d8 source and passes all five asset hashes/sizes,761 CRC entries,663 actual extracted files, Setup embedding, unsigned status and zero rejected privacy entries among 6,226. Separate normal v1.181.1 binds docs 2fea; its actual ASAR contains all seven bundled-font outputs and all five font/license pins. Setup was not downloaded or executed for that bounded font inspection. Actual font decoding/rendering and current main package acceptance remain separate.

Installed v1.133.1 bytes and registration remain verified. Native file identities establish that the installed alias and canonical target refer to the same files. The initial installed observation is prepared but unrun below its 1.5 GiB memory precondition. The separate shell-continuity probe stopped at Windows PowerShell script restrictions, with no execution-policy change or alternate route. Original unknown launch and exit receipts are retained. Installed automatic updating, ready/Later, restart-context continuity and native apply remain unverified.

All 210 complete-surface rows remain unverified; full editors/settings/motion/guidance and four-target server management remain incomplete. A separate bounded native server file-lease primitive and cloud verifier unit is in progress, without a completed provider, server launch or manager claim. Retain all eight worktrees, historical evidence, profiles and ignored images. Automatic approval review rejected the old profile deletion as blocked by policy; it and its parent remain. Qualified archive, ownership and ancestry requirements are not satisfied, so no cleanup is claimed.

### 交接

雲端建置會繼續用兩個根目錄入口，修正後嘅真正 Framework 回傳值已獨立核對，但正式建置仍然要等各自結果。網站207個檔案同6,596個內部連結已核對，歷史畫面標示已發布；目前重建畫面、已安裝更新同完整功能仍然未完成。所有原圖同失敗紀錄保留，唔會將來源檢查當成真正安裝驗收。


## Current reviewed integration and live delivery, 2026-10-11 UTC

Main d8a8b211b3a5bb77e82818edbd0e6be14ab6887b integrates the reviewed motion/guidance, Unicode family matching, installed-font mount recovery, restart isolation selector and durable launch observer foundations. The canonical inventory now has 105 feature IDs, 210 complete-surface acceptance rows and 160 documentation routes. All complete-surface rows remain unverified. Production builds use GitHub Actions with the exact root build.bat /s and build-installer.bat /s; current cloud packaging remains pending at this observation.

Documentation deployment 38121308257 succeeded for exact acbdf10150e470457e19a4e895c06296b0218954. Independent live readback matched all 198 cloud files, totaling 17,687,042 bytes, checked 6,430 internal references with no missing files or anchors, and proved stable source provenance and exact repository homepage https://ding-ding-projects.github.io/material-file-encryptor/. This verifies content/assets/routes, not rendered feature acceptance. New source always needs its own production and deployment verdict.

The font mount corrections independently verify rollback/retry persistence and subscription recovery. Cached bundled-font staging cancellation is independently corrected; build hooks and exact rendered face acceptance remain pending. The restart selector stops missing or mismatched required verification context before default-profile selection; six checks passed and one symbolic-link fixture remains unverified because the host returned EPERM. No installed marker or native update occurred.

The later c028 recovery captured the genuine older v1.148.1 initial interface on its exact owned hidden target. One browser-close response timed out, so its operation remains unknown; separate native proof established six recorded processes, port and desktop absent. The original failed launch receipt remains unchanged, and the older diagnostic image is not current-main acceptance. Installed startup preparation found a canonical-path mapping requiring native file-identity proof and requires a separately reviewed graceful-only closure option before launch.

Full settings/image/typography/motion/server capability, current presentation capture replacement, installed automatic updating and final qualified cleanup remain incomplete. All eight worktrees and evidence remain retained. The earlier verified f8 production/download/native receipts below retain their exact source boundaries.

主分支已整合覆核過嘅動態、導覽、字款、啟動隔離同持久觀察基礎。線上文件 198 個檔案同 6,430 個內部參照已逐項核對，唔代表每個畫面功能驗收完成。字款回復修正有獨立證據，真正安裝啟動、自動更新、完整編輯器同最新畫面仍然未完成。舊版本診斷圖片保留原有身份，唔會冒充新版。

## Verified main production update, 2026-10-11 UTC

Main source `f8f3638633cc329d0ebcfc16dcd8355bd01562b4` passed [cloud release delivery 38118239407](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38118239407), executing exact `build.bat /s` and `build-installer.bat /s`. Normal [v1.158.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.158.1) is non-draft and non-prerelease, with the exact source tag verified. Five independent asset downloads, 761 archive CRC entries, 663 Squirrel payload files, Setup embedding and 6,193 privacy entries with zero rejected paths passed.

The separately compiled b516 verifier passed a genuine mounted lifecycle against this downloaded main product, exit 0. Descriptor vetoes, replacement, rename, mapped persistence, deletion, copy/batch cancellation and authenticated reopen passed. Settlement took 43 attempts/22,249.734 ms after the workload, then 15 attempts/7,270.9541 ms after reopen. The writer and helper exited normally. Independent exact-process, drive and fixture absence observations passed. Receipt SHA-256: `29bbad9195ac570f933294bfc822171dcf6986e66e86cf9f4b030f70228561ca`. These are whole-loop observations, with product and verifier source recorded separately.

Installed v1.133.1 startup and automatic updating remain pending. The original packaged GUI attempt remains failed. Supplemental recovery re-established the native target but rejected Python launcher ancestry before page access; no screenshot or close occurred. Its evidence is retained without rewriting the original result. Current screenshot replacement, full settings/editor/server features and final cleanup remain incomplete. Font and motion consumer findings are under independent repair.

The [rolling implementation discussion](https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/2#discussioncomment-18859924) records current source-specific evidence and blockers. Earlier sections below remain historical checkpoints, not current acceptance.

## Current production and implementation status, 2026-10-11 UTC

The current main revision is `ab7c05cb1fb9bacce508c3686726c06bf040555d`. The statements below this section are historical checkpoints and retain their original source bindings. Installation and installed updating are now authorized; earlier deferrals are superseded.

Independently downloaded normal release [v1.133.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.133.1), source `6b259a3263ff9cb995885e6b2f92117d2b998a08`, completed the inspected installation and registration scope. All 663 installed payload files match the downloaded package by size and SHA-256; Setup returned zero, and registration identifies version 1.133.1 and the expected updater/uninstall paths. The original process monitor timed out and remains failed. Supplemental absence observations do not reconstruct its missing history. Installed startup and automatic update acceptance remain pending.

The preferred production route now uses GitHub Actions. [Run 38116015384](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38116015384) passed both exact root entrypoints and published normal [v1.148.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.148.1) from `a82f62429c385684297535729d253625d6abe4df`. Five independent downloads matched hosted/provenance hashes and sizes. The feed, unsigned Setup, all 761 archive entries, all 663 Squirrel-extracted payload files, exact Setup embedding and 6,195 privacy entries with zero rejected paths passed. This candidate is preserved on a task branch and is not final-main or installed acceptance.

The native verification tool was compiled through [run 38116846135](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38116846135) at `b516d3e3b8eb4a20f210a555d9be8263dc1b9bf8`. Its downloaded settlement and ownership self-tests passed locally with exit zero in 1.3133022 seconds. The actual installer excludes that verification tool. No tests or lint ran in CI. A subsequent genuine mounted run of downloaded product a82 passed: retained idle/mapped handles vetoed force lock, the writer exited normally, final synchronization detached after 39 attempts and 19,740.0564 ms, authenticated reopen verified the mapped bytes, and independent process/drive/fixture absence checks passed. The second detach settled in 41.5017 ms. These results belong to product a82 and verifier b516; GUI, installed startup and updating remain unverified.

Settings, layered editors, typography, complete animation/transition authoring and optional contextual guidance remain in progress. Independently reviewed guidance focus/admission corrections and motion timing/state/exception-containment corrections are preserved separately. Real rendered acceptance and replacement of all 14 currently displayed historical captures and their 73 reference lines remain pending. Historical originals are retained.

The expanded feature inventory also requires a complete Minecraft server creator and manager. Its first source unit provides authoritative Java catalogue/distribution metadata retrieval, typed configuration descriptors/controls and an explicit four-target inventory. It has not installed or run a server. Local processes, local containers, SSH processes, SSH containers, extension management and full version-specific runtime acceptance remain incomplete. The static documentation website cannot own local processes or SSH credentials; any interactive equivalent requires real authenticated host mediation.

No security setting or unrelated process was changed. Retained browser profiles, incomplete fixtures and recovery branches remain preserved. Final integration, full surface acceptance, installed updating, evidence refresh and preservation-qualified cleanup remain unfinished. Follow [issue 3](https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/3) and [discussion 2](https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/2) for current milestones.

### 目前狀態

目前主線係 `ab7c05c`。v1.133.1 嘅 663 個已安裝檔案同登錄資料已核對，但原有程序監察逾時仍保留為失敗，已安裝啟動同自動更新未驗收。雲端已完成 v1.148.1 正式建置、封裝同五個檔案獨立下載核對；壓縮完整性、真正 Squirrel 解壓、Setup 內嵌內容同私隱檢查通過，唔會當成最終主線或安裝驗收。

原生驗證工具經雲端編譯後，本機持有權測試返回零；真正掛載流程仍有獨立證據要求。完整設定、圖層同字體編輯、動畫／轉場、逐項指引、所有當前展示圖片更新，以及新增伺服器管理功能仍然進行中。以下舊紀錄保留原本來源，唔會代替目前結果或恢復已被取代嘅延期安排。


## Installation and current feature continuation

Main a1b53a99b5af634bd60b0831a9bcf5835ebf3449 contains the supported .NET recompression repair, genuine Squirrel extraction comparison and a separate Setup embedded-payload verifier. The original downloaded installer omitted 585 of 663 payload files despite returning zero. The new regression rejects its stored nested ZIP form and accepts the shared production rewrite. Bare Setup and unsafe archive paths are rejected.

The maintainer resumed actual installation, installed updating and removal, and expanded scope to the current product checklist. Earlier deferrals below are historical. Corrective downloaded installation and a real update remain pending. PNG GUI normalization, active mapped-writer force-lock safety, local-model workflows and complete current surface evidence remain unfinished. Source integration, local checks, hosted production and installed runtime are separate verdicts.

目前已恢復真正安裝、更新同移除驗證，亦要完成現有功能清單。新壓縮流程同獨立 Setup 內容核對已加入主線，但唔代表已安裝執行通過。以下較舊嘅延期及驗證紀錄保留原本來源，唔會代替今次驗收。


## Current source and verification update

The current reviewed source is `1faecd9`. Main `3f3e97c` was pushed and verified. Deployment `38101869288` passed independent checks for 169 live files, 115 article/wiki documents, 4,662 internal references and the exact repository homepage. These counts describe that deployment before this wiki update. The previously fetched wiki revision was `43f17a1f7cd24f4079409d1127bc1d145b1c97da`; the updated sections are tracked by the exact wiki revision in the documentation catalog; publication and runtime acceptance remain separate.

The exact build and installer entrypoints passed for `3f3e97c`, including unsigned status and archive CRC checks. Installed execution, native update and removal remain explicitly deferred by the maintainer. Four Updates controls ran in the mounted GUI without exceptions; portable installation stayed disabled with `INSTALLED_WINDOWS_SQUIRREL_REQUIRED`. Release workflow `38101869261` failed during component extraction and did not publish a release; repair is in progress.

The source-bound `3b9c5b4` receipt verified a full 512 MiB mounted import hash, cancellation of a second 2 GiB file at 1,419,575,296 bytes, reopening with only the completed file and its exact hash, final lock, owned-process absence and hidden-desktop closure. Cancellation latency and the final cryptographic block were not instrumented. PNG GUI decoding remains unavailable; the direct frozen-archive provider passes, while diagnostic source `1faecd9` awaits a build. All 208 feature-delivery rows remain unverified.

Read the [current integration status](../../features/platform/current-integration.md), [full feature documentation](../../features/README.md), [native update controller](../../features/release/native-update-controller.md) and [transfer lifecycle](../../features/storage/transfer-lifecycle.md) for complete behavior and limits. Historical sections below retain their original source bindings and do not establish current acceptance.


Material File Encryptor provides an encrypted Windows Explorer drive, recoverable file history and a Recycle Bin. Use synthetic vaults for verification; existing vaults and installations are not test fixtures.

## Documentation

Complete categorized articles, this wiki and the reviewed historical capture gallery are hosted directly in the [documentation website](https://ding-ding-projects.github.io/material-file-encryptor/). The website documents the separate Windows application and cannot unlock a vault.

## Current continuation handoff, 2026-10-10 UTC

The recorded application integration milestone is `d683213189f9afc199b34f3fae32acab5fa092d5`. Source integration, release publication, deployed documentation and runtime acceptance are separate evidence boundaries.

The verified documentation deployment belongs to source `d683213189f9afc199b34f3fae32acab5fa092d5`, successful documentation run `38044356274` and deployment `6979358841`. Its 52 live files matched the deployment archive byte for byte. The inventory contains 18 complete articles, including two wiki pages, 66 article anchors and 860 checked links. These figures describe that verified deployment, not an unpublished wiki refresh or a later main revision. Fourteen reviewed historical originals retain their source-specific evidence boundaries. Two historical images containing machine paths and an unreviewed historical video are excluded from current public delivery. Original evidence remains privately preserved; removing current delivery does not rewrite history.

Normal [v1.60.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.60.1) targets the recorded integration milestone `d683213189f9afc199b34f3fae32acab5fa092d5`. Its draft and prerelease flags are both false, with four expected downloadable assets. This is release metadata verification, not installed-lifecycle acceptance. Earlier normal [v1.58.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.58.1) belongs to source `4f7497f8`. The independently downloaded native verification payloads belong to normal [v1.54.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.54.1), source `ccde68a8b408e8125896e0cb95cea046d3ae6779`. Do not attribute those downloaded runs to v1.58.1, v1.60.1 or a later main revision.

Both local and independently downloaded native runs observed restore behavior and then stopped at strict process-ancestry checks. That observation does not establish complete native workflow or installed-lifecycle acceptance. Original failed receipts remain retained. The default-off diagnostic root build and its 36 direct checks are recorded at source `b43b4fd`; those checks do not replace actual installation or native workflow evidence.

The browser diagnostic bound to deployment `4f7497f8` completed 41 home-page configurations and retained 42 independently reviewed images, including the partial configuration at its stop. Zero browser audits are finalized. The run stopped at a strict response-body binding check, then completed normal owned browser, listener and hidden-desktop closure while retaining its isolated profile. Category and article browser runs remain unrun. Reviewed pixels alone do not establish the complete 144-configuration browser verdict, accessibility, loaded-response binding or full workflows.

Current installation, the modern interface matrix, mounted workflows, all desktop clear controls and complete browser acceptance remain unfinished. Physical operating-system display scaling remains separate from renderer and browser emulation. This wiki has no executable or installable target; documentation-only editing does not constitute an application build or installer verification.

目前主線、已發佈版本、文件部署同實際執行驗證各有自己嘅證據，唔可以互相頂替。瀏覽器今次完成 41 個首頁配置，42 張圖片已審閱，但正式審核仍然係零。安裝、完整工作流程同其餘配置未完成，保留原始失敗記錄，唔會將部分結果寫成全數通過。

Follow [task issue 1](https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/1), [progress discussion 2](https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/2) and the source repository's HANDOFF.md for current evidence. Keep original failed receipts and quarantined packages. Automatic updates, permanent history purging and broad provider/operating-system certification are outside this continuation.

## Current delivery and unfinished acceptance, 2026-10-10 UTC

Main source `761e5423fa9c6ea1f988428771fc3a537906a665` contains the reviewed per-plan tuple preparation repair from `8b74984bb0e44c00e5a1008009122b497ee85956`. Documentation run `38070180659` succeeded and deployment `6984035573` serves this exact main source. All 52 live files matched the actual deployment archive, SHA-256 `31efdb5b4cca6ba35d250d794b48f4780a27192011818b8ae1a8a8982989b144`. The inventory contains 18 complete articles including two wiki pages, 73 article anchors, 27 HTML routes and 873 checked links. Eight excluded paths returned 404. The stored repository homepage is exactly https://ding-ding-projects.github.io/material-file-encryptor/ .

Normal release v1.70.1 targets `8b74984bb0e44c00e5a1008009122b497ee85956`, with draft and prerelease flags false and four uploaded assets: MaterialFileEncryptor-Setup.exe, MaterialFileEncryptor-0.1.0-full.nupkg, RELEASES and build-provenance.json. Exact root build and installer production passed at that repair source after an earlier unsuccessful build, with 739 archive CRC/decompression entries and 812 privacy entries checked. Release metadata and package production do not establish downloaded installation or runtime acceptance.

The browser run bound to documentation source `b1564bac7cdb6677ff5d9529e65228577d406259` retained 14 complete home configurations and one partial configuration before interruption. Original terminal and normal-closure receipts are missing. A separate post-interruption observation found the recorded process, hidden desktop and listener absent, preserved 2,975 files and retained the isolated profile. Current absence does not establish original normal closure. Category and article runs were not launched; zero browser audits are finalized. Historical 41-configuration and 42-image evidence remains bound to its older source.

Installation, downloaded runtime, the complete modern interface matrix, desktop clear controls, mounted-copy upgrade and transport workflows, full browser acceptance and physical display scaling remain unfinished. Original unsuccessful receipts remain unchanged. Documentation has no executable or installable target, and this wiki edit makes no build or installer claim.
Normal release v1.71.1 targets current main `761e5423fa9c6ea1f988428771fc3a537906a665`, with draft and prerelease flags false and four uploaded assets: MaterialFileEncryptor-Setup.exe, MaterialFileEncryptor-0.1.0-full.nupkg, RELEASES and build-provenance.json. This release metadata does not establish installation or runtime acceptance.

The G per-plan tuple preparation run lh9oaF passed five initial clear-control measurements, then stopped at first matrix sequence 5 with `INVALID_PLAN` caused by duplicate IDs. Zero matrix tuples were accepted. Normal owned recovery and final 51 input pins passed, and 91 originals were preserved. This is a verification-plan stop, not a proven product interface defect. Wider runtime and interface acceptance remain unfinished.
