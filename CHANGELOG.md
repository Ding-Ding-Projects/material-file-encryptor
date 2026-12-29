## Large registry backups and window dragging

Registry backups no longer impose a total byte or object-count quota. Changed backups continue in a verified numbered repository after 1,000 tags. Unchanged parts can reuse preparation work after an interruption. Drag the title or the space around search to move the window.

## Scheduled transfers

Long-running backups can continue while making progress. Startup confirmation returns focus to the control that opened it. The drive selector identifies which drive supports automatic unlock.

# Locked drive layout, 2026-12-29

## Large backups and workspace controls

The previous release raised the encrypted snapshot limit to 1 TiB including history. Sealed parts can be read in place and writes during backup remain queued. Restore validation no longer makes a separate full copy. Drive entries record when they were added. The workspace adds sidebar editing, custom and rainbow tab colours, a compact appearance editor, reversible personal labels, two inspection exports and 121 bilingual answers in 18 topics.


- The unlock form now fits the available panel. In short windows, scroll to reach the list and the last folder action above the status bar. Narrow rows put folder controls below the drive name and state.

# Internet bandwidth limiter named My brother is mad, 2026-12-28

- New: a global **KB/s** titlebar button opens **My brother is mad**, with independent upload and download limits, presets, validation and an active indicator. Zero means unlimited. Settings persist in `bandwidth.json`, and changing a limit resets and wakes the scheduler.
- New: main-process HTTP(S) traffic is throttled, including Docker Hub backup/restore, sharing, updates, catalogues, local-model and server downloads, plus workflow and schedule-source responses. Windows QoS, other apps and CLI child processes are unchanged.
- Verification: validation, scheduling, live changes, byte-identical payloads, persistence and exact menu identity checks pass.

# Resume backups without repacking and show the whole snapshot, 2026-12-28

- Fixed: **Pause backup** now holds at a safe upload boundary and **Resume backup** continues the original publish operation instead of staging, packing and publishing the same work again. Restart resumes still reuse verified registry objects, and packing is skipped when native diagnostics already report an 80 MiB target with an empty queue.
- Fixed: snapshot progress now includes every referenced part, including cache-only parts and parts already in storage. Reopening a drive publishes pending cache-only files into storage; a new regression proves 20 pending files reach storage and read back intact.
- New: the backup stage distinguishes incremental upload bytes from the full snapshot and shows average speed, elapsed time and an estimated time left with hour, minute and second units.

# Open large drives without the recovery state and stop backup refresh flicker, 2026-12-28

- Fixed: unlocking a large drive could write a multi-hundred-megabyte pending commit and then fail while saving the journal because the old 512 MiB metadata bound was too small. The journal now omits the duplicate baseline when it matches the current namespace, reconstructs it on load, and allows up to 1 GiB of metadata. This addresses the failed unlock on the 62 GB drive whose cache journal was already 396 MB.
- Fixed: an interrupted previous session no longer marks the next start as **Recovery required** or skips automatic unlock. The drive still reopens safely from the encrypted journal during a normal unlock, without a separate recovery state.
- Fixed: the Docker Hub backup overview now builds its toolbar, status stage, filters and list once and patches them in place on refresh or polling instead of replacing the whole view and replaying animations. Action messages no longer force a redraw every four seconds. Native core checks pass 90/90 and the focused renderer checks pass.

# Google's Material look and a calmer layout, 2026-12-28

- New: the app window is redrawn in Google's Material Design 3 from one green colour, with solid surfaces and a little glass only on menus and small floating cards.
- New: the rail shows nine Areas and the tab strip shows only the pages of the open Area. The menu button still opens the full list of pages.
- New: drives sit in one list beside the files, with each drive's state in words. **Drives as tabs in the title bar** and **Every open page in one tab strip** under Appearance bring back the earlier arrangement, and **Glass amount** sets how much shows through.
- Changed: every search field is the same filled field with its pattern button, and every page has one title.
- No page or action was removed. Checked on Linux with the app's own runtime and test data; not yet checked on a real Windows drive.

# Pause and resume Docker Hub backup uploads, 2026-12-28

- New: Docker Hub backups can be paused and resumed. While an upload runs, choose **Pause backup** in the backup status panel, the expanded drive row or its right-click menu. Parts Docker Hub already confirmed stay there, the pause survives a restart, and automatic schedules and close-time backups skip the paused drive until **Resume backup** continues with the remaining parts. **Cancel** clears the pause record.
- Added `pauseRegistryStorage`, `resumeRegistryStorage`, `autoBackupPause` and `autoBackupResume` requests, persisted pause state in `registry-sync.json`, a paused stage with Resume and Cancel actions, and drive states that distinguish a person pause from a pause while the drive is in use.
- Checked: focused registry synchronization, prune, panel, stage, automatic-backup controller, validation and verification-dispatch checks pass. The rebuilt package was driven on a hidden desktop at 1196 by 858 with a synthetic upload fixture: Pause backup retained 38 of 60 parts in the paused stage and row, Resume returned to the running stage, runtime errors were zero, and three inspected captures plus artifact hashes are in `out/evidence/task-pause-upload-ui/receipt.json`. A live Docker Hub upload pause/resume and production restart while paused remain unverified.

# Faster imports and visible repository switching, 2026-12-27

- Fixed: native import staging forced a durable flush of the encrypted part and progress journal after every 64 KiB block, making large imports crawl. Writes are now buffered and durably flushed every 16 MiB, while atomic installation and unpublished crash recovery are unchanged. A 512 MiB native import dropped from 15.9 s to 1.75 s, and the managed import test dropped from 29.1 s to about 2.6 s.
- Fixed: the transfer bar called native import jobs Uploading. It now says Importing, matching the fact that the original file stays read-only and the new encrypted copy appears in the drive only after the file finishes committing.
- New: expanded Docker Hub backup rows now show **Change repository…**, and the destination card has its own **Save destination and schedule** button. A drive can be pointed back to an exact repository such as its original one; changing the layout setting alone only affects new drives.
- Checked: native core checks passed 90/90; full lifecycle checks passed, including journal tamper/truncation, crash recovery, large native import and large managed import; focused renderer checks passed 39 plus 61 registry checks with two live-registry skips.

# Opaque menus and Docker Hub drive dialog, 2026-12-27

- Fixed: context menus now size each row to the fitted menu width and use an opaque themed surface, so a narrow New drive menu stays inside the window without horizontal scrollbars.
- Fixed: the Docker Hub drive dialog now draws its own opaque themed surface and backdrop instead of inheriting a transparent glass dialog surface, so Settings controls and the sidebar no longer show through it.
- Fixed: at narrow widths the Docker Hub dialog header stays on one row, the four-step list wraps into a compact grid, and the content scrolls inside the dialog without horizontal overflow.
- Checked: focused menu and dialog suites passed 89 checks plus 6 placement checks. The rebuilt package was verified on a hidden desktop at 360 by 480 and 1180 by 850 with zero runtime errors; captures and hashes are in the local layout verification receipt.

# Unlock large restored drives without replaying everything, 2026-12-27

- Fixed: opening a drive after a large snapshot restore could spend minutes per history commit. Verifying an incoming commit walked every 64 KiB record and repeated the same part availability filesystem checks; each distinct encrypted part is now checked once per sync.
- Fixed: every fresh unlock decrypted every cached commit and replayed the complete history even when the saved journal already matched. The journal now seeds the replay guard, cached commit bodies load only when replay is needed, an unchanged sync skips rewriting the journal, and unchanged local state skips rebuilding the namespace diff.
- Checked: native core tests 90/90, including a 4,096-record single-part commit that now probes part availability once. `--unlock-scale` on 50,000 files: existing cache open 3.0 s before this change and 1.3 s after; fresh-cache restore path 1.2 s, limit 15 s. Controller tests 11/11 and lifecycle tests 30/30.

# Faster unlock for drives with many files, 2026-12-06

- Fixed: unlocking a drive with many small files could take minutes. Three steps on the unlock path looked up each queued or journalled file by scanning every file on the drive: removing stale packing work after the first sync, replaying unsynchronized local edits, and choosing packing work. Each now uses one lookup per pass. On a test drive of 50,000 small files with 20,000 unsynchronized edits, opening the drive went from 37 to 182 seconds (it varied between runs) to about 3.5 seconds.
- New: `MaterialFileEncryptor.Performance --unlock-scale` builds that drive, reopens it and fails when opening takes more than 15 seconds. It failed on the previous code (37.4 seconds) and passes on this one (3.4 seconds).
- Checked: native core tests 85/85.
# Faster sync and history off by default, 2026-12-06

- Fixed: a drive list row and the navigation have a remove button, and an open drive has an Open drive folder button.
- Fixed: the New tab dialog showed an empty list because its search field was wider than the dialog.
- Changed: a partly filled encrypted part is published after two minutes instead of ten, so new parts no longer appear to stall.
- Changed: a repeated sync no longer reads and replays every earlier change again. In a test with 600 changes a repeat sync went from about 960 ms to about 26 ms.
- Changed: the local snapshot history of encrypted files is off unless it is asked for. It hashed every encrypted part after each change and could hold a sync for a long time on a large drive.
- Changed: a new drive starts with file history off. Existing drives keep their setting, and it can be turned on in Storage maintenance. Saved versions and the Recycle Bin still work.
- Fixed: a folder of small files makes one encrypted part per file, and the parts were sent to storage one at a time. They now go 16 at a time. Publishing 3,000 small files went from about 38 seconds to about 6.5 seconds.
- Fixed: a sync after any change looked through the whole drive twice for every file. On a drive of 20,000 files that sync went from about 5.4 seconds to about 0.4 seconds.
- Fixed: after the part size was lowered below 64 KiB, editing a file that still used larger blocks failed with "Block exceeds physical cap".
- Fixed: the helper sent its first status twice.
- Checked: native core tests 85/85, controller tests 11/11 and lifecycle tests 30/30. The lifecycle check that failed before now passes.

# Drive creation and Cheap LFS, 2026-12-03

- Creating a drive while another one is open uses a separate vault session.
- Saving a real-time Cheap LFS mirror queues its first sync. The sync creates a missing destination as an initialized private repository and verifies it before sending encrypted files.
- Explorer copies avoid copying all previously written block references and recounting encrypted parts on each write.

# Current screenshots from the packaged app, 2026-12-02

- Changed: every screenshot in the README now comes from the packaged application built from source `f1900c52`, captured on 2026-12-02 in light and dark themes, at 1280 and 360 pixels and in Cantonese. Each image's hash, viewport, theme and language are in `docs/images/captures/packaged-20261202/provenance.json`.
- New: screenshots of pages that had none: the drive wizard's Backup, Details and Unlock steps, the notice shown when Cheap LFS could not be set up, the Force Lock confirmation, File hosting, the New tab catalogue and every local tool.
- Changed: the images they replace are listed with their original dates, sources and hashes in `design/superseded-captures.md`; the files themselves are unchanged.
- Known: these captures show only the not-signed-in Cheap LFS state and an unreadable Docker Hub status, because verification runs refuse GitHub and Docker Hub requests. Two later fixes (the active tab at the tab strip edge and the unlock dialog review) are not in the images.

# Living vault redesign, 2026-12-01

- New: every drive has its own picture, the same on its card, tab, drawer row and page header. A picture you chose yourself still wins.
- New: Home shows drive cards, and empty places have drawn scenes.
- New: the navigation drawer has a drive search with the regular expression builder, a match count and its own scroll area for a long list. The open drive always stays in view.
- New: every drive has a folder button, in the navigation, on its Home card and in the drive list, that opens its encrypted storage, cache or parts folder. The three are in the command palette too.
- New: Split storage has a guided GitHub sign-in for Cheap LFS: copy a one-time code, open GitHub, approve. It is there before any drive is unlocked.
- Fixed: the Split storage title was shown twice.
- New: Split storage has a location map and share sliders, Docker Hub backup has one large status panel, History has a timeline, and Local tools are grouped cards you can pin.
- New: an alarm covers the window when a Cheap LFS location fails, a storage location is missing or a damaged part is found, and stays until you dismiss it.
- New: dramatic moments for unlock, lock, create, back up, split, restore, delete and undo, with a switch to turn them off.
- Changed: drawer rows are 40 px tall with a mouse and 48 px with touch; they were 62 px.
- Changed: selections, buttons and cards change shape with spring motion. Reduced motion, motion off and low stimulation keep everything still.

# Clear layouts, 2026-12-01

- New: every page has a visible title and one line saying what it is for.
- Changed: the navigation drawer is grouped by task, wraps long names and lists Split storage. Drives are picked in one place per window width.
- Fixed: the Maximize and Close buttons left the window at its smallest width; drawer names and notes were cut between 840 and 1100 px; tool names, long paths and two-language labels were cut; warning text was nearly unreadable in the dark theme.
- Fixed: two-language text showed raw placeholders such as {count} in its Cantonese half.

# Cheap LFS storage location, 2026-12-01

- New: Split storage can keep encrypted files as GitHub release files (Cheap LFS), as a share or as a complete mirror. Each file is at most 1.5 GB; larger parts stay in another location.
- New: Cheap LFS mirrors sync in real time, a few seconds after the drive stops writing, and show upload progress while they sync.
- Every Cheap LFS upload is verified by size and SHA-256, and an upload that does not verify is removed instead of being recorded.

# A restored drive unlocks even when its Docker Hub link fails, 2026-11-30

- Fixed: after restoring a drive from Docker Hub, a correct password could look rejected. The drive unlocked, then linking it to Docker Hub failed, and the dialog showed that failure under the password field. A link problem now appears on the mounted screen with Try linking again, and the password is never asked for twice.
- Fixed: the background backup task was refused as unowned right after the app created it. Windows Task Scheduler saves only settings that differ from its defaults, so the saved task came back without RunLevel, WakeToRun or Enabled, and the app read that as a foreign task for ever. Those absences now mean their defaults, while elevation, wake, another command or another principal is still refused.
- Changed: a background schedule that cannot be registered is reported on the saved destination in Docker Hub storage, instead of failing the destination or a restore's unlock step.

# A detailed restore screen, 2026-11-29

- New: opening a drive from Docker Hub shows the four restore steps, files and bytes out of the total, a progress bar, average speed, files per second, estimated time left, time so far, the object being received, a count for each kind of object, and the folder being written.
- Changed: the restore screen updates in place, so Cancel restore keeps focus and is not replaced mid-click.

# Opening a drive from Docker Hub, and removing a drive, 2026-11-29

- Fixed: restoring a snapshot could answer that it was not found when the list on screen was older than the latest scan. The app now scans again before saying so.
- New: Remove from list in the drive details takes a locked drive off the list, including the first one. Its encrypted folders stay on the computer.

# Docker Hub backups of large drives, 2026-11-29

- Fixed: a backup uploaded everything and then failed at the last step. One drive listed 3,536 objects, 3,488 of them activity records. Backups now leave activity records and version labels out, publishing the list may take up to ten minutes, and a refused request names the status Docker Hub answered.
- New drives created for Docker Hub start with file history off: no automatic saved versions and no activity records. The Recycle Bin still works, and Storage maintenance can turn history on.

# Clear unfinished copies, 2026-11-28

- New: Storage maintenance has Clear unfinished copies. It previews the cache files that no file or saved version uses and no storage location holds, then deletes only those after you confirm. Saved versions are kept.
- Fixed: packing that failed started again by itself and could fill the disk with new copies. It now waits for the Pack action or the next unlock; a backup does not restart it.
- Fixed: copying files wrote one activity record for every write call, so a backup uploaded thousands of tiny objects. Writing a file now records one edit. Records already in a drive stay.
- Fixed: a backup running for a drive with automatic backup switched off showed no progress on the Docker Hub page. It now shows above and below the drive list, with files and bytes.

# Full-size parts during a copy, 2026-11-28

- Fixed: copying a large file into a drive wrote one part of about 1 MiB for every write, so a 6 GB file became about 6,900 files although the part size said 80 MiB. A file being written now fills one part up to the part size.
- Fixed: a drive holding a file of a few gigabytes could not save a repack, so small parts stayed and the Docker Hub backup stopped. The metadata bound is now 512 MiB. An earlier version of the app cannot open a drive once its metadata passes 32 MiB.
- Fixed: a backup that fails while packing now says so instead of showing only the general synchronization message.
- A drive unlocked automatically at startup is also moved to 80 MiB parts when its part size is smaller.
- Existing small parts that belong to saved history stay in the storage folder. Nothing is deleted.

# Material 3 redesign, 2026-11-18

- The whole app follows the new Material 3 design: colour roles from a green seed (light, dark, high contrast and your accent still work), pill buttons, a rounded content panel, Material type sizes, 52 px table rows, rounded menus and dialogs.
- The sidebar is a Material 3 navigation drawer with a New drive button at the top. It keeps the drive and folder tree, so it stays a drawer rather than a narrow rail.
- Every labelled button now carries an icon, in the main window, on Home and on the feature pages. A test fails if a new labelled button arrives without one.
- Docker Hub backup is built for many drives: the running backup sits in one pinned strip, filter chips with live counts (All, Needs attention, Running, Queued, Up to date), search with a regex option, sort, and dense rows that expand in place with every per-drive action.
- Right-click menus have a header for files, an icon on every item, groups with dividers, the Enter shortcut for Open and Delete in the error colour. The drive row menu on the backup page has icons too.
- Settings has an icon for each category, the selected one in a filled pill, and a rounded search field.
- Not yet: Rename, Copy and Open with in the file menu (no handlers yet), a bottom navigation bar on very narrow windows, and the redesigned Home drive cards with banners. See ROADMAP.md.

# File hosting for shared files, 2026-11-18

- New: host your Docker Hub shares as ordinary web links. A setup wizard deploys a small download server on this computer or on an SSH host in one click, with a LAN address, a quick Cloudflare tunnel or your own tunnel.
- Each link has an expiry, an optional download limit and a QR code, and can remove the file from Docker Hub when it ends. The server only stores encrypted data; the browser decrypts with the key after `#`.
- Web link… on every active shared file, and File hosting, Set up file hosting… and Create a download link… in the command palette.
- Not yet: the published server image, SSH and tunnel runs on real hosts, and a sidebar page. See ROADMAP.md.

# Seamless Docker Hub backup, 2026-11-18

- Drives back up to Docker Hub on their own once you are signed in and have read the public repository notice once: about 1 minute after changes, every hour, on lock and on app close with changes waiting, and when the connection returns. Failures retry after 1, 5 and 15 minutes, then hourly. Each drive has its own switch.
- New drives share one repository, `<account>/material-file-encryptor-storage`, created as public if missing; Settings can switch to one repository per drive.
- Old snapshots are removed after every verified backup: each drive keeps its latest 10, one per day for 7 days and one per week for 8 weeks. Only that drive's own snapshots from this PC are touched, and the newest one is always kept. Pruning was proven against Docker Hub with two drives in one repository.
- The Docker Hub backup page shows each repository's tag count against the 1,000 tag limit, and Settings > Backup has real controls instead of placeholders.
- Backing up while the app is closed is not available yet. See ROADMAP.md for what is still open.

# Share a file through Docker Hub, 2026-11-17

- Share via Docker Hub encrypts one file from an unlocked drive with a new key, uploads it to your public `material-file-encryptor-shares` repository and gives you one command, a link and a ready command line. The recipient needs the app but no Docker Hub account.
- Optional passphrase: the command then carries only a wrapped key. File name, size and modified time are encrypted; the registry sees only the blob size.
- Receive a shared file accepts a pasted command, a `material-file-encryptor://` link (registered for the current account by the installer) or `--receive`. Wrong keys, tampering, truncation, unknown versions and foreign hosts are refused without echoing the command.
- Shared files lists your shares, copies a command again, revokes one or all. Revoke deletes the upload by digest and only forgets the command once Docker Hub no longer serves it. Downloaded copies cannot be recalled.
- One real share, receive and revoke of a tiny test file ran against Docker Hub from the development computer; the packaged app flow is not yet proven. See ROADMAP.md.

# Docker Hub drives without folders, 2026-11-17

- Create a drive now offers On this computer or Docker Hub. A Docker Hub drive needs no folder: the app creates its storage and cache folders in its own data area, creates the repository if needed, backs the drive up and turns on hourly sync.
- Open a drive from Docker Hub finds drives already backed up in your repositories and organizations, restores the latest snapshot into an automatic folder and unlocks it. Advanced: choose folder keeps the native chooser.
- New repository picker with search and a regex builder, filters, visibility, last pushed, size and detected drive cards. New snapshots carry the drive name as an optional label, visible to anyone who can read a public repository.
- Fix the Docker sign-in relay so Docker 29 shows its device code instead of refusing a non-terminal. Fix repository listing for a drive whose snapshots come from several devices.
- Not yet proven against a live Docker Hub account or in the installed app; see ROADMAP.md.

# Split storage and mirrors, 2026-11-17

- Spread a drive's encrypted parts across the main storage folder, other folders or disks, and Docker Hub, with weights, copies, size caps and path rules. Every location holds only ciphertext.
- The engine reads parts from those locations transparently and names the location to connect when a part is unreachable. Moves run while the drive is locked, verify every copy before anything is deleted, and never delete the last copy.
- Safety backup is on by default: nothing leaves the main disk until every copy and a final check succeed. Mirrors keep a complete, openable copy of the storage folder in another folder or on Docker Hub.
- Not yet proven in the packaged app or against a live registry; see ROADMAP.md.

# Redesign and required features, 2026-11-16

- Rebuild the desktop window as a dense three-pane file tool with drive tabs, a command bar, folder tree, inspector and status bar, and unlock inside the drive tab. The window now works down to 360 px wide.
- Add the animation and transition editor, token-driven motion everywhere, installation success and failure screens, sound effects with a Settings switch, high contrast and text size.
- Add one-click public Docker Hub backup of current drives. Only the encrypted objects already on disk are uploaded; a public copy allows offline password guessing, so the app recommends a key file or long passphrase. Fix several guided sign-in failures.
- Add the New tab catalog, a much larger regex builder, Base64, live charts, screen recording, a sketch board, a type generator, a virtual disk manager and a Minecraft world generator.
- Rebuild the documentation site around tasks, with full-text search, reading aids, motion that respects reduced motion, and a public features page.
- Not yet proven in the installed app; see ROADMAP.md.

# Encrypted folder image workflow, 2026-10-18

- Add reviewed, locked encrypted-storage snapshots, fixed data-only Docker images, and a separate explicit upload action restricted to existing private Docker Hub repositories.
- Reject unexpected storage content and linked paths; isolate per-vault previews, preserve native encryption, and never upload or retry automatically. Document prerequisites, pending-cache exclusions, and extraction without overwriting a vault.
- Synthetic/mocked tests do not constitute a real Docker Hub upload or restore; those remain unverified.

# Multiple vault sessions, 2026-10-18

- Add an always-visible vault selector, independent native controllers, and separate drive letters, cache/key lifetimes, file/history selections, and transfers.
- Reject overlapping folders, duplicate letters and duplicate private repositories before opening. Preserve uncertain ownership, reject stale session requests, and revoke browser pairing on selection changes.
- Lock one drive or all drives. Quit, updates and Windows session shutdown inspect every vault. Additional vaults return locked with their original storage/cache choices and require explicit unlock after application restart.
- Add focused desktop and native session regression tests. Two simultaneous real WinFsp mounts, busy-lock isolation, independent locks and fixture cleanup passed on Windows at 5b70939d. Installed UI and power-session validation remain separate.

# Ordinary installed icon verification, 2026-10-17

- Verify release 1.823.1 in the ordinary user installation, including 910 payload files, opened physical paths and Desktop/Start menu shortcut targets queried through the existing Explorer desktop.
- Record successful installer exit separately from its failed continuous observer. Preserve the runtime identity-handshake failure and independent absence recovery without claiming continuous observation passed.
- Keep rendered taskbar/tray, complete workflows, fresh-machine installation and capture promotion explicitly pending.

1.823.1 嘅一般使用者安裝已核實，910 個檔案同實際路徑吻合，現有 Explorer 亦確認捷徑指向。原本連續觀察器失敗照實保留，成功退出及獨立復原證據分開記錄；未驗證項目唔會提前打勾。

# Installed product icons, 2026-10-17

- Reuse the folder-and-lock product mark in nine native icon sizes, executable and launcher resources, windows, tray, Setup and updater packaging.
- Verify the package-contained branded updater and preserve its bytes during Squirrel reassembly. Keep pristine auxiliary Setup icon groups and the embedded payload unchanged.
- Preserve a genuine source-bound local packaged-shell capture and exact native icon checks. Installed update and rendered shell-icon acceptance remain pending while the existing application is in use.
- Skip release production on branch-deletion events so archive-backed retirement does not trigger unrelated builds.

圖示唔再借用框架嘅樣貌：主程式、視窗、安裝器同更新器用返產品標誌，封裝重組亦保留原有資源及內容。真實本機擷取同原生圖示核對已記錄；現有程式仍開住，安裝更新驗收照實保留未完成。

# Release package re-proof fixes, 2026-10-16

- The Lock an element panel (and the unlock panel) now enters the browser top layer, so the reveal animation transform and the scrolling content region of the Local access view can no longer crop it at the default window size. Cancel and Create lock sit in a sticky action row and the panel body scrolls inside its own bounds.
- The local mutation journal trusts exactly its own directory through command-line configuration, allows a cold Git start 60 seconds, and tags failures with their stage and reason. The credential rollback keeps the underlying cause instead of replacing it with a generic message. The original failure behind the profile setup message on the release package was not reproduced on a source-run profile and is still unconfirmed.
- A refused personal wording file is reported as a transient status message and notification centre entry instead of a persistent banner. The banner also clears on every view change and after a successful apply or reset, and the extension options page clears its refusal text after the notice expires.
- Information icons are compact: an 18 pixel glyph in a 28 pixel control in the on-surface-variant colour, with an invisible 44 by 44 pixel hit area and an 8 pixel gap to their control. Explanations, keyboard access and localization are unchanged.
- The setup guide look step names the chosen language or appearance instead of its stored value.

呢批修正：Lock an element 面板搬上瀏覽器頂層，唔會再被截走，Create lock 掣固定喺底部；本機變更日誌嘅 Git 只信自己個資料夾，失敗會講明步驟同原因；無效用詞檔案改做短暫通知，轉畫面就清走；資訊圖示縮細、淡色，但點擊範圍維持 44 像素；設定指南嘅外觀步驟會講出所揀嘅名，唔再顯示內部值。

# Inventory: wording drop and private delivery, 2026-10-16

- The required-feature inventory now tracks two more identifiers (109 families per surface, 327 rows): dropping a personal wording file anywhere on a window to apply it, and packaged offline delivery of the documentation site for private repositories.
- Wording drop applies to the desktop app and the browser extension and is recorded as unverified and partial: a built-app drop, refusal of an invalid drop, reduced motion, screen reader announcement and restart persistence are not yet proven on an installed build. The documentation site row is not applicable under a new applications-only rule.
- Packaged private delivery does not apply because this repository is public and its documentation site is hosted. All three rows are not applicable, with the reason recorded.

把兩個要求登記入必備功能清單（每個介面 109 項，共 327 行）：喺視窗任何位置放低個人用語檔即時套用，同埋私人倉庫將文件網站打包成離線程式。放低檔案套用適用於桌面程式同瀏覽器擴充功能，如實記錄為「未驗證、部分完成」，網站按新嘅「只限應用程式」規則記為不適用；私人打包派發因為本倉庫係公開，三個介面都記為不適用並寫明原因。

# Information icons and setup guide, 2026-10-16

- Every capable control in the desktop shell markup, on the website home page and preferences dialog, and in the browser extension popup and workspace now has its own compact information icon immediately before it. It opens a control-specific explanation, guided steps and an isolated sample, and never starts the real operation or reads a live value.
- The desktop app gained a first-run setup guide: language and appearance, a read-only WinFsp and server runtime check, naming a drive and opening the existing create or unlock dialog, and showing the browser pairing code. It saves progress, can be skipped, works from the keyboard and reopens from Help or the command palette.
- The required-feature inventory now tracks the information icons and the setup wizard (107 families per surface). The wizard is recorded as not applicable on the website and the extension.
- Not covered yet: controls that feature modules create after start-up, and any built-app capture of the new surfaces.

每個有功能嘅控制項前面而家都有自己嘅資訊圖示，會開專屬說明、逐步指引同獨立樣本，唔會真係執行操作。桌面程式新增首次使用設定指南，可以略過、儲存進度同用鍵盤操作。啟動後先建立嘅控制項同已建置程式嘅畫面證據仍然未做。

# Installed pairing fixes, 2026-10-15

- The Squirrel hooks now run from the first import of the main module, bound each registry call, and exit under a watchdog, so an update no longer leaves the native host manifest naming the removed version. Every normal start repairs a stale manifest.
- The browser extension keeps "Pairing expired" across worker restarts, learns about a lock or exit within a few seconds, serializes desktop requests so the first Refresh after an idle worker succeeds, and no longer promises a recovery the desktop will not honor.
- The New tab popover filter field keeps room for its bilingual label. The New tab popover captures are replaced by captures of the installed v1.683.1 release.

更新之後原生主機登記會即時刷新，配對過期狀態喺背景程序重啟之後都保留，鎖定同離開幾秒內就會顯示，閒置後第一次重新整理亦唔會失敗。

# Website navigation and reading, 2026-10-15

- Grouped secondary destinations under Explore and existing toolbar/tab controls under Page tools, preserving every capability and shortcut.
- Added a direct documentation action while retaining source access; improved responsive navigation and article reading rhythm.
- Fixed repeated section links and English/Cantonese settings search, including missing translated labels.
- Preserved a compact-grid correction awaiting rebuilt verification. Palette focus restoration and the remaining layout checks are explicitly unfinished in HANDOFF.md.

網站導覽同工具整理成清楚分組，功能同快捷鍵全部保留；文件更易搵，文章更易讀。窄畫面修正已保存但未重新驗證，指令面板關閉後嘅焦點修復仍待完成。

# Material layout, motion and extension workspace, 2026-10-14

- Fixed layout defects found in captures: legend inside its card, full-width table headers, full-width workflow fields, buttons at their own width and help buttons beside the control they explain.
- Completed the Material colour roles from the theme, so focus rings and dialogs no longer fall back to the baseline purple scheme.
- The navigation rail, table rows and help panels now animate between states; reduced motion turns this off.
- Application dialogs follow the interface language in English, Cantonese and bilingual modes.
- The browser extension workspace gained Material tabs, an offline changelog, build source details and a Ctrl+K command palette, then validated exports, setting explanations, a deliberate reset confirmation and tab shortcuts, then a local product name, a contrast-checked accent colour, recent changes with restore and collapsible filters, then its own icon, a local logo, attention modes and a documentation link, then local notes with a guided side-sheet form and bulk export and delete, then scheduled theme and language changes, personal wording and a bundled font, then the complete documentation readable offline, then narration, local support tickets and reviewed screen recording, then safe links in notes and a plain price statement, then the public dim sum catalogue loaded from GitHub on request.

版面、色彩同動態再執一輪：說明掣企返控制項隔籬，焦點框唔再變紫，對話框識講廣東話；瀏覽器擴充功能多咗離線更新記錄、組建來源同 Ctrl+K 指令面板。

# Material conversion sweep, 2026-10-14

- Converted generic controls found in hidden-desktop captures to Material components: tabs, in-field clear buttons, labelled selects, linear progress, disclosure buttons, chevron icon buttons, a navigation-style documentation index and a disabled list for unavailable server targets.
- Message boxes now render as Material dialogs in main-owned windows. Only the dialog window, with its one-time value and a valid button, can answer; closing it cancels; the native message box remains the fallback.
- Added Material easing and duration tokens with entrance motion for views, tab panels, cards, rows and disclosures. Reduced-motion settings turn it off.
- Update reasons are explained in English and Cantonese, and read-only requests no longer hold the application open at exit.
- The shutdown prompt names the unfinished work it waits for, and workflow reads no longer count as unfinished work, so an idle application closes without asking.

介面入面嘅舊式控制項同系統彈窗，換晒做 Material 元件同對話框，並加入順滑動畫。暗色主題、廣東話、雙語同縮放擷取仍待完成。

# Context action targeting and startup readiness, 2026-10-11

- Preserve each context action provider’s resolved target while retaining the original menu anchor, focus and admission checks.
- Paint the explicit initial PIN fields while Material select initializes; disable creation until the current policy is valid and revalidate on submission.
- Correct four platform fixtures without weakening authentication or operation checks.
- Retain the successful 375373a production package separately from these newer source repairs and the incomplete visual/combined verification.

右鍵操作各自保留正確目標，選單遲到亦唔會借錯地方開門。鎖定選项未準備好前唔准建立，提交時再核對。新源碼仍待重新建置及實機驗證。

# Source integration, 2026-10-11

- Admit automatic update candidates through immutable main ancestry before staging or cached-ready restoration. Create normal branch downloads without default promotion, then serialize verified main promotion separately from builds.
- Wire typed image fit, crop, focal points and transforms through current-layer locks and the original persistence, rollback/retry and Undo consumers. Preserve historical rendering defaults until explicit fit selection.
- Add explicit versioned transition-property endpoints, ordered portable rows and a shared preview resolver. Per-property timing, full timelines and rendered interpolation remain unfinished.
- Require pure Material Design 3 on every visible surface. Source/component evidence does not claim current pixels, installed lifecycle or full feature completion.

更新候選版本先核對主線祖先，分支下載和主線預設發布分開處理。圖片控制沿用原有鎖定、儲存及歷史；轉場屬性保留獨立端點和可攜資料。全部可見介面仍須符合完整 Material Design 3，真實畫面及安裝驗收未完成便不冒認過關。

# Typed keyframe inspector and current-layer locks, 2026-10-11

- Added registered Material keyframe controls with explicit time modes, typed numeric units, strict selected-frame movement and19 optional guidance concepts.
- Corrected layer Lock after a rejected motion save: actions now resolve the current row, so history cannot record an ornamental lock on a detached layer.
- 65 focused motion/translation/color/typography checks pass. Real rendering, full motion authoring and installed acceptance remain pending.
- 新增清楚時間模式及數值單位嘅關鍵影格編輯。儲存失敗後鎖定會搵返目前圖層，唔再鎖住舊影子。65項 focused checks通過，真正畫面、完整動畫編輯及安裝驗收仍未完成。

# Color editor and registered server preparation source, 2026-10-11

- Added Material color controls, bidirectional color representations, explicit gamut checks, atomic palette/history changes and optional guidance.
- Added official Java server preparation with bounded host-owned metadata/downloads, cancellation and read-only license review. Corrected retained search and concurrent resolution admission. Server execution remains unavailable.
- 新增色彩編輯同完整色值表示方式；色彩及最近清單一齊保存，失敗會一齊回復。新增官方版本探索同受限準備流程，修正重新顯示時搜尋失效及並行請求超額。未完成真正畫面及安裝驗收，伺服器執行仍不可用。

# Typed typography and workbench guidance, 2026-10-11

Integrated in source `7271108f98e12be41281c0e8e0d5c40a88cd29b3`, delivered as normal `v1.205.1`. Exact-root production passed [run 38131720855](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38131720855). Independent downloaded-package and live-content checks are separate from the source checks below; none proves installed execution or rendered interface acceptance.

- Added typed typography and font controls using registered Material components, existing validation, lock, mutation, history and storage routes, plus optional guidance above the original controls.
- Corrected font-size stepping to start from the effective inherited value. Exposed typography and font rows to the actual scoped enhanced search rather than leaving them outside its consumer.
- Added optional drawing, guide and state-preview workbench guidance. After rejected storage replaces the model, retained selection and guide callbacks resolve the current owned layer, so retry updates the live layer instead of a detached object. Rejected writes retain the draft; original actions remain the sole execution route.
- Verified 60 focused source/component checks covering inherited stepping, enhanced search, font admission, draft clearing, guidance and rollback/retry. Complete English/Cantonese articles and category links are registered for [typography](docs/features/interface/typography-inspector.md) and [workbench guidance](docs/features/interface/workbench-guidance.md).
- Pure Material Design 3 rendered conformance, assistive technology, actual font identity, installed startup/update/restart and full editor/server behavior remain pending. All 105 feature IDs and 210 complete-surface rows remain unverified. Historical captures remain historical; no replacement current capture is claimed.

已整合至原始碼 `7271108f98e12be41281c0e8e0d5c40a88cd29b3`，並以正式版本 `v1.205.1` 交付。根目錄建置同封裝通過上述工作流程；下載套件同網站內容另有獨立驗證，唔代表安裝後執行或畫面已驗收。

- 字體同字型控制改用已註冊 Material 元件，沿用原本驗證、鎖定、修改、歷史同儲存路線，並提供控制項上方嘅可選指引。
- 修正字級加減由有效繼承值開始，並將字體同字型列接入真實範圍搜尋，唔再喺搜尋門外排隊。
- 加入繪圖、輔助線同狀態預覽指引。儲存被拒後模型換咗，重試會重新取得目前擁有嘅圖層，唔會繼續寫舊物件；草稿保留，原本操作仍然係唯一執行入口。
- 60 項聚焦原始碼／元件檢查通過，涵蓋繼承字級、搜尋、字型准入、清除草稿、指引同回復重試。兩組完整中英文章同分類連結已登記。
- 純 Material Design 3 畫面一致性、輔助技術、真實字型識別、安裝後啟動／更新／重新啟動同完整編輯器／伺服器功能仍待驗收。105 個功能 ID、210 個完整介面列全部仍未驗證；歷史截圖唔會扮目前畫面。

# Native sharing lease and cloud delivery continuation, 2026-10-11

Added an explicitly admitted native sharing lease and separately delivered verification DLL. Independent review corrected junction child lifetime, PowerShell receipt encoding and expected-source admission. The first admitted cloud DLL execution passed eight synthetic boundaries; trusted product IPC and a usable provider remain pending. Production uses exact root entrypoints on GitHub Actions. Main 10bfb081 normal v1.192.1 publication and live content are verified separately from complete v1.190.1 downloaded package acceptance. Wiki sections now use validated source names, preserving distinct anchors when page titles match. Current installed updating and full interface acceptance remain unfinished.

# Installation and update repair continuation

Replaced the blocked compiled archive adapter with supported .NET streaming recompression, verified the real Squirrel extractor against an incompressible nested archive, and added exact Setup embedded-package inspection. Updated the bilingual publication inventory. Current corrective installation, real updating and full-product acceptance remain pending.

The verifier now uses native ASAR paths and framework digests in child Windows PowerShell. A real archive fixture rejects mismatched version and source metadata and verifies fixed SHA-1/SHA-256 values without relying on the unavailable hash command. Retained-handle force-lock safety and missing history localization are integrated; their current packaged acceptance remains separate.

# Changelog

## Integrated feature workspace - 2026-10-11

Source integration is in progress. This entry does not identify a released build.

- Added format 3 encrypted blocks and an incremental journal, managed import/export operations, cancellation and selected-file activity interfaces.
- Added shared tabs, grouped navigation, scoped regex search, command palette and notification-center modules.
- Added local access, authenticator, support, language, narration, scheduling, attention, appearance and local-history modules with explicit capability limits.
- Added a bounded local conversion queue and operating-system sandbox contract; unsupported adapters remain unavailable.
- Added official local-model catalog/cache, installed inventory, pull cart, chat and profile integration contracts.
- Added bundled documentation/wiki navigation, safe Markdown, local raster images, changelog filtering and export, plus an official status-client adapter.
- Recorded 208 independent desktop/site feature-delivery rows as unverified rather than inferring full delivery from source modules.
- Added helper-only native status measurements with binary hashes and no current-source, throughput, mounted-drive or GUI claim.

Current packaged runtime, full localization/visual coverage, native mounted workflows, downloaded installation, live status authentication and documentation deployment remain subject to separate verification. Historical release and capture claims are retained under their original source records.

## Installed product branding repair

The desktop package now supplies the existing folder-and-lock mark for executable and shortcut resources, windows, tray, Setup and the embedded updater. Final Squirrel reassembly preserves the branded updater while retaining package and embedded-byte verification. Source checks are complete; installed delivery is tracked in issue #14.

桌面封裝沿用現有資料夾加鎖標誌，涵蓋執行檔、捷徑、視窗、系統匣、Setup 同更新器。Squirrel 最後重組步驟會保留已驗證標誌，原有封裝同內嵌位元組檢查維持不變。安裝交付證據記錄於 issue #14。
