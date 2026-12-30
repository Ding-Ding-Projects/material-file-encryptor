## Personal wording on workspace navigation

On c0bfafc5 a saved mapping could reach the tab's accessible name while its visible text, heading and description still showed the original wording. The repair prioritizes the current workspace labels, observes the drawer's shadow root and treats replacement text nodes as direct updates. At 39e89fd9 nine packaged observations confirmed the visible heading, description, tab and drawer. The follow-up reads delegated accessibility names through the component API and starts a saved file's profile check earlier. Profile and School mode restrictions still apply. Verify the host and inner button names as well as the visible labels.

## Continue a cancelled backup

Issue #55 covers the outstanding live transfer checks. The backup card now retains stopped counts and targets the displayed drive. The service checks completed objects of every size on retry. Protected upload locations stay outside the renderer and the settings file. A simulated restart after an 8 MiB acknowledgement sent only the remaining 85 bytes when the service confirmed the position. Expired sessions, foreign locations and short ranges restarted just the affected object. Verify a real service restart, schedule and restore with dedicated test data before treating those paths as proven.

## Registry continuity and title bar

The latest changes remove the total registry upload quota, add continuation after 1,000 tags, preserve retry hints for unchanged parts and reclaim unused title bar space for window dragging. Simulated tests cover the transition, visibility, restart and restoring an earlier repository. An actual large transfer and production registry continuation remain unverified.

## Background transfer lifetime and startup confirmation

The scheduled task must allow an active transfer to run beyond an hour. The service still expires a stalled transfer. Registration and migration were tested with a simulated scheduler. On a real machine check registration only after the owner enables the switch. Both automatic unlock removal controls use their own confirmation anchor and recheck the selected drive. Do not remove local cache data without a fresh successful review and confirmation.

## Large transfers and backup settings

The second integration adds a separate preview and confirmation for duplicate cache release, retries deferred cache trimming after writes settle, places both inspection exports below backup progress and connects the background switch to the installed scheduler. It also adds an explicit startup drive picker, responsive retention controls, shorter search hints and a visible website reset label.

The native engine passed 100/100 checks. A simulated registry round trip covered 6,400 existing 80 MiB layers (500 GiB) without allocating the payload. This is metadata verification only. Tests for scheduled task ownership and registration used a simulated scheduler. Actual installed scheduling, full 500 GB transfer and restore, physical display scaling and an installed update are outstanding. Keep mounted drives and active transfers intact. See [issue 55](https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/55).

## Large backups and workspace controls

The client previously rejected snapshots above 100 GiB after reporting upload start. The new aggregate limit includes retained history. Native checks passed 96/96. The 140 GiB test uses descriptors, not a live transfer. Verify a real large backup and restore with enough free space and a separate test drive. Preserve active writes and mounts during updates. See the [storage guide](docs/features/storage/registry-sync.md) and [workspace guide](docs/features/drive/README.md).

## Locked drive layout, 2026-12-29

The locked drive now scrolls as one pane with inline details. A separate Details pane keeps its own scroll area. The unlock form and folder actions respond to the space available after docking.

The packaged build from `40eec7ab` passed 72 geometry checks across three window sizes, two themes, three languages and four emulated scale factors. The 862 × 768 docked layout now fits a 418 px form inside a 438 px panel. At 800 × 520 the last folder action scrolls above the status bar. See [the measurements](docs/evidence/locked-drive-40eec7ab.json). The renderer regression also exercises password and key file input, validation and folder selection with a fixture. Physical DPI changes, real vault access and installed updates were outside this check.

The four related test files finished with 44 passes and two failures. Both also reproduce at the previous main revision `420fa55a` with the same assertions. The dock test expects a temporary Settings tab to disappear, and the folder test expects nine rows but gets six. The locked drive, validation, unlock and footer checks passed.

The documentation build passed. Of 30 publication tests, 28 passed. The two remaining assertions also fail at `420fa55a`. One expects every historical image in the allowlist to appear in the current README and one expects an older wiki heading. The new image was present in the generated article and matched the reviewed SHA-256. [Release v1.1234.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.1234.1) points to the tested source.

## Internet bandwidth limiter named My brother is mad, 2026-12-28

The titlebar now has a **KB/s** button on every workspace page. It opens a menu named exactly **My brother is mad**, with independent upload and download limits from 0 to 1048576 KB/s, presets, validation and a filled active state. Zero means unlimited. Settings persist atomically in `bandwidth.json`, and a damaged file reports a warning instead of blocking startup. Changing a limit resets and wakes the scheduler.

The desktop main process wraps its own `fetch`, so Docker Hub backup/restore, registry sharing, updates, catalogues, local-model downloads and server preparation are throttled. Workflow and schedule-source response loops consume the same download budget. This does not change Windows QoS, other apps, Git or Docker CLI child processes, proxy, DNS, adapters, firewall or credentials. It is not an instantaneous throughput meter.

Unit checks cover validation, independent scheduling, live configuration changes, byte-identical payloads, persistence, damaged settings, exact title/button identity and bridge wiring. Packaged verification passes through `out/evidence/task-bandwidth-limiter-ui/receipt.json` at `79f30c09`: the menu opens with exact title **My brother is mad**, saves `64 KB/s` in both directions, works on Settings, reads back through the real preload bridge and `bandwidth.json`, and shows the same values after restart. Both screenshots were inspected with no clipping and zero renderer errors. Artifact SHA-256 values are executable `abb15cc97a8ea052ba7bacd400d0b9c3e8a4f99ce0177addc901eb4c3bf3bdc0`, app archive `4dfeac77302073728ccefe90a36c62b701aa7e705d919d631a8af81d386281cd`, and native host `a2e62e37cb3b98311f781579118740bcd90ea0e0a8159085d48008b5d6fd64d2`.

## Resume without repacking and show the whole backup, 2026-12-28

Pause no longer aborts a person-controlled upload. It waits at the next safe upload boundary with the prepared plan and native snapshot retained, so Resume finishes the original publish call instead of staging, packing and publishing it again. After a restart, Resume starts a fresh synchronization that reuses verified registry objects. Cancel and the automatic drive-yield path retain their existing abort and cleanup behavior. Before packing, native diagnostics are checked; an 80 MiB target with an empty queue and no running pack is left alone. A person-paused operation no longer blocks the normal Quit or update path: locking still yields, aborts and releases that operation's lease, preserving its paused record for the next start.

Native staging progress now counts every referenced part, including parts already in storage and cache-only parts. The upload panel distinguishes the incremental upload from the full snapshot and shows average speed, elapsed time and an hour/minute/second ETA. A new cache-publication regression creates 20 pending cache-only files, reopens the drive, verifies every new part reaches storage and reads all 20 files back intact. The mixed snapshot test proves source-resident and cache-only parts both reach the full progress total. The pause regression proves one publish call, one initial pack, no pack on Resume and no pack on the next unchanged sync.

The full native suite passes 90/90, including mixed snapshot totals and pending cache publication. The focused backup suite passes 87 checks with the intentional live-registry test skipped. Packaged evidence at `5457ddd2` passes through `out/evidence/task-unlock-refresh-ui/receipt.json`: no startup recovery state, stable nodes across repeated refreshes, working Pause/Resume, zero renderer errors, and inspected full-detail screenshots with no clipping. The rendered line reads `68 of 566 files, 11%, 4.7 GB / 45.1 GB, Full snapshot: 140 GB, 2756 files, Average 40.1 MB/s, Elapsed 2:00. About 17 min 11 sec left, estimate`. Artifact SHA-256 values are executable `88ae1c4e20a28faf71ceefb01f41c17bc9cca259f3317b3806f3295b1b11e490`, app archive `b29e7c333c502f452f8fc54e38b71caa8057a23c3ea21e7da609b8ecd0946461`, and native host `0ef5718d1f65dfcd73ba4771659b1da2d951c7bde119f598e955f4858370c931`.

The real 62 GB drive still cannot be opened without its password, so no real-data repair is claimed here. The session UI test also remains unverified because its Playwright browser binary is absent on this host; 26 other session checks passed.

## Open large drives without recovery state and stop refresh redraw, 2026-12-28

The failed unlock on the 62 GB drive was reproduced from its on-disk metadata sizes without exposing its credentials: its journal had a 396,712,514-byte plaintext payload and each failed unlock attempt wrote a 298,339,695-byte pending commit, so the old 512 MiB metadata bound could not fit the next checkpoint. The journal now stores `BaselineMatchesEntries` and omits the duplicate baseline when it exactly matches current entries, reconstructing it on load; the metadata bound is 1 GiB. `test/registry-sync-yield.test.js` and `test/registry-sync-prune.test.js` placeholder packs were also repaired in the previous commit. Native core checks pass 90/90 including large metadata reopen.

The interrupted-session marker no longer sets `recoveryRequired` on startup or blocks automatic unlock, so a normally locked drive does not show **Recovery required**. The Docker Hub backup overview now builds its shell once and patches toolbar, stage, summary, notices, filters and list in place on refresh and polling; action messages no longer trigger a redraw every four seconds. The focused renderer suites pass, including the new source guard in `test/hub-drive-list.test.js`.

Packaged verification passed at `c5076a58` through `out/evidence/task-unlock-refresh-ui/receipt.json`. The real packaged application started with a pre-existing interrupted-session marker and showed no **Recovery required** state. Repeated Refresh clicks kept the same stage, toolbar, search, summary and row DOM nodes, and the real Pause backup and Resume backup controls worked with zero renderer runtime errors. Three inspected screenshots are retained beside the receipt. Artifact SHA-256 values are executable `9f33e85280cbe3d1ec07cbc799476fc57c7aa86622189d97f72f75ab6ea898e0`, app archive `6270d41e65661ba0a5a794adc77bf68444a44ed4fa6b087e8505d805d74cb2db`, and native host `ed2011fe2b3c0ef2bcec561a38a7c1ae6d9e080c5e51d8c284558ec0b360c4d7`.

Still unverified: the rebuilt package has not been installed and opened against the 62 GB drive, and the live backup currently running in the installed `v1.1224.1` copy remains outside this source change until an update is installed. Live Docker Hub upload tests remain separate.

## Pause and resume Docker Hub backup uploads, 2026-12-28

Backups now support a person-controlled pause. The sync service records a validated `paused` object with its progress in `registry-sync.json`, clears it only when a new synchronization starts or Cancel discards the pause, and reports `state: 'paused'` with retained progress while keeping uploaded content-addressed layers on Docker Hub. Resume starts a fresh synchronization that reuses existing local objects and confirmed registry layers instead of restarting from zero; automatic schedules, close-time flushing and the automatic-backup controller skip a person-paused drive until Resume is chosen.

The renderer exposes **Pause backup** and **Resume backup** in the backup status panel, the expanded drive row and its row menu, with a dedicated paused stage and Cantonese wording. The advanced one-off panel also pauses and resumes the selected vault. Requests added: `pauseRegistryStorage`, `resumeRegistryStorage`, `autoBackupPause`, `autoBackupResume`, all validated and dispatched in main. Focused tests covered the service pause/resume/restart/cancel paths, controller skip behavior, stage and panel controls, and request validation; `test/registry-sync-prune.test.js` and `test/registry-sync-yield.test.js` fixtures were updated to report a completed fake pack so they exercise the upload path again.

The rebuilt package passed `build.bat /s` after one transient `npm ci` EPERM failure on the first attempt; the retry packaged 9,620 entries with zero privacy rejections and archive SHA-256 `a2856e94726bd281ed195712050e4023246374529327747f0996e27ea3fc04a8`. The packaged renderer was driven on a hidden desktop at 1196 by 858 with a synthetic running upload: Pause backup called pause for the drive, the paused stage showed Backup paused with 38 of 60 parts retained plus Resume backup and Cancel, Resume called resume and returned the running stage, and the expanded row showed Pause backup with no horizontal overflow. Runtime errors were zero, the owned process exited and the hidden desktop closed. Captures and hashes are in `out/evidence/task-pause-upload-ui/receipt.json`.

Still unverified: a live Docker Hub upload pause/resume and a production restart while paused have not been observed. The user's currently installed app remains the older `v1.1220.1` build until a new release is installed and restarted.

## Faster imports and visible repository switching, 2026-12-27

Large native imports were slow because `StagedImport.Write` called a durable part flush and an encrypted progress-journal flush for every 64 KiB block. Import staging now uses a buffered part writer and flushes both the part and journal every 16 MiB, with final flush and atomic commit unchanged. A 512 MiB native import dropped from 15,924 ms to 1,749 ms, and the managed 512 MiB import dropped from 29,139 ms to 2,602 ms (2,841 ms with background ticks). Core checks passed 90/90. Full lifecycle checks passed, including journal tamper/truncation, abrupt-exit unpublished restart, queued import cancellation, large import and large managed import. The transfer strip now labels native import jobs **Importing** instead of **Uploading**, since the originals stay untouched and the imported encrypted copy appears in the mounted drive only after that file finishes committing.

Expanded Docker Hub backup rows now show **Change repository…**, which opens the destination fields. The destination card also has its own **Save destination and schedule** button. This lets a drive be pointed at an exact repository, such as its original one, rather than only the derived per-drive repository. Repository layout in Settings affects new drives only. Focused renderer checks passed 39 and registry checks passed 61 with two live-registry skips. Built-package verification and the pre-existing `test/menu-placement.test.js` extensions failure remain separate from these source counts.

## Opaque menus and Docker Hub drive dialog, 2026-12-27

Context menus now use an opaque themed surface, size rows to the fitted menu width, and keep the menu inside narrow viewports without horizontal scrollbars. The Docker Hub drive dialog uses a native shadow `<dialog>` with its own opaque Canvas/CanvasText surface and backdrop scrim, so glass themes cannot let Settings or the sidebar show through. At widths under 700 px the header stays on one row, the four-step list becomes a two-column grid, and the frame scrolls inside the dialog instead of overflowing below it.

The rebuilt package was checked on a hidden desktop with an isolated verification profile. At 360 by 480 the real navigation drawer opened the New drive menu with a 344 px surface, no horizontal overflow, and an opaque background. The Docker Hub drive dialog was mounted over Settings with a synthetic sign-in and catalog fixture at 1180 by 850 and 360 by 480: its background was `color(srgb 0.92 0.92 0.92)`, the backdrop was `rgba(0, 0, 0, 0.48)`, the narrow header was 52 px tall with the close button inside it, the frame ended at 448 px inside a 461 px dialog bottom, and no scroller had horizontal overflow. Both owned processes exited, the hidden desktop closed, and the renderer recorded zero runtime errors. Three inspected English captures and artifact hashes are in the local layout verification receipt. No live Docker Hub request was made. Other languages, dark/glass theme tuples, physical display scales, and the user's installed copy remain unverified. Focused menu and dialog suites passed 89 checks plus 6 placement checks; `test/menu-placement.test.js` still has its pre-existing `extensions needs a catalogue description` failure when the whole file runs, and `test/documentation-platform.test.js` retains its pre-existing failures. The original storage-failure cause and original delete-operation terminal status remain unverified.

## Faster unlock for restored large drives, 2026-12-27

A large restored drive in the installed app's data showed the unlock cost without exposing its password: source storage held 969 encrypted parts (about 75 GiB) and 18 commits totalling about 372 MiB, while the empty cache journal and two cached commits showed that an earlier unlock attempt had not finished verification. Native sync checked encrypted-part availability from the filesystem for every 64 KiB record, repeating the same checks millions of times in large commits. `VerifyComplete` now shares part availability across a sync and checks each distinct encrypted part once.

Fresh unlocks also decrypted every cached commit and replayed the complete history even when the journal's recorded namespace already matched. Opening now seeds the replay guard from the journal's known commit set, loads cached commit bodies only when a replay needs them, skips rewriting the journal when nothing changed, and skips rebuilding the namespace diff when local entries match the saved baseline.

Native core tests passed 90/90, including a 4,096-record single-part commit that now probes part availability once. Controller tests passed 11/11 and lifecycle tests passed 30/30. `--unlock-scale` on the 50,000-file fixture measured 3.0 seconds before the change and 1.3 seconds after; the fresh-cache restored snapshot path measured 1.2 seconds against a 15-second limit. The installed app's real large restored drive still needs an unlock check with its own credential after updating; that is not verified by this fixture.

## Pause and resume Docker Hub restores, 2026-12-27

Large Docker Hub drive restores now have **Pause restore** and **Resume restore** controls. Pausing stops the active transfer while keeping the staging folder and already verified downloaded files; resuming skips those verified files and continues with the remaining objects. A paused restore record survives closing the dialog and restarting the app, and choosing the same repository snapshot resumes it. Cancelling removes the staged data and any empty drive folder created by that restore. Source tests cover pause/resume through the real registry client and fresh request handler, pause/cancel cleanup, the renderer flow, and the dialog controls.

The rebuilt desktop package was exercised on a hidden desktop through the actual built dialog with a synthetic restore API fixture, because verification profiles block live Docker Hub providers. At 1196 by 858 it showed **Pause restore** and **Cancel restore** pinned in an opaque sticky action bar while the progress details scroll. Pause stopped at 20/96, Resume continued from 21/96, a second pause at 24/96 survived a fresh packaged launch and resumed at 25/96, and completion reached the unlock step. Both processes exited, both hidden desktops closed, and the renderer recorded zero runtime errors. Five captures and hashes are in `out/evidence/task-restore-pause-ui-final/receipt.json`. A live Docker Hub restore through the production provider and production main-process pause persistence remain source-tested only; the built run used the synthetic renderer API fixture.

## Bundled font retry, 2026-12-27

Bundled font staging now makes four bounded attempts for transient HTTP statuses and network errors while keeping caller cancellation immediate. Focused `bundled-fonts` and `font-proof` checks passed 8/8. The documentation-site workflow for `f1364092` succeeded, and the earlier red run remained recorded.

## Batch deletion and Recycle Bin choice, 2026-12-27

The drive toolbar now offers the existing recoverable Delete action and a separately confirmed Skip Recycle Bin action. Selected IDs use one bounded native request and one journal flush rather than serial per-file renderer requests. Skip Recycle Bin omits new deleted-entry snapshots; earlier saved versions remain in History under existing retention settings, so this is not secure erasure. Native core and mounted-host regressions cover partial batches and retained history.

The selected-file path now also resolves batch IDs in one collection pass, caches encrypted-part counts by entry version, and builds the status file list in one pass instead of recursively enumerating the vault. Core tests passed 89/89, including cache refresh after an edit and unchanged per-folder enumeration order. The isolated mounted self-test passed all checks; an earlier run during concurrent native tests failed before this rerun and was retained separately.

The rebuilt packaged app at source `f1364092` passed the full delete UI check in English at 1196 by 858. Ordinary Delete moved both selected files to the Recycle Bin. Skip Recycle Bin removed both without creating Recycle Bin entries and retained two earlier versions for `skip-a.txt` and one for `skip-b.txt`. The final mounted status was healthy, runtime errors were zero, and both confirmations used the two-key flow. Four captures and a receipt with artifact hashes are in `out/evidence/task-delete-ui-final/`. Keyboard-only interaction, accessibility, all language/theme/scale tuples and built partial-failure reporting remain unverified. The original storage-failure cause and original delete-operation terminal status remain unverified.

## Restore retry and GitHub repository setup, 2026-12-09

The verification isolation follow-up also blocks real-provider methods at the shared transport boundary and disables automatic backup, sharing and file hosting in test profiles. Loopback registry synchronization receives no live authorization, retention-date or tag-deletion callbacks. The verification, pruning, registry, sharing and automatic-backup checks passed 56 with one real-loopback-server skip. The earlier five pruning failures came from a stale fake packing fixture, which now supplies a completed test pack without changing production packing. The updated candidate still needs a packaged isolation check.

The packaged application at `162a42d43a73848613e2748bc3d22c3e61dab9ff` passed isolated checks of the actual title-bar close control. With no drive work in progress, the owned window changed from visible to hidden. During a task-owned native drive mount, the control showed the keep-open prompt and the mount completed; the fixture was locked afterward, its vault file remained, and its recorded processes and hidden desktop closed. These checks did not use or interrupt the existing installation. Full desktop restart after a real registry restore remains unverified.

Commit `162a42d43a73848613e2748bc3d22c3e61dab9ff` built successfully. In the packaged application with an isolated profile and loopback registry option, account status, account recheck, and drive-catalog requests were all rejected before reaching a real provider. The fixture processes exited and the hidden desktop closed. Normal-profile dispatch is covered by the focused test; a dedicated isolated catalog transport remains unimplemented.

The isolated verification endpoint previously permitted account and drive-catalog methods that still used the real Docker Hub provider. The current change blocks those real-provider methods in test and verification modes, including when the loopback transport is configured; normal profiles retain their existing path. A focused dispatch regression verifies both boundaries. A dedicated isolated catalog transport is not yet implemented, so verification-mode catalog and account actions are intentionally unavailable. Build and packaged verification remain pending.

The directly affected Cheap LFS Cantonese article now retains the exact identifier template from the English article; its translation binding is updated. The broader documentation translation inventory has pre-existing gaps and remains unverified.

Commit `01a5a4a61d1991858300557a8bfd6d2dbd7a2106` built successfully. In an isolated built-app fixture, invoking the real window-control route during a native test-drive mount showed the keep-open prompt, and the test drive completed mounting before it was locked and its fixture vault retained. A separate settled idle check verified the owned window changed from visible to hidden after the same close route. Both fixture desktops were confirmed closed after their recorded processes exited. A literal title-bar click and a full desktop restart after registry restore remain separate checks.

The wiki update was pushed and read back at `5cd393caf7e53c401d94afddf016ff465defac6d`. Its checked-in site copies match the wiki blobs; verify the deployed site after this source update is pushed.

A source-level reproduction found that the close-button request counted itself as foreground work, making an idle close show the busy prompt. The current source routes only the validated close action outside that counter while retaining stale-session validation; genuine restore, switching and foreground work still block closing. Nineteen focused close and session tests passed. An earlier isolated renderer-close experiment was inconclusive after its renderer disappeared; its task-owned fixture mount was released, vault file preserved, recorded processes exited and hidden desktop closed. The updated built close-button path remains unverified.

The built application was also exercised with two task-owned native test drives: one stayed mounted while the other was locked, selected through its Home card, and removed through the real confirmation. The selected first drive stayed mounted, the second disappeared from the session list, and both fixture vault files remained. The first fixture was then locked; the recorded processes exited and the hidden desktop closed. This check used an isolated profile and did not touch existing user drives.

Commit `fc04856299103652a247a109fa3e091d398503a7` built successfully and its release workflow passed; normal release `v1.1135.1` targets that commit. An isolated built-app check opened the visible Home card for a task-owned locked test drive, exercised its actual confirmation, removed it from the list, verified the drive was forgotten and remained locked, and confirmed a sentinel file remained in its storage folder. Its recorded processes exited and hidden desktop closed. A separate earlier confirmation-inspection desktop is empty with its recorded processes absent, but closure could not be confirmed by the supported transports; retain its private lifecycle evidence for recovery. An actual non-selected target while another drive is mounted remains covered by focused routing tests rather than an integrated desktop check.

A follow-up corrected the existing removal route to check the requested drive rather than the selected drive. This lets a locked Home-card target be removed while another drive remains open, while still rejecting mounted targets and global busy work. Two focused routing checks and three Home-card checks passed; the updated candidate still needs a built interaction check.

Commit `6618cbc62015dee8f8f27eff8facc4a51ffc20f9` added Home-card removal and built successfully; the package privacy check rejected no entries. A built component fixture with synthetic drives showed Remove from list, sent the locked card to the correct removal hook, disabled mounted and busy cards, rendered the Cantonese label, and kept the control within a 360 by 480 viewport without horizontal overflow. The fixture did not remove a real drive or exercise the final confirmation. The recorded processes were later confirmed absent and its hidden desktop closed. Full integrated interaction and design review remain open.

Home drive cards now offer Remove from list through the existing per-drive confirmation and removal flow. It is disabled for mounted, busy or recovery-needed drives and keeps the stored files. Focused source checks cover the target session, disabled states, status changes and Cantonese label; the built interface and removal interaction remain unverified.

A read-only authenticated registry scan completed. A bounded real encrypted snapshot was restored into an owner-restricted task fixture without mounting it. A newly created request service reused that same local copy without another registry authorization; a separate new process also reused its persisted receipt with zero provider calls. The source snapshot was not changed. This verifies real provider restore and service-level recovery across processes, but not a full desktop restart and unlock.

A packaged browser check using synthetic accounts and services verified organization search, organization selection, repository search, repository selection, and passing the chosen public visibility to the create service. Both public and private options were present; no actual repository was created. Its recorded processes were absent and its hidden desktop closed. Separately, the packaged GitHub CLI resolver reported a signed-in account with release-write access, and the read-only service returned 31 personal repositories and two organizations. Real in-app login and creation remain unverified.

The earlier release run for `d7f0714d` failed on a GitHub API timeout; the later `be8c3d3f` release run succeeded. Release `v1.1130.1` is a normal release targeted at `ebe6a216a3a58f8c9af98ace59c9a535857367ed` with five assets, while its workflow was still in progress at the last check.

A packaged-dialog check with a simulated provider issued one unlock despite repeated activation, showed progress, kept the dialog open during the pending request, blocked Escape, and reached its mounted stage after the simulated response. The screenshots were taken during transitions and are not accepted as visual evidence. The owned hidden desktop and processes closed. Two additional close-handler checks verified a pending operation keeps the main window visible, repeated close attempts do not stack prompts, and an unavailable busy check fails safely. Actual main-window close during a real restore remains unverified.

The `d7f0714d3976255b853925a85e3454ed834315c6` release run failed because a GitHub API request timed out while listing releases (`GITHUB_CLI_OPERATION_FAILED`); packaging checks had passed. The later `be8c3d3f4d2a8eca2f079274c5ca12b45de6521b` release run was still in progress when checked.

Commit `d7f0714d3976255b853925a85e3454ed834315c6` was pushed to the default branch and its local package build passed with 9,466 package entries checked and none rejected. The packaged restore model bytes matched the source. Using the packaged native host and task-owned drives, one isolated fixture selected an already mounted copy without another unlock, and a second rejected an incorrect unlock, changed the selected session, and retried successfully in the original session. Both fixtures were locked afterward and their packaged host processes exited. Registry responses in these fixtures were simulated; these checks do not establish real registry restore, desktop interaction, or provider sign-in.

A retry-session reproduction showed that changing the selected vault after an unlock failure could send the retry to a different session. The current source remembers and reselects the intended session, and refuses a link retry if the restored drive is no longer mounted. Forty-two focused restore checks passed. A native host fixture created and mounted a task-owned test drive, selected its existing session with no second unlock, preserved its actual drive letter, and locked it afterward; the registry restore response was simulated, so this is not a real Docker Hub restore or full desktop interaction. The `4859576a` package build failed during finalization because a file was missing in its temporary package tree; the file exists in `node_modules`. The native host compilation had completed, but a complete package for that candidate was not produced.

The default branch at `a2753d02e5ebd4b8b7ee02c81d46f9e4c5abf978` built successfully and produced normal release `v1.1126.1` with five attached assets. A hidden-desktop capture of its Cheap LFS wizard showed the sign-in and retry actions within the visible dialog; its isolated profile reported the GitHub CLI unavailable. The task-owned processes were absent and the hidden desktop closed. Real sign-in and creation remain unverified.

A subsequent source review reproduced a duplicate-unlock attempt when the same restored folder was already mounted in another vault session. The current change selects the matching mounted session, checks selection readback, and stops before unlocking when state or selection cannot be verified. Thirty-nine focused restore and request checks passed; the new candidate still needs build and real mounted-session verification.

Current scope: stop duplicate restore/unlock work, make the in-flight state visible if the user closes the dialog or main window, and provide an in-app GitHub repository browser for Cheap LFS with organization selection and explicit repository visibility.

Source changes now present on `main` in the primary checkout:

- Docker Hub restores write a private local receipt after a complete automatic restore. A retry searches for that exact repository and snapshot, checks the local vault identity, reuses the existing folder and skips the download. A manually chosen parent still creates a separate folder. If the local reuse receipt cannot be written, the completed copy is kept and exposed to the user.
- The restore dialog blocks duplicate restore/unlock submissions, blocks Escape and its close control while work is running, shows unlock progress, and checks whether the chosen local path is already mounted before sending another mount request. Window close and Quit stay visible while restore or mount work is in flight.
- Cheap LFS settings and the new-drive wizard now use an in-app GitHub repository browser. It lists the signed-in account and authorized organizations, has separate repository and owner search controls, and uses the existing assisted GitHub CLI device login. Repository creation chooses private or public visibility and verifies the created or existing repository's name, visibility, write access and default branch before selection.
- New repository visibility is retained by Cheap LFS configuration; existing saved Cheap LFS entries remain private by default.

Acceptance is still open. Focused source checks passed: 100 of 101 checks passed with one platform skip, and a later 45-check run covered paging, visibility and restore behavior. The real GitHub CLI returned 31 personal repositories and two organizations through the new read-only service after fixing its incompatible pagination flags. No real repository was created. A complete package build, packaged Windows interaction, restore against a real Docker Hub account, in-app GitHub CLI sign-in, repository creation/readback, current screenshots and design-board review remain pending. The previous package build was stopped after source changes superseded it, and the hosted design tools were unavailable. Existing captures show an earlier application build.

The first release, `v1.1124.1`, was published for `164596d4adf3da62a8912da2cb0a022ecb3e1b52`; the documentation deployment completed and the updated articles returned HTTP 200. A packaged baseline opened on an isolated hidden desktop and its owned processes were closed, but three targeted wizard attempts did not reach the requested controls. The existing installation is running version `1.1003.1`; an applied update has not been verified.

An authorized read-only organization lookup found more than 200 repositories. The follow-up changes add bounded Load more controls to both lists, preserve each search across loaded results, and reject late responses from an earlier signed-in account. A real lookup returned 200 repositories followed by 43 more, without overlapping IDs. Forty focused browser and split-storage checks passed. This follow-up still needs its own package and built-interface verification.

A later isolated hidden-desktop session reached the actual Cheap LFS wizard in the packaged baseline. Its sign-in illustration consumed most of the dialog and pushed controls below the visible area; the session recorded one page error. A source change moves the panel stylesheet into its shadow root, but its cause and the repaired layout still need verification in a newly built package. The earlier capture is not proof of the repair.

The follow-up was committed as `4fdf852724036c30573f063f29fb04e61a9c5c2c`, pushed to the default branch, and built successfully. A hidden-desktop screenshot still showed the illustration pushing sign-in actions below the initially visible dialog. Its task-owned processes were subsequently stopped and the hidden desktop was closed. A further source change hides the decorative illustration in this wizard and compacts the card; it still needs a fresh build and visual interaction verification.

Next: build the latest candidate and exercise the actual restore and repository-browser controls on an isolated desktop. Record unavailable authentication or desktop proof without marking the related roadmap items complete.

## Slow unlock on drives with many files, 2026-12-06

Opening a drive with tens of thousands of small files took minutes. The cause was three lookups that scanned every file once per queued packing item or journal frame (`VaultEngine.cs` stale packing cleanup in `SyncAsync`, `VaultEngine.Journal.cs` update replay, `VaultEngine.Packing.cs` work selection). They now use a set or dictionary built once per pass. Journal replay keeps a path-by-id index that is updated on create, delete and rename and checks every hit, falling back to a scan on a miss.

- Measured with `MaterialFileEncryptor.Performance --unlock-scale` (50,000 files, 20,000 unsynchronized edits): 37.4 seconds before, 3.4 seconds after. An earlier run of the same fixture took 182 seconds before the fix.
- Native core tests: 85/85.
- Not yet checked: unlock time in the installed app, the private Git transport path, and the lifecycle and controller suites.
- Remaining cost on the test drive: the controller runs a second synchronization right after opening (about 1.3 seconds). It also wires the hydration and split-storage hooks, so it was left alone.
## Redesign and new feature pages: hand-off for testing on a real Windows PC, 2026-12-04

Everything below is on `main` at `5b68484` and was tested only on Linux with unit and source tests. None of it has run on Windows, in a packaged build or against real VMware, VirtualBox, Hyper-V, Minecraft or Docker. The next person should test each item on a real Windows 11 PC and record the result here.

### Build and install

1. Build with `build.bat /s`, then package with `build-installer.bat /s`. Check that every generated `Setup.exe` reports `NotSigned`.
2. Run `scripts/verify-local.ps1`.
3. Install over an existing installation through the normal updater or `Setup.exe`. Record the existing version, settings and drive list first, and confirm they survive.
4. Before reporting, read the actual Windows release delivery and documentation runs for `0b63811`, `96864c3`, `c55f2a8`, `3172421` and `5b68484`. They were still running or not yet read when this was written.

### What to test

- **Look and motion.** The design references are in `design/material-polish-2026-12/` (open the `.dc.html` boards; `HANDOFF.md` there lists them). Walk every page and dialog in light, dark, compact and high contrast, with motion on, reduced and off, and with the Windows "show animations" setting off. Take a screenshot of anything that still looks rough or does not match its board.
- **Menus.** Right-click a file, the workspace, a tab and the tray icon; press Alt for the menu bar; open every dropdown. Each should open with a filter field and a pattern builder, keep quick switches and sliders live, and close with Esc back to its button.
- **Lock this element** (`src/renderer/features/access/lock-wizard.js`). Right-click a button, choose Lock this element, and step through every policy: PIN, password, both together, password plus authenticator, PIN plus authenticator, and all three. Then unlock it by clicking, keyboard, shortcut, command palette and screen reader. Every route must ask for that element's own credentials. Check that the wizard sits beside the element at every window size.
- **Virtual machines** (`src/renderer/features/vm-manager/`, `src/features/vm-manager/`). With VMware Workstation and VirtualBox installed, create Windows Server Core as a domain controller and Ubuntu Server. Check the downloads and checksums, the one administrator prompt, the health checks, the snapshots and the show-once sign-in. Then stop, start, reconfigure, restore and remove. Cancelling the administrator prompt must change nothing. Machines the app did not create must never appear or change.
- **Extensions** (`src/main/extensions-host/`, `src/renderer/features/extensions/`). Load the built-in extensions, add one from a folder, change its permissions to trigger consent, hit the time limit, turn the master switch off, and run its file action from the file menu.
- **Virtual disks** (`src/renderer/features/virtual-disks/index.js`):
  - Quick pack: drop a folder of mixed files, pause, cancel, fill the disk until it grows by itself, and verify the result.
  - Chains: create a child, test the chain, merge into the parent and into an older ancestor.
  - VHD Sets: create a set, take a checkpoint, then attach, apply and delete it.
  - Dev Drive: check the requirements, then create a trusted Dev Drive.

  Record which route ran: VirtDisk API, the Storage module or DiskPart.
- **Whitelist** (`src/main/whitelist-approval-server.js`, `src/features/server-manager/whitelist/`). On a Paper server running as a local process in online mode:
  - Switch the whitelist on and allow visitor approval. Allow the approval page through the Windows firewall when Windows asks.
  - From a second device, get a code, join once (you will be refused), and confirm you are added and can then join.
  - Confirm banned players, operators and an offline-mode server are refused.
- **Sketch board** (`src/renderer/features/drawing/index.js`). Draw with all eight pens using a mouse and a pen tablet. Check the thinning and the fountain nib, Shift snapping, the palette, opacity, shrinking the toolbar, and that PNG and SVG exports match.
- **Tour, accessibility tools, update coming soon.** Run Take a tour from Help, Settings and Ctrl+Shift+F. Open the accessibility tools while a drive is locked. Watch a build go through waiting, running, failed and published.

### Known state

- These test files already fail on the commit before these changes and still fail the same way: clear-layout, desktop-home, dock-workspace, rail-status-render, ui-renderer, protect-pages, destructive-actions-audit, documentation-translations, board-settings and inline-unlock-browser. The full suite was not run.
- The motion audit allowlist now has six entries. The visitor approval page runs in a visitor's own browser with a strict content security policy, so it cannot load Material Web.
- Visitors approve themselves differently from the design board. The board put the code in the server's turn-away message, which a server without a plugin cannot do for each player. Instead, the visitor gets the code on the approval page, and their next refused join proves the account.
- The branch `wip/lock-wizard-and-vm-manager` on GitHub is superseded by `0b63811` and can be deleted.

## Cheap LFS storage location, 2026-12-01

Added a `cheaplfs` location kind to Split storage: `src/main/split-storage/cheap-lfs-location.js` (GitHub release client, share adapter and real-time mirror sync), wired through `config.js`, `planner.js`, `service.js`, `ipc.js`, the renderer model, copy and panel, and `SplitPlacement.IsRemote` in the native engine. The token comes from the bundled GitHub CLI's active account through `captureActiveForgeCredential` in `forge-transport.js`.

Verification: `test/split-storage-cheap-lfs.test.js` (9 tests) plus all split storage and forge transport tests pass, 65 in total. The real-time delay and the planner's 1.5 GB rule were each broken on purpose and their tests failed. The native core compiles with .NET SDK 8.0.424 in a copy without `global.json`. Not verified: the pinned SDK 8.0.425 build, the native test suites, an installed build, and any request to the real GitHub API.

## A restored drive unlocks even when its Docker Hub link fails, 2026-11-30

Reported: after restoring a drive from Docker Hub, the dialog said the password was wrong although it was correct.

Cause, proven from this computer's own data rather than guessed: the drive had unlocked, and the failing step was the Docker Hub link. On the same machine the scheduled task `MaterialFileEncryptor.RegistrySync` exists, and `schtasks /Query /XML` returns it without `RunLevel`, `WakeToRun` or any `Enabled` element, because Task Scheduler saves only values that differ from its defaults. The ownership guard required all three, so every registration after the first was refused as "a background task exists without matching ownership". A row in `registry-sync.json` carried that exact incomplete-registration error on a drive whose cache proved it had unlocked. The dialog then put the link failure under the password field, where it reads as a rejected password.

Changes: absent `RunLevel`, `WakeToRun` and `Enabled` now mean their defaults, while an explicit elevation, wake, different command or different principal is still refused; a registration failure is recorded on the saved destination instead of throwing; a link failure after a successful unlock stays on the mounted screen with **Try linking again**; the storage page names the registration problem.

Verification: `registry-background`, `registry-sync-service`, `registry-sync-progress` neighbours, hub drive flow and dialog tests pass, including regressions for the default-elided task, the deliberate ownership refusals, the link-failure outcome and the mounted-screen message. The fixed function was run against this machine's real task XML: it verifies, rewrites the ownership marker without `pending`, and reuses the task on the next call. Not verified: a real restore and link in an installed build, and execution of the scheduled task.

Seen, not changed: `test/registry-sync-progress.test.js`, `registry-sync-prune` and `registry-sync-yield` fail identically at `2052dbe` because their fake host has no packing request; that failure predates this change.

## Detailed restore progress, 2026-11-29

The registry reader reports the file list before the first transfer and bytes as they arrive; the restore reports its step and counts; the dialog shows them in English, Hong Kong Cantonese or both.

Verification: hub drive, dialog, restore view and registry storage tests pass (one real-registry test skipped). The dialog was rendered in a hidden browser with sample figures at wide, narrow and short sizes, with no page errors and no horizontal overflow. Not verified: a real restore from Docker Hub, a packaged build, or an installed update. Twenty tests in registry sync, login relay, delivery surface and archive localization files fail the same way without this change.

Seen, not changed: in the narrow bilingual layout the dialog title wraps into a tall column.


## Snapshot lookup and drive removal, 2026-11-29

Reported: no snapshot found for the repository `lenovo-storage`. Read anonymously, that repository held two snapshots, and the application’s own catalogue and reader accepted both (latest: 10 objects, about 539 MiB). The exact on-screen message was not captured; the repaired path, a restore refused because the scan on screen was blank or older, is an inference.

Change: a restore whose snapshot is missing from the current scan scans again first; drives can be removed from the list, and the first drive is forgotten without touching files.

Verification: hub drive, vault session and drive list tests pass; controller checks pass; the built helper refused to forget an unlocked drive, forgot a locked one and kept its files. Not observed in an installed build. Tests needing the unavailable desktop automation tool and the destructive action audit fail as before this change.


## Built application verification and closeout, 2026-11-29

Source `868a2e286a3d2f785193286fe9257a402019b70e`: `build-installer.bat /s` exited 0; the helper’s mounted self-test passed; a throwaway mounted drive passed 7 of 7 checks (700 MiB held as 9 parts of at most 80 MiB, no activity records with history off, one edit record with it on, identical content after lock and unlock); the packaged application on an isolated verification profile passed 5 of 5 interface checks for drive creation, the new storage controls and the history switch.

A script using the application’s own publication modules sent an affected drive’s encrypted storage (48 objects, 3.4 GB) to a dedicated public test repository, read the manifest back and removed that snapshot; an anonymous check then listed no tags. The empty test repository remains.

Release v1.971.1 is a normal release from that source and was marked latest.

Not observed: an installed update to that release, a Docker Hub backup started from the application, and removal of real leftovers through Clear unfinished copies. Pre-existing failures remain: publication language workflow, two native lifecycle checks, registry synchronization tests whose fake host has no packing request, symbolic link tests.

## Docker Hub backups of large drives, 2026-11-29

Observed: a live backup uploaded its objects and ended `incomplete (stopped while verifying the upload)`. The manifest would have named 3,536 layers, 3,488 of them activity records. No HTTP status was recorded, so the cause (refusal or the two minute request limit) is an inference.

Change: the snapshot plan leaves `activity/` out; manifest publication allows ten minutes; refused requests carry their status into the message; new Docker Hub drives start with file history off.

Verification: native core checks 80/80, controller and retained handle checks pass; related desktop tests show no failure that main lacked. Open: a completed live backup on an installed build.


## Clear unfinished copies and backup progress, 2026-11-28

Added **Clear unfinished copies** (preview, confirmation, engine refusal while packing or synchronization is busy), a packing attempt that failed no longer restarting by itself or from a backup, one edit activity record per writable handle, and running backup progress for any drive above and below the Docker Hub drive list. Design and decision on history-only parts: `docs/features/storage/part-reclaim.md`.

Observed read-only on an affected computer after release v1.969.1: a new drive held its copied data as 44 parts of full size. Its first backup listed 3,536 files, of which 3,488 were activity records.

Verification: native core checks 79/79, controller checks and the retained handle checks pass. Related desktop tests show no new failure besides two that depend on a locally generated, ignored documentation catalog. A separate review found two defects in the first version of the clearing action, both fixed. Open: none of this has been observed in an installed build.

## Full-size parts during a copy, 2026-11-28

Branch `ai/fix/20261128-full-size-parts`. Reported: a 6 GB file became about 6,900 parts of 1,025 KB although the drive showed an 80 MiB part size, and the Docker Hub backup of that drive failed.

Cause: every filesystem write sealed its own part. Packing after close then failed on the affected drive: its journal was 27 MB, and adding one more 13.5 MB record map passed the 32 MiB metadata bound. The bound is read from the code and the sizes from the drive folder; the failure message itself was not captured.

Change: `VaultEngine.OpenParts.cs` keeps one open part per writable entry; publication is parent ordered and skips open parts; the metadata bound is 512 MiB in the engine and the image snapshot; packing failures are named; automatic startup unlock moves small part sizes to 80 MiB. A separate review found four defects in the first version (stuck writer after a failed part creation, stranded open parts, publication ahead of a parent, history waiting for a whole copy); all four are fixed, and two of them have their own checks.

Verification: native core checks 73/73 and controller checks pass. Lifecycle checks pass except two that fail identically on the unchanged main branch (legacy edit size, idle status events), run with those two removed in a temporary copy. Desktop tests touching the changed files show no failure that the unchanged main branch lacks; 26 registry and symbolic link failures and 10 others already fail there, partly because the fake host has no packing request, so the new backup messages have no passing check.

Packaging: `build-installer.bat /s` exited 0 on source 51c4d906; the Squirrel extractor matched all 911 payload files. Pull request #51 merged into main. The publication language workflow fails on it with the same 12 findings as the two earlier pull requests, and a local comparison without exceptions found no added finding. The release workflow result is not yet confirmed.

Open: no mounted Explorer copy, installed build or live backup of the affected drive has been observed. Small parts used by saved history stay in storage; reclaiming them needs a confirmed feature.

## Split storage core, 2026-11-17

Branch `ai/feature/20261117-split-storage-core`. Native: `SplitPlacement.cs`, `VaultEngine.Placement.cs`, `PartHydrationBridge.cs`, `VaultController.SplitStorage.cs`. Desktop: `src/main/split-storage/`. Developer note: `docs/features/storage/split-storage-internals.md`.

Decisions: moves require a locked drive and the locked-folder snapshot lease; recorded share copies keep files visible while a location is unplugged (reads then name the location); registry shares upload new parts as incremental snapshots; locked-folder images of a split drive are refused.

Verification: native core tests 65/65 (8 new split storage cases), focused desktop tests for planner, mover, mirrors, pipe and service. Open: packaged and live registry proof, see ROADMAP.md.

## November 2026 redesign, 2026-11-16

Work lives on `ai/feature/20261116-redesign-integration` (pull request #20, draft), merged from nine lanes: workspace shell, motion system, Docker Hub backup and sign-in, sounds and new tab catalog, regex builder, toolbox, studio tools, inventory and comfort, documentation site. The design canvas is in `design/redesign-2026-11/` with its handoff and review notes.

Verification: the full suite on this branch runs 3,511 tests with 46 failures, all of which also fail on `main` on the same machine (symlink privilege, the renderer harness Python path, packaging and similar host limits); compared by test name there are no new failures and five fixed. A focused cross-lane set of 184 tests passes, including the rendered 1440 / 360 px parity check.

Integration fixes made while merging: a start-up crash where `initializeArchive()` reached the bulk selection helper before its declaration; the driver-installed check moved out of `render()`; toolbox and shell transitions moved onto motion tokens; the storage header button now answers the command bar's Back up now event; the Settings and info icon inventories list every new control.

Open: packaged and installed proof, live Docker Hub, background sync decision, real virtual disk and world generation runs, deployed site, release.

## Ordinary installed icon verification, 2026-10-17 UTC

Version 1.823.1 is verified in the ordinary user installation from release source `14d6e07636a1f1d62e6dd345273a0c6866664562`. All 910 payload files matched; four opened-file handles resolved to ordinary installation paths. Independent queries through the existing Explorer desktop confirmed the installation folder and Desktop/Start menu shortcut targets. The installer operation returned 0. Its original continuous observer failed, so operation exit and recorded-process absence were recovered separately and remain separate verdicts.

The installed English/light initial setup screen and five native window icon handles were observed with an isolated verification profile. Both ordinary-shell shortcut icon images were separately inspected and show the green folder-lock mark with the shortcut arrow; this is extracted shell-icon evidence, not a rendered Explorer/taskbar/tray screenshot. The runtime observer failed its Python-wrapper identity handshake; separate recovery found every recorded identity absent and the hidden desktop unavailable, while replacement processes were left untouched. Console observation covers only the capture interval, not startup history. Rendered taskbar/tray icons, full workflows and a disposable fresh-machine installation remain unverified. Independent recovery is now recorded separately. Canonical capture promotion remains pending because release source 14d6e07636a1f1d62e6dd345273a0c6866664562 differs from verifier checkout edf13cba77968c81a3c7eca392fdc1f740126868. The genuine capture remains private and unpromoted; no tool-context image is presented as ordinary-installed proof.

Verifier checkout: `edf13cba77968c81a3c7eca392fdc1f740126868`, distinct from the release source above. The detailed original receipts remain preserved privately. Earlier entries below are historical snapshots and retain their original dates and verdicts.

### 繁體廣東話

1.823.1 已核實裝喺一般使用者安裝位置，910 個載荷檔案完全吻合，四個已開啟檔案控制代碼確認實際路徑。現有 Explorer 桌面獨立查詢亦確認安裝資料夾，以及桌面同開始功能表捷徑指向。安裝操作退出碼係 0，但原本連續觀察器失敗，退出結果同程序身分消失由獨立復原紀錄確認，唔會將原本失敗改寫成通過。

已觀察英文淺色初始設定畫面同五個原生視窗圖示控制代碼。執行期觀察器喺 Python 包裝程序身分核對失敗；獨立復原確認原有程序身分同隱藏桌面已不存在，重用編號嘅無關程序冇被干預。工作列、通知區完整呈現、完整工作流程同全新環境安裝仍未驗證。最終獨立復原已記錄；來源 14d6e076 同驗證工作目錄 edf13cba 唔同，標準圖片提升仍待來源綁定解決，真實圖片繼續私人保留。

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

## Release package re-proof fixes, 2026-10-16

Scope: four findings from `docs/evidence/installed-proof-1.772.1.json`. Branch `fix/reproof-findings`.

- Lock an element clipping: root cause was a floating panel authored inside a view whose reveal animation leaves a transform on an ancestor (fixed positioning then follows that ancestor) and whose content region clips. Fixed by top layer promotion plus a sticky action row. Checked on a source overlay run in the packaged runtime on a hidden desktop at the default window and at 900 by 460: the panel stays inside the window and Create lock stays visible. Creating a PIN lock on a fresh isolated profile succeeded there.
- Local profile setup message: not reproduced. Profile setup and a first lock succeeded on a fresh isolated profile with the older packaged runtime and its bundled tools, and the journal succeeded with the installed 1.739.1 tools and with minimal environment variables. The release package itself was not run. Hardening only (exact directory trust, longer cold start timeout, stage and reason on failures, cause kept through the rollback). Treat as unconfirmed until the same step is repeated on a release package.
- Refused wording file banner: now transient, cleared on view change and on successful apply or reset; extension clears its text after the notice.
- Information icons: compact 28 pixel control, 18 pixel glyph, 44 pixel hit area; look step result names the choice.

Not done: no installer, update or release package run; no README capture refresh; the before and after captures are task-local and were not promoted into the evidence inventory.

## Integration of older branches, 2026-10-16

Merged on `integrate/leftover-branches`: the native helper IPC validation and lifecycle fixes, the protected settings reset mediation (new `src/main/protected-settings-reset.js`, inactive: no renderer IPC exposes it yet), and a renderer test fix. Also merged: the compiled-pipe verification note for browser protection observations (the stash's test edit is superseded by main's newer test). Skipped: the 24-row presentation-image replacement map (its originals no longer exist in the tree and all of its rows were pending). No installer was built and no production acceptance is claimed for the reset path.

## Inventory: wording drop and private delivery, 2026-10-16

Scope: two new required-feature identifiers, `vocabulary-drop-apply` and `private-site-app-delivery`, tracked on desktop, site and extension (109 families, 327 rows). Branch `feature/inventory-new-ids`.

- `vocabulary-drop-apply`: desktop and extension rows are unverified and partial, bound to the existing drop and celebration code, tests and documentation. The site row is not applicable under the new `APPLICATIONS_ONLY` rule in `feature-delivery.mjs` ("Applies to applications only, not documentation sites").
- `private-site-app-delivery`: all three rows are not applicable (declared scope: private repositories only), because this repository is public and its documentation site is hosted.
- Updated: `REQUIRED_FEATURE_IDS`, `contracts/surface-registry.json`, `contracts/feature-delivery.json` (including the historical context counts and source references bound to the current revision), the public route contracts and the count-based tests.

Not done, honestly: no installed-build drop, refusal, reduced-motion, screen-reader or restart-persistence proof exists.

Counts now: desktop 99 unverified and 10 not applicable; site 97 and 12; extension 98 and 11.

## Information icons and setup guide, 2026-10-16

Scope: the `info-icon-guidance` and `onboarding-wizard` required features, tracked on desktop, site and extension (107 families, 321 rows). Branch `feature/info-icons-onboarding`.

What exists:
- One authored inventory per surface (`src/shared/local-ux/info-icon-*.js`): desktop 63 explanations and 6 exemptions, website 22 and 7, extension popup 15, extension workspace 142 and 3. Each row has a purpose, effects, default, example, guided steps and an isolated sample, in English and Cantonese. `docs/features/interface/info-icon-guidance.md` and its twin are generated from them with `node scripts/generate-info-icon-article.mjs`; a test fails when they are stale.
- `mountInfoIcons` places the icon immediately before its target and keeps the pair together in a wrapping flex row. The guided steps end by moving focus to the real control; nothing operates it. `probeInfoIcons` reports a missing icon, a broken target binding, a missing keyboard action and a missing panel as separate codes, and the guard test proves each one independently.
- Coverage tests read each page's markup and fail for an unexplained control or a stale selector. The extension gets `vendor/guidance.js` from `scripts/browser-extension-guidance-entry.js`.
- The setup guide (`src/renderer/features/onboarding/`): model with saved progress, view, copy, styles. It uses the existing preference, WinFsp, drive dialog, two-key confirmation and pairing code paths. `docs/features/interface/setup-guide.md` and its twin describe it.
- The wizard is desktop only: the site and extension rows are not applicable (new `DESKTOP_ONLY` rule in `feature-delivery.mjs`).

Verification done: the new source tests, the documentation and feature-delivery tests, `node scripts/audit-material-motion.mjs` at 0 findings, and `validateFeatureDelivery` at 0 problems. A headless Chromium run of the real desktop renderer against a stubbed bridge, the website home page and the extension markup mounted every icon with no console error, opened the guide on first launch and found one real fault (the feature timer allow-list lacked the new view id, fixed). That run used stubs, so it is not built-app evidence and no capture was kept in the repository.

Not done, honestly: controls created by feature modules after start-up have no icon; there is no installed-build interaction or visual capture of the icons or the guide; the guide's driver install, drive creation and pairing have not been run on a real device; layout of the icons in every language, theme and scale tuple is unverified.

Counts now: desktop 98 unverified and 9 not applicable; site 97 and 10; extension 97 and 10.

## Extension workflows, installed proof and motion audit, 2026-10-15

No required-feature row is missing on any surface any more: desktop, site and extension each have 96 unverified and 9 not applicable rows. Unverified means the workflow exists and is tested, but has no complete installed proof yet.

Installed proof on one physical Windows host, recorded in `docs/evidence/installed-proof-1.657.1.json`, `installed-proof-1.686.1.json` and `installed-proof-1.692.1.json`:
- install and update, with the native messaging host registered by the installer and repaired at start;
- pairing with the browser extension, which survives the extension worker going idle; quit and lock show the pairing as expired within about a second;
- the progress-note Confirm prompt, which was shown and approved, but nothing was published because no forge account was signed in;
- force lock with a file held open, with data intact after unlocking;
- a Vanilla 26.3 download verified against the published SHA-1.

Runtime Material and motion audit, recorded in `docs/evidence/runtime-motion-9c8191a.json` (full extension and renderer, English, Cantonese and bilingual) and `runtime-motion-9c8191a-site-sampled.json` (sampled site): no findings and no reduced-motion leaks, including inside Material Web shadow roots. A negative control without the shadow-root fix reports 310 leaks.

Later on 2026-10-16 the installed proof continued through releases 1.719.1, 1.729.1 and 1.731.1, recorded in `docs/evidence/installed-proof-1.719.1.json`, `installed-proof-1.729.1.json`, `installed-server-run-1.702.1.json` and `runtime-motion-installed-1.702.1.json`:
- a real Vanilla 26.3 server, with its licence accepted through the app at the owner's request, started on Java 25, listened on loopback 25565, became ready and stopped cleanly;
- the Java requirement check refuses an older Java before anything starts;
- a server that ends outside the app shows as failed with a readable reason and its real last log lines;
- closing with a server running offers keep in the tray, stop servers and quit, or cancel, and quits cleanly; Quit is also in the Help and Settings menus, the command palette, the New tab menu, the tray and Ctrl+Q;
- the runtime Material and motion audit inside the installed app reports no findings and no reduced-motion leaks across 239 states in both themes and all three languages;
- every screenshot in the README and on the site was replaced with captures of these releases.

The owner skipped publishing the test note to the forge discussion, so no forge account was signed in and that proof is not pending.

Open, in order:
- **Local container target (deferred by the owner to the next owner).** Docker Desktop is not installed on the verification host. Install it (it needs administrator approval and possibly a restart, both done by the owner), then prove the local container target in the server manager with a real container: create, start, status, logs and stop.
- Session-end automatic lock on a real restart, sign-out or shutdown (owner action only).
- Done: the full site runtime audit (612 states) and the runtime audit inside the installed desktop app.
- Done: uninstall, reinstall and rollback proof, recorded in `docs/evidence/installed-lifecycle-uninstall-rollback.json`.

## Integration on main, 2026-10-16

Merged into main at `b66b9f0` and `5ff3860`:
- Two-key confirmation on every destructive action (62 registered actions across the desktop app, extension and site). `node scripts/audit-destructive-actions.mjs` reports 0 findings. Deleting the selected files and removing several offline copies now use the registered `desktop.delete-files` and `desktop.release-offline-copy` confirmations. In the extension, a dropped wording file still applies at once, and asks first only when it would replace existing wording.
- Information icons and the setup guide (see the section above). The multi-select delete and select-all controls have explanations, and the retired model-delete dialog buttons were removed from the extension inventory.

Not yet re-proven on an installed build: the confirmation dialogs, the multi-select bulk actions, the drop-to-apply celebration, the information icons and the setup guide. These fixes from the workflow findings lane are not re-proven either: access wiring, display name, element locks, accent, regex, focus and export. The next installed release should repeat those workflows and replace the affected screenshots.

## Website preservation checkpoint, 2026-10-15

The owner requested immediate preservation and task-scoped cleanup. Work stopped with the website objective incomplete. This request is not an account-allowance measurement.

Modernized navigation, the Page tools disclosure, repeated-fragment navigation, article spacing and localized preference search were delivered on main through `75d3ce36193c2504945286dca3554fa8a14a413d`. All 86 website source tests passed before the final translation correction, followed by 20 relevant passing checks. The staged browser interaction suite passed 7 of 8 cases. The remaining case is palette focus restoration after its original launcher is collapsed: Escape closes the palette but leaves focus on the document body. In `site-foundation.js`, the pending repair is to restore focus when the saved return target is the visible tools button itself, then rerun the failing case.

The layout run is partial: 43 of 48 homepage tuples completed on source `da4a0cb`, using 1280/320 CSS-pixel widths, English/Cantonese/bilingual, light/dark, and persisted font scales 1/1.25/1.5/2. Device scale was fixed at 1; this is not browser-zoom or Windows display-scale proof. All 24 wide tuples passed. All 19 completed narrow tuples exposed an unintended second navigation column despite no document-level horizontal overflow. The saved CSS correction gives compact navigation children one explicit column and the preferences control a sufficiently specific fourth-row rule. That correction has passed diff inspection only; no rebuilt browser verification was run before preservation. Five narrow bilingual tuples, article probes, and the 1100-pixel threshold check remain incomplete.

Live delivery at `75d3ce3` passed: deployment `38690449479`, 326 reachable files, 230 complete article/wiki routes, exact runtime/content hashes, and the exact repository homepage. Only provenance build timestamps differ between local and hosted production. The existing approved gallery remains 32 records; new verification captures were not promoted or relabelled. A subsequent preservation push does not extend these live or runtime verdicts to its source.

All work stayed on main. No task branch, linked worktree or stash was created. Existing remote branches belong to other work and were retained. Both primary checkouts and all verification evidence were retained; owned browser/server processes were closed. No deletion pass was needed. Continue with the palette-focus repair, rebuild, verify the compact grid and remaining layout/article states, then recheck live delivery. Earlier product/native/installer and capture-replacement backlog below remains unchanged.

# Protected settings reset candidate review, 2026-10-14

Reviewed `codex/feature-mediation-01a137ae` at `ec6156c` (79 commits behind main, not merged). Verdict: do not merge yet.

- Resolved: the two earlier blocking defects. Commit writes now carry the authenticated `local-profile:v1` revision as a batch condition and run a synchronous authorization guard inside the writer lock, so a replaced profile can no longer commit an old approval. Compensating restores record their new revision in the same atomic journal write, so an interrupted recovery no longer mistakes its own restore for a concurrent writer. The candidate's own suite passes 18 of 18 from an exported copy of that commit.
- Blocking: `createCredentialStore` now takes an exclusive `.lock` file for every protected write, with no stale-lock recovery. A crash or power loss while a write holds the lock leaves every later protected write failing with "Protected storage is busy or requires abandoned-lock recovery", which covers authenticator records, history, element locks and the local profile, not only reset. The lock is also left behind when closing its handle throws. Either record the owner process identity and recover a provably abandoned lock, or rely on the existing in-process write chain and drop the file lock.
- Should fix: a stored `conflict` journal blocks every future reset, and nothing can acknowledge or clear it. Add an authorized review action that shows the conflicting keys and clears the record.
- Should fix: if the final journal clear fails after the audit already appended `preferences-reset`, the error path restores the previous preferences while history still records a completed reset. Append a rollback entry when compensation follows a successful audit.

# Material layout polish, 2026-10-14

Hidden-desktop capture review of the built application found layout defects rather than generic controls; the remaining raw inputs the scan reports are the visually hidden native internals of the Material date and file picker composites. Fixed and captured on main: the local access legend sits inside its outlined card (862444b), data table headers reach the right outline (4a30e82), workflow document fields span their column (a36600b), converter, local model and server preparation buttons keep their own width (9eb2ffa), and guidance information buttons sit beside the field, action or search they explain, with an open panel taking the full row (3dd5a52, 07daa65). A full dark-theme sweep of all 19 views after these changes shows no generic controls beyond semantic tables, fieldsets and disclosures. Release workflow runs for 862444b, 4a30e82 and a36600b completed successfully.

Later the same day: missing Material colour roles were completed from the theme, so focus rings no longer use the baseline purple (35a27ea); the navigation rail, table rows and guidance panels animate between states (a429430); main-process dialogs follow the interface language, captured for the credential prompt in English, Cantonese and bilingual modes (19d68e3).

Required-feature inventory (contracts/feature-delivery.json, 315 rows): desktop 96 unverified and 9 not applicable; site 96 unverified and 9 not applicable; extension 66 unverified, 30 missing and 9 not applicable after the extension workspace gained Material tabs, an offline changelog, build source details and a command palette (f8aadbe), then validated exports, setting explanations, a deliberate reset confirmation and tab shortcuts (39637ef), then a local product name, a contrast-checked accent colour, recent changes and collapsible filters (08474e0), then its own icons, a local logo, attention modes and the documentation link (2aa56d3), then notes with a guided side-sheet form and bulk actions (c895df1), then scheduled changes, personal wording and a bundled font (1269c7b), then the complete documentation readable offline (2d6f33c), then narration, local support tickets and reviewed screen recording (8a7306c), then safe note links and a plain price statement, then the public dim sum catalogue loaded from GitHub on request (c0f5b8e). Every missing row is a browser extension workflow. The full objective therefore remains incomplete: the extension needs those 30 workflows, and every unverified row needs its own evidence.

Outstanding: captures at 100, 125 and 200 percent display scale (owner action); individual captures of the remaining message boxes; the separate protected settings reset branch.

# Material conversion integration, 2026-10-14

Main now carries the Material conversion sweep and the fresh-host Visual C++ runtime bootstrap fix. Message boxes render as Material dialogs in main-owned frameless windows answered only through a one-time nonce, controls found generic in hidden-desktop captures were converted, shared Material motion tokens drive entrance motion, and read-only requests no longer block exit.

Verified: hidden-desktop captures of the built application in English light, English dark and Cantonese across 19 views; a real consent prompt rendered as a Material dialog and cancelled with no change; the branch full suite shows no failure absent from main; 88 focused tests pass on merged main.

Outstanding: display-scale and bilingual captures, a dark dialog capture, per-prompt captures, the public screenshot refresh, and the separate protected settings reset branch. Renderer browser tests remain blocked on this host by package path redirection.

## Current terminal state: blocked after preservation

The goal control returned blocked after the same account-allowance boundary persisted across three consecutive goal turns. The latest account reading remains 2 percent. New implementation stopped at the requested 10 percent threshold, and all recoverable source work is already preserved. Goal usage at the transition was 1,540,335 of the 11,607,405-token continuation ceiling. The full objective is unchanged and incomplete.

Further implementation requires renewed owner direction or an external allowance change. The gallery history-repair proposal still requires explicit authorization; no force push or deletion occurred. Product producer 38500495060 and earlier producers 38499653922 and 38499832970 remain in progress at the latest readback. They were not cancelled. Existing release v1.474.1 is a normal release bound to 622c1923cced5567b40cf469ff6331c29316723a, with all four expected assets present; only its metadata was verified in the previous continuation.

This is the current state. Earlier active or pending-transition statements below are historical observations. Do not resume implementation automatically, create a replacement goal, or treat this handoff as full acceptance.

## Final publication readback and pending decisions

The gallery is publicly verified at b2c659129036c13e2123efb6a59c24ad908c2e8c. Deployment 38500359431 succeeded. Five live routes and all 76 images returned HTTP 200; all 76 image hashes match the inventory. The exact About homepage is https://ding-ding-projects.github.io/material-file-encryptor-captures/. Eight new captures have validated UTC times and four explicitly have unavailable times.

The current gallery text is corrected and all 25 tracked text files pass the public-boundary scan. A 27-record public sweep corrected two earlier editable comments and verified readback. Historical commit d40c6ba still contains removed session-only wording. An exact replacement with byte-identical corrected files is prepared and locally preserved, but public history rewriting awaits explicit owner authorization. No force push was performed. The complete gallery history and proposal are preserved in a verified private 4,643,626-byte Git bundle with SHA-256 a62bb98c62b4f95219fa41fde6f5371b8f788f598d9f641f654dbb934bb7f4b2.

The latest verified account allowance is 3 percent remaining. Implementation stopped at 10 percent. The goal remains active because the requested explicit pause decision has not yet arrived. Product main was verified at 9aa5a152af7b0099403c5b9ef7dcd6d130979b7d before this final record. Release runs 38499653922 and 38499832970 were still in progress at their latest readback. No release success, full acceptance or cleanup completion is claimed.

# Preservation handoff after the requested allowance boundary

The owner requested continued implementation until 10 percent account allowance remained, work on main, and preservation followed by eligible cleanup. That threshold was reached and new implementation stopped. The latest recorded allowance is 6 percent remaining while preservation finishes. The goal is active and incomplete; an explicit pause decision is pending. Its continuation ceiling is 11,607,405 tokens after the previous goal consumed 3,392,595 of the original 15,000,000. No completion or installed-lifecycle acceptance is claimed.

## Integrated and verified source

- Main 2d870053ced0d9fc49cf3bbfd140308638f7156c fixes producer identity on promotion retries and validates downloaded provenance. Three new actual PowerShell checks passed. The combined release group recorded 11 passed and one explicit host-script execution-policy skip. Authenticated end-to-end retry remains unverified; failed run 38495468478 remains historical.
- Main 6d6f48ec45a0be25f13f2ce9da2d2e5735fe85ed integrates focus candidate 56c61a606e28a5c12968eef567a52fc2ad035ebb. The table keyboard-focus overlay stays above sticky headers without changing measured geometry or input semantics. Independent source and pixel review accepted twelve genuine captures and eight layout probes. Exact build.bat /s passed with 6066 package entries and zero privacy rejections. The integrated checks passed 27 component/inventory and 24 documentation/publication tests. ASAR SHA-256: 06f1c01ecc1886cf099e96be21cfda015a338fef2fa5bfd6808ed44ce0dd834a.
- Focus evidence is English, light/dark, scale 1, at 1180x850 and 880x650. Four wide captures and four additionally scrolled narrow captures show all four edges. Initial narrow captures preserve their genuine viewport limits. Other languages, physical scaling and populated records remain unverified. Saved startup-restoration and supported final closure receipts passed.
- Documentation deployment 38499832961 succeeded for 6d6f48e. The live home, four changed English/Cantonese articles, library and wiki indexes, and font stylesheet returned 200. The stored About homepage is exactly https://ding-ding-projects.github.io/material-file-encryptor/. This is eight-route readback, not a new full browser accessibility or all-route audit.

## Preserved unfinished work

- codex/feature-mediation-01a137ae is remotely preserved at eaeea590ccae8f15d3259bc430b2a3e6048343d7. Profile-revision binding and atomic compensation receipts passed 82 focused checks, and independent recovery probes passed. A later independent review reproduced expiry, history-lock revocation and detached-frame changes during final writer-lock acquisition still committing the reset. No follow-up finalization repair was written. Retain this branch separately; renderer reset is disabled. Native writer adoption, abandoned-lock recovery, complete audit recovery and installed proof remain incomplete.
- The October runtime design branch is remotely preserved at 25f441c8c4e01a1138f20c7e3f0dfe55dcdc228b. Its one-file fixture change registers the real host close event before Escape and preserves the original assertion and 120000/90000ms deadlines. In the real full sequence, Cancel focus passed; Escape close occurred at 45025.300000000745ms and the unchanged closed-state assertion passed at 45060.5ms. A later interaction failed after 76277.5121ms; navigation and scoped-clear cases passed. Retained Node handles prevented the exact later assertion and final summary from being emitted. The owned session was interrupted after bounded waiting, so the terminal verdict is interrupted. Do not integrate or claim the full sequence accepted from the earlier Escape result alone.
- The current renderer browser execution has supported closure proof and the recorded Node/shell processes are absent. An earlier execution remains closure-unverified after three attempts, ending with a held-execution-identity mismatch despite all recorded PIDs being absent. Preserve both outcomes without targeting reused PIDs.
- codex/feature-inventory-01a137ae remains at 622c1923cced5567b40cf469ff6331c29316723a. All four v1.472.1 assets were downloaded and matched hosted/provenance hashes and sizes for that source. Package decompression and CRC passed; 866 payload files were extracted; Setup reports NotSigned. No installer was launched. Downloaded bytes do not prove installed lifecycle.

## Preservation and retained inventory

The fresh private source snapshot is verified: 167109290 bytes, 9911 archive files, 5 checkouts, 3893 Git administrative files and 53 separately preserved private announcement files. SHA-256:927c465b4d5af314f2734dea346b09b6695b10c121f1eb283e2f8547211621e4. It is bound to main 6d6f48e before this final text-only handoff commit, and includes the current composition evidence and selected renderer closure/outcome receipts. The manifest records exact source revisions and excluded ignored paths. Build caches and installed/user data are not included. The archive is not published.

All five product checkouts and four task branches remain. Foundation 56c61a6 and inventory 622c192 are proven ancestors of remotely verified main 6d6f48e. Reset and renderer candidates remain incomplete and unmerged. No stashes were present. The previous removal action was rejected before execution with the returned reason 'blocked by policy'; no alternate removal route or deletion occurred. Existing historical remote branches remain untouched. The four existing product processes and their original start times were rechecked and preserved.

The existing public capture gallery is https://ding-ding-projects.github.io/material-file-encryptor-captures/. Its previously verified state is 181eb380a25fd9723d259b9c35483799e6099635 with 64 images. The sole existing publication worker is updating it with the twelve independently reviewed focus captures; that update needs its own final source, visibility, live-route and image-hash verdict. Do not infer publication from this pending record.

## Remaining scope and next safe action

All 105 feature families, 315 assessments preserving 210 historical rows, 959 concrete surfaces and 230 routes remain an inventory, not a completion claim. All 4272 baseline visual tuples remain unaccepted. Finish the writer-owned final authorization check, independently review it, and resolve the later renderer failure with exact diagnostic output before further integration. Continue the remaining access, personalization, converter/Ollama, four server-target, extension and documentation workflows only after the owner resumes beyond this preservation boundary.

Preserve encryption/data formats, real profiles, credentials, installation, mounted writes and unrelated data. Use hidden desktops and synthetic isolated fixtures. No host restart, shutdown, sign-out, forced unmount, real-data migration, private publication, unapproved licence acceptance or external-account creation. Fresh installation and removal remain unverified until safe isolation exists. No new local installer-production run occurred during this continuation. Existing release producers remain running at the last observation and must be read back separately; no release completion is inferred.

Status Hub enrollment remains unavailable and Projects lacks read:project. Existing issue 1 and Discussion 2 contain the verified milestone: https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/1#issuecomment-6159357093 and https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/2#discussioncomment-18913393.

This document records state before its own commit. Verify the new main hash with git ls-remote. Preserve the active unfinished goal unless an explicit pause response arrives; never mark it complete to end the session.


## Prior dated records

## Verified table-focus integration

Candidate 56c61a606e28a5c12968eef567a52fc2ad035ebb restores the top keyboard-focus edge above sticky table headers. Independent review accepted the source, seven focused checks, twelve genuine captures and eight validated layout probes. Exact build.bat /s passed with 6,066 package entries and zero privacy rejections. ASAR SHA-256: 06f1c01ecc1886cf099e96be21cfda015a338fef2fa5bfd6808ed44ce0dd834a. All measured dimensions and scroll metrics were unchanged. Four wide captures and four additionally scrolled narrow captures show all four edges; initial narrow views retain their genuine viewport boundaries. Evidence covers English, light/dark, scale 1, at 1180x850 and 880x650. Other languages, physical scaling and populated records remain unverified. Startup restoration was saved and verified; the final supported closure receipt confirms all six owned executions absent and the hidden desktop closed.

## Producer-bound promotion retry repair

The owner resumed the complete implementation with preservation at 10 percent remaining account allowance, and requested prompt integration into main. The continuation retains the original scope and the remaining 11,607,405-token ceiling after the earlier 3,392,595 usage. The latest verified account reading was 21 percent remaining.

Release run 38495468478 first failed after publication when the current-main API read returned an incomplete response. A bounded failed-job retry then reproduced PROMOTION_SOURCE_MISMATCH: the successful producer named v1.472.1, but the retry constructed v1.472.2. The repair retains the original tag only for the same run number and a nonfuture positive producer attempt. It verifies downloaded source, tag, run ID, producer attempt and package version after all asset hashes, before the current-main promotion check. Independent review accepted this scope. Three new actual PowerShell checks pass, including the causal case that failed before the repair. The combined release group has 11 passed, zero failed and one explicit host-script execution-policy skip. Four documentation checks pass. Authenticated end-to-end retry remains unverified on the repaired source; the prior failed run remains historical.

All four v1.472.1 assets were independently downloaded and matched hosted/provenance hashes and sizes, tied to source622c1923cced5567b40cf469ff6331c29316723a. Package decompression and CRC passed;866 real payload files were extracted into the owned inventory checkout. Setup reports NotSigned. Runtime and installation remain unverified, and the existing installation is untouched.

Native reset repair eaeea590 is undergoing independent review, including a newly identified in-memory authorization revocation boundary before final journal clearing. Full-ring GUI candidate56c61a6 is building and repeating its eight real keyboard tuples. The original renderer sequence now reaches Cancel focus; its Escape assertion requires synchronization with the actual asynchronous close event. Original deadlines remain unchanged. None of these pending units is represented as complete.

## Resumed implementation, October 14

The owner explicitly resumed the full implementation and requested work until verified account allowance reaches 10 percent remaining, followed by preservation and eligible cleanup. The first current reading is 31 percent remaining. Work integrates into main as independently reviewed units finish; unfinished candidates remain isolated while being repaired. The previous pause is historical, not current direction.

The prior goal used 3,392,595 of its 15,000,000-token ceiling. The goal tool exposed no existing goal on resumption, so the continuation uses the remaining 11,607,405 ceiling without increasing the cumulative allowance. The account threshold controls earlier preservation. The existing failed removal attempt remains recorded and is not retried through another route.

Main baseline is 622c1923cced5567b40cf469ff6331c29316723a. The active bounded repairs are native reset authority/compensation, complete table focus visibility, and the original full renderer sequence. Existing evidence and all current-machine safety boundaries remain unchanged.

## Explicit pause requested after closeout

The owner explicitly selected pausing the full implementation goal after closeout. No new implementation or verification lane will start. The goal-control pause will be applied after this preservation record is committed, pushed and remotely verified; this document does not claim a tool state before that call.

Read-only follow-up confirmed product main 7e215c1bd067a201a2aeadcafb26ce97cd7a20f1 and both unfinished preservation refs unchanged. Gallery main 181eb380a25fd9723d259b9c35483799e6099635 and deployment 38495009336 remain verified. Candidate releases v1.468.1 (focus 4c26daa) and v1.469.1 (reset d3b6356) are normal releases with the expected Setup, full package, RELEASES and provenance assets uploaded. These are metadata observations only, not downloaded-byte, runtime or installation acceptance. Current-main release run 38495187410 was confirmed active during its build step; it is left running normally. A documentation-only preservation push may start another producer under the existing branch trigger; its result remains unverified until separately observed.

The full objective, remaining defects, source-bound evidence, private archive and current-machine boundaries below remain unchanged. All five product checkouts and all four task branches are retained. Automatic removal was rejected before execution; no alternate removal route was attempted. The latest account readback was 45 percent remaining. Resume only on an explicit owner request; do not treat a paused goal as completed.

## Verified preservation outcome

The complete pre-cleanup archive at source main 5eb1ad242ac69ae8be584f1d24925c0519a618ea is verified: 161,019,518 bytes, 9,631 files, all five checkouts, 3,780 Git administrative files and 51 separately preserved private announcement files. Archive SHA-256: b65b200ef13983d9a56c415cf11cdf4d0e449fd31eb1848ee5e59059459e1d15. Every expected path and byte count matched the archive listing, the integrity test passed, and staged source/private copies passed content-hash readback. Ignored-entry counts are collapsed directory entries, not a claim to count every ignored file. Original runtime evidence and unfinished candidate captures remain in their existing private locations. The archive and copied private evidence have protected owner-only filesystem access.

Both completed task branches are proven ancestors of remotely verified main: runtime 811a14c9059638021a2b0f9008b7f0a80817b577 and inventory 065ee6e51166b431a250ce66f67fb4ce061395ce. Their release producers completed successfully. However, automatic execution approval rejected the combined checkout/branch removal action before execution with the sole returned reason "blocked by policy". No deletion took place. Readback confirms all five checkouts, all four task branches, the runtime dependency junction and unrelated historical branches remain. No stashes were present. Cleanup remains incomplete; do not report only main remains.

The existing public capture gallery is verified at 181eb380a25fd9723d259b9c35483799e6099635: https://ding-ding-projects.github.io/material-file-encryptor-captures/. It contains all 34 newly reviewed original images plus 30 historical records. Deployment 38495009336 succeeded; 69 unique routes/assets returned 200, all 64 image hashes matched, public visibility and exact About homepage were read back. The primary review independently confirmed the live 64-row inventory, a delivered candidate image hash, actual pixels and the matching original timestamp. The unmerged candidate's covered top focus edge and all language/scale/runtime limitations remain explicit. Gallery publication does not complete product acceptance.

Preservation branches remain 4c26daa02da1262806e980ac47c277701f893f1e for unfinished focus and d3b6356995551c5f9136e3c4cfca5f80bbbcbd94 for inactive native reset. Neither is integrated into main. The full goal remains active and unfinished. No new implementation was started after the explicit closeout request. Mechanical private-reply validation through the available execution bridge was unavailable; no full presentation-validation claim is made.

# Preservation closeout, October 14

The owner requested preservation and cleanup while the complete interface goal remains unfinished. Account readback showed 50 percent remaining; this was an explicit early closeout, not an exhausted allowance. Source through 811a14c9059638021a2b0f9008b7f0a80817b577 is integrated and remotely verified on main.

## Completed bounded source units

- Exact interpreter redirector admission, independently reviewed with 17 focused checks.
- Protected browser mediation foundation, independently reviewed with all 16 distinct focused checks including five compiled transport checks. Production authentication composition remains incomplete.
- Explicit extension assessments: 315 total, preserving 210 historical rows, with 35 unverified, 61 missing and nine inapplicable extension entries. All 220 source references resolve.
- Five registered shared composition hosts. Combined component/inventory/documentation checks passed 59 tests. Exact build.bat /s at frozen 4959f2a passed, with 6,066 package entries and zero privacy rejections.
- Confirmation close ownership and asynchronous Cancel focus repairs at 19922ec and d6a4048, independently accepted with causal negative checks and a real Material lifecycle check. Integrated focused checks passed 23 tests. Bounded attachment diagnostics e8c43bf passed six checks using verified Node 24.19.0.

## Preserved unfinished branches

- The October foundation design branch is remotely preserved at 4c26daa02da1262806e980ac47c277701f893f1e. Candidate f778451 built successfully and its eight real keyboard captures and version-1 geometry probes show unchanged dimensions and visible side/bottom focus segments. The sticky header still covers the top segment. Do not integrate this partial correction as complete. The final startup-restoration response was not persisted; process absence and hidden-desktop closure were verified.
- codex/feature-mediation-01a137ae is remotely preserved at d3b6356995551c5f9136e3c4cfca5f80bbbcbd94. Inactive native reset candidate f574f940 has two independently demonstrated defects: profile authorization survives a native profile revision replacement, and interrupted compensation mistakes its own restored revision for concurrent modification. Both must be repaired before integration or renderer enablement. Native writer adoption, preview, abandoned-lock recovery and interrupted-audit reconciliation also remain incomplete.

## Evidence and remaining acceptance

The original 26 composition PNGs and eight follow-up focus PNGs remain source-bound, with private receipts under the foundation checkout's out/composition-review directory. Public copies require independent pixel/privacy review and truthful source captions. Private generated announcements are separate and are never runtime evidence.

The full renderer sequence still lacks completion after separate page-inventory and target-crash observations. Keep the earlier two-pass/one-cancelled result unchanged. No deadline or assertion was relaxed. All recorded task-owned browser executions have closure proof. The four pre-existing product processes were still present at closeout; existing installation, mounted work and unrelated data remain preserved.

All 4,272 original visual acceptance tuples remain unaccepted. Physical display scaling, additional languages, populated data states, real extension authentication, remaining feature groups, downloaded current release bytes and complete installed lifecycle remain incomplete. Fresh installation and removal must wait for safe isolation. No local installer was produced in this continuation.

Documentation publication run 38493903166 succeeded at 811a14c. Release runs 38493903122 and 38493888155 were still running at the recorded observation. Publication success does not establish runtime acceptance. Status Hub enrollment remains unavailable and Projects lacks read:project permission. Existing issue 1 and Discussion 2 remain the public handoff routes.

## Preservation and next action

Archive all five checkouts and Git administrative history before deleting anything. Separately preserve ignored announcement variants with hashes. Only the inactive runtime and inventory branches are eligible after exact remote ancestry and archive verification. Retain the unfinished foundation and reset branches, primary main, unrelated historical branches and all original temporary runtime evidence. Record actual cleanup results separately rather than predicting success.

Resume by repairing the two reset causal defects and the table focus top-edge painting, then independently review each bounded unit. Continue the complete approved goal after those units, retaining architecture, encryption/data formats and current-machine boundaries. This document records state before its own commit; its remote hash must be verified afterward.


## Earlier dated evidence records

## Confirmation lifecycle incorporation

Dialog incorporation: 19922ec removes duplicate submit-close ownership; d6a4048 waits for actual opening before Cancel focus and prevents stale continuations. Both received independent source acceptance. Causal checks reproduce prior defects; the real Material lifecycle check and three deterministic/accessibility checks pass. Helper e8c43bf retains bounded post-proof attachment diagnostics, six checks passed using verified Node 24.19.0. Full renderer remains incomplete after separate page-inventory and target-crash observations; original deadlines and ownership checks remain. All recorded owned browsers have closure proof. No full GUI or release acceptance is inferred.

## Retained candidate-specific evidence

# Preservation closeout, October 14

Preservation review: eight real keyboard captures at source f77845127b457fb30692346aae591d9a3501237d show the inset outline along the sides and bottom, but the sticky table header still covers its top segment. This is a partial correction, not accepted complete focus visibility. The exact root build passed and all eight version-1 geometry probes passed, with unchanged dimensions. These are English light/dark viewport-emulation results at 1180×850 and 880×650, not physical display-scale proof. Owned process absence and hidden-desktop closure were verified. The final startup-restoration return payload was not persisted, so that receipt remains unavailable.

## Shared composition integration

Reviewed composition source 61986fc and preserved build candidate 4959f2a are incorporated with the independently assessed extension inventory. Both handoff additions were retained during the merge. The combined local checks pass 59/59, with 959 concrete declarations and 230 public routes. The exact root build at frozen 4959f2a passed and its ASAR SHA-256 is beeb1df93e13624e0f622a668cb01356101321cb0c0dd94c142f247fb6d4420e. This older candidate remains frozen for actual hidden-desktop inspection and is not relabelled as acceptance for the merged source. Its initial process-membership admission failed; the exact same launch was subsequently revalidated after startup settled. Capture and owned closure results remain pending.

Dialog focus source d6a4048 is separately preserved. Three deterministic/accessibility checks and one real Material lifecycle check pass, with a causal assertion failure against the older production function. Full renderer attempts remain incomplete: both browser cases stopped at client page-inventory admission before product actions, despite exact single-page CDP proof. Their owned closures completed normally. Independent source review and helper diagnosis are active.

## Independent extension assessment incorporation

Inventory incorporation: 9e59a70a is independently accepted for honest source inventory and deciding checks. All 210 historical rows/context remain unchanged. There are now 315 assessments; extension rows are 35 unverified, 61 missing and 9 inapplicable. All 220 source references resolve. Combined documentation, surface and inventory checks pass 33/33, with 951 declared surfaces and 228 public routes. None of these declarations proves completed runtime behavior.

## Complete-interface continuation, October 14

The active goal retains all 105 feature families across desktop, extension and documentation. Main locally contains reviewed interpreter admission 8f55865737474b55ac47d9f70c408d2aad4a54f7 with 17 focused checks. Its new English/Cantonese documentation passes 16 focused checks, with 935 concrete declarations and 224 public routes. These counts do not establish visual acceptance.

Latest isolated renderer results are 3 cases, 2 passed and 1 failed. A bounded diagnostic and independent source refutation identify duplicate close ownership: one confirmation submit reaches both the Material dialog and its wrapper. A late close then hides a reopened confirmation. History was ready and the action enabled. The causal regression reproduces two close events instead of one; the correction remains pending. Original deadlines and assertions are unchanged.

Separately preserved mediation source 1f0c5b67016745c301d75c4acf2d9b9fd7e575e5 has independent source acceptance, a successful exact root browser-host-only build and all 16 distinct focused checks passed, including 5 compiled transport checks. Disconnect during pending authentication, replacement pairing, late prior replies, replay rejection and verified broker closure use synthetic data. Production authentication composition remains incomplete. Source 61986fcaff88514903dc6f0a6602064d32361354 adds five genuine composition hosts, with 32 focused checks and independent source acceptance. Both await integration and current built GUI proof. Extension inventory de0e5cc6c4d0ab8addf3361302265fcdd0b1ae7c preserves historical rows but requires assessment-quality and validation corrections before integration.

The existing installation, processes, mounted data and unrelated work remain untouched. Fresh installation/removal, physical scale proof and all 4,272 baseline tuples remain unverified. Status service enrollment is unavailable; Project access lacks read:project permission. Issue 1 and Discussion 2 carry progress. Active worktrees and private evidence remain retained. No cleanup is ready.

## Account-boundary preservation, October13

Verified10percent remaining triggered preservation. Reviewed diagnosticb7bcf616ab225c7934fdf030b31fab33e25db996 is source-only:10focused checks passed and independent review accepted; no new runtime launched. The last full case remains2passed/1cancelled. Completed source unit is integrated while the unfinished product goal remains explicit.

Live deploymentfac0a064458e39216d02bc979bd4791ad8a2c472 was observed2026-10-13T13:28:19–13:28:43Z. Publication run38404700659passed, exact About homepage read back,202article inventory and29directtargets/fonts returned200, both reviewed source83 PNG hashes matched. No fresh browser/fullmatrix/installed acceptance is inferred. One public capture-gallery preservation lane is underway; private generated announcements are excluded.

## Verified combined source delivery

Combined source fac0a064458e39216d02bc979bd4791ad8a2c472 passed16focused source checks and exact build.bat /s with exit0. It is proved on both main and the October responsive design branch through ls-remote. Root log SHA2568581791100d2eb816fbb3d1c543641cd908745d1ca624546476bce6dccfb4ce2; package privacy6059entries,0rejections, ASAR SHA25678e77432979b837137fff867243571656116b253f4815941e8916ad4ade19b6e. Actions38404372056 and38404700529 are running;38404700659 waiting, all same source. No remote terminal verdict or full runtime completion is claimed.

The next bounded child diagnosis adds monotonic elapsed timing and instruments the actual Escape operation. Deadlines, later assertions and production behavior remain unchanged. Earlier2passed/1cancelled actual runs retain their original provenance. Account11percent remaining;10percent begins preservation. All unrelated branches, linked checkouts and the existing stash remain retained.

## Reviewed guidance integration, current source boundaries

Integrate the four independently reviewed source units at6341649,8650ad5,5308d0f and776d354 with the reviewed two-image publication repair atb121aec. Common handoff history is retained once; the child lane's distinct authored explanations remain below. This integration does not claim complete GUI acceptance.

The exact b121 local root build exited0 with unchanged source at completion,6059package entries and0privacy rejections. Actions38398772848 passed. Normalv1.448.1 is not draft or prerelease, its tag points tob121, and all four expected assets are uploaded. Downloaded provenance and RELEASES hashes match; complete Setup/package download and runtime verification remain separate.

Actual source8650,5308 and776 renderer runs each recorded3cases,2passed,1timeout cancellation,0failed and0skipped. Source5308 executed the extended History alert visibility/keyboard dismissal/unchanged-view/invalid-input checks. Source776 additionally executed exactfile-1radio/focus/Enter/open and offline assertions. Its last completed phase1022 checks release-dialog cancel focus; the next uninstrumented Escape action has no completion proof. Remaining release/resplit/lock/mount and responsive loops remain unverified. All owned trees/desktops are closed, including source776's later source-bound saved-tree confirmation after original closure failures. Original receipts, profiles and genuine scoped captures remain retained.

Shared instructions main d3ecac185eea0c183deee58b1476c76a7e688ca7 passed its exact root entrypoint:96discovered,95passed,0failed,1unverified(1671.6s). The Bash synchronizer requires Linux/macOS/Bash and remains unverified on this Windows host. All83managed targets were installed with83backups and independently read back current atd3. The full product goal remains active; latest allowance12percent, preservation threshold10percent, no fixed token ceiling.

## October 13 current verification correction

Source `f1f6a0090e76df9c9d3ce1cedfaceaeead9a4eda` failed root production in Actions run `38394238545`: the two genuine README images had no explicit local asset registrations. Packaging and publication were skipped. The bounded correction registers only those reviewed PNG paths and exact bytes, retaining rejection of external and unreviewed images. An inherited duplicate storage diagram is replaced with a link to the unchanged complete diagram above. Focused review and the next exact root build remain pending until their actual verdicts are recorded.

The finite synthetic renderer bridge at `6341649935bc342d968ecdc7430f50f7d89c0a7d` and prelaunch-order repair at `8650ad5ab23650e93ca99c18ccaa4aa237a59e60` have independent source approval. Eight fixture checks pass; separate removal of either actual callback's early validation turns the causal check red. Original operations, assertions and 120000ms/90000ms deadlines remain unchanged. An exact pinned renderer run is assigned in its isolated checkout. This does not establish native or installed acceptance.

The two failed source83 packaged diagnostics remain failed historical attempts, with separately verified owned closure and credential retirement. Recorded converter process creation explains membership churn but provides no trustworthy pre-admission readiness signal. No unchanged third attempt or relaxed process proof is authorized by those receipts. The full native/visual matrix, main integration, installed lifecycle and current live deployment remain incomplete. Account readback is 21% remaining, with preservation at 10% or less and no fixed token ceiling.

## Current combined-suite repair, October 13

The full JavaScript suite at `4514ca130e0d0871da54572bccd4b270f241a3d1` recorded 1,733 tests: 1,696 passed, 12 failed and 25 skipped. Retain that original result. Nine declaration, translation and fixture corrections resolve ten non-runtime failures: the guidance article pair, eight concrete surfaces, two public routes, three finite sample identifiers, actual info-icon wizard entry and the duplicated palette authority negative. Independent bounded source review found no additional semantic loss. The affected groups passed 36 and 16 checks; these are focused results, not a relabelled full suite.

The two runtime failures stopped before launch tools at console/GUI interpreter metadata admission. The explicit GUI-observer role now verifies exact GUI launcher/base subsystem 2 and any declared console sibling subsystem 3, retaining configuration, file hashes, native image, exact command and ancestry checks. Default callers remain strict. Sixteen Python checks and three observer checks pass; removing the role deliberately failed its causal check, and restoration passed. The mocked observer terminal fixture now publishes complete bytes atomically, matching the real journal instead of exposing partially written JSON. Actual native renderer execution remains pending.

Diagnostic entrypoint branch `fcd4f1d83d426959c2076c782777551538240f59` has independent source approval and 11 focused checks with a causal output-containment regression. Both initial acquisition and extra guidance capture use the actual admitted lifecycle output directory. It has not launched the native fixture or package. Reports retain `accepted:false`; it covers one bounded personalization diagnostic rather than the complete GUI matrix.

The existing package remains bound to source `4840f931f67b16cb4ebde81c471d271908c4b021`, not the newer verifier source. Exact root build passed, package privacy 6,059 entries and zero rejections, ASAR SHA-256 `fdc19a65d32748c10a438bf10b4c752a279e17e7fc6c3766aa558f19a5562433`. Frozen 269-file documentation capture is separately source-bound. Main integration, current installed/native/visual acceptance and deployed content remain incomplete. Current account allowance readback is 43% remaining; preservation begins at 10% or less without a fixed token cap.

## Control guidance and responsive verification, current continuation

The current task branch is the October responsive design branch. Source through `379f06d172f2c7a4f11250bffdb4cdfe0f35e6b5` includes independently reviewed authored practice for twelve registered consumer families, a tab-specific explanation repair, measured tab-label wrapping, and an exact interpreter-command recovery repair. The combined sixteen-file guidance suite passed 95 checks. The interpreter default-configuration regression reproduced its failure before the repair and passed fourteen checks afterward.

Diagnostic build `906b84ddcecaf641754fb01db297b38ad5929bc8` passed the exact `build.bat /s` entrypoint, with 6,044 package entries and zero privacy rejections. Genuine isolated native/CDP inspection found a 38 CSS-pixel overflow at the end of the 320-pixel bilingual tab strip. Menu bounds, one-open-panel behavior, sample keyboard navigation, Escape focus return, and observed sample storage/history/admission/network counters passed their bounded observations. These receipts belong to that older diagnostic source. Its pixel-density emulation is not operating-system scaling or browser zoom evidence.

The current source repairs the measured label cause and sample playback bounds. A fresh exact root build and identical rendered comparison remain pending. Unregistered motion-editor utilities are in a separately owned implementation slice; arbitrary font-axis and unsupported native motion behaviors remain explicitly unavailable in practice. The full 4,272-tuple GUI inventory, installed lifecycle, current release and live publication acceptance are not established by these source checks. No cleanup was performed by this task; earlier integration and cleanup entries below are historical records.
## Complete branch integration, 2026-10-13

Every previously unmerged branch, local and remote (34 branches carrying about 330 commits that were not patch-equivalent to main), was merged into main through a reviewed integration branch. Every branch tip is now an ancestor of main, so main is the only remaining branch and checkout.

Resolution ledger:

- Older parallel, interface and encryptor branches whose work main had already reconciled in reworked form keep main's reviewed versions. Their unique commits were checked individually; each is present, superseded by a same-subject rework, or recorded below.
- Newer work is integrated: the managed Ollama runtime installation panel and native ownership dispatch; protected native server supervision, routed alongside managed Ollama through one native request gate that verification and test modes still disable; read-only browser protection status; owned-desktop converter isolation with cleanup that attempts every release and preserves the original failure; separate exit and output-drain deadlines for storage tools; registered Material icon buttons for clear actions; renderer task timing; and the media source review article with a new Cantonese pair.
- Repairs made during integration: unresolved conflict markers committed inside one branch's own merge (converter articles now match main's published text); duplicated catalogue, language-pair and required-inventory registrations; stale translation bindings; a duplicated import; an outdated helper constructor call; and an orphaned 7-Zip 26.03 bootstrap block superseded by main's 26.04 provisioning.
- Inventories: two new articles and the README route are registered as unverified concrete surfaces, and generated public routes were refreshed to 220. Three reference-only design routes stay outside the frozen 89-state acceptance authority. The reviewed search filter hash is re-pinned after its outcome-reporting change.

Verification at the integration source `b1de246691baa766263051259b384caf08bda4df`: the full JavaScript suite ran 1,634 tests with 1,608 passed, 24 skipped and 2 failed. The two failures are browser-driven renderer tests that need Playwright, which is unavailable on this host; main fails the same two. The exact `build.bat /s` exited 0 at the earlier integration source `a6bd47ca7db7cf152330b4b0964b3ba7678d8121` and is recorded separately for this source. No installer was produced locally.

Cleanup result: after the verified archive and proof that all 99 local and remote branch tips were ancestors of main `6df629d68f643c45faa1c6081d55208e5d1139e6`, all 35 linked checkouts, 41 local branches and 58 remote branches were removed. Main is the only branch and checkout locally and on the remote, with no stashes. Main's Windows release delivery and documentation publication succeeded; release v1.424.1 is a normal release targeting that source with its Setup, full package, RELEASES and provenance assets.

Not verified by this integration: actual GUI acceptance remains 0/4,272 tuples; native converter admission remains unavailable; frozen GUI production lifecycle closure and installer production remain unverified; merged branch work carries no runtime or installed verdict of its own.

Preservation: a pre-cleanup archive of all 36 checkouts and the complete Git administrative directory was verified (562 MB, every entry count matching the tracked and non-ignored file lists, all hashes verified, all-refs bundle verified). Git-ignored files such as dependency trees, build output, local profiles and ignored evidence are excluded from the archive by the owner's instruction and are not retained after their checkouts are removed.

## GUI and current-main reconciliation, 2026-10-12

This merge retains GUI parent 9d3b0130112d61e60fe33c46af7745c2cd43a347 and main parent 07a9d2869725f8312ac0bc0642e3ccd55e058b34. It changes no native storage implementation, GUI provider or renderer recovery behavior. Separate converter admission 18f98d53ca50de31180b7117661be4c55856db2e remains unintegrated.

Conflict ledger:

- Converter service fixtures retain main's synthetic converter import alias and single early unverified-provider test. Both parents had equivalent checks; no duplicate is retained. The retired permission-only sandbox is byte-identical to main.
- The encrypted upload callback fixture retains main's minimum logic-only HTMLElement base. No custom-element registration or browser layout is inferred.
- Public route declarations are joined by route/feature identity, preserving nested surfaces, then refreshed through the accepted helper against the combined catalog. The result has 105 feature families and 208 routes, all unverified with empty browser evidence. Main's 187-route receipt remains historical, not evidence for this expanded catalog.
- Main's finite translation classification is reconciled with the GUI parent's established API/default/state display translations. Literal product names remain unchanged, and missing entries, altered declared values and untranslated prose still fail. No product translation is removed. English/Cantonese article unions have refreshed normalized UTF-8/LF bindings.
- Main's exact converter media UTF-8 repair and source-bound publication/production snapshot remain present. Historical handoffs from both parents are retained below and in the continuation file, without rebinding old receipts to this merge.

Focused evidence: 15 converter sandbox/service checks, four personal-vocabulary handler checks, five local-language checks, four translation-inventory checks, four route-refresh checks and two route-contract checks pass, 34 distinct checks total. Refresh check mode reports 105 feature families and 208 routes. Initial merged translation checks exposed stale article hashes and main-only display expectations; the reconciled source resolves both. No broad suite, build, product GUI, capture, installed operation or native behavioral acceptance ran. The GUI state inventory remains 22 declared routes, 67 unavailable providers and zero of 4,272 accepted tuples. Independent source review is next.

## Retained main history at 07a9d286
# Preservation closeout, 2026-10-12

The user requested preservation and cleanup; account readback showed 8% remaining. New implementation has stopped. See CLOSEOUT_PROMPT.md for exact preserved sources, negative native admission, the unfinished offline provider, frozen GUI lifecycle gaps and continuation. No goal completion or deletion is claimed.

- Main before this record: 4f351f28141312550d699af89b2c90414783daf1.
- GUI recovery: 59323c4cda8bfe7077c01340aea0fda97d4301b9, source-only 23/66, 0/4272 actual accepted tuples; conditional restoration concern remains.
- Converter recovery: 18f98d53ca50de31180b7117661be4c55856db2e, actual startup unavailable at BEHAVIORAL_PROBE_FAILED; typed diagnostic remains unexecuted.
- Canonical recovery: 770f2dfaea4758d4ec9225e25d8c34b45e605a14, independently reviewed source; full candidate sweep remains unverified.
- Inventory: 35 product and 15 canonical worktrees; unrelated and unfinished work retained. The archive directory exists; verification and cleanup prerequisites remain pending.

# Historical snapshot before preservation

## Generated route declaration repair

The catalog now maps to 187 declared routes and 105 feature families. Six focused inventory/refresh tests and refresh check mode pass. The helper rejects duplicates and existing evidence-bearing rows, preserves additional nested surfaces, and leaves every acceptance declaration unverified with empty browser evidence. No live publication, browser or packaged acceptance occurred.

## Translation inventory repair

Five local-language source checks pass, including negative cases for untranslated prose, changed or removed literal entries, and complete current history validation messages. The exact API/default/state values remain unchanged; two missing history-pruning messages now have Cantonese copy. No rendered acceptance is claimed.

## Encrypted upload callback fixture

The focused source-only callback check passed once after supplying the minimum logic-only HTMLElement base. It exercises current encrypted visitor-cache persistence, locked pending input, stale authorization and awaited reset. No browser launch, package build or installed operation occurred.

## Active continuation, 2026-10-12

Current main is 07a9d2869725f8312ac0bc0642e3ccd55e058b34. The e7099d37 article repair has accepted complete deployment-archive comparison, all 234 live files, strict UTF-8 article bytes and exact About homepage at that observation. The deployed home and stored homepage are https://ding-ding-projects.github.io/material-file-encryptor/. Later source does not inherit that live verdict. Previously accepted exact-source releases remain 96dd/v1.403.1, f0d95/v1.404.1 and 80f6/v1.405.1.

GUI preservation source 04bf6c25a9b713e94b1a28084e205cc59c719466 is pushed and verified, with exact parents 9d3b0130112d61e60fe33c46af7745c2cd43a347 and 07a9d2869725f8312ac0bc0642e3ccd55e058b34. Independent merge review found no surviving source defect; 34 focused checks passed. Native 80 MiB defaults and updater, BOM, release-index, ASAR, cache, startup and publication behavior were preserved by the source merge. These checks do not certify new runtime behavior. Its isolated exact-source producer started build.bat /s at 2026-10-12T22:58:04.8123288Z through the reviewed r7 controller; package and runtime verdicts remain pending.

Separate converter source 18f98d53ca50de31180b7117661be4c55856db2e is preserved remotely and is not an ancestor of main. Exact r7 build and installer production exited 0; accepted inspection recorded 764 ZIP entries, 665 payload entries, 5,718 ASAR entries and zero rejected entries. Actual admission attempt d6e3 reports accepted=false with BEHAVIORAL_PROBE_FAILED in provider-probe. The root exited 1; job accounting reports total 10, terminated 0, with natural closure. The precise failed subpredicate was omitted and remains unknown. Customer input and the hex sanity conversion were not reached. A minimal typed diagnostic variant is planned, not executed. Production success remains separate from failed runtime admission.

The GUI inventory remains 22 declared routes, 67 unavailable providers, zero of 4,272 accepted visual tuples and 74 addressable design gaps. One offline-populated source unit is in progress without acceptance. All four original focused fixture failures are repaired; the historical broad result remains incomplete at 870 passed, 29 failed and 40 skipped. Full required-feature acceptance remains open at 105 families and 210 surface rows.

Canonical instruction recovery source 259 is pushed, with main at b81; its native selector/compiler unit still awaits review and the full verification sweep. Unrelated work remains retained. Public progress comment 18889746 was read back and matched the posted state. No new GUI captures or full-completion verdict are claimed.

Next: obtain the narrow typed diagnostic evidence without inferring the missing admission cause, observe the frozen GUI producer, independently review coherent source units and complete actual interaction/design parity and installed-update acceptance. Initial installation, removal, real-data migration and deletion remain deferred. The required archive destination is unavailable. Preserve original data, mounted work, existing installations, historical receipts and ownership-uncertain work.

## Historical continuation snapshot before 07a9d286 refresh

The prior handoff below is retained verbatim, including its earlier pending states. Only the current snapshot supersedes those states within its exact evidence.

## Active continuation, 2026-10-12

Main includes the one-byte converter media article repair at e7099d37a881a1327451ed432dda358bcf3c3cd8, pushed and verified by remote readback. Strict UTF-8 and the corrected source hash pass; the Cantonese article is unchanged. New live article bytes and the new workflow verdict remain pending.

Three accepted normal releases are bound to their exact sources: 96dd/v1.403.1, f0d95/v1.404.1 and 80f6/v1.405.1. The complete documentation deployment archive for 80f6 contains 234 files, each matching the live bytes. The deployed home and stored About homepage are https://ding-ding-projects.github.io/material-file-encryptor/. This proof belongs to 80f6, not the later article repair.

Native behavioral admission at 18f98d53ca50de31180b7117661be4c55856db2e is pushed and verified on its preservation branch, not integrated into main. Its r7 production ran exact build.bat /s and build-installer.bat /s with exit 0; all owned jobs settled naturally. Package inspection reports 764 ZIP entries, 665 payload entries, 5,718 ASAR entries and zero rejected entries. The 25 focused checks and independent source review do not establish real AppContainer or installed runtime acceptance. Earlier SOURCE_NOT_FROZEN and interrupted production records remain historical evidence.

GUI source 8659 has 36 focused checks and independent source review with no surviving finding. Its inventory remains 22 declared routes, 67 unavailable providers, zero of 4,272 accepted visual tuples and 74 addressable design gaps. Source fixture repair f0d95 corrected all four original focused failures. The historical broad result remains incomplete: 870 passed, 29 failed and 40 skipped. No broad green or rendered acceptance is inferred.

The full required-feature goal remains open at 105 families and 210 surface rows. Next work is actual native behavioral acceptance, source-bound GUI interaction and design parity, then accepted-channel installed update and restart continuity at a safe boundary. Initial installation, removal and real-data migration remain deferred. The archive destination is unavailable, so deletion remains pending; retain original data, mounted work, installations, historical evidence and ownership-uncertain work. This snapshot is not full completion.

## Historical preservation record

This earlier snapshot is retained verbatim apart from its heading. Its pending production and fixture states are superseded only by the exact current evidence above.

## Historical continuation snapshot before e7099d37

Implementation has resumed under the approved full-goal plan. Main contains independently reviewed converter admission retirement and synthetic service-fixture repair at f52b6542ec03d7f35bd3daa03b077acb90411739. The permission-query-only launcher stays unavailable before converter input is read. Twenty focused checks pass on pinned Node24.19.0 and installed Node26.10; this is component evidence, not operating-system isolation.

Normal release [v1.402.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.402.1) is bound to that exact source, with draft/prerelease flags false. [Windows delivery38303555472](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38303555472) and [documentation38303554680](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38303554680) succeeded. All four downloaded release assets match size and SHA-256 provenance. The Squirrel index matches package name, size and SHA-1; ZIP integrity and safe entry inspection pass. ASAR inspection reports5,718entries and zero rejected entries. No installer or installed application was executed for this proof.

The complete234-file documentation deployment archive was read back and every live file matches its archived bytes. The exact deployed home and stored About homepage are https://ding-ding-projects.github.io/material-file-encryptor/. Historical HTTP403 evidence remains historical. A separate source comparison identified replacement decoding of invalid UTF-8 in docs/features/converter/media-plan.md; that content distinction remains open rather than being silently called raw-source equality.

Native behavioral admission is preserved locally at18f98d53ca50de31180b7117661be4c55856db2e on codex/converter-admission-01a131a2. Its25focused checks and independent source review pass. Exact local build.bat /s exited0 at2026-10-12T20:55:43.7942838Z; the controller then stopped at SOURCE_NOT_FROZEN before installer production. The observed generated material.js status remains recorded. Current raw source, HEAD blob and packaged ASAR bytes match exactly, but producer settlement is unproven and its output reservation remains retained. No new production, native-runtime or installed verdict is inferred.

The preserved GUI history was reconciled with current main at ec92e87c3f891c06c05bb0e6abef343c9e854155. GUI-only continuation at23735c5a02ee529ada92bd4995fd6f598a37e6a6 includes independently parsed deeply frozen89-state authority and read-only startup readiness before synthetic context-file creation. Both repairs have causal regressions and independent source review. They remain branch-only source evidence. The inventory is22declared acquisition routes,67unavailable providers and0/4,272accepted visual tuples. Full required-feature delivery remains105families/210surface rows, with no aggregate completion claim. Every GUI lane explicitly uses gpt-6-astra.

A new bounded primary fixture run reports12checks:8passed,4failed,0skipped. Remaining causes are the extracted website upload callback, technical/localized label classification, two missing history translations and25missing generated route declarations. Archive-localization and desktop callback checks passed. The interrupted historical broad result remains939reported,870passed,29failed,40skipped.

Next: finish exact installer production in proven isolation, inspect exact package bytes, execute the narrow real GUI sequence, reconcile current fixtures, then expand explicit acceptance tuples and complete applicable required-feature rows. Preserve existing installations, mounted work, original vaults, historical evidence and ownership-uncertain branches/checkouts. Existing-installed update is authorized only after accepted-channel proof at a safe boundary. Initial installation, removal and real-data migration remain deferred. No deletion is authorized without a fresh verified archive and complete ownership, preservation, remote and ancestry proof.

## Historical preservation record


## Retained GUI reconciliation history

## Preservation checkpoint after interrupted verification

## GUI candidate reconciliation, 2026-10-12

This candidate merges main 2e61a9f64123f43e317f10e27c687a357dbe3d24 into preserved interface source 6b86cd2c074cc75a8ef9ee204ab75d8aa2a2e653. Both histories remain parents of the merge. It is source reconciliation, not accepted production, installed behavior or visual-matrix completion.

Conflict resolution ledger:

- Host service construction retains protected access, mutation history, browser proposals, reviewed account transport and accessibility state. It also passes the packaged flag to the immutable documentation cache, closes that cache, and supplies the verified bundled CLI directory to startup photo lookup. Duplicate imports and duplicate surprise dispatch/admission entries are removed.
- Startup lookup retains the verified bundled CLI transport from main and the runtime accessibility export from the interface candidate. The renderer retains notification narration and the newer feature mounts while adopting main's deferred update check, trusted-interaction dismissal, modal exclusion and bounded startup window. Quiet and school changes dismiss the presentation. The registered surprise remains its existing labelled region.
- Packaging retains browser host and extension resources and main's PDF debug-map exclusion. Main's updater raw-byte/BOM/hash checks, Squirrel index normalization, ASAR block inspection and documentation deployment changes remain intact. Native storage source is identical to main; only the candidate's separate browser-host project differs under native/.
- English and Cantonese personalization articles retain both additions. The language-pair registry is a source-keyed union with normalized UTF-8/LF bindings. Earlier handoff and roadmap evidence is retained as dated history.
- Existing startup-select readiness and per-provider context target repairs remain intact. The mounted context fixture accepts an explicit Enter or Space activation and records which key produced its single-editor-render and focus proof. Invalid keys fail before input.

Focused verification: startup photo, startup orchestration and documentation cache 23/23; context targeting 10/10; access select readiness 3/3; context/native fixtures 10/10 after the Space addition; translation inventory, narration and surface registry 15/15; Squirrel normalization 1/1; startup registration 3/3; selected updater byte/hash cases 6/6. Syntax and merge-marker checks are separate. ASAR tests were unavailable in this isolated checkout because @electron/asar is not installed; the inspector and tests are byte-identical to main and are not newly certified here. No build, package production, GUI launch, capture, installer or migration ran in this slice.

Next bounded production route: freeze the reviewed candidate, invoke exact build.bat /s and build-installer.bat /s through the existing owned hidden-desktop producer, retain start/completion source and byte hashes, then open only its admitted extracted package with openGuiAcceptancePackage. Use a fresh synthetic non-M: fixture and exact process/profile ownership. Run startup-select readiness first; createMountedFoundationFixtures provides drive-overflow with contextActivationKey set separately to Enter and Space. Observe select A/right-click B, exactly one target editor, focus, Escape/outside/navigation dismissal, persistence and independent restoration. Disabled, stale, removed and locked negatives require their own observed runs. The default acquirePackagedBaseline tuple list covers only three states and cannot prove the 89-state/4,272-tuple matrix. Persistence and the remaining runtime negatives are not claimed by the fixture unit checks.

Converter admission belongs to a separate review lane. Preserve the mounted drive, existing installation, vaults, historical profiles, rejected receipts and original captures. Initial installation/removal and real-data migration remain deferred. No remote push, main integration, publication or cleanup belongs to this candidate slice.


The requested preservation and cleanup pass is in progress. The full product goal is not complete. Product main retains the accepted native 80 MiB implementation; newer interface work is preserved on codex/integration-20261011 at e1891f08bf5463fa93435d179060231ad8d52216 and its original task branches.
## Preservation closeout, 2026-10-12

Implementation stopped at the user's closeout request. The next-phase plan is recorded below; its repairs have not begun. Preserve unfinished source on the existing remote branches rather than integrating it during this pass.

The accepted implementation is `5f76e8117145b7245bd3b4f8fb52dac4d0f9156f`. Windows delivery run [38284642250](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38284642250) completed successfully, including default-release promotion. Normal release [v1.400.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.400.1) has draft and prerelease flags false and the exact source commit. Downloaded installer, full package and RELEASES sizes and SHA-256 hashes match provenance; the Squirrel index SHA-1 and size match the full package. Inspection of the downloaded application reports PACKAGE_PRIVACY_OK, 5,718 entries and zero rejected entries. Thirteen focused package/documentation tests passed. Installed execution, update, removal and full GUI acceptance remain unfinished.

Documentation deployment run [38284642105](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38284642105) succeeded for the accepted source. Live clean provenance and both package-integrity articles matched that source. Downloading the complete deployment archive returned HTTP 403, so this pass does not establish complete site-archive byte equality. This later documentation-only closeout does not relabel those earlier build or runtime receipts.

The existing public gallery and inventory returned HTTP 200, and all 14 approved image URLs returned HTTP 200 with image/png content. Two originals remain withheld because they expose local paths. Ten historical records lack validated capture dates/timezones; four packaged Windows records carry UTC timestamps from 2026-10-09. This is a point-in-time delivery check of previously published evidence, not current-source pixel or runtime acceptance. No new capture or duplicate gallery was created.

Both local repositories were clean and matched their remote main branches before this handoff. No additional local branch, linked checkout or stash was present. Historical remote branches, primary checkouts and private evidence remain retained. No deletion occurred: the required off-disk archive destination was unavailable and no proven task-owned branch or linked-checkout deletion candidate existed.

Next implementation sequence:

1. Investigate and repair converter sandbox capability admission. The baseline log shows a network connection attempt reaching ECONNREFUSED despite the probe claiming restrictions. Verify actual enforcement with bounded behavioral probes and reject unsupported runtimes before delivering converter input. Host tests and packaged Windows enforcement require separate evidence.
2. Correct Windows-path update fixtures on Linux without weakening production checks. Repair extracted callback harnesses, missing Cantonese inventory and generated public-route inventory; classify external download prerequisites separately. The recorded broad suite remains failed and incomplete: 939 reported, 870 passed, 29 failed and 40 skipped.
3. Review coherent preserved integration units, then resume GUI implementation and source-bound capture. Every new GUI design, implementation, review and capture agent explicitly uses `gpt-6-astra`. Investigate renderer startup timeouts and native-selector assumptions through actual behavior before treating them as product defects.
4. Complete the required feature/surface inventory, responsive visual matrix, full bounded verification and isolated installed lifecycle. Publish only independently reviewed changes and preserve precise unavailable or unfinished boundaries.

## ASAR integrity inspection, 2026-10-12

The package inspector previously accepted same-length ASAR content corruption because it checked extracted length without validating the declared integrity metadata. It now requires supported SHA-256 content and block hashes, a positive safe-integer block size and exact block count. Unpacked entries receive an independent actual file-type and length check, including empty entries that the archive reader otherwise returns without accessing their loose file. Existing private-directory exclusions, archive-cache invalidation and sanitized diagnostics are preserved.

All eight focused tests pass. Four newly added integrity tests failed against the previous inspector before the repair. Independent bounded source review found no surviving concrete defect and repeated the eight passing tests. This is synthetic archive and source evidence, not Windows production, installed behavior or publisher authentication. Documentation in both languages describes the boundary.

The unchanged baseline `660dd563820e6d3db51ccbf22f2f284b7d1de201` broad JavaScript run reported 939 tests: 870 passed, 29 failed and 40 skipped. Its remaining update-service worker was stopped after bounded observation, so the run remains failed and incomplete. No broader green verdict is claimed or inferred from this focused repair. Preserve the previously deferred installation, migration and full visual acceptance boundaries below.

Next: verify exact-source production through the existing Windows build and genuine Squirrel publication route, independently inspect delivered bytes, then choose the next bounded unfinished unit. Do not upgrade historical runtime evidence to the new source.

## Preservation checkpoint after interrupted verification

The preservation pass verified all six outstanding remote tips, including main at 97a87c280d204651aa25304cb10146081cf1a175 and codex/integration-20261011 at 6b86cd2c074cc75a8ef9ee204ab75d8aa2a2e653. Product code on main retains the accepted native 80 MiB baseline. Newer interface code remains preserved on the integration branch and its original task branches. The full product goal is not complete.

The complete private archive of 30 checkouts and common Git administration passed integrity, exact 23,470-file inventory, before/after source stability, destination-boundary and access checks. Its 269,372,442 bytes have SHA-256 3eff8dca6bd0d09953edb29ba87ad4f7a87e32e5587c89c5f5b0b526ee6152e7. A separate hash-verified private copy preserves 273 announcement files (317,266,144 bytes). Cloud synchronization is unverified. This archive captures the stated source snapshot before this documentation-only follow-up.

No deletion candidate qualified. The explicitly owned storage-packing tip is an ancestor of remote main, but its 20,244 non-announcement ignored entries remain unclassified. Other candidates remain active, incomplete, unmerged or ownership-uncertain. All original checkouts, branches, unclassified ignored data and partial archive passes remain retained. No process was terminated to finish preservation.

The latest exact build.bat /s at e1891f08 exited 0. The subsequent build-installer.bat /s was interrupted after packaging began. There is no final installer or supervisor exit receipt and no newly accepted installer output. Current observations show the recorded processes and exact named hidden desktop are absent; absence does not establish an exit code or normal closure. Retain the entire diagnostic run and its read-only recovery record. Earlier complete production evidence remains bound to375373a.

Current JavaScript verification remains1326passed,23failed,24skipped at375373a. A later bounded run had49passed and4password-verification failures. Three fail during initial history setup before their named cancellation/recovery scenarios. A bounded synthetic diagnostic is prepared but unexecuted. No real credentials or mounted data were inspected.

Context-provider targeting79adffeb and startup-select readiness2a2012b8 have independent source acceptance. The prepared fifth interaction controller has independent source review but has not run on a newly admitted package. Genuine375diagnostics verified composed targeting and Escape/outside/navigation dismissal while retaining startup action unavailability. There are zero accepted tuples in the89-state/4272-tuple matrix.

The established feature ledger contains105families and210rows, including the previously reviewed server-manager pair. Its historical104/208baseline remains recorded. Current classifications are113partial,63implemented-runtime-unverified,10unknown,18not-applicable,4deferred and2missing;192applicable rows lack complete current runtime evidence.

Keep the existing drive mounted. Real-data migration, initial installation and removal remain deferred. Safe automatic update of the matching existing installation is authorized after a verified accepted-channel release, at a normal safe boundary with preservation and installed-version verification. No installed update occurred here.

Retain incomplete, active, unmerged, unpushed, ownership-uncertain and load-bearing branches/checkouts. Cleanup requires complete verified source/administrative archives, separate safe preservation of ignored announcement variants and evidence, exact remote proof and ancestry into main. Unknown process ownership is not grounds for termination.

Next after preservation: recover or repeat only the missing source-bound installer phase through the reviewed quiet route after fresh admission; inspect package bytes; run the accepted interaction sequence; complete the combined checks and visual matrix; resolve the four synthetic verification failures and remaining finite features. Do not present archived or pushed unfinished work as delivery.

## Current interface integration checkpoint, 2026-10-11

The interface remains under verification. Main f6990e24 and normal release v1.275.1 retain the separately accepted 80 MiB storage result. Keep the existing mounted drive active and defer real-data migration. Initial installation and removal remain deferred. Safe automatic updates of the matching existing installation are authorized after verified accepted-channel releases, preserving active work and verifying the installed version. Do not open or retain visible terminals.

The exact build.bat /s and build-installer.bat /s both completed with exit zero at 375373aeb32251c5150b7dc4e6021b3a5abbe7d2. The held supervisor also exited zero; the job emptied, recorded owned processes were absent and the hidden desktop closed normally. Explicit Default-desktop observations reported zero terminals before and after. These are point observations. The immutable package receipt has SHA-256 916290014ec1e98e51658810d3c6243cf7d61b5773f8c403f2fb01eda480f6ee. Squirrel archive validation covered 963 entries and 861 matching extracted payload files. This local package is not a new public release or an installed update.

The actual combined JavaScript run at 375373a executed 1373 tests: 1326 passed, 23 failed and 24 skipped. Its command exited 1, held supervisor 2, and owned closure passed. A later bounded four-file run under a canonical tool environment and short owned temporary path executed 53 tests: 49 passed, four failed, zero skipped. Those four converge on password verification; three fail during initial history setup before cancellation/recovery injections. The retained logs cannot distinguish derivation mismatch from a caught exception. Neither focused results nor fixture repairs replace the combined verdict.

Genuine fresh-package diagnostics reached startup, registered controls and the stationary Help frame. A selected/B context targeting was verified through composed ancestry. Escape, outside-pointer and navigation dismissed the real menu. Startup still exposed a deferred Material select getter exception that prevented access mounting and appearance admission. Separately, merged providers passed an inner Shadow DOM node instead of each action provider’s resolved target. Source repairs 79adffeb and 2a2012b8 have independent review and causal regressions, but have not yet been rebuilt or verified together. Four platform fixture corrections at a425c646 also have independent review. The original owned branch tips are preserved remotely.

Zero of the 89-state, 4272-tuple visual matrix is accepted. Current diagnostic screenshots are private evidence, not promoted matrix tuples. Layout-probe/reference comparisons and physical DPI proof remain separate. The earlier dc498289 production evidence and unsuccessful 7192b4c build are preserved under their original source and verdicts.

Next: rebuild the integrated repairs through both exact production entrypoints, then verify actual fresh startup, appearance/lock actions, focus, persisted side effects and independent restoration. Continue the finite feature inventory and diagnose the four password-verification cases without touching real credentials. Main-runtime cryptographic comparison, full server management, protected complete reset, new OAuth enrollment and other finite-ledger gaps remain unfinished. Retain ignored diagnostics, controller versions, profiles and private announcement variants. No deletion qualifies until archive, ownership, preservation, remote and ancestry proof is complete.

Historical records below retain their original scope. Current decisions above supersede earlier deferrals.

# Verified native storage unit, 2026-10-11

## Verified storage packing update, 2026-10-11

The native engine now defaults to an 80 MiB physical part cap (83,886,080 bytes) and packs durable mounted writes after the final writable handle closes. Immutable snapshot packing, generation-aware cancellation and bounded history publication preserve concurrent writes and recovery.

The exact production source `e06df2a14643932f5f23289ae4eea2d8e45b3676` passed `build.bat /s`, 43 native core checks and the complete synthetic mounted lifecycle, including authenticated reopen. A separate measured probe produced 83,866,588-, 83,866,588- and 254,672-byte parts. See [physical packing and measured evidence](docs/features/storage/physical-packing.md).

Real existing-data migration, the complete GUI redesign, the full visual matrix and actual installed lifecycle remain pending. This storage result does not certify those separate outcomes.

# Final preservation source unit, 2026-10-11 UTC

Reviewed source 0e7b7178e32760bf44136f8f7920adbb0e1508c2 is included in this integration. It retains 8d83230 and corrects the independently reproduced sibling-field rollback defect. CSS property fields use registered outlined controls and the original change/Clear/Reset, validation and persistence authority. Shared mutate renews only the still-owned cohort after successful synchronous rollback; unrelated replacement and persistence faults do not renew. Two fresh review lenses are dry. The focused source suite passed16/16, independent sibling/typography/Reset probes passed, and parent ran the decisive mounted property consumer1/1. Unique per-property guidance, vendor keyboard/accessibility and real pixels remain unfinished.

Capture diagnostics 3fd3fb7ea6f1dc4ed5332f302e505d0001355052 are preserved on task/documentation-gallery-20261010 with exact remote proof, but remain incomplete and unmerged. The missing original-click attempt/result markers have NOT been implemented. Do not claim the editor was clicked or occluded from source68ca's seven reached/three unsuccessful scenes. No new capture was launched during closeout.

Installer branch dd56c45 has patch-equivalent contributions already in main, but strict ancestor proof is absent and its checkout is retained. PNG branch fd259295 contains unintegrated converter resource-release source across CleanupActions.cs, Native.cs, Program.cs and converter-sandbox.test.js; it has remote proof, no fresh lifecycle acceptance and remains retained. Preserve all eight checkouts, every ignored evidence path/profile and all private announcement variants. Fresh archive machinery has review gaps and is not yet a verified backup. No deletion qualifies.

Current public files corrected the historical99e07c8 publication finding. The immutable source-history finding remains unresolved without authorized rewriting. The affected99 and f79 production runs were canceled before publication; their publish steps are skipped. A read-only sweep of407 editable release/issue/Discussion bodies found zero matches; current-tree technical/upstream/proper-name/synthetic matches were classified narrowly, not globally exempted. The source repository is public, as verified through the actual CLI; no visibility change occurred.

Strongest independently accepted package remains normalv1.259.1/source68ca7f15, separate from this newer source unit. Installed startup/update/restart and fresh Setup lifecycle remain unverified. Native headroom admission failed; existing1.133.1 occupies the current-user installation destination. The one public capture-gallery lane is finishing separate source/hosting/image verification. Full105-ID/210-row, pure Material Design 3 and advanced editor/motion/guidance acceptance remain unfinished. This is preservation closeout, not goal completion.

# User-requested preservation closeout, 2026-10-11 UTC

The user requested preservation and safe cleanup before full delivery. The full goal remains unfinished.

Verified main f569c52257275cf52532629d359084bae1e836e5 includes c5d412f typed appearance numeric/name fields. The README opening is rewritten around the independently accepted v1.259.1 download, separate source/package/UI/native verdicts and explicit pure Material Design 3 requirement; historical records and image provenance remain retained. All 31 opening local references exist.

Pending source: property candidate 8d83230 has a confirmed sibling rollback defect, corrected at 0e7b717. Correctness review and actual mounted regressions pass; fresh second review and preservation remain pending. Capture diagnostics 3fd3fb7 have reviewed locator/count/ownership improvements; an atomic before-click/result marker correction is settling. Neither pending unit is declared integrated or rendered accepted here.

Exact 68ca v1.259.1 package bytes pass independent source/privacy/CRC/Squirrel checks. Ten-scene raw evidence retains seven reached and three unsuccessful scenes, with no editor-click or modal-occlusion proof. Repaired-source native execution did not occur: fresh memory 1314914304 bytes was below the unchanged 1610612736-byte floor. Current-user fresh installation also stops at the existing 1.133.1 destination; a genuine disposable user or VM is needed for fresh lifecycle proof. Do not rename destinations or alter the retained installation to evade that admission.

All eight source checkouts, every unproved branch, ignored evidence, failed profiles and private image variants remain retained. The previous archive predates newer work. A fresh complete source/administrative archive and separately verified ignored-image preservation are pending before any deletion. Historical profile deletion was rejected by automatic approval review with reason blocked by policy; no alternate route was attempted. One bounded public-gallery publication lane is reusing the existing public capture repository, with publication and current image privacy/delivery still unverified. No capture/build/implementation workflow should be newly launched during this closeout.

# Typed appearance fields and exact-source verification, 2026-10-11 UTC

Candidate c5d412fc1021f0e97cee7eca88ed3ac59146440c converts numeric fields, layer names and preset drafts to registered outlined text fields. Two independent source reviews were dry. Parent mounted checks passed 15/15; an independent additional mounted adversarial case passed. The author's separate translation checks passed 3/3. The existing function named clamp rejects out-of-range values; it does not clamp them. Original persistence rollback, current target/state/group/layer identity, locks, canceled/read-only/disabled/detached/disposed admission and preset drafts are retained. Guidance and Clear for these fields were missing before this change and remain unfinished. Actual component keyboard/accessibility and pixels remain pending.

Exact 68ca production run 38150790817 completed build, genuine Squirrel packaging and promotion successfully. Normal release v1.259.1 passed independent downloaded-byte acceptance: all five hosted assets match hashes/sizes, every archive entry passes CRC/decompression, 664 payload files match, Setup embeds the exact package/feed/updater, 202 tracked source files bind to 68ca, and 6272 privacy entries have zero rejected. Installed acceptance remains unverified. Exact 68ca static deployment 38151379003 passed; its artifact 11705993810 ZIP SHA-256 is 525f874686ecca1bbbcaccdeffa0b3357e8e3f3daa0982d51d1b6857e9ce7c74. Ten-scene raw capture 38151495786 passed provenance/integrity and recorded complete nine-process closure. Actual pixels were inspected: seven intended scenes were reached; history action locator count was not one (zero versus multiple is unrecorded), and appearance Close/action were not reached. Those three scenes fail acceptance. These receipts do not prove a newer source.

The repaired-source native plan passed synthetic and prepared-only checks after verified ignored cache reuse. Independent review confirmed the controller's sole change is its source identifier. Fresh native memory at 2026-10-11T15:31:26.681Z was 1314914304 bytes, below the unchanged 1610612736-byte floor, so execution did not occur. Retain the failed old observation, unknown historical product closure and profiles. No alternate deletion or forced termination is authorized. All 105 feature IDs and 210 complete-surface rows, full pure Material Design 3 conformance and installed lifecycle/updating remain unfinished.

# Native observer standard-input compatibility repair, 2026-10-11 UTC

Reviewed/preservede1909c834fb6ecdafff1d5c39e3a727e58153ce5 replaces the task-owned buffer-only stdin shim with a standard UTF-8 TextIOWrapper/BytesIO stream. Actualinstalledreader keeps its MAX_STATE_BYTES+1 bound andvalidation; allowlists, source/ownership checks, backend/journals andinstalled/sharedhelpers areunchanged. Finally restoresoriginalstdin andclosesonlyownedstream. Twoindependentreviews passed; parent admittedpinnedPython/readerSHA then ran2actualreader cases+3observerjournal cases againstmergedsource, allpass. Independentreviewer also provedINVALID_JSON restores/openoriginalstdin andclosesreplacement. These nonlaunchchecks do not prove startup/updating.

Oldpinned5d/root/controller/failed3d231eaf/MT0EI4journal/profile remainunchanged. ParentactualreadterminalAttributeError at2026-10-11T15:03:38.292189Z andfinalinstalled/updateacceptancefalse. Freshobserver/controllerPIDsabsent/nameddesktoperror2 areseparate from originalunknownproductlaunch/closure. Next create a new immutable plan bound to repairedintegratedsource, freshresource/installedidentity admission anduniqueintent/profile/desktop; no unchangedretry, oldstate reuse, forcedkill orprofiledeletion.

FullMaterial/105IDs/210rows, actualten-scene history/appearance pixels, fullmatrix, Squirrelinstalled lifecycle andautomaticready/Later/restart remainunfinished. Allroots/ignoredimages/evidence retained, no cleanupqualifies.
# Registered logo actions and detached-control repair, 2026-10-11 UTC

Preserved52906a02a9ce56e9f07f5998fe269538f71e9a7b retainsc327af2 and passed two fresh independent reviews. Fit/Reset logo are registered md-outlined-button withtypebutton; original nested callbacks/promises, false/rejected results and disposal remain intact. Independently reproduced inherited detached-direct action admission is repaired by the logo-local connection check. The old mounted case was red; corrected14nested cases include detachedReset/Fit andeventsdeliveredafterdestroy. This does not cancel effects alreadyadmittedbeforedestruction. Nativefileupload/focalranges remainunchanged, actuallogo pixels/accessibility pending.

Capture31252ed is integrated atd9155b3; ten actualscenes stillneedsource-boundexecution. Nativeobservere1909c8 is reviewed andpreserved, notintegrated/relaunched here. Original5d failure, unknownclosure/profile and allhistoricalevidence remainretained. FullMaterial/105IDs/210rows, fullmatrix andinstalledlifecycle remainunfinished; no deletionqualifies.
# Source-ready history/appearance capture and retained native observer failure, 2026-10-11 UTC

Preserved31252ed9b235f51fea984267121130776ce490bb passed two independent source reviews. The producer retains six scenes and adds empty locked-history password/action plus nonmodal appearance Close/action through original controls. Unique registered connected component, bounded updateComplete/twoframes/shadowcontent and viewport-intersection prerequisites preserve paintProof:false and diagnostic names; no credential entry/read/action or state injection. Actual ten-scene pixels remain pending.

Exact5e63 live delivery now passed227files/60945973bytes/8698internalreferences,163completearticles including160featurearticles, complete new history pair/fullwiki0375/About, immutablehelper/source/projection/byte bookends. Receipt ZIP6374deef924a9e1eefeb6115cb611667c84412ca6c9a09f2723dd248305a7bd6/artifact11706476566/run38149306033. This is delivery proof, not fullUI/native acceptance.

A distinct fresh native admission2058403840bytes exceeded unchanged1610612736floor, but the one actual controller attempt stopped at AttributeError: Input has no isatty. Exactobserver5d8 supplies onlybuffer; actualinstalledreader firstcallsisatty, independently confirmed. Journal3d231eaf/MT0EI4 contains no tool-started/state/connection/page/status/capture. Original resourcesAbsent:false/launchPending:true/profileRetained:true remains unchanged. Separatefreshobserver/controllerPIDsabsent anddesktoperror2 do not reconstruct historicalproductabsence. Normalstreamrepair e1909c8 is local under independent review inisolatedlockroot; installed/sharedhelpers andpinned5droot remain untouched. No unchangedretry/deletion/forcedtermination occurred.

Logo52906a0 is independently reviewed and preserved, withdetached-directconnectionrepair, but unmerged here. FullMaterial/105IDs/210rows, nativeinstaller/updater/closure and fullmatrix remain unfinished. Retainallroots/profiles/ignoredreceipts/images; no deletion qualifies.
# Reviewed appearance action factory, 2026-10-11 UTC

Preserved candidate04f3555ad436223b18a696d4b1d4f1a2656c407a passed two independent reviews and10focused nested-consumer checks. Appearance actions and nonmodal Close now use registered md-outlined-button, preserving original nested callbacks/promises, current layer/group identity, locks, false/rejected results, disabled/read-only/canceled/disconnected/disposed admission and focus return. State-tab buttons remain explicitly native and unchanged, as do numeric/text fields, uploads/drawing and other nested control islands. No appearance keyboard/accessibility/pixel acceptance is claimed.

This integration preserves the caption wrapping/diagnostic changes and the separately repaired history source. Exact0df six-scene caption recapture38148978687 passed independent raw/hash/source/closure intake and actual pixel inspection. The full reset caption wraps across two lines at English320x844/DPR1dark: host222x71.1875, label174x51.1875, computed normal/wrap/clip, matching client/scroll dimensions. RawZIP518c585ecb29199187aa5322e962969c10356d36197134a7d7b9532e1495ef40 matches artifact11705881001. Later source changes cannot inherit its identity or broader matrix acceptance. Complete105/210 delivery, full Material Design 3 matrix and installed startup/updating remain unfinished. No cleanup qualifies; retain all roots, ignored evidence and announcement variants.
# Private-history controls and reviewed identity/session repairs, 2026-10-11 UTC

Preserved candidate19d51a91e1e5ed921b49afdefbe20eb05ba4b847, retaining472cada and92eb78a, passed two fresh independent reviews. Registered action/text/password/number/checkbox controls retain original manager callbacks, promises, query input, clear rollback/focus and secret clearing. Native dates/search remain explicit gaps. Ten mounted checks pass, including red-before/green-after regressions for visible/latest-two unique selection, repeated selection/current-record exclusion, lock-refresh-unlock completion and selection away-and-back. A fresh comparison still works after invalidation. Manager encryption/credential/export authority is unchanged; actual vendor keyboard/accessibility and history pixels remain pending.

The paired history article, category indexes, catalog and language hashes preserve all prior content. New articles need actual deployed inventory proof. Appearance action04f3555 is separately reviewed and preserved but not yet integrated here. Caption capture38148978687 is running with exact producer/static0dfefca and admitted ZIP14c2cdd5d21ddf5ccdf1199f525cd242299acce665eb867a1ef81b5c329bd371; no corrected-pixel verdict yet. All105/210 complete-surface rows, fullMaterial matrix and installed lifecycle remain unfinished.
# Genuine converted-control pixels and caption repair, 2026-10-11 UTC

Exactsource6d016f7 capture38148359873 reached all6declared scenes: navigation, light/dark selects, font-family textfield, font-scale sliders and language checkboxes. Independently downloaded rawZIP400643bytes/SHA10fb8f4c8d4405ca732056c0fe6123273d6ce9dffd2d67288d27268366a77a3b matches artifact11705845301; allPNG/measurement hashes, static input bookends and complete9identity closure passed. Parent inspected the actual language-checkbox PNG. Bounded actual pixels do not prove keyboard/accessibility, fullvisibility/occlusion, otherlanguages/scales or fullMaterial acceptance.

The same English320x844/DPR1dark PNG shows Reset Cantonese pl... instead of the full reset caption. Registered host222px/padding24px each side leaves174px internally. The pinned vendor explicitly supports text-wrap/text-overflow customization. A reviewed minimal host override now permits complete labels to wrap, preserving wording/accessible names/callbacks and variable height. The capture inspector also records winning whiteSpace/textWrap/textOverflow and internal label/slot geometry without collecting text/values. Corrected pixels remain pending.

Private-history candidate19d51a9 contains independently reviewed source repairs for duplicate/visually inconsistent selections and stale comparison completion, including the away-and-back selection case; final second review and preservation/integration remain pending. Appearance action candidate04f3555 is independently reviewed source, not integrated or rendered. No cleanup qualifies. Complete105/210 rows and installed startup/updating remain unfinished.
# Selectors, sliders and current-source capture, 2026-10-11 UTC

Candidate10306ae803fadbd7a04b58aee7248a71c4e7e4c8 is independently reviewed and preserved on its remote task branch. It replaces shared selects/ranges with registered md-outlined-select/md-select-option/md-slider, retaining offered localized choices, numeric bounds/precision, original callback promises and lifetime checks. Two independent reviews were dry;20 focused controls/guidance checks and noncancelable late-lock negatives passed. Pinned offline vendor regeneration preserves the strict-CSP adapter. Actual menus, keyboard/accessibility and slider precision remain pending.

Current940378e capture38147624812 passed raw archive214156bytes/SHA347d817ae70a4c1bdd8f2806da6dcdb1e2ee53c14ec3cf433ca1786fea6dc057, all3PNG/measurement hashes and complete9-identity cloud closure. Actual captions and Appearance light/dark remain coherent; these three scenes do not show new textfields/checkboxes. The new producer adds explicit font-family, font-scale and checkbox scenes and uses genuine selector option clicks. Those scenes are source-ready, not executed acceptance. Pure Material Design 3, all105/210 rows, remaining native controls and installed updating stay unfinished.

The6fb archive now has180/180 local font stylesheet links. Actual newer940 live workspace HTML/CSS/three font files match those verified bytes, with source bookends; no complete940 HTML readback or font decoding claim. Fresh native admission14:33:08.640977UTC remains below floor:1403445248bytes versus1610612736bytes, no launch or termination. New private-history candidate472cada is local and under independent review, not integrated or rendered acceptance.
# Shared semantic fields and inspected navigation, 2026-10-11 UTC

Reviewed candidate eccb415b2bd2a7c87c1df48b4bd0e3014a5e566e converts shared text/password/URL/number/checkbox fields to registered Material components. Two independent source/vendor and lifetime/privacy reviews were dry; 18 focused checks passed, with independent late read-only/disconnect/disposal/host-unavailable cases rejecting before the original callback. Clear rollback/focus, original asynchronous callbacks and password-help redaction remain intact. Actual component accessibility, validity and pixels remain pending. Select/date/time/range/color/file/search, public shell and nested editors remain unfinished. Pure Material Design 3 applies to every visible surface.

Genuine source127e capture38146793433 now passes the bounded English320x844 navigation captions and Appearance light/dark interaction. All three PNGs and measurement hashes match the independently downloaded archive, with sandbox/single-target identity and complete owned closure. Three local font declarations are registered but all unloaded; decoding/glyph identity remains unproved. These captures precede the6fb workspace link correction and this adapter. No current adapter or full-matrix acceptance is claimed.

# Separate workspace initial-font route, 2026-10-11 UTC

Exact127e live verification passed225files/60706878bytes/8471references/full161articles/wiki0375/About. The complete180HTML font inventory found179 local links, with workspace.html alone missing. The independently reviewed one-line workspace entry correction now references the same existing local stylesheet before its module, with unchanged CSP/staging. Updated live180/180 proof and current font decoding remain pending.

Genuine current127e capture38146793433 is separately running against its admitted static ZIP94010934b446c560f6abc42736454f5c2dc3748915ea74604ba9c415606c7f43; it cannot certify this later workspace correction. Shared field-adapter implementation proceeds in its isolated owned branch and remains unmerged.

# Generated-route font linkage, 2026-10-11 UTC

Reviewed candidate6c914f0a863c3f43a94ef9d518e8a91851d3b2cf extends the local stylesheet link to generated library/wiki/gallery/article/category shells. Every actual current caller uses depth0 or1; bounded0..8 URL resolution and missing/external-link negatives passed. Local staged fonts, source/privacy/wiki projections and CSP are unchanged. Initial linkage now covers home, desktop and generated documentation shells at source level.

Next: verify this exact live deployment and its local font assets, capture genuine current navigation/Appearance light/dark and inspect concise captions, registered actions and FontFaceSet. Actual font decoding/glyph identity, full matrix, remaining native fields/selects/public-shell controls and original installed lifecycle stay unfinished.

# Declarative initial fonts and concise navigation, 2026-10-11 UTC

Reviewed caption candidatee9b42 is integrated in main3bee78a: navigation alone uses localized concise visible labels with full accessible action/target names. Reviewed font candidate12e33 now links the existing local font stylesheet before modules in the website home and desktop initial entries. Exact staging/path/CSP/loader checks passed independently; async metadata receipt validation and selection authority remain unchanged. The unchanged publisher literal was narrowly classified against baseline rather than hidden by a blanket scan claim.

Generated article/category/wiki pageShell routes still need equivalent initial stylesheet linkage. Current font decoding/glyphs, fresh compact-label and action-button pixels, full matrix and remaining native field/select/public-shell conversion remain unfinished. Genuine source2f59 run38145393537 remains the exact historical palette/interaction tuple, not proof for newer source.

# Registered action buttons and genuine Appearance tuple, 2026-10-11 UTC

Candidatebc859f2d40efb7ccd80ce7547b28c2a56e41b3ea uses genuine registered md-outlined-button actions with original callbacks/promises/guidance. Independent vendor and mounted-consumer reviews passed, including disabled/read-only/disconnected/disposed queued-action rejection, deferred original credential completion, reset cancellation and schedule validation. This is source acceptance only; new action pixels remain pending. Native fields/selects and the public shell remain separate unfinished work.

Genuine run38145393537, producere93 and exact static2f59, now establishes the bounded navigation and Appearance System-to-Dark interaction tuple with current-control observation, source/ZIP/PNG hashes, sandbox/single-target bookends and complete cloud closure. Actual light/dark pixels follow the outer dialog palette. Navigation reveals unintended guidance-caption ellipses inside the fully visible136px first cell, independently confirmed separately from intended horizontal scrolling. Correction and fresh pixels are pending. FontFaceSet remains empty and decoding unproved; exact static source has a shipped but unimported font stylesheet and asynchronous loader, whose pending/rejected state remains indistinguishable.

Full pure Material Design 3, all105/210 complete-surface rows, complete matrix and original installed lifecycle remain unfinished. Preserve all original captures and ignored evidence.

# Corrected-source capture limitation, 2026-10-11 UTC

Normal v1.232.1/source2f59 independently passed five downloaded assets,763 CRC/decompression entries,664 actual Squirrel payload files, exact Setup embedding,5520 ASAR entries,6271 privacy entries with zero rejected paths, unsigned targets and immutable helper/source/config bookends. Run38144574559 and actual exact-current-main promotion succeeded. README now points to this verified version and its225-file/8288-reference live delivery. Installed and rendered acceptance remain separate.

Run38144665236 admitted exact2f59 static bytes and completed sandboxed capture with process/profile/server closure, but the requested scene was not observed. Appearance matched0, no dark request occurred, and both320x844 PNGs show the upper light preferences while the shared host/tabs remain below the viewport. Independent local archive/PNG/measurement validation and five tampered negatives passed; sceneAcceptance is explicitly false. No current visual proof or image promotion follows from this run.

The reviewed producer correction targets the stable Appearance ID, scrolls through normal controls, captures navigation separately, and freshly observes the replacement theme control after theme-triggered rerender. Missing/offscreen/unobserved states keep diagnostic filenames. Product rendering source remains2f59; the next producer must use the same independently admitted static run38144574509, artifact11703943545 and ZIP1e5a28d803f052ba725975c4b6c8e6171ec64aead3dd45eb6b3cc7b0f3ef576d.

Pure Material Design 3 remains unfinished: shared native field/action factories and public preference controls still need registered adapters with their original validation, cancellation, localization and storage authority. A real file picker remains the transport behind a registered visible action. Full matrix draft is preserved unexecuted until the baseline scene works.

# Preferences source correction and native admission, 2026-10-11 UTC

Independently reviewed candidate ec5b81b9e0f8a2c11c40e1d36c08fdd8c44ee195 restores shared palette/font authority and genuine registered Material tabs. Stable instance-scoped tab/panel associations, optional per-tab guidance, original selection/reset/disposal behavior and shared five-column geometry passed focused mounted and negative checks. The normal merge retains later main documentation and native ancestry. This is source acceptance only; rebuilt current pixels and pure Material Design 3 conformance remain pending.

The single installed observation attempt stopped before launch: fresh physical memory was 752,451,584 bytes against the unchanged 1,610,612,736-byte floor. Source5d8, installed identities and a freshly verified supported Python binding were retained. No startup, updater, Later, capture, closure or deletion verdict was produced. Do not retry without distinct fresh admission.

Next: verify the corrected deployed source and artifact bytes, capture the identical 320x844 English/DPR1 preferences states, inspect actual palette/fonts/tab layout and then extend the required matrix. All 105 features/210 complete-surface rows and original installed lifecycle remain unfinished.

# Native verifier ancestry reconciliation, 2026-10-11 UTC

All four original preserved native verification patches already exist in main under equivalent commits. Four verifier source blobs are identical. Normal merge resolution preserved the exact current build script, and the resolved pre-documentation tree matched main1b93e914a7009063a216c3d0f6aeedf30e5d6bc7 exactly. Historical sourceb516 compiled synthetic settlement/outer-teardown self-tests exited0 from workflow38116846135; verifier README now records that evidence and preserves current installed/native/GUI limits. This adds ancestry and factual documentation, not a new runtime verdict. The lock checkout and ignored originals remain retained.

# Genuine preferences diagnosis, 2026-10-11 UTC

Actual capture38142263991 now opens preferences and applies dark through normal controls. Its genuine320x844English pixels reproduce the reported mixed surface colors, serif guidance and741px-tall tablist. Independent source tracing confirms missing website shared palette projection, missing inherited Material font authority and guidance inserted between separate tab flex children. Bounded palette/font/registered-tab repair is in progress on the documentation branch, not yet integrated or rendered-accepted. Cloud-equivalent retained validation passed hashes/scenes/closure with five negative cases; native HWND validation, full runtime observability and universal layout acceptance remain separate. All105features/210surface rows and installed lifecycle remain unfinished. See CLOSEOUT_PROMPT.md for the current concise continuation state.

# Sandboxed capture diagnosis and exact wiki import, 2026-10-11 UTC

Main 4cd6b8b2547d9a18fe34e71484d5ecc7132e4022 contains the independently reviewed explicit Chromium launch binding. Its actual wrapper, five-job inventory and translation checks pass locally. Changed-source capture 38141498203 passed static input and browser bootstrap, then failed at browser-launch with observed sandbox-rejection and SIGABRT. It produced no PNGs, browser identity or layout observations. The precise underlying namespace or sandbox cause remains unproven; unknown process absence and profile disposition remain unverified. No host security setting was weakened. A supported Ubuntu 22.04 hosted capture route is being prepared with the same admitted executable and required sandbox.

The complete wiki revision 0375b87c435ef1743d606233f47b0ee89120cd48 is imported byte-for-byte with verified Home/CLOSEOUT hashes and catalogue provenance. Eighteen publication checks passed, including edited/incomplete snapshot negatives. Hosted deployment of this new import remains pending. README now identifies independently accepted normal v1.221.1/source7af package and full live-content evidence.

Pure Material Design 3 remains mandatory on every visible nested surface. All 105 features and 210 complete-surface rows remain unverified as complete surfaces. Installed lifecycle, full settings/editors/motion/server execution and genuine replacement screenshots remain unfinished. Current native resource admission is below its required memory floor. Account allowance remains unknown after three bounded reads, and the unlimited local goal remains active. Preserve all eight working trees and ignored originals; no cleanup qualifies.

Next: integrate the supported host route, capture the same frozen static bytes without weakening the sandbox, inspect actual pixels/computed styles, and repair the verified preferences mismatch. Continue independently verified feature and installed lifecycle work within real admission boundaries.

# Pure Material Design 3 and capture startup, 2026-10-11 UTC

Pure Material Design 3 is required on every visible application and documentation surface, including nested settings, editors, guidance, tabs and dialogs. GOAL.md now separates historical preview evidence from current completion criteria. All 105 feature IDs and 210 complete-surface rows remain unverified as complete surfaces.

Main 7af86621d60b87c6f3c1da8dd9188bccef72154d passed exact root cloud build/package entrypoints in run 38140488226. Normal v1.221.1 passed five independently downloaded assets, 763 archive CRC entries, 664 actual Squirrel extraction files, exact Setup embedding, 6,269 privacy entries with zero rejected paths, source/config/helper binding and final bookends. Exact-main promotion passed. The complete live documentation matched 225 files, 60,613,583 bytes and 8,272 internal references with zero missing targets, 161 complete articles, both wiki pages and the stored About homepage. These package/content results do not establish installed or rendered acceptance.

The first capture run 38140563614 failed during browser startup, before browser identity, screenshots or layout observations. Its actual error was retained only as a hash, so its runtime cause remains unproven. Source review confirmed a launch configuration mismatch: the workflow installs full Chromium with --no-shell while the default headless path selects the separate shell. A sandbox-preserving explicit executable binding and bounded diagnostics are independently reviewed; integration and a changed-source cloud capture remain pending. The frozen target remains befcc57f53796f8c496336edbe3bb0ed14688a3c.

Installed controller admission remains closed: 622,436 KiB free physical memory at 2026-10-11T12:58:44.7243082Z is below its 1,572,864 KiB minimum. No installed controller was launched, no unrelated process was terminated, and no acceptance floor was lowered. Account allowance remains unavailable after three bounded reads; the historical 43% reading is not current. Goal remains active without a fixed local token cap.

Next: preserve and integrate the reviewed capture repair, verify its exact executable launch in the cloud, inspect genuine preferences pixels and measurements, repair the verified visual cause, and continue full feature and installed lifecycle acceptance. Retain all eight working trees and ignored originals; no cleanup qualifies.

# Source-bound visitor capture delivery, 2026-10-11 UTC

Capture source f34d3f78e2d20dd606cc791a76def998b0025531 is independently reviewed and incorporated into this candidate. Its manual cloud workflow admits exact deployed source, run, archive digest and provenance, then produces raw preferences pixels and computed observations with a sandboxed isolated browser. HTTP/response/socket observations share a capped recorder; process/tree/profile unknown states remain unverified. All five workflow jobs have explicit inventories and tested omission boundaries. Capture and deployment credential fallbacks use the required release/organization/workflow order. No UI tests, accessibility verdicts or release dependency are introduced into this evidence producer.

The initial intended capture target is the frozen befcc57f53796f8c496336edbe3bb0ed14688a3c deployment 38135624365, artifact 11700663249, archive SHA-256 8eacaebd4792ad45a9e665071c5cc56c6dd26e0b8534a3d0fad3d657c2d401d2. Cloud capture has not yet run. Actual sandbox execution, genuine images, privacy inspection, ownership teardown and pure Material Design 3 acceptance remain unverified. The reported mobile preferences mismatch remains unresolved.

Normal v1.219.1 at exact 94f39313da02394a2236f399853346f1853ea5e2 passed both root cloud entrypoints in run 38139085128 and all five independently downloaded assets. Package acceptance passed 763 CRC entries, 664 Squirrel payload files, exact Setup embedding, unsigned targets, 6,269 privacy entries with zero rejected paths, 5,518 ASAR entries, 201 tracked sources, 165 generated documentation articles, 16 images and five font/license assets. Immutable helper/config admission and bookends passed. Installed, native and rendered acceptance remain false. The actual promotion receipt records promoted:true, exact-current-main and checkedMain 94; the actual latest endpoint selected v1.219.1.

Live 94 documentation deployment38139085147 independently matched 223 files, 60,549,739 bytes and 8,050 internal references with zero missing files or anchors, 159 complete articles, both full wiki pages, stable provenance and the exact About homepage. README now presents this exact accepted release and its limits. Historical receipts and originals remain retained.

All 210 complete-surface rows, full settings/editors/motion/server execution, installed startup/update/restart and genuine replacement screenshots remain unfinished. Every visible nested surface must use pure Material Design 3. No cleanup qualifies. Next: prove this candidate on main, dispatch the source-bound raw capture, inspect its actual pixels and measurements, repair the verified preferences cause, then continue original runtime and feature acceptance.

# Typed transition source integration, 2026-10-11 UTC

Reviewed transition source b3db9adffac265da84567b3b9d1cdcb8a511b486 is incorporated through normal merge 843fe2cecb38f93e34968a3535136249a85df1f3, retaining delivered updater/image baseline fdf1f69534da9cb9213c74ac464c08884fb8ce86. Version 1 remains unchanged until explicit migration; version 2 retains ordered property identities, independent endpoints and portable metadata. Playback, reduced-motion alternatives and comparison use one endpoint resolver. The registered inspector uses the original current-layer, lock, persistence and history authority. Two independent review lenses were dry, including an actual unsafe nested JSON-key probe. The merge passed 31 targeted translation, registration, image-caller and motion seam checks.

Per-property timing remains shared. Unsupported discrete-transition previews are explicitly unavailable, with authored input retained. Full timelines, motion paths, actual interpolation, keyboard/screen-reader behavior and complete editors remain unfinished. Pure Material Design 3 is mandatory throughout every visible nested surface; all 210 complete-surface rendered rows and the reported mobile preferences mismatch remain open. The separate cloud raw-capture producer is source-preserved and awaiting independent review and delivery. No genuine current capture is yet produced or replaced.

The exact fdf baseline cloud build 38138721767 is in progress with its root application build successful and Squirrel packaging pending at the latest observation. Its documentation deployment 38138721785 independently matched all 221 live files, 60,433,824 bytes and 7,812 internal references with zero missing files or anchors, stable source provenance, 157 complete articles, both wiki pages and the exact About homepage. This proves content delivery, not rendered conformance. Any later promotion must recheck current main. Source delivery, release bytes, actual promotion, rendered conformance and installed lifecycle have separate verdicts. All recovery roots and ignored evidence remain retained, and no cleanup qualifies.

Next: prove this integrated main on the remote, complete exact cloud production and independent release/live verification, review and run the source-bound capture producer, then repair the measured preferences cause and finish admitted installed/editor/server acceptance.

# Reviewed updater and image source integration, 2026-10-11 UTC

This candidate incorporates reviewed image source a3e70eecd63d66230a6f742b7b4aecde91eaeb5f and updater/publisher source 103715a98341f1c420160886efc46fbb09690459, with test-only correction 6efdcd779e19f805b0fd8f6075537098b09a8d5e. The image caller uses current-layer identity, locks, original persistence/history and shared explicit fit/crop/focal geometry. Two independent source reviews were dry. Five merge-specific translation/registration checks passed before integration. Full compositor pixels and rendered interaction remain unverified.

The updater admits a release only against independently fetched immutable main ancestry before transfer or ready-cache restoration. Its independent consumer run passed 51 checks. Publication creates normal downloadable releases with latest disabled; a separate serialized main-only job verifies source, tag, normal flags, complete assets and downloaded hashes before promotion. The executable-resolution defect was corrected before any push of the publisher changes. Explicit promotion dependencies and the existing workflow guard are updated with omission negatives. Full script execution, fresh-environment bootstrap and cloud promotion remain unverified. Older publisher state could not be refreshed because bounded API reads timed out.

Pure Material Design 3 is mandatory on every visible application and documentation surface: settings, editors, optional guidance, dialogs, nested controls, typography, colors, shapes, motion, focus and responsive layouts. Component registration alone is not rendered conformance. All 210 complete-surface rows and the reported mobile preferences mismatch remain unfinished. A separate isolated cloud raw-evidence producer is being implemented; it has not captured or graded this surface. No current screenshot has been replaced.

The last independently accepted full package remains normal v1.212.1, exact source 9fa84a9d6ee7fed62cceeb8bb7660fe8e78f6cc9. Normal v1.214.1 and its complete 219-file live documentation delivery are verified at befcc57f53796f8c496336edbe3bb0ed14688a3c, but its package has no independent full acceptance receipt. Default latest was restored to v1.214.1 earlier; current endpoint readback is unavailable. Installed startup, corrective install/removal, automatic ready/Later/native restart, full editors/motion and four-target server execution remain incomplete.

All recovery working trees, divergent native work and ignored evidence remain retained. No cleanup qualifies. Next: finish source integration and remote proof, run exact cloud build entrypoints, independently verify new release bytes and live documentation, collect genuine source-bound preferences evidence, repair its measured cause, and resume installed acceptance when admitted.

# Typed motion source and verified color/server delivery, 2026-10-11 UTC

Typed-motion source bd5e827987b25a31187f02ff3b272395aba072c5 is independently reviewed and incorporated into this candidate. Registered keyframe controls provide explicit offset, absolute and relative positions, numeric units, selected-frame metadata, strict group movement and 19 authored guidance concepts. Fresh layer resolution preserves storage rollback, retry and row-specific locking. Both review lenses are dry. The final merge passed 38 motion/translation checks and 27 existing color/typography checks, 65 in total. Full multi-track timelines, per-property transitions, motion paths and rendered acceptance remain unfinished.

Exact source 9fa84a9d6ee7fed62cceeb8bb7660fe8e78f6cc9 is delivered as normal v1.212.1 from successful production run 38134711184. Independent download acceptance passed all five assets, 763 CRC/decompression entries, 664 actual Squirrel payload files, exact Setup embedding, unsigned targets and 6,258 privacy entries with zero rejected paths. The ASAR contains 5,507 entries; 196 tracked source files match immutable source under documented line-ending equivalence. Six verifier/config admissions and post-verification bookends passed. Verification-only components are absent. Installed lifecycle remains unverified.

Live deployment 38134711122 independently matched 217 files, 60,183,001 bytes and 7,416 internal references, with zero missing files or anchors, stable provenance and the exact About homepage. Both new bilingual color/server articles, previous typography/workbench pairs and the complete wiki046 content are verified. These receipts establish package and content delivery, not rendered or native runtime acceptance.

Pure Material Design 3 is required across all visible surfaces. All 210 complete-surface rows remain unverified, and the reported mobile preferences presentation remains unresolved. The full original objective stays active. All eight working trees and ignored evidence remain retained; no destructive cleanup qualifies.

Next: verify this motion source through cloud production, complete and wire the typed image geometry inspector, then resume installed and genuine rendered acceptance after resource and identity admission.

# Renderer mount correction, 2026-10-11 UTC

Final integration review found that server source85 placed await inside synchronous setupEnhancedWorkspace, so the whole renderer failed actual node --check. Corrective sourceedc473a4f6a6f2eab43e0746fdb9e0e7ca8d4615 moves the mount into the existing mounts array and retains synchronous setup, allSettled activation and disposal. Independent review confirmed fullmodule parsing and two real queue checks, including deferred success and rejection. This correction is incorporated into the combined candidate before main delivery. Earlier component checks did not prove the complete application parsed.

The complete original objective remains active. Pure Material Design3 is mandatory throughout; real rendered and installed acceptance remain pending. A fresh physicalmemory reading at2026-10-11T10:59:54.8350855Z was947100KiB against1572864KiB required, so no GUI or installer observer launched. Four historical accompaniment records and one interrupted canonical presentation result remain unverified; no unknown event was replayed. All recovery roots and original evidence remain retained.

# Registered server preparation source integration, 2026-10-11 UTC

Reviewed source85f010d060a3e5edcbe042445757dd0ed698b866 adds official Java version discovery, bounded verified preparation into a fresh owned root, progress/cancellation, retained recovery and read-only license review. Paths, URLs, hashes and execution providers remain host-owned; the prepared license file contains eula=false. All four execution targets and license acceptance remain unavailable.

Independent reviews confirmed and repaired retained search after rerender and concurrent metadata admission. Actual-host checks prove a 100-slot pending-plus-retained bound before provider invocation, release on rejection/throw/close, and no excess provider call. Mounted consumers prove search across refresh/language/pagination and stale-filter isolation. The preparation region and exact Material/shared primitive inventory are registered. The source correction passed 24 checks, with independent final refutation dry.

The combined color/server candidate passed 47 consumer checks. A translation check caught a merge omission in an existing server index binding before commit; reconciling all changed bindings against the common baseline restored all three translation checks. Both registered surface rows, full bilingual articles, indexes and publication rows are retained. Pure Material Design 3 rendered acceptance, genuine current captures, native/installed operation and all210 complete surfaces remain pending.

The original goal stays active. No GUI, real server download/start, license consent or cleanup was performed for this unit. All recovery roots and ignored originals remain retained. Next: cloud production through exact root entrypoints, independent release/content verification, and resource-admitted genuine interaction/capture.

# Color editor source integration, 2026-10-11 UTC

Reviewed source ccc2f171bb7443abe7cf5a7c0a6eb739de8c75bd adds a registered Material color picker with bidirectional color representations, explicit gamut rejection, preview and contrast, recent/custom palettes, structured rainbow controls, optional guidance and original appearance mutation/history integration. The author ran 57 focused checks; two independent reviews found no confirmed correctness/security regression, including 2,376 representation round trips and a late sampler result after locking. The merged candidate passed 30 directly affected consumer/translation checks. Source evidence does not establish rendered or installed acceptance.

Pure Material Design 3 is a requirement on every visible surface, including settings, editors, guidance, dialogs and documentation. Production primitive registration is checked separately from real geometry, keyboard, contrast, theme and motion acceptance. The reported mobile preferences presentation remains unresolved. No current screenshot is replaced with generated or fixture imagery.

Documentation source 0c04e58c54d0b1f2e30ed737a2267f2c12d3d77b passed production run 38133276018 and live deployment 38133276019. Independent live verification matched 213 files, 59,957,983 bytes and 7,086 internal references with no missing files/anchors, stable provenance, the full wiki046 import and exact About homepage. Its newer package has not yet received independent download acceptance; the last fully accepted package remains source727/v1.205.1.

Server preparation source cc42 is preserved locally with corrective source85f010d060a3e5edcbe042445757dd0ed698b866. Independent reviews confirmed retained-search refresh and concurrent metadata admission defects; the correction passed 24 focused checks and awaits final independent review. All four server execution targets remain unavailable. Installed startup/update/restart, full editors/motion, all 210 surface rows and genuine replacement captures remain unfinished. All eight working trees and ignored evidence remain retained; no cleanup qualifies.

Next actions: verify and integrate corrected server preparation, build each completed source unit through exact root cloud entrypoints, and resume genuine rendered/installed acceptance after safe resource and identity admission.

# Verified typography and workbench delivery, 2026-10-11 UTC

Source 7271108f98e12be41281c0e8e0d5c40a88cd29b3 is delivered as normal v1.205.1, with both draft/prerelease flags false and a direct source tag. Exact root build.bat /s and build-installer.bat /s passed production run 38131720855; CI runs no tests or lint. Independent download acceptance passed all five assets, 763 archive CRC/decompression entries, 664 Squirrel payload files, exact Setup package/feed/updater embedding, unsigned targets and 6,249 privacy entries with zero rejected. ASAR has 5,498 entries and 191 compared source files match immutable source under recorded LF/CRLF projection. Verification-only components remain excluded.

Live deployment 38131805527 passed independent verification of 213 exact files, 59,942,993 bytes and 7,084 internal references, with zero missing files or anchors, stable provenance and exact About homepage. Both complete bilingual typography/workbench article pairs and the complete retained wiki snapshot were verified. These checks prove package and content delivery, not installed or rendered acceptance.

Typed typography, Material font controls and optional workbench guidance retain original validation, locks, mutation, history and storage routes. Independent review confirmed and repaired inherited-size stepping, visible enhanced-search integration and guide retry after storage rollback. All 60 focused consumer/documentation checks passed, with independent final merge review dry. README and CHANGELOG now pin this independently verified delivery. Release Announcement: https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/4 . Progress remains in Discussion 2 and issues 1 and 3. Discussion pinning is unavailable through the inspected supported CLI/API schema.

The original development objective remains active. All 210 complete-surface rows remain unverified. Pure Material Design 3 is required throughout, but the reported mobile preferences picture remains unresolved pending genuine rendered diagnosis. Physical-memory pressure holds browser and installed-observer admission. The direct installed cheap-route native backend status succeeded with owned normal process settlement; it is not GUI proof. Full color-picker implementation and an owned local Java server preparation workflow are underway in separate branches. Full Photoshop-depth editing, motion, four-target server operation, installed startup/update/restart and genuine replacement captures remain incomplete.

All eight working trees, original receipts and ignored announcement variants remain retained. The verified 20261011T091950Z recovery archive predates the latest units and images; cloud synchronization remains unverified. No destructive cleanup is qualified. Prior automatic profile deletion was blocked by policy and no alternate deletion route was attempted. Status Hub authentication and Projects remain unavailable.

Next actions: complete and independently refute the bounded color and server-preparation units, integrate each coherent unit into main, build/package through exact root cloud entrypoints, and resume genuine rendered/installed acceptance only after resource and identity admission. Preserve historical source-bound evidence and never infer full completion from these delivery receipts.

Current wiki snapshot 046fb84ff860254c9e72bfc9144d3b2874fc9d99 is imported in this documentation update. Its live deployment and this metadata source build remain pending; the verified delivery figures above belong to source 727.

# Typography and workbench source integration, 2026-10-11 UTC

This integration combines reviewed typography ed801d035210d28185bdfa35a8729c5c4d8d49ee with workbench main 7769f6f0adef2577cc716e9a6ba98c8f1cce9c57. Typed controls use registered Material components and the original mutation, lock, history and storage routes. Actual inherited-size stepping, production enhanced search, font admission, draft clearing, guidance and rollback/retry are covered by 60 passing focused checks. Independent review of the final semantic merge seams found no concrete regression. Both complete bilingual documentation pairs, indexes, publication rows, language hashes and copy dictionaries remain present.

This is source and fixture verification. Pure Material Design 3 rendered conformance, assistive technology, actual font identity and full viewport/language/theme/scale acceptance remain pending. The original mobile preferences image is still an open presentation defect. Latest browser admission observed 1,183,008 KiB available physical memory against a 1,572,864 KiB minimum, so no browser was launched.

Main 7769 cloud documentation deployment 38131553586 completed successfully; independent live-byte verification is underway. Its release delivery and this newer integration delivery remain separately pending. The prior d2 normal release v1.197.1, package and live-content results below remain historical exact-source evidence. Workbench preservation builds 38130126640 and 38130807226 failed because their new articles were not yet registered in the publication catalogue; the main integration contains that registration, and those historical runs are not called green.

The complete original goal remains active: installer/update runtime acceptance, full settings/editor/motion/server functionality, all 210 surface rows and replacement genuine current captures are unfinished. All eight working trees, ignored evidence and announcement variants remain retained. The older recovery archive does not cover the latest changes. No destructive cleanup is qualified. The three interrupted exactly-once accompaniment events remain explicitly uncertain. The latest verified account allowance is 49% remaining.

Next actions: verify this source through exact root cloud build/package and independently downloaded release bytes, verify actual live documentation, and resume rendered/installed acceptance only after safe resource and identity admission. Continue the remaining bounded product workflows without relabelling source checks as full delivery.

# Reviewed workbench integration, 2026-10-11 UTC

Main delivery d2a1700077734efe4608d7e610ebdbe7d5ca2326 passed exact-root cloud build and package run 38128917759. Normal release v1.197.1 has draft/prerelease flags false and exact source binding. Independent download acceptance verified all five files, 763 archive entries, 664 Squirrel payload files and 6,242 privacy entries with zero rejected. Live deployment 38128917787 delivered 209 matching files, 59,673,021 bytes and 6,668 internal references without missing files or anchors. These results do not prove installed or rendered acceptance.

The parent integration additionally repaired a confirmed guide rollback/retry defect. Storage rejection replaced the model while a retained callback wrote a detached layer. Selection and guide callbacks now resolve the current owned layer inside the original mutation. The permanent actual-caller regression reproduced the missing guide before repair and passed afterward; 26 focused checks pass, with an independent final refutation of the repair passing separately. Cloud delivery of this integration remains pending.

This integration adds optional authored guidance to the existing drawing, guide and state-preview workbenches from 5201a3029aa47d254ceabcdc0b1815c484b1b168. Two independent bounded reviews found no new workbench defect. Original actions require explicit successful consumer confirmation; rejected writes retain the draft. Parent integration supplies help, palette, availability and translation services and registers both full documentation articles. Focused workbench, nested consumer and paired-document checks pass; built visual, accessibility and language/theme/scale acceptance remains pending. An inherited escaped-CSS-URL admission limit is recorded separately and is not claimed repaired.

Typography source a9a46699aa6abe09fb87caa9fd9cb4d770bfd7f4 is preserved on its branch. Independent reviews found inherited-size stepping and visible enhanced-search integration defects. Size repair 61142a54962e4ba507cfa5e07d81a8feabd05759 passed 16 consumer checks; the separate search repair is underway. Typography is excluded from this integration.

Pure Material Design 3 remains required on the application, website and nested controls. The reported mobile preferences picture is unchanged: rendered diagnosis remains held by insufficient admitted physical memory. Direct installed cheap-route backend status succeeded with owned normal process settlement, but no browser or installed application was launched. The full 210-surface inventory and original installer, updater, editor, motion, server and current-capture objectives remain incomplete.

All eight working trees and historical evidence remain retained. The verified 20261011T091950Z archive predates these new units and images; cloud synchronization is unverified. Source preservation for workbench31814fe was verified, but its interrupted accompaniment wrapper left three exactly-once events uncertain. Those events are retained as uncertain rather than replayed or claimed complete. The account reading remains 49% available; the goal is active without a fixed local token cap.

Next actions: independently refute the typography search repair, preserve and integrate accepted source, use exact root cloud builds, and resume genuine rendered/installed acceptance only after resource and identity admission. Status Hub authentication and Projects remain unavailable. No cleanup or complete-product verdict is issued.

# Current verified delivery and preservation, 2026-10-11 UTC

Main source `738b22c8174cb88cd2fdd6802e7beb97e5f695e2` passed GitHub Actions run `38127125436` through exact root `build.bat /s` and `build-installer.bat /s`. Production CI runs no tests or lint. Normal release `v1.194.1` has both draft/prerelease flags false and its direct tag and provenance identify that source. All five independently downloaded assets matched their hosted sizes/hashes. Complete acceptance passed all 763 archive CRC/decompression entries, 664 actual Squirrel payload files, exact Setup package/feed/updater embedding, unsigned targets and 6,242 privacy entries with zero rejected. Verification-only server and mounted-lifecycle components and verification output are absent from both package and renderer archive. This is package acceptance, not installed behavior.

The same source passed live deployment `38127125454`: 209 files, 59,646,363 bytes and 6,666 internal references, with zero missing files/anchors, stable provenance and exact About homepage. Complete wiki snapshot `03afffe1d8d13a750ae954a0f26720e11fe2e8a9` is imported. These are content and link results; rendered layout, current screenshots and full browser interaction remain unverified.

A new private dated recovery archive covers all eight working trees, their Git administration and 150 retained announcement files. Its 8,328 files passed complete CRC/decompression and exact inventory verification, with zero missing or unexpected files. All 8,327 source/snapshot files matched before compression. Archive size is 262,896,295 bytes. Owner-only access passed across 9,204 archive, receipt and staging entries with zero non-owner allow rules. Cloud synchronization is unverified. Another 118,404 ignored files remain excluded and preserved in their owning trees. No deletion is qualified or performed.

The continuation goal was explicitly restarted without a fixed goal-local token cap, retaining the full unfinished scope. Begin preservation at a verified 10% account allowance remaining; a successor does not reset account allowance. All 210 complete-surface acceptance rows remain unverified. Full settings, image and typography editors, animation/transition controls, contextual optional guidance and four-target server workflows remain incomplete. Material Design 3 conformance applies to every visible nested surface and must be demonstrated through the real rendered result.

Current user-reported mobile visitor-personalization presentation has a dark outer dialog around a light child panel, inconsistent typography and overly tall navigation. Diagnosis is assigned to an isolated existing runtime working tree. Physical-memory admission currently prevents a new browser launch. No cause or repair is accepted from source inspection alone. The README revamp is assigned separately.

Installed startup preflight verified the pinned observer/controller and seven helper identities, both installed aliases identifying the same files, and the existing installed v1.133.1/source6b payload. The unchanged 1,572,864 KiB physical-memory launch requirement is not met in the latest observations. Automatic startup/download/ready/Later remains unrun. The observer admits the candidate actually reported by the updater; a changed latest release requires separate candidate admission. Apply/restart remains excluded from that observer, and initial source6b lacks the later restart isolation guard. Corrective installation/removal and native update/restart still need their own safe source-bound workflow.

Retain the pinned native observer at `5d8bb980135cfa1600a360b8b9afeef6e5983032`, stopped shell-probe evidence, rejected-profile-deletion state, all eight working trees and all original runtime evidence. A prior automatic deletion rejection was `blocked by policy`; no alternate deletion route is attempted. Status Hub authentication and Projects remain unavailable. Earlier sections below preserve their historical source-specific observations.

# Cloud production and bounded native lease acceptance, 2026-10-11 UTC

Final integrated documentation checks passed 21/21 with zero skipped. Native admission/serialization checks passed 2/2 and package privacy consumers passed 4/4. The actual compiled native case passed separately for immutable 66b21b8; a combined source run explicitly skipped that case without its admitted DLL environment. These are distinct receipts, not a claim that this integration has already passed cloud or installed acceptance.

The wiki aggregate now derives page section and nested fragment identities from validated source basenames, so matching page titles cannot collide. A real two-page regression was observed failing before repair; the final renderer review is dry. Source checks are separate from the new integration cloud and rendered acceptance.

Production builds use GitHub Actions exact root build.bat /s and build-installer.bat /s, without CI tests or lint. Main 10bfb0813961b58f2f1d38c77e98bb23e87cc55a passed run 38124909972 and produced normal v1.192.1. Its direct source tag, both false draft/prerelease flags and all five expected assets are verified. Independently downloaded provenance and RELEASES agree with source, version and run. This is publication metadata proof; complete independent package acceptance remains specifically v1.190.1 at 6f85edfd.

Exact 10bfb081 live documentation passed independent cloud-to-live comparison: all 207 files, 59,589,948 bytes and 6,596 internal references, zero missing files/anchors, stable provenance and exact stored About homepage. Historical screenshots remain historical. No current rebuilt capture is promoted.

Native sharing-lease source 66b21b892276e4509a9389a37dc554d4eca46e00 passed both exact root entrypoints in run 38125667681 and produced normal v1.193.1 with its direct source tag and five assets. Two independent source review lenses are dry after child-free junction, BOM-free receipt and expected-source admission corrections. Four actual package privacy consumer checks passed. Original history and rejected fixture outputs are retained.

The separately downloaded verifier DLL was independently admitted before its first normal execution. DLL SHA-256 783280a99479810ffe940e7f3929c8da4ca551ebfe20de2869d8dfbc3e2c8f79; pinned .NET host SHA-256 111da7b604cd196b49167cfeecdaef4034b58cc7de71a91cbf9e162c9e8b0931. Actual cloud source hashes match explicitly recorded CRLF projections of immutable LF source blobs. Actual compiled consumer passed 1/1 with normal exit and eight synthetic boundaries: held files/ancestors, retained unknown ownership, idempotent release, partial-acquisition release, existing writers, runtime root, junction rejection and preexisting mapping admission rejection on this host. All fixtures and source-specific receipts remain retained.

This is a sharing primitive, not a usable server provider. Trusted host IPC admission, runtime approval, ownership retention across IPC and full four-target server management remain pending. The mapping result on this host does not establish general immutable-byte protection. Product runtimeAcceptance remains not-run and ipcIntegration remains pending.

The current main integration contains this verified bounded unit, both complete wiki pages and factual records. Its own cloud production, release, downloaded package and live verdicts remain pending a new source-bound run. Earlier results are never relabelled as evidence for this integration.

Installed automatic startup/download/ready/Later remains unrun. The latest observed free physical memory was 964,448 KiB against the unchanged 1,572,864 KiB launch requirement. Native restart continuity and the stopped shell probe remain separate unresolved boundaries; no execution-policy override or alternate probe retry is authorized. Full settings, image/typography editors, animation, guidance, current captures and all 210 complete-surface acceptance rows remain unfinished.

All eight worktrees, unmerged branches, unknown-outcome profiles, historical captures and ignored announcement variants remain retained. A previous profile deletion was automatically rejected as blocked by policy; no alternative deletion is attempted. Full archive, ownership and ancestry qualification remain incomplete, so no deletion is claimed. Status Hub authentication and Projects remain unavailable as previously recorded.

The main checkout owns integration; immutable native observer source 5d8bb980 remains pinned. Server 66b21b8, docs 91af93dc, runtime 3aa6eb6, installer dd56c45, lock b516d3e and PNG fd259295 remain recoverable. Public issue 3 and rolling Discussion 2 carry source-specific milestones. The active goal remains unfinished. Continue the existing verification queue, preserve coherent work by the 95% goal boundary and start no new lane or external operation after 90%.

Earlier sections below retain their original observation dates, sources and pending states. They are historical records.

# Verified cloud release and live delivery, 2026-10-11 UTC

Both exact Windows root entrypoints passed on GitHub Actions for main e3b0fc1 (run 38123676422, normal v1.187.1) and main 6f85edfd6dd36acb0216ab5b8f15001cd69b7a01 (run 38123945653, normal v1.190.1). Both immutable tags point directly to their intended source, both draft/prerelease flags are false, and all five expected assets are present.

Independent downloaded v1.190.1 acceptance passed: all five hosted/provenance hashes and sizes, feed SHA-1/size, all 763 archive CRC entries, all 664 actual Squirrel extracted files, Setup embedding and unsigned targets. Privacy inspected 6,242 entries with zero rejected; the actual ASAR has 5,491 entries and excludes the mounted verifier and out/verification. Executable SHA-256 4d9b66443ef530a40c509a55014faf4052c76dc3d454bd6c6089c3e0be218f50, native host 3de2fef396d8dda3689363be3030b653a77a8aafac6d599fb5a8f3e20ab0a77e, ASAR cb28f6b917d64df44a87586f013eed57fbd26b600c3efd79a6877da56fa6edee. Candidate source 6f is separate from immutable verifier checkout 91af93d; all six verifier inputs are blob-identical to 6f, with exact runtime-code hashes retained. Receipt: lock-safety worktree ignored out/release-acceptance-v1.190.1/acceptance.json. No product execution, installed update or current UI acceptance is claimed.

Exact 6f documentation deployment 38123945673 passed and independently matched all 207 cloud files, 59,590,965 bytes and 6,596 internal references, with zero missing files/anchors, stable source and exact stored homepage. Receipt: out/live-6f85edf-20261011/live-content-verification.json. Historical screenshot labels and pending-current wording are live; original images and provenance remain unchanged.

Full wiki 8b54a9a9c98f674fcb9f278af447475119cbd40e is imported through independently checked 91af93d with both raw LF Markdown pages and exact source/hash inventory. The two changed installer-repair language hashes are refreshed; the actual two-page continuation fixture retains complete inventory/hash checks. Eleven focused publication/translation/route checks passed. Current complete-surface rows remain 210 unverified.

A separate native server file-lease primitive and compile-only verifier unit is in review on the server branch. IPC, trusted ownership/runtime approval and a usable provider remain unavailable. No server, installer or GUI launch occurred. All eight worktrees, failed receipts, profiles and ignored image variants remain retained; archive and cleanup qualification are incomplete.

# Historical capture presentation correction, 2026-10-11 UTC

Reviewed source units 4031da2, ed01c69, d628cbf, 125f7e0 and dd56c45 are integrated as standalone contributions, preserving their original branch history. The homepage labels its Linux and Windows captures historical, removes four false current ARIA labels and states current rebuilt capture acceptance is pending. Every original image, capture date, hash and provenance file remains unchanged. Fourteen public gallery records remain historical.

The publication consumer joins displayed capture references to the reviewed gallery, requires matching historical/current roles and an explicit intended UI source for promoted current records. It rejects unsupported serialization instead of skipping equivalent browser spellings, checks image and anchor accessibility wording, projects actual markup text before entity decoding, and checks heading/caption/eyebrow tag variants consistently. Thirteen damaged-markup cases turn red; the complete focused site/presentation run passed 17/17 with zero skipped. Independent actual buildGallery admission passed for all fourteen historical records. This is bounded canonical-serialization source proof, not a general HTML parser or rendered-current acceptance. Intended UI capture source remains 617320a, independently of documentation commit movement.

Live delivery of this wording correction and fresh current interface captures remain pending. Existing live 617 content proof and downloaded package receipts retain their original sources. Main e3b0fc1 transport correction is building separately in run 38123676422; its production result is not inferred from source checks. The full user goal, installed update/restart and all 210 complete-surface rows remain incomplete.

# Framework transport output correction, 2026-10-11 UTC

Independently reviewed source 3aa6eb6b9827541fdee7a870870ec8d1026657b6 corrects the actual Windows PowerShell success-stream leak observed in main 0222da9 cloud run 38123361793. A real Framework asynchronous Task override reproduces the original one-item VoidTaskResult output. Production now calls Copy-BootstrapBody and explicitly discards its awaited void result. Actual stream/hash/ZIP/portable activation fixtures verify downloader output count zero and activation output count one, an exact string path with verified extracted bytes. Both focused wrapper checks passed. The exact root build, real HTTPS delivery and new package remain pending their new source-bound cloud result.

Run 38123361793 failed before packaging or release. Its diagnostic upload step succeeded but found no matching diagnostic files, so no dependency-download-evidence artifact exists; only the small build receipt was uploaded. This is not a successful package verdict. The failure log is retained at out/run-38123361793-failed.log. All earlier package, installed, live-content and rendered acceptance boundaries remain unchanged. Historical-capture wording and validator repairs remain separate, under independent review.

# Current dependency-bootstrap correction, 2026-10-11 UTC

Independently downloaded normal v1.181.1 binds docs source 2fea6da1f2ceeb88a9c12bcd4f9955ebad88495b and successful cloud run 38122122309. Package SHA-256 94858f1dbe705135b598acb26729a7f0fe5b2fccb1f98ed4abf63fbac6fced2c and 370,602,288-byte size match hosted provenance/feed. The bounded extracted ASAR contains all seven font outputs, all five immutable font/license pins and exact manifest receipt identity; selected source modules match. Setup was not downloaded or executed in this bounded inspection. This proves package font presence for 2fea, not main 617 or actual decoding/rendering. Receipt: lock-safety worktree ignored out/package-fonts-2fea-v1.181.1/font-inspection-complete.json.

Independently reviewed downloader source 42ccd93a8f25b8c150c202f0dce2ee26efb25b80 preserves the exact .NET SDK 8.0.425 pin, uses distinct declared official HTTPS sources with bounded attempts, retains rejected bytes and receipts, and publishes verified bytes without overwrite. Actual PowerShell fixtures passed the original six cases, replacement/claim recovery, valid and invalid restoration collisions and three real junction negatives. Valid concurrent destinations recover with zero transport; invalid destinations and valid claims remain retained. Pathname checks do not establish protection against active malicious ancestor replacement. Production HTTPS and exact root entrypoint acceptance remain pending for this integration.

Main 617320a cloud run 38122215467 failed before compilation at dependency digest verification. Official metadata and the valid existing cache match the unchanged pin; the old downloader removed rejected cloud bytes, so the exact corruption cause is unknown. The workflow now retains dependency diagnostics separately for 14 days, including unsuccessful builds. Production still uses GitHub Actions exact build.bat /s and build-installer.bat /s, without CI tests or lint.

Independent v1.179.1 download/package verification is complete for exact d8a8b211b3a5bb77e82818edbd0e6be14ab6887b: five hosted assets matched, 761 CRC entries and all 663 extracted files passed, Setup embedding/unsigned checks passed, and privacy rejected zero of 6,226 entries. Actual ASAR contained 5,477 entries and excluded the mounted verifier. Receipt: out/release-acceptance-v1.179.1/acceptance.json. This is not installed startup/update or current-interface acceptance. Main e9fe065 cloud run 38122152264 also succeeded; its package has separate acceptance requirements.

Documentation deployment 38122215456 succeeded for exact main 617320a. Independent live readback matched all 207 cloud files (59,575,032 bytes), verified 6,594 internal references without missing files/anchors, stable source provenance and the exact stored homepage https://ding-ding-projects.github.io/material-file-encryptor/. Receipt: out/live-617-20261011/live-content-verification.json. Local fonts are present on the live website; actual decoding and rendered-face acceptance remain pending.

The installed v1.133.1 alias and canonical package-root files resolve to identical native file identities. An independently reviewed initial-startup observation controller is prepared but unrun under measured memory headroom below its 1.5 GiB precondition. It performs no explicit update or restart command. The separate windowless shell-continuity probe stopped because Windows PowerShell scripts are disabled; no execution-policy change, alternate route or retry is authorized by that result. Original unknown launch/exit receipts and desktop remain retained. Native restart-context continuity and installed update acceptance remain unverified.

Historical capture labels are being corrected in their separate owned branch; no new current screenshot has been promoted. All 210 complete-surface rows, full editor/settings/motion/guidance/server capability, installed lifecycle and genuine current capture coverage remain unfinished. Retain all eight worktrees, failed receipts, profiles and ignored images. The historical profile deletion was rejected by automatic approval review as blocked by policy, so it and its parent remain retained. Cleanup archive, ownership and ancestry requirements are not satisfied.

# Current source integration and cloud production, 2026-10-11 UTC

Bundled-font source hooks are integrated from independently reviewed 2fea6da1f2ceeb88a9c12bcd4f9955ebad88495b. The complete licensed Noto normal, italic and Hong Kong font assets are pinned and verified, totaling 41,738,686 bytes across five font/license files. Generated binaries remain ignored. Build and site hooks copy verified local assets and an exact receipt; the loader admits only successfully loaded local aliases. Invalid bundled Regular mappings cannot fall back to installed-font admission, with zero mutation/history in the mounted negatives. No real browser decoding or rendered glyph acceptance is claimed. The current documentation inventory is 162 routes, 105 canonical IDs and 210 unverified complete-surface rows. Exact wiki 1347189 is imported with its complete two-page hash inventory. This combined source requires its own cloud production/deployment and downloaded-byte verdicts.

Graceful-only installed observation is now source-admitted through 5d8bb980135cfa1600a360b8b9afeef6e5983032. The entire close promise is memoized across concurrent/repeated callers, including retention/publication faults. Independent actual-wrapper negatives prove one close request, no termination fallback, identical failed outcomes and preserved independent absence failures. Actual installed startup remains pending driver/path/headroom admission; no update or restart occurred. Main d8 cloud run 38121519098 succeeded and normal v1.179.1 binds that exact source with five expected assets and both draft/prerelease flags false. Independent downloads have completed; downloaded-package verification is next and remains separate.

The accepted durable launch observer is integrated from fc866 through preservation tip 56f7ceb922cea0cc7ecd459f17023f09051e09c3. Caller deadlines retain persistent launch ownership and unknown outcomes rather than killing the observer; phase journals are forensic records, not a claimed consumer hash-chain gate. Actual installed startup remains pending. Documentation deployment 38121308257 succeeded for exact acbdf10150e470457e19a4e895c06296b0218954. Independent readback matched all 198 cloud output files (17,687,042 bytes), checked 6,430 internal references with zero missing files/anchors, and proved stable live provenance plus exact repository homepage. Receipt: out/live-acb-20261011/live-content-verification.json. This is live content/asset verification, not rendered feature acceptance.

Production builds and genuine Squirrel packaging use GitHub Actions with the exact root build.bat /s and build-installer.bat /s entrypoints. Main f8f3638633cc329d0ebcfc16dcd8355bd01562b4 passed run 38118239407 and produced normal release v1.158.1. All five independent downloads match hosted and provenance hashes/sizes. All 761 archive CRC entries and 663 actual extracted payload files matched; Setup embedding, unsigned status and privacy checks passed. Receipt: out/release-acceptance-v1.158.1/acceptance.json. A new source integration always needs its own cloud verdict.

The cloud-compiled b516 verifier passed a genuine mounted lifecycle against downloaded f8 product bytes. Receipt SHA-256: 29bbad9195ac570f933294bfc822171dcf6986e66e86cf9f4b030f70228561ca. Descriptor vetoes, native and managed cancellation, mapped persistence, rename/replacement/deletion and authenticated reopened bytes passed. Final settlement took 43 attempts/22,249.734 ms and 15 attempts/7,270.9541 ms after reopen. These are whole-loop observations. Exact child/runner/helper, drive, fixture and retained-storage absence was independently observed. No forced termination occurred. Older a82 receipts keep their original source.

Verified documentation foundation f020141221242c6420cdb2ee10851269c26fb68a is integrated in this checkpoint. It includes reviewed guidance/motion/image consumer repairs, canonical Unicode family matching and conditional local-server source foundations. There are 105 canonical feature IDs, 210 complete-surface acceptance rows and 160 public routes. All complete-surface rows remain unverified. The installed-font mount and its independently refuted rollback/subscription corrections are integrated from 5962e6b28a5e005b75a1bf87ee515b92af71452d. The independently reviewed restart isolation selector is integrated through da8feee from source 914d92bb829c6945d7db238a210ec540471314c0. Its six focused checks passed; the symbolic-link fixture remains unverified because the host returned EPERM. Missing or mismatched required context stops startup before default profile selection, and the genuine native updater call remains unchanged. No installed marker was written and no native update occurred. Cached bundled-font cancellation correction 1dd3127 is independently accepted, with asset/build hooks pending; persistent launch observer fc866 remains a separate reviewed source unit. Four-target server execution, full editor/settings capability and genuine current capture coverage remain unfinished.

The original a82 GUI launch failure remains unchanged. A separately admitted c028 recovery observed its exact owned hidden target and captured a genuine 1770x1128 initial image. The single Browser.close response timed out, so its outcome remains unknown; separate native observations prove all six recorded processes, the port and hidden desktop absent. This older v1.148.1 diagnostic image is not current-main UI acceptance and has not replaced current presentation references. Actual v1.133.1 installation remains byte/registration verified; installed startup and automatic updating remain pending.

The documentation deployment workflow now requires exact repository homepage readback instead of ignoring its failure. The actual stored homepage currently equals https://ding-ding-projects.github.io/material-file-encryptor/. New deployment, route/assets and built-surface verification remain required for this integration. Wiki master 39152ec10575b151e08aedea9d3edf333d3cc42f is preserved with its exact two-page snapshot.

Retain all eight worktrees, source branches, unfinished units, failed receipts, profiles and ignored announcement variants. Automatic approval review rejected the historical profile deletion as blocked by policy; it and its parent remain retained. No deletion occurred. The complete archive, ownership, preservation, pushed-main ancestry and active-work checks remain prerequisites for cleanup. The full user goal remains active and incomplete. Historical sections below preserve their original observations.

# Current cloud production and native acceptance, 2026-10-11 UTC

The maintainer requested GitHub Actions builds wherever supported. Runs 38116015384 (a82f62429c385684297535729d253625d6abe4df) and 38116846135 (b516d3e3b8eb4a20f210a555d9be8263dc1b9bf8) passed both exact root entrypoints. Local heavy production was stopped under measured host memory pressure. CI compiles and uploads the mounted verifier without tests or lint; actual package inspection confirms its exclusion from the installer and renderer archive.

Four independently reviewed verifier-only changes are integrated into main through 6a42e37517120aa6e26cfd8875328489e32de1a9. Their verifier directory, build script and workflow bytes equal reviewed b516. They bound final detach settlement, retain unknown protocol and writer ownership, protect retention from reporting exceptions, and require actual exit proof after a bounded stop. Original source branches and incomplete surface work remain retained.

Independently downloaded normal v1.148.1 binds product a82. All five assets match hosted/provenance hashes and sizes, 761 archive CRC checks passed, actual Squirrel extraction matched all 663 files, Setup embedding passed, privacy found zero rejected entries among 6,195, and Setup is unsigned. Receipt: out/release-acceptance-v1.148.1/acceptance.json. Earlier v1.133.1 actually installed and registered version 1.133.1, matching all 663 installed files from source 6b259a3263ff9cb995885e6b2f92117d2b998a08. Installed startup and automatic updating remain unrun.

The cloud-compiled b516 verifier DLL SHA-256 is c44228b3e37bef7d50bd6a6dac86a5c980b8491942425142a1f0da706f5e5447. Its local injected self-test and genuine mounted run against downloaded product a82 passed with exit zero. Idle and mapped descriptors vetoed detach; mapped persistence, replacement, rename, deletion, interrupted copy, managed cancellation and authenticated reopened bytes passed. Final settlement took 39 attempts and 19,740.0564 ms; after reopen, one attempt and 41.5017 ms. These are whole-loop observations, not isolated encryption latency. Final native receipt SHA-256: 870fc07d2dfb0f6bb1073272c462bbde85d8fad912e7aeb6ebaa0bfc736b1259. Independent observations confirmed exact runner/helper/writer, drive and owned fixture absence, without forced termination. Old unsuccessful receipts remain unchanged.

Reviewed packaged renderer runner 42ac12712b3aa8fd49765adcf14399c0cbee1e63 is ready for one isolated initial a82 surface and strict-closure attempt. Fourteen affected owner checks and five independent actual-wrapper lifecycle checks passed. Readiness is not GUI acceptance. Full settings, image/typography editors, motion/guidance, every current screenshot replacement and the newly explicit four-target server manager remain in progress. All current 208 surface rows remain unverified; the additional server contract is being registered separately. Wiki master 88f4daa29346d5762cd7dd74c4451b9f20b0b355 is pushed and verified, with its exact two-page snapshot imported on the documentation branch.

Retain all eight current worktrees, incomplete branches, packages, failed receipts, owned profiles and ignored announcement variants. The profile deletion rejected by automatic approval review remains prohibited through any alternate parent-directory route. No cleanup deletion occurred. Complete archive, ignored-evidence preservation, ownership and pushed-main ancestry proof before cleanup. Historical records below retain their original source boundaries and superseded pending states.

# Earlier corrective production continuation

Contract correction: the current canonical source requires dynamic personal-wording inventories without a minimum, exact or maximum count. The temporary 10,000-entry limit in 58dc443 came from a stale installed instruction copy and is removed in this checkpoint. Both schemas again accept every valid entry within the documented byte/depth/string bounds. A regression explicitly accepts 10,001 valid entries in each schema. Previous entry-count claims below are historical and superseded.

Update, 2026-10-11: both exact root entrypoints passed on 11268c21079d8771d5feb713b4fb8ef4ca9a0213. Actual Squirrel extraction matched all 663 payload files; archive CRC, package privacy (6,194 entries, zero rejected) and Setup embedding passed. The complete output was copied with hashes verified to out/installer-repair/local-package-11268c2. Installed acceptance is separate and pending.

The publisher's Windows PowerShell JSON compatibility repair is integrated and pushed at 6b259a3263ff9cb995885e6b2f92117d2b998a08. Release run 38113069082 succeeded; normal release v1.133.1 has both draft/prerelease flags false, its immutable tag matches that source and five expected assets are attached. Independent download has started, without an installed-success claim.

Both local-only wording parsers now enforce 10,000 entries independently from 256 KiB. Exactly 10,000 remains accepted in both schemas, and 10,001 is rejected before replacement. Thirteen parser checks and three translation checks passed; an in-memory negative control accepted both oversized inventories only after removing the new check. Visible English/Cantonese upload help and paired documentation were corrected. Independent review found no remaining parser logic issue.

Website repairs remain isolated and unaccepted as deployed behavior: shared home/article controls, visitor personalization, encrypted local profile/history, and a documentation-first workspace. Review found and is correcting protected-mode transitions, history recording, cross-tab profile reset, reset-error recovery and confirmation cancellation. Existing source checks do not satisfy route-by-route browser acceptance. Retain all seven worktrees and all failed or incomplete evidence. Browser profile deletion was blocked by automatic approval review and that profile remains untouched.

The records below are historical checkpoints and do not override this resumed installation authorization or current production results.

The current request also explicitly requires repairing the public website contracts. A source audit confirmed that the home and generated article shells omit the shared controls exposed separately by the browser workspace. Incorrect message-category sliders, missing regex builders and public-shell navigation/settings gaps are implementation defects, not just absent evidence. An isolated documentation lane owns the direct public-surface repair. Live inspection and per-route acceptance remain pending.

The shared compression helper reproduced all 663 original package payload files through the genuine Squirrel extractor, with version/source checks. Actual receipt: out/installer-repair/actual-recompression-a1b53a9.json. Root build a1b53a9 passed; local root installer production stopped on unavailable Get-FileHash, and hosted run 38111213871 stopped on an archive path separator mismatch after Setup embedding and CRC passed. The verifier now uses framework hashes and native archive paths. Both exact entrypoints must pass on the corrected candidate; installed acceptance remains pending.

The original task-created partial installation was copied with all 83 hashes verified, then official hidden uninstall returned zero, exact processes were absent and desktop closure passed. Only the strictly verified updater/.dead residue remains. This is removal evidence for the broken original, not corrective installation evidence.

The missing a90fd99 localization contribution is merged with its fixture adapted to the current translator; five focused checks passed. Conservative retained-handle force-lock safety and bounded native diagnostics are merged through ef7c5b1; current UI copy and native mounted acceptance remain pending. PNG repair is preserved at fd259295: its root build and six native isolation cases passed, but Application Control blocked the candidate GUI before process creation with error 4551 and matching CodeIntegrity events 3033/3077. No security change or alternate execution route was attempted. Historical branch reconciliation identified a missing mapped-writer diagnostic and retired broad-runtime source-closure evidence that require explicit semantic preservation before cleanup. No deletion occurred.

The child Windows PowerShell compatibility regression now uses a real ASAR fixture, verifies expected version/source, rejects each mismatch, and proves SHA-1/SHA-256 using fixed known digests while the Utility hash command is unavailable. The shared extraction and unsafe-path regressions also pass. Receipt: out/installer-repair/extraction-compatibility-regression.log. Both root production entrypoints still need the corrected candidate.

# Download verification checkpoint, 2026-10-11 01:45 UTC

## Installation repair continuation

The current user has resumed installation and installed-update work. Downloaded v1.122.1 Setup returned zero and registered 0.2.0, but omitted 585 of 663 payload files, left its nested FFmpeg source ZIP at zero bytes and failed installed launch with a missing V8 startup snapshot. A minimal fixture using the shipped Squirrel extractor reproduces the omission; explicit Deflate preserves the nested ZIP and following file. Original process-query timeout and installation evidence remain retained.

The current repair streams entries through the existing .NET ZipArchive writer and performs actual-Squirrel all-file extraction comparison. The shared-helper regression rejects the original stored nested archive and matches both rewritten files. A separate PE-resource inspection matched the independently downloaded original Setup's embedded package, updater and feed, without claiming that its broken payload installs successfully. It also stamps unique release package versions before production, checks internal uploaded package identity, permits the complete provenance asset inventory and separates the large-download deadline from metadata lookup. The compiled writer adapter is removed. Both final root builds, corrective release download, actual installation/update and safe cleanup remain pending.

The current user expanded delivery to the entire current product checklist. Historical unchecked items are evidence, not instructions to repeat obsolete runs. The next behavior lanes are PNG normalization through the GUI, concurrent force-detach with an active mapped writer, native cancellation/final-block measurement, and complete local-model workflows. All 208 complete-surface inventory rows still require evidence or justified nonapplicability. The original v1.122.1 task-created incomplete installation and all five worktrees remain retained. No cleanup deletion is claimed.

Delivery runs 38110082820 and 38110082796 for 658c99a failed because the new repair articles were omitted from the publication inventory. That inventory and the Cantonese bindings are repaired in the current candidate; a new successful production run is still required.

Normal release `v1.121.1` binds `32fd1d4c0ad344b604e81736c9339b93dc70433c` through the immutable tag and downloaded provenance. Its delivery run `38102455217` succeeded in 6 minutes 5 seconds. Five independent downloads, 678,535,288 bytes total, match hosted SHA-256 values and provenance. All 761 package archive entries passed decompression/CRC checks. The renderer archive privacy inspection passed with 5,446 entries and zero rejected; Setup is unsigned. No application or installer was executed. Receipt: `out/release-acceptance-v1.121.1/acceptance.json`.

Setup: 338,018,304 bytes, SHA-256 `9d7d167a1e3679bc560cb1ddaa40cf8bb2b147ffd537d6908c85aae50b0e2492`. Full package: 338,108,753 bytes, SHA-256 `53f0d2d0db755b8426128e38450bb35be8eee2c1fbbc54de85c39fca3e6ccf29`. Keep this release bound to its actual source, not this later documentation-only checkpoint.

The old download-preparation helper requires exactly four assets and does not accept the current five-asset inventory unchanged. The separate read-only verifier retained under `out/verify-current-release.ps1` checked the complete actual inventory without running downloaded code. The old helper was not changed or declared passing. Its compatibility repair remains open.

The full feature objective remains incomplete. The verified account allowance remains 9%; only the existing delivery and preservation checks continued. Installation, installed update and removal remain deferred by the maintainer. All earlier runtime, surface, localization, performance and evidence gaps remain. No cleanup deletion occurred.

# Earlier preservation checkpoint, 2026-10-11 UTC

The objective remains incomplete. The account reached its verified 10% preservation boundary and subsequently showed 9% remaining. The maintainer explicitly deferred actual installation, installed update and removal; do not reopen that environment question or execute those workflows. All 208 desktop/site feature-delivery rows remain unverified as complete surface contracts.

Final preservation readback verified main `d8e34d72d4f56cbfb4c417dcfc8b8b269e5b0657` before this follow-up record, all eight task branches, and wiki `2a549f3abb46ae7610ba88d3c6f29489c7c04792`. All 49 private announcement originals remain in place, with a separate owner-only SHA-256-verified backup of 81,983,197 bytes. The corrected private inventory is `out/announcement-preservation-v2.json`. No cleanup deletion occurred. The full task remains unfinished.

The following preservation commit `28c587cd5993c6401dff8c744ba0f23dfb9702f3` was pushed and verified. No new images were promoted: the two nominated appearance originals have valid layout probes but lack the canonical promotion receipt's complete source/build, state, privacy, inspection, interaction, inventory and documentation records. Their source remains `3b9c5b4`; the current gallery retains 14 historical images. Canonical staging helpers are available, so missing target-local scripts must not be reported as the blocker.

Release `v1.109.1` was read back as a normal release from isolated storage source `2c743a4b78a30185d7b745f67de96ac879e36fec`, with four assets. It is not final main and has not been independently downloaded or installed. Main delivery runs `38102176741` and `38102321558` remained in progress at the final observation.

At 2026-10-11 01:37:19 UTC, normal release `v1.116.1` was read back with five assets. Its tag and downloaded provenance bind integrated source `52301884fa73fb1bcea4712c0d2e7a32caf251b2`. Only provenance and the release feed were downloaded. Setup, full package, downloaded runtime and installed workflows remain unverified. Delivery run `38102176741` and preservation-source run `38102423130` were still in progress, so no final green verdict is claimed.

Latest frozen runtime: `bc3f481ebd0b946d4f4071de09cb038e6dc3afd1`, built through `build.bat /s`, with 6,194 package privacy entries and zero rejected. Its numeric sandbox-diagnostic change passed six focused tests, but this final frozen candidate has not been run. Receipt: `.test-output/package-ready-bc3f481.json`. Main was last verified remotely at `52301884fa73fb1bcea4712c0d2e7a32caf251b2` before this checkpoint commit. The eight task branches are also preserved remotely; their isolated source builds are not complete product acceptance.

Verified runtime evidence is source-specific:

- `3b9c5b4`: a 512 MiB import completed and its full mounted SHA-256 matched. Cancelling a second 2 GiB import through Cancel unfinished work then quit preserved the completed first file and excluded the unfinished second file after reopening. Normal owned teardown passed.
- `3f3e97c`: a selected 16 KiB file retained its identity after a mounted 23-byte edit and rename. Two versions, persisted label, scoped import/edit/rename activity and action filters were exercised in the GUI. The repaired Updates panel mounted; its four controls correctly reported the portable-package installation boundary.
- `5230188`: standalone Cancel on a 256 MiB import was observed terminal after 44.2549 ms, including host/CDP observation overhead. Progress remained at 12,189,696 bytes for one second afterward; the earlier completed file retained its full hash and the cancelled file was absent. This is not a physical-input or isolated native-request latency measurement.
- `5230188`: native port configuration, verified executable selection, explicit launch confirmation and an owned healthy Ollama 0.40.2 listener succeeded. No model download, streaming chat, model history or export verification began. Normal owned teardown and listener absence passed.
- `3b9c5b4`: appearance interactions and 42 of 48 planned layout configurations have valid evidence. One minimum-size configuration failed its native identity check; five were not started. All 102 saved images were inspected. Physical DPI was 96; higher scales were renderer emulation. Both hidden runs closed normally. Remaining Cantonese theme-status and lock-kind literals are not silently accepted as full localization.

The real GUI still reports `provider/provider-native/NATIVE_EXIT_FAILED` for PNG normalization. The complete factory succeeds from the same frozen resources in a separate process. The next diagnostic build preserves validated numeric native fields through IPC; inspect those before changing isolation. An inherited hidden-desktop access issue is only a hypothesis. Do not switch to a visible desktop or weaken the sandbox.

The current broad JavaScript result belongs to its earlier source: 586 total, 564 passed, two failed, 20 skipped. Both failures require the unavailable Playwright Chromium revision 1248. New focused diagnostics, updater and process-query checks passed separately. The complete canonical instruction sweep recorded 84 discovered, 83 passed, zero failed and one Windows-unverified Bash check; a separate exact-source Linux execution passed. These remain separate evidence boundaries.

Release run `38101869261` failed during archive component preparation. The pinned-extractor repair is integrated. New main release run `38102176741` for `5230188` was still running at this checkpoint; no new application release is claimed. Documentation run `38102176814` succeeded, with final live-byte verification pending. The earlier `3f3e97c` deployment matched all 169 files, 115 article/wiki documents and 4,662 internal references. The exact About homepage is `https://ding-ding-projects.github.io/material-file-encryptor/`. The refreshed wiki is verified at `2a549f3abb46ae7610ba88d3c6f29489c7c04792`.

Current local installer evidence remains bound to `3f3e97c`: `build-installer.bat /s` passed, package CRC/decompression passed and Setup is unsigned. Actual installation, update and removal remain deferred. No original user vault, profile or active installation was changed.

Next safe steps after allowance restoration: inspect the final frozen candidate's numeric sandbox result; complete and independently review the decoder repair; finish remaining source-bound layout/localization, transfer/lock races and per-surface contracts; exercise the local-model pull/chat/history/export workflows; verify the latest hosted release and downloaded bytes; re-run only checks affected by changes. Keep all original failed receipts, synthetic fixtures, ignored announcements and source histories. Do not infer completion from a build, branch push, partial matrix or gallery publication. No cleanup deletion has occurred or is justified by this incomplete checkpoint.

# Historical source-bound handoffs

# Terminal preservation handoff, 2026-10-10

The objective remains incomplete after the account preservation threshold. RRFA1q completed48/48 workspace configurations,32/48 dialog configurations and all13 baseline clear controls. It stopped with CLI_INVALID_RESULT after sequence94, during an independent direct wait-window observation. Raw child stdout, stderr and exit result were not retained; the exact underlying cause is unknown. All403 retained images were inspected:397 planned images have valid probes, three failed-tuple images are unvalidated, and three baselines are separate. Forty-five planned images are absent. Original graceful closure, process absence, hidden desktop closure, startup restoration and synthetic credential retirement passed. No fixture key existed.

Stable preservation contains1205 nonprofile files and61085991 bytes, inventory SHA25677cf3fdd51fa0f04cc5649c677a7ba01f01a15ce3bbdd4fbe4960ca87d6734a0. Original profiles, failures and fixture files remain retained. Workspace findings and exclusions overlap:64 visible-path exclusions,57 language observations and56 unresolved narrow-table observations. Publication assessment preserves all403 original mappings and reports zero promotion-ready images. Producing build receipts omit artifactBuiltAt, and retained logs do not recover a build timestamp. Do not substitute filesystem times or another build. Current public gallery remains14 historical originals.

Reviewed localization repaira90fd99f020816ca8beef8b8563089f041008cac is preserved on task/archive-localization-20261010 with11 focused checks and independent review, but rebuilt visual acceptance is pending. The integrated source before this handoff is dff280d05f498211e5105387a4e52aac66578861; both delivery workflows succeeded and all53 deployed files,19 articles including two wiki pages,824 internal references and exact About homepage were verified. New installed execution/removal, remaining workflows, full matrix/visual acceptance, final publication, Home's separate clear-control proof and native physical scales remain unfinished. See CLOSEOUT_PROMPT.md for the exact continuation sequence and exclusions.

# Earlier source-bound verification checkpoint

Gallery67c1996 has now completed18 real browser tuples at1180/390/320 widths, three languages and both themes. All37 originals were individually inspected. Expanded provenance,54 workflow links,18 search-clear checks and18 default-state vocabulary-reset activations passed. Original browser and server closure held8 and2 exact identities respectively through original confirmation, then released every handle. Summary SHA256 c7d06fe496643122683bd51b27389f98ffc8f3922134ea29e362987285d0b27d. These results supersede the pending gallery-render observation below only for this exact candidate. Current desktop promotion and Home's separate part-limit clear remain pending. Reviewed localization repaira90fd99f020816ca8beef8b8563089f041008cac is preserved on its task branch, with rebuilt visual acceptance pending.

Main `ef2a8d6be930c60ee70fb02e6ddba90b88e6a406` contains the independently reviewed modern-only verifier and bounded startup-readiness repair. Package source remains immutable `21e627402bd6075f3f9ee9b9e2d33badb82b1af7`; the active verifier is separately bound to `1c86e9aeb633096d256b739928ff9c3aea4ac424`. Forty-one independent focused checks passed. Fresh run RRFA1q passed actual startup readiness and exact mounted-fixture checks, then began its 432-state matrix and 13 baseline clear controls. Pixel review is active. No completed matrix or runtime verdict is claimed yet.

Both exact root build entrypoints succeeded for package-r4 at source `21e6274`, with 812 privacy entries and zero rejected, 739 archive CRC entries passed, and a separately preserved 644-file runtime payload. Normal release v1.93.1 is bound to the same source and successful delivery run 38088833157. All four independently downloaded assets match hosted hashes and sizes; downloaded CRC and privacy checks passed separately. The principal executable, ASAR and native host executable match the local package. Six native DLL/PDB files differ, and two Squirrel-only files replace two local-only support files, so downloaded and installed runtime verdicts remain separate and unverified.

Gallery source `67c1996569e1767ceca844dfac412cfd550a5390` passed its exact build and independent source review. Its 52 built website files contain 18 articles, including two wiki pages, and 14 historical originals. Current original-image promotion and changed-gallery browser acceptance remain pending. Retained browser continuation b8a7f34 stopped before handle acquisition or browser closure, with a specific runtime-discovery timeout. A controlled reproduction isolated interference from inherited standard input: the same noninteractive command timed out at 15 seconds while a controller reader held the input pipe, then completed in 0.101 seconds with an explicit null input stream. The bounded repair is in progress; no timeout, ancestry or identity protection has been relaxed. Historical generic failures remain historical and their unknown causes are not retroactively asserted.

Canonical verification helpers are preserved at instructions-source `f49164ee724fabb96cd39b88292737c22429b9a7`. Exact rejected-edge diagnostics preserve original queried identities and intervals without weakening ownership checks. The older full instruction sweep remains historical: 83 discovered, 74 passed, 8 failed, 1 unverified. It is not an all-green result or a verdict on subsequently changed source.

Read-only live verification completed at 2026-10-10 22:00:01 UTC for deployed source ef2a8d6, deployment 6987430056 and successful run 38089551139. All 52 public files matched the actual deployment archive. All 18 article bodies, including two complete wiki pages, matched source. All 790 internal references passed, all 14 historical originals decoded with exact hashes/dimensions, and the exact About homepage was read back twice. Wiki HEAD 43f17a1f7cd24f4079409d1127bc1d145b1c97da matched deployed snapshots. This does not replace source-bound browser interaction or closure evidence.

Remaining: finish and inspect every current matrix original, retain private-path exclusions, establish actual owned closure, publish every eligible unique original, complete changed-gallery browser acceptance, finish current packaged workflows and downloaded/installed execution and removal, and verify both website clear controls on the final changed surface. Physical display-scale acceptance remains distinct from renderer scaling and incomplete without a safe supported route. Preserve all original receipts, quarantines, rejected deletions, source histories and unrelated work. No cleanup deletion is authorized by this checkpoint.

# Historical source-bound checkpoint

The latest tested executable source is `ff244c78c40be9bc7177d420d932b5f877b1c8e7`. Both exact root entrypoints completed successfully. The local package passed 812 privacy entries with zero rejected, all 739 archive CRC entries, release-feed integrity and unsigned-status inspection. Normal release v1.87.1 targets this source; all four independently downloaded assets matched hosted hashes and sizes. The downloaded application executable, ASAR and native executable match the local package. Six native DLL/PDB files differ, so installed acceptance still requires the downloaded payload itself.

The latest packaged run DYWZMv stopped at `CHILD_PREDATES_PARENT` before the modern matrix: 75 original captures, zero accepted modern tuples. Independent review inspected all 72 non-baseline images, retaining 27 pixel-only candidates and withholding 45 for visible private paths or transitional content. None is publication-ready because runtime provenance acceptance is incomplete. Separate supplemental recovery proved recorded processes, the mounted fixture and named desktop absent, and retired only the owned synthetic credentials. Original failed closure and all historical receipts remain unchanged.

Responsive candidate `1028f4d24debd2bc6b0340c922b9158ebca92d2b` completed 90 measured website tuples and 108 clear-control checks. All 127 page originals were inspected with no visible privacy or overflow findings. Home, article, wiki and server closure passed; category and gallery closure rejected actual PID reuse and remain incomplete. A fresh category phase with prospective limited process-handle retention completed 18 tuples, then returned `KEEPER_FAILED` before readiness. No browser-close request was sent; its owned browser/profile remain retained for bounded diagnosis. This does not alter any original rejected closure.

The reviewed gallery candidate `67c1996569e1767ceca844dfac412cfd550a5390` is preserved on `task/current-gallery-20261010`. It groups exact original bytes by workflow while retaining all provenance occurrences, limits public metadata to validated scalar fields, supports expandable details and hides empty searched groups. Twenty-seven focused checks and independent source review passed. The production inventory remains 14 historical originals and two exclusions, with zero newly promoted originals. Its 445-occurrence test is synthetic coverage, not a genuine-capture claim. Build and rendered acceptance remain pending.

A separate modern-phase verification path is being implemented on `task/modern-phase-20261010`. It will reuse fresh synthetic fixture setup and actual package interaction, with its own honest phase verdict. It must preserve the unchanged full-workflow verdict and cannot invent successful legacy, transport or installation flags. Fixture preparation is not GUI-creation evidence.

Remaining acceptance: complete current packaged workflows; produce and inspect all 432 matrix-state captures plus 13 baseline clear-control captures; establish original owned closure; promote every eligible current original; run downloaded execution, genuine Squirrel installation, installed workflows and removal; verify complete deployed articles/wiki, routes, assets, both website clear controls and exact About homepage. Native physical display-scale evidence remains separate and incomplete unless a safe supported route proves it. No process may be terminated by PID alone, no rejected profile deletion retried by another route, and no historical result rewritten.

All source histories, failed receipts, synthetic fixture evidence, quarantined packages and unrelated work remain preserved. No branch, working-tree or profile deletion has occurred in this checkpoint. Completed changes reach main; unfinished changes remain durably preserved on their owning branches.

# Historical source-bound records

# Current implementation handoff, 2026-10-10 UTC

Implementation resumed after the allowance reset. Main `acc4e528b0dd67389d113f1101c3461859c166bf` is pushed and verified. It includes independently reviewed upgrade-letter repair `46146d90` and fixture-retirement repair `1c908607`. The former permits only the unlocked, mounted legacy original's current letter during copy upgrade. The latter validates registered empty destinations, retains per-target retirement outcomes and separates process closure from credential retirement. Three availability regressions and 32 retirement/lifecycle checks passed, including a deliberate negative retirement mutation. These source checks do not establish rebuilt runtime acceptance.

The old documentation draft commits `dd4ab51` and `87f8b0d` are preserved in main ancestry through `3f48fd0`, without changing the current source tree. Independent reconciliation established that the later complete article/wiki/gallery implementation contains their valid contributions. Original draft history and external evidence remain separately preserved; no worktree or branch deletion occurred.

Frozen source `289f1b7` passed exact `build.bat /s` and `build-installer.bat /s`. Actual local package inspection passed 812 privacy entries with zero rejected and all 739 archive CRC entries. Normal release v1.75.1 was independently downloaded, all four hosted hashes and sizes matched, and its extracted payload passed separate privacy, archive, release-feed and unsigned-status checks. Six native DLL/PDB hashes differ from the local build, so local runtime cannot substitute for downloaded runtime.

That source's real packaged run retained 83 original images and stopped at copy-upgrade readiness before the modern matrix. Zero modern tuples were accepted. Original process and desktop closure succeeded; an empty, never-created upgrade destination then caused the old retirement path to fail. Supplemental retirement of the real synthetic vaults and the owned key completed separately. All original unsuccessful receipts remain unchanged. The integrated repairs require a fresh frozen build and runtime.

Responsive candidate `a7504af` completed 72 measured browser tuples and 90 clear-control checks, producing 108 page originals. Independent review accepted 96 within their captured regions and withheld all 12 narrow gallery originals. The shared header fits the measured Home, category and article tuples. Gallery provenance hashes still overflowed; candidate `1028f4d` widens wrapping to all publication code and passes the exact build plus 20 focused checks, but its runtime remains unverified. This candidate remains on `task/responsive-home-repair-20261010`, pending integration.

Browser lifecycle acceptance is separate: category, gallery and the owned static server have passing original closure receipts. Home/article confirmation returned `PROCESS_IDENTITY_CHANGED`; wiki was rejected before interaction with `CHILD_PREDATES_PARENT`. Exact retained evidence remains authoritative. All profiles and rejected launches are retained. No fresh absence observation replaces missing original closure proof, and no further unchanged browser launch is authorized by this record.

Remaining: rebuild the integrated product repairs; complete real copy upgrade and transport; run all 48 configurations with 432 state captures and 13 baseline clear-control captures; inspect and publish every eligible unique current original; independently download the final source-bound normal release and verify installed workflows/removal; finish responsive gallery/wiki and original browser closure; verify deployed content and exact homepage. Native physical-scale acceptance remains incomplete when no safe supported route can prove it. Preserve automatic normal releases and separate privacy, integrity, runtime, installed, removal and visual verdicts.

# Historical source-bound records

# Preservation handoff, 2026-10-10 UTC

Recorded at 2026-10-10T17:21:07.853617+00:00. Verified account allowance is 10% remaining, the inclusive preservation threshold. The wider goal remains unfinished. No new implementation, build or runtime launch is authorized by this preservation record.

Current main source `4f214ac32f96048e0cc2ee08a11b055235ebb9eb` (I) is pushed and exactly verified, including its task-branch preservation. The minimum source-ID repair adds `-prepare-settings` in production. Focused regression evidence first reported 14 passed/1 failed with 31 unique IDs out of 33, then 15/15 passed after correction. Two independent source reviews are dry. This is source-level repair evidence only; new I local root production and actual runtime execution remain unperformed. Hosted automatic release runs `38071084426` and `38071217163` have terminal success; the observed normal release list shows v1.72.1 and v1.73.1 with draft/prerelease flags false. Full tag/source/assets metadata remains pending readback.

The preceding G runtime lh9oaF at `8b74984bb0e44c00e5a1008009122b497ee85956` passed its first five clear-control measurements, then stopped in first matrix sequence 5 with INVALID_PLAN for duplicate IDs. Zero matrix tuples were accepted. Normal owned closure, credential retirement and fresh final 51-input binding passed. All 91 originals remain preserved, and the exact operational hold was independently closed. These partial G results are not I runtime acceptance.

Normal H release v1.71.1 metadata is verified at source `761e542`, with four assets. Actual H documentation delivery is deployment `6984035573`: 52 files, 18 articles including two wiki pages, 73 anchors, 27 HTML routes and 873 links. Release classification and content delivery do not establish downloaded installation or browser/layout acceptance. The complete current wiki snapshot is copied from exact published revision `43f17a1f7cd24f4079409d1127bc1d145b1c97da`; a later documentation deployment must be verified separately.

Browser E v16 retains 14 completed Home tuples, with all 14 pixels and raw observations independently reviewed. Original normal closure remains unproved and profiles remain retained. Supplemental current absence cannot supply missing original closure evidence. Category/article acceptance remains incomplete. Older source28f's single native observation and OpMyor's two baselines plus three intermediate images retain their original source-specific limits.

Full runtime, all 48 configurations, 13 clear controls, downloaded and installed lifecycle, mounted-copy upgrade and transport workflows, complete browser acceptance and physical display-scale verification remain unfinished. One publication lane is assigned to a public gallery of reviewed genuine captures; publication remains pending. Five working trees and ignored announcement variants remain retained. No cleanup or deletion is claimed. Status Hub session delivery remains unavailable.

Next: preserve and publish this factual handoff and wiki snapshot, verify the exact main remote result and associated instruction preservation, retain all unfinished evidence, and stop discretionary work at this allowance boundary. Future local root production/runtime must bind to its actual source and receipts. Do not convert partial evidence into completion.

# Historical source-bound records

# Current continuation snapshot, 2026-10-10 UTC

Recorded at 2026-10-10T16:59:35.360045+00:00. Continuation remains incomplete. Latest supplied verified account allowance is 14% remaining; preservation starts at 10% remaining, inclusive. No fixed goal token cap is introduced.

Local main contains repair source `8b74984bb0e44c00e5a1008009122b497ee85956` (G), preserved and pushed on `task/native-child-trace-20261010`. Exact fetched remote main remains `f7b206fe77262580313a7f925a0da6771ff74298` (F); main publication of G remains pending. Two independent source reviews of the repair are dry. The first exact G build exited 1 with an allocation failure and remains preserved as unsuccessful history. An isolated parser probe exited zero. Exact `build.bat /s` attempt 2 exited zero at unchanged G source/tree `56915ac5edab1f63cceae0ec07103cdc584e2e42`, followed by exact `build-installer.bat /s` exit zero at the same source/tree. Build receipt SHA-256 is `38ee91a3fecd55c804a6bb8d1546494420e9cfcdf8a3115ccde561cb74bba6c8`; installer receipt SHA-256 is `dbe28f09b7144b0b2190f7584e3f8988e9cd51468df7282c787f538caae9bd4d`. Package verification passed all 739 CRC/decompression entries and 812 privacy entries. Final produced payload inventory contains 644 files. No safe-extraction, downloaded-installation or runtime acceptance is claimed.

The G runtime candidate is prepared with 51 operational inputs, but no actual G GUI run has occurred at this snapshot. The earlier F qCXfCN run completed two baselines and five first clear-control actions, then stopped at layout assertion `752 !== 850`. Two independent reviews confirmed sequence 4 lacked its own emulation setup; the exact detach/reset mechanism remained unproved. That F run accepted zero tuples. Its seven private PNGs, successful owned recovery and original receipts remain source-specific. Older source28f's single successful native observation and OpMyor's two genuine baselines plus three intermediate PNGs remain separate historical evidence, not G acceptance.

Live documentation remains source `b1564bac7cdb6677ff5d9529e65228577d406259` (E), run `38056096898`, deployment `6981581764`: 52 live matching files, 18 articles including two wiki pages, 71 article anchors, 27 HTML routes and 871 links; eight excluded paths returned 404 and stored About homepage matched exactly. Browser v16 at E retained 14 completed Home tuples before interruption. Original terminal result and normal-closure receipts are missing. Category and article pages were not launched; no full browser acceptance is established. The post-interruption audit at 2026-10-10T16:41:12.082662Z found the recorded process, desktop and listener absent, retained the profile, and preserved 2,975 files without preservation faults. This supplemental current absence does not prove original normal closure. The original hold remains unreleased in that audit. Retained raw observations and pixels require their source-specific review verdicts and do not replace missing terminal evidence.

Normal F releases v1.68.1 and v1.69.1 remain historical release metadata, separate from G production and unperformed downloaded/installed acceptance. Full runtime, 48 configurations, 13 clear controls, installed lifecycle, mounted-copy upgrade and transport workflows, full browser acceptance and physical display-scale verification remain unfinished. Preserve original unsuccessful evidence and profiles. Next: review and publish completed G source and this factual documentation to main with exact remote proof, then run only a separately authorized, source-bound candidate. Do not relabel older captures or current absence as acceptance. Own Status Hub session tooling remains unavailable.

# Historical source-bound records

# Current continuation snapshot, 2026-10-10 UTC

Recorded at 2026-10-10T13:17:32.963261+00:00.

The continuation remains active with no fixed goal token cap. Preservation starts at 10% remaining account allowance, inclusive, using the lowest verified applicable window. The latest live reading supplied for this snapshot was 68% consumed and 32% remaining. This dated record is not a completion claim.

Worker-context repair source `28f37a0d599c6318d49e4e6d3170ee968771974f` received two dry independent source reviews. Eight Python and thirteen JavaScript checks have retained tool-return strings, but original execution timestamps and complete stdout/stderr streams are unavailable. Those strings are limited historical check evidence, not reconstructed execution receipts or runtime acceptance.

Both exact root entrypoints completed at frozen 28f source and tree `ab8`, with exit zero and unchanged source/index: `build.bat /s` and `build-installer.bat /s`. The original build receipt SHA-256 is `1b16cba81727929248956ca89a202d24af6ff744432f8c3ee46a8854d519ebf3`; installer receipt SHA-256 is `2d64a679890e1c1cd82104a2ddeb999ae6bf8df1563dcfd3a506e06b3e3f451b`; combined binding SHA-256 is `647f9ef6316ed44aada2ea9dd0d8d871fbd5408a072b2d3c55d0005ddd440831`. All 739 archive entries passed CRC/decompression; package privacy accepted 812 entries with zero rejected. Final produced payload inventory contains 644 files; all 642 common package files match exactly. Unsigned status and RELEASES hash/size checks passed. Earlier ad473 outputs, 1,291 files totaling 1,306,531,878 bytes, and the first 28f build outputs remain preserved separately. These production facts do not prove installation or runtime acceptance.

The task branch's 28f preservation push has exact remote proof, and its associated instructions-repository preservation at `78` is separately verified. Local main includes 28f; publication of that main integration remains pending. No main remote completion is claimed here.

Normal v1.65.1 belongs to source `63e56f0f2e6ec14eda4be77a41a710f41fad7291`, with draft and prerelease flags false, four expected assets and successful release/documentation workflows. Actual source63 documentation delivery, run `38051212041` and deployment `6980555244`, matched all 52 live files: 18 articles including two complete wiki pages at revision `74983adfb9388a6166738a5d2e139408d2f6efc5`, 70 article anchors, 27 HTML routes and 870 links. Eight excluded paths returned 404; the stored About homepage exactly matches https://ding-ding-projects.github.io/material-file-encryptor/ . This content delivery is separate from browser interaction and layout acceptance. No hosted 28f release or deployment result is asserted by this snapshot.

The prior ad473 HQ4f6a run stopped at `before-owner` / `WINDOW_OWNER_UNAVAILABLE` within `NATIVE_OBSERVATION_FAILED`, with two private baselines and zero measured modern tuples. Its normal owned recovery passed separately. Preserve the original failed report and source-specific recovery. The modern28 v2 candidate had 51 input pins, six focused host-pin checks and two dry reviews before its fresh actual OpMyor run. Its first workspace clear-controls tuple (1180 by 850, English, light, renderer scale 1) stopped at `SELECTOR_ACTION_FAILED` for `clear-history-search-clear` (click). The helper reported only that the selector did not resolve to exactly one visible enabled target. The actual failed query cardinality, visibility and enabled state remain unrecorded. Two independent source/receipt reviews confirm that the clearSteps selector reverses the ancestor host/wrapper topology for History, Recycle Bin and measurement. This is a verifier selector-source finding; no product clear-control defect is proven. A separate selector repair is required before a rebuilt and rebound actual retry.

The independently located `native-observations.jsonl` has SHA-256 `f94f79f2fc8eaf35b732efaf5736a96f3b996c895193f3c8ad608088d515b24a`. Its one successful native observation at `2026-10-10T13:06:48.534978Z` precedes the selector stop at `2026-10-10T13:06:54.657Z`. Native success flags, exact live process/window ownership, unchanged caller desktop and closed opened-desktop handle are recorded. DPI 144 and effective window scale 1.5 are observed; `physicalScaleMatrixVerified:false` remains explicit. This single observation does not establish the measured matrix or complete runtime acceptance.

OpMyor produced two genuine baselines and three intermediate clear-control PNGs without a final probe or acceptance verdict, and zero accepted modern tuples, retaining `passed:false`, `pixelsInspected:false` and `fullRuntimeAcceptance:false`. The actual baseline marker at `2026-10-10T13:06:23.5501402Z` met the `2026-10-10T13:06:51.416Z` deadline; native baseline SHA-256 is `ec52a77bb83c95966579be32aa3739def62291762c8aed2ab1c0c906e4c79f43`. Normal quit, startup restoration, client success, graceful exit, recorded-process absence, desktop closure, automatic closure and credential retirement passed. Fixture files remain retained. All 80 original files were copied and hash-verified; preserved inventory SHA-256 is `9a643860a15230868d934b43b66ae75e246f1105021622a437b89b3ecae225f6`, and original verification SHA-256 is `80d5fe5949ce545f2ec9a004f541f20c46ebec64c85b5ab315c1b01407892349`.

Separate final readback SHA-256 `789c6738769473a3c88c8c368ee7d8587e40dce8482d9d80e0d8a8b448324609` confirms all 51 operational inputs and producer pins, zero product processes, zero startup entries, no reserved M drive and clean source28f. The owner acknowledged the first article-save event as instruction-preservation operation 81 and closed only this run's shared installed-helper/runtime/configuration hold. Unrelated holds remain unaffected.

Browser v11 remains prospective and unlaunched, with its independently confirmed directory-stream preservation gap retained as history. The v12 correction has three actual synthetic cases: root and nested alternate data streams are rejected, and a stream-free positive case succeeds. Each records zero dispositions and 15 actual handle closes. Both independent delta reviews are dry. The closure producer remains unlaunched and actual deployment rebinding remains pending; these synthetic cases do not establish real profile removal or browser acceptance. Historical 4f browser evidence remains 41 completed home tuples, 42 reviewed images and zero finalized audits.

Installation, installed runtime, uninstall, full mounted/copy-upgrade/private transport workflows, all 48 modern configurations, 13 desktop clear controls, complete browser acceptance and physical operating-system display scaling remain unfinished. Preserve original failures, retained profiles, fixtures, credentials, quarantined outputs and ignored announcements. Three materially unchanged attempts maximum and one hour per external operation remain the bounds. Status Hub session delivery remains unavailable; no hosted status or full-green tooling verdict is claimed.

Next: independently review and publish this frozen dated documentation unit. Implement the selector repair as a separate source change, rebuild and rebind it before any new actual run. Complete remaining browser readiness and actual deployment rebinding before a fresh isolated replay. Preserve all original unsuccessful evidence and keep production, single-observation and full-acceptance verdicts separate. Independently review this documentation update, preserve and publish completed source to main with exact remote readback, and keep downloaded installation and full workflows as separate acceptance lanes.

# Historical continuation records

The dated snapshot above supersedes current-state claims below; earlier evidence retains its own source and limits.

# Current continuation milestone, 2026-10-10 UTC

The approved continuation remains active with no fixed goal token cap. Preservation begins at 10% remaining account allowance, inclusive, using the lowest applicable verified window. The latest verified reading was 57% consumed and 43% remaining at 2026-10-10 11:55 UTC. This is a continuation handoff, not a completion claim.

Source `ad47307e5e79fd32199afa7959edc9ece7c3745e` completed both exact local entrypoints with exit zero and unchanged source/index: `build.bat /s` and `build-installer.bat /s`. Final package privacy accepted 812 entries with zero rejected; all 739 archive entries passed decompression and CRC. Setup, application and native-host binaries are unsigned. The original build receipt SHA is `8aabc276c9d3469bfd0d0cd2bc3ff1dcf3ffc94df33e3e35f0e6acd629cdb132`; installer receipt SHA is `c97f18e0eb558c5c81c861c076ebfd554d401a6a971ebfc42b2decc90dad6ff5`. The combined binding SHA is `99822792b60afd131bf720e23502e660b8d0d8e87c2352924b64c2cac54a0879`. These are production results, not installed acceptance.

Normal releases `v1.64.1` and `v1.63.1` both target ad47307 directly, have `isDraft:false` and `isPrerelease:false`, and contain four expected uploaded assets. Main release run `38048430088`, task release run `38048232952` and documentation run `38048430143` completed successfully. Hosted metadata is verified; these new releases have not supplied independently downloaded-byte or installed-runtime acceptance. Historical downloaded evidence remains bound to normal v1.54.1 at ccde.

Actual documentation deployment `6980074005` from ad47307 matched all 52 live files. Its downloaded archive SHA is `aa87a1dd72265fd67b3170fbe59535f158646c03fcba4f09335eb62bd24bfce7`. It contains 18 documentation articles and two complete wiki pages from revision `74983adfb9388a6166738a5d2e139408d2f6efc5`, with 69 article anchors, 27 HTML routes and 869 resolving links. Eight excluded paths returned 404. The exact stored About homepage matches https://ding-ding-projects.github.io/material-file-encryptor/ . This verifies content delivery; browser interaction and layout acceptance remain separate.

The bounded native-window diagnostic source passed three Python and thirteen JavaScript checks and two independent source reviews. Its real source-bound modern run then produced two genuine baselines, independently inspected before the actual deadline. The first workspace clear-control tuple (1180 by 850, English, light, renderer scale 1) stopped at `NATIVE_OBSERVATION_FAILED`, diagnostic stage `before-owner`, diagnostic code `WINDOW_OWNER_UNAVAILABLE`. Zero measured modern tuples completed. The original verification SHA is `ddf88834b49074fb17c87a868423152e429c5124ad2c9720c76e5780ebc9d880`; preserved-original inventory SHA is `997c9d530aeef09c050624c0aaad25a5bdd40458342268f80f9a6881cf8ce7c1`. The baselines remain private because local fixture paths are visible. This diagnostic narrows the failing operation but does not establish its cause.

Normal owned recovery for that same run separately proved startup restoration, graceful exit, recorded process absence, named desktop closure and automatic closure. Owned credential retirement passed and the fixture remains retained. All 50 final operational input hashes and the immutable producer proof matched. The run remains `passed:false` and `pixelsInspected:false`; recovery does not supply matrix acceptance. This run's shared installed-helper/runtime/configuration hold is closed. Its native source/output producer remains held for read-only diagnosis. Other sessions and holds are unaffected.

The browser collector's historical deployment-4f diagnostic retains 41 completed home tuples, 42 inspected images and zero finalized audits. Current correlation and ownership preparation remain unlaunched. Eight actual native synthetic cases exercise bounded recursive identity, bytes, inventory, reparse, sharing and disposition behavior with preserved archives. Independent reviews accept those bounded results; complete ancestor-handle close evidence and actual partial-disposition proof remain pending. No fresh real browser profile operation or finalized browser acceptance is claimed. Original retained profiles and rejected operations remain untouched.

The exact owner-window request and named-desktop context are being investigated through a bounded synthetic comparison before any repair or retry. Installation, installed runtime, uninstall, full mounted/copy-upgrade/private transport workflows, all 48 modern renderer-emulation configurations, 13 desktop clear controls and full browser acceptance remain unfinished. Physical operating-system display scaling remains separately unverified. Preserve original failed receipts, vaults, installations, fixtures, credentials, quarantine and ignored announcements. No visible input, host power/login action, PID-only termination, identity rounding, rejected-operation retry through a different route or unrelated cleanup is authorized.

Separate instruction-tooling historical full sweep remains 83 discovered, 74 passed, eight failed and one unverified. Status Hub session tools and Projects authorization remain unavailable. No full green verdict or hosted status delivery is claimed. Three materially unchanged attempts maximum and one hour per external operation remain the bounds.

Next: establish or refute the owner-query cause, independently review any bounded repair, rebuild and rebind a changed candidate before a new actual run. Complete browser readiness proof before a fresh isolated replay. Keep downloaded installation and full workflows as separate acceptance lanes. This documentation-only update does not change the ad47307 executable or reinterpret its stopped result.

# Earlier source-bound continuation records

The current milestone above supersedes the present-tense queue and helper-state claims below. These earlier records retain their own stated sources and original evidence.

## Continuation milestone before ccde68a8

The current restore-verification repair starts from main `d24341831a8c5d820b66aafcb4ce1d84a1a6c635`. A fresh source55 run stopped at step 28 before invoking restore: a backend history index was applied to an earlier rendered table. Independent refutation confirmed the verification mismatch, not a product restore failure. Restore controls now expose their existing version ID; the verifier waits for completed archive generations and selects exactly one visible enabled control by that identity. Bounded observations precede rejection, and diagnostic query/write faults preserve the original action exception. Twenty focused checks and independent source reviews passed. Rebuild and fresh runtime acceptance remain pending.

The original source55 run retains nine inspected captures and its failed verdict. All nine pass private fixture review; six contain local profile paths and remain private, while three history views are only publication candidates. Separate normal recovery passed exact ownership, startup restoration, fixture credential retirement and process/desktop absence. It does not change the original runtime result. All old built outputs, original receipts and ignored announcements must be preserved before the next build.

The private browser collector's observation-journal correction passed 96 focused checks and two independent reviews. A diagnostic-only retain-profile option is under review because the earlier profile-deletion rejection remains binding. That option cannot produce finalized acceptance. The previous nine home tuples have matching generated deployment bytes and separate pixel review; zero of 144 planned audits are finalized. The private instructions diagnostic candidate was preserved at `503f0ab4`; its new frozen full sweep is running after the source0b44 report returned 72 passed, ten failed and one unverified. Installed helpers remain unchanged.

The approved continuation remains active with no fixed goal budget and preservation at 10% remaining account allowance. Main contains `8500ca1d4a838b793edbc9b993fb9b96e14927ea`; runtime and downloaded payload verification stay frozen at `55ebe8bbc84efd2cb2ee6964e224ea5af0fbd819`. The following source units are integrated, not full runtime acceptance:

- Runtime fixture preparation at `ae4ce996` uses the real canonical TEMP root and distinguishes provably never-launched credential retirement from uncertain launch. Independent reviews and 28 focused checks passed.
- Downloaded installer provenance at `9d693652` distinguishes verifier source from payload source, verifies four exact hosted assets and safely extracts a fresh complete payload. Eleven rejection checks passed; installation remains pending.
- Direct CLI provenance at `2016d808` and `212acd06` records the actual transport/runtime inventory, retains endpoint absence, and compares actual persisted launch provenance before HWND lookup or capture. Both independent reviews are dry. Twenty-one focused JavaScript checks passed, followed by the direct-binding check after its final assertion.
- Documentation at `aac061e1` includes complete articles/wiki and 14 reviewed historical originals. All 51 deployed file hashes, 17 immutable article hashes, 59 anchors and 738 local links/assets passed; eight excluded paths returned 404. Browser interaction, responsive geometry and accessibility remain pending. The exact repository homepage is `https://ding-ding-projects.github.io/material-file-encryptor/`.

Both exact local entrypoints passed at frozen `ae4ce996`, with unchanged source. Executable SHA-256 is `31f2f7c3aaee16f3395414da648c32e70296dca892e40f3ae0dbdca560122ef8`; ASAR SHA-256 is `9fe27666a61d2153aa4da53609295ab1a3339993fd23fa43cbcf20620e15fef0`. The source-bound rebuild at `55ebe8bb` completed both exact entrypoints with exit zero, unchanged source/index and owning branch. Its extra wrapper returned one solely because other shared refs advanced; the original receipt retains that distinction. Privacy accepted 812 entries and all 739 package entries passed. Earlier bytes and receipts must remain preserved when outputs are superseded.

Normal release `v1.50.1` targets `55ebe8bb`; both classification flags are false, all four expected assets are attached, and workflow `38029653428` succeeded. All four independent v1.50.1 downloads now match hosted hashes/sizes. Safe preparation extracted 644 payload files, all 739 archive entries passed and final actual privacy accepted 812 entries with zero rejected. No installed-runtime verdict is claimed. Earlier independently downloaded normal release `v1.43.1` targets `ae4ce996`: all four hosted hashes matched, all archive entries passed, 644 payload files were safely extracted and its actual ASAR has 84 entries with zero private task-directory entries. No application or installer was launched from that staged payload.

Remaining acceptance is actual mounted legacy/copy-upgrade/transport workflows, 48 renderer-emulation tuples, 13 clear controls, a source-bound downloaded normal-release installed lifecycle, and current browser/responsive evidence. Physical operating-system display scaling remains separate and unavailable through an established isolated route. Preserve original failures, quarantined packages, vaults, installation state and all private announcement variants. Two path-bearing historical PNGs have matching protected private copies; current public delivery excludes them, while old public history remains unchanged.

The wiki handoff is pushed at `761258a8dcf0df4fb57d4099ed30741f1728795d`, containing Home.md and CLOSEOUT_PROMPT.md. The complete refreshed snapshot is deployed from source8500ca1d, workflow38031148813 and deployment6977164133. All 52 live files match expected bytes, all 18 articles and two wiki pages are complete, 64 anchors and 773 local links/assets resolve, and all eight excluded paths return 404. Its safe underscore basename correction passed eight checks, deliberate old-rule red replay and dry independent review. This is content delivery, not browser interaction acceptance.

The actual source55 runtime progressed through mounted history, recycle, folder and descendant restoration, then stopped before sequence130 `sync-offline-file` at `UNPROVEN_PROCESS_ANCESTRY` / `INVALID_NODE_IDENTITY`. Three retained snapshots show changing descendants with missing executable paths. Historical process names and the missing-path cause remain unproved. Recovery restored startup state, forgot the synthetic credential and proved process/desktop closure. All 120 original files were copied with matching hashes. A separate later actual-pixel review inspected 38 originals: all pass private fixture privacy, 13 remain private because of visible machine paths, and 25 are only candidates for further publication review. Original failed verification remains unchanged. Full runtime, matrix and copy-upgrade acceptance remain pending.

The first current documentation-browser run stopped before any of 144 planned tuples because its private collector compared JSON property order. Its seven owned processes were subsequently closed through a fresh ownership/target proof, one protocol close and independent process/desktop/listener absence. Structural equality, installed APIs, early teardown, fresh native-input ownership and optional empty AX-value semantics were subsequently corrected and reviewed. The latest real run retained nine tuples, then stopped at tuple9 on `KEYBOARD_FOCUS_UNVERIFIED`. Its exact rejected focus/key response was not saved before assertion, so the cause remains unknown. All166nonprofilefiles, nine genuine PNG/raw-audit pairs and the failed profile are preserved. One protocol close plus independent process/desktop/listener absence passed, including a fresh readback distinguishing an unrelated reused PID. Category/article were not launched and zero audits are finalized. A bounded evidence-first observation journal is being implemented before any further launch; all nine captures/raw audits await independent review.

Evidence-only process-ancestry diagnostics are preserved on a separate private instructions branch at0b44e5618071cd3b4b3f46306982a82375d676cb with remote proof. Focused native/identity/schema checks and independent reviews pass; fresh index reconstruction verifies both portable editions. The full sweep is running and has already recorded a concurrent dependency activation EBUSY. Strict rejection remains unchanged, native observations never substitute for CIM identity, and installed lifecycle/CDP helpers remain unchanged. All current owned GUI producers are closed. Normal releasev1.52.1/main747c99b, successful workflow38033576722 and all4uploaded assets are verified separately from runtime acceptance.

The earlier preservation sections below retain their historical scope. The incomplete documentation source described there was subsequently reviewed, corrected and integrated above. Read CLOSEOUT_PROMPT.md for the current continuation queue.

# Preservation handoff, 2026-10-10 UTC

The user requested early preservation, including unfinished work. Full acceptance remains incomplete. See CLOSEOUT_PROMPT.md for the current continuation inventory.

Verified package baseline: main 1c9e6e39 and normal release v1.37.1. Both local root entrypoints passed, all four independent downloads matched, package privacy accepted 812 entries and all 739 archive entries passed. The real run passed native empty-root identity, then stopped at a synthetic legacy fixture/history mismatch. All 66 images were inspected; all 143 run files were preserved. Graceful teardown and supplemental GUI credential retirement are recorded separately.

Reviewed verifier repair fe84403 preserves the original format-2 pair/history and creates a fresh legacy identity. Twenty-six focused tests and a fresh mounted format-1 write/read/sync replay passed. Full copy-upgrade, modern tuples and downloaded installed lifecycle remain pending. The unlaunched private matrix driver has two documented prelaunch blockers.

Incomplete documentation/gallery work is preserved separately on codex/package-privacy at dd4ab51, with syntax checks only. It must not be merged as complete. The wiki is now readable at 4b6ba31 and contains Home.md only. Complete live articles/wiki, internal navigation and a substantial reviewed screenshot gallery remain requested and unfinished.

The previously blocked website-profile deletion must not be retried through another route. Preserve unrelated branches, original vaults and historical receipts. Earlier dated sections below retain their original source scope.
# Verification resumed, 2026-10-09

## Current runtime attempt and responsive evidence

Normal release `v1.33.1`, source `fb839e93`, passed independent four-asset hash/size, 812-entry privacy and all 739 archive integrity checks. Its real downloaded runtime completed earlier restoration, recycling, descendant, offline and startup paths, then failed while enumerating a newly created empty root. All 57 images were inspected, but no final acceptance marker was written. Safe recovery restored startup state, retired the fixture credential and proved process/desktop absence. All 130 run files were copied with verified hashes.

A fresh, bounded native reproduction resolved that specific ambiguity: the directory handle opened, attributes and volume identity were valid, and the first query completed with `STATUS_NO_SUCH_FILE` (`0xC000000F`) and zero bytes. Node 26.10.0/libuv 1.52.1 translated it to `ENOENT`. This is an empty-enumeration verification compatibility issue, not evidence that the drive was unmounted. Reviewed verifier `1940127d` requires exact fresh-fixture ownership, mounted/idle status, retained and reopened root identity, expected filesystem, allowed native status and zero data. Integer identifiers remain exact bounded decimal strings. Both independent correctness and native-lifetime reviews were dry. Twelve focused JavaScript and three Python checks passed, including rejection of a real ordinary NTFS directory. No product root-entry or vault-format behavior changed. Full combined replay remains pending. The reproduction retired both synthetic credentials and its key and completed owned teardown.

Local production at `fb839e93` has a separate failure: `build.bat /s` passed, but two exact installer attempts stopped in bundled NuGet 2.8.3 before Squirrel reached the archive writer. The second recorded a compression `NullReferenceException` and exit 3221225477. Both attempts and outputs are preserved. Reviewed repair `bcb626e1` pins official NuGet 7.9.0 by hash and PE version inside the existing Squirrel vendor route. Recovery is verified at frozen source `15e5c70c`: both exact root entrypoints returned zero, source remained clean, privacy inspection accepted 812 entries and all 739 package entries passed CRC/decompression. This production result is separate from pending combined runtime acceptance.

The frozen `3e416a7` candidate passed both exact root build entrypoints, 812-entry package privacy inspection and all 739 archive-entry integrity checks. Its desktop replay passed native keyboard focus and part of the mounted History workflow, then stopped before the restored-version capture at `UNPROVEN_PROCESS_ANCESTRY` / `INVALID_NODE_IDENTITY`. Private snapshots retained the exact two descendant rows missing executable paths. This establishes the incomplete fields, not their cause. Normal recovery restored synthetic startup state, forgot the fixture credential, proved all recorded processes absent and closed the hidden desktop. All 79 run files were copied with matching hashes; originals remain retained and the runtime verdict remains unsuccessful.

Verification-only change `0a8d693` gives each normal fresh CDP connection at most three complete ownership proofs before any target discovery or action. Every rejected incomplete-row snapshot must be retained first. Impossible ancestry, changed identity and target isolation stay terminal; partial action sequences are never replayed. Recovery and teardown retain one proof. Independent source review was dry; 39 focused JavaScript checks passed, followed by 15 directly affected checks after the ledger field was added. The ledger records requested budget separately from actual reported attempts. Real replay remains required.

The live website passed 18 responsive layout/control tuples: 1180, 390 and 320 CSS-pixel widths at height 850, three languages and two themes. Both clear controls passed all 36 action/focus checks. All 41 retained images were inspected; 38 page captures had exact requested dimensions. No body overflow, unnamed controls, console exception, unexpected origin or bad HTTP status was observed. Live assets stayed unchanged and match successful deployment `6971296538` at `57a04e16`. The strict whole-audit result remains incomplete: one canceled HTTP 206 media request remains recorded as a resource failure, and automatic approval rejected profile deletion. All seven browser processes, its port and its hidden desktop are absent. The retained profile must not be deleted through an alternate route.

The pre-existing installation root was independently traced to an older diagnostic run containing four files, including a runtime snapshot, rather than the later three-file updater-only classification below. Each file matched that diagnostic package. Fresh process/startup/uninstall-registration checks were clear in both registry views. A verified copy and reversible move preserved that exact residue privately before any new installation. Its unknown historical uninstall exit status remains unknown and no prior lifecycle verdict was upgraded.

Normal releases `v1.25.1` (`ca9d63c`), `v1.27.1` (`81cba398`) and `v1.31.1` (`3e416a7`) were independently downloaded. Each of four hosted assets matched its size and SHA-256, and each extracted payload contained 644 files with no private task-directory entry. Actual ASAR privacy and all 739 archive-entry CRC/decompression checks passed. For v1.31.1 the executable, ASAR and native host executable match local output, but three native DLLs and three PDBs differ. Fresh downloaded runtime acceptance must use the complete downloaded payload. Setup and both checked executables are unsigned. Installation and removal acceptance remain pending.

The current supported hidden-desktop tooling can observe effective window DPI and native client geometry but cannot vary native display scale independently of host display configuration. The physical four-scale matrix therefore remains unverified; renderer emulation cannot fill that gap.

## Integrated verification tooling and package evidence

Both exact build entrypoints exited zero at source `e902a2c073accd781de65e38a3eda68d2fb0d0d2`. Privacy inspection accepted 812 actual package entries with zero rejected entries. All 739 installer-package entries passed decompression and CRC verification, and independent ZIP inspection matched the embedded ASAR hash to the inspected package. These results do not establish runtime, installation or visual acceptance.

Runtime tooling commits `b3c42ea6` and `b3e22bb8` add precise allowlisted diagnostics, native client/DPI observation, genuine legacy copy-upgrade fixtures, transport setup coverage, resumable final pixel review and persistent loopback transport. Independent source reviews found no actionable defect; the combined focused JavaScript checks passed 31/31. A new frozen build and real workflows remain required. Native scale observations cannot be substituted for the four-scale physical-display matrix.

The current continuation file was corrected at `e902a2c` after an export command resolved a relative input against another repository. Historical `e156d5a` retains the incorrect handoff; history was not rewritten. Future exports use absolute paths and content comparison before publication.

The user resumed the accepted verification plan. Main now includes package-privacy source repair `93dfedbbfbe7d2dcf105c10c2270005ab2dae06a`: complete private task-directory exclusion, a rejecting Forge post-package hook, actual ASAR and loose-resource inspection, and a repeated production check before installer creation. Two focused regressions passed and independent source review found no blocking issue. Package evidence at `e902a2c` is recorded above; the next integrated candidate still requires its own binding. Current runtime, installation and visual acceptance remain pending.

Normal release `v1.20.1` targets the preceding main `b693c6bca5843a000d78b47c321948eaf1884c26`; workflow `37995783561` completed successfully and all four expected assets exist. No independent download or runtime acceptance of that release is claimed by this continuation. The earlier v1.19.1 download evidence and local quarantine remain unchanged.

Runtime verification work is isolated from the production checkout. Its scope is precise sanitized ancestry diagnostics, independent native client geometry, real transport setup observations and real format-1 copy-upgrade coverage. Physical display configuration must remain separate from renderer emulation. No shared display settings, original vaults, existing installations or credentials may be changed.

# Preservation closeout, 2026-10-09

The user requested preservation and safe task-owned cleanup. Further implementation and runtime launches stopped. The broader application-verification objective remains unfinished.

## Delivered and independently verified

Automatic normal-release delivery is repaired. Main source `57a04e16bad55ea15a3c6f2f488f1a5257e41f02` produced [v1.19.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.19.1) through [successful workflow 37993136207](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/37993136207). GitHub readback confirms `isDraft:false` and `isPrerelease:false`. Earlier concurrent delivery runs published v1.17.1 and v1.18.1 with the same normal classification. Publication runs on every branch push and manual dispatch, excludes tag-created loops, invokes both root build entrypoints, and runs no tests or lint in CI.

All four v1.19.1 assets were independently downloaded and matched their hosted sizes and SHA-256 values. Provenance payload hashes and RELEASES SHA-1/size passed. All 739 archive entries passed decompression/CRC checks; the 648-file inventory passed safety and hash checks. This proves delivered bytes and packaging integrity, not installed execution. The application archive SHA-256 is `2ce655778eb2f7d831046dc850c6b7cf5c30784e627a628d09051828f47193ef`.

## Local package quarantine

Both exact local entrypoints, `build.bat /s` and `build-installer.bat /s`, exited zero at source 57a04e16 between 21:25:00Z and 21:34:02Z. A subsequent audit found 11 private local announcement entries in the local application archive. `forge.config.cjs` does not exclude `.agent`. Both local output directories were moved into a private quarantine at 21:40:49Z, with identical hashes before and after. They must not be distributed or reused as accepted runtime evidence.

The independently downloaded v1.19.1 application archive contains zero private announcement entries. No public release leak was observed. This does not repair the local packaging exclusion. The next implementation must exclude local agent data, add a deliberate negative regression, rebuild through both exact entrypoints and inspect the actual package before any new local runtime acceptance.

## Unfinished verification

- Modern interface and all editable-field clear controls are implemented and source-reviewed. The final 48-tuple built matrix, startup readback, packaged execution and installed lifecycle are still pending.
- Source 5f0f54df produced four inspected private captures and native keyboard-focus evidence, then stopped before History at `UNPROVEN_PROCESS_ANCESTRY`. The exact rejected ancestry edge was not retained. Separate recovery proved exact ownership, requested normal quit, observed all six processes absent and removed only synthetic verification state. The original failed receipt remains unchanged.
- Lifecycle diagnostics 458db5d4 preserve sanitized rejection codes. Modern observation c0170b4 requires a bound build receipt, actual window owner, exact target and prospective event interval. Focused checks and independent review pass; source assurance is not runtime acceptance.
- Website 872744b builds through the root entrypoint. Three bounded responsive attempts ended with proven owned teardown. Native input activated 12 clear controls in one attempt, but actual captured dimensions invalidated the intended viewport tuples. The later persistent-metrics attempt failed strict target isolation before capture. Do not relax isolation or count these as passed responsive tuples.
- Historical 1e16dea8 evidence remains 70 packaged checks/73 inspected captures and 70 installed checks/72 inspected captures. The original uninstall failure plus separate updater-residue diagnosis remain distinct. Downloaded-current-release installation and complete removal are unverified.

## Preservation and continuation

Source, metadata, ignored announcement variants and private verification receipts are being archived separately with hash inventories. Task-owned removal requires verified archives, clean source, remote preservation and source-tip ancestry in pushed main. Retain the primary checkout, private quarantined outputs, unfinished evidence and unrelated branches. Final archive and deletion receipts are private; do not copy machine paths or private data into public records.

The dedicated public capture repository is [material-file-encryptor-captures](https://github.com/Ding-Ding-Projects/material-file-encryptor-captures). It contains only the four previously reviewed original captures at 1e16dea8. Publication and its live-image checks are recorded by that repository; no current-GUI acceptance is inferred from historical images.

Next order: repair local packaging exclusion; rebuild a frozen candidate; complete the actual modern layout/clear-control matrix; verify packaged and downloaded installed lifecycle; repair responsive capture diagnostics without weakening ownership; refresh public images only from accepted current evidence. No automatic updates, permanent history purge, broad provider/platform certification, visible-desktop interaction or host power/login action is authorized by this handoff.

Projects lacks the required authorization. Wiki metadata is enabled but its Git endpoint is unavailable. No live-status delivery is claimed. The goal remains incomplete; release publication is a separate verified result.

Task: https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/1
Progress: https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/2

## Historical first-preview record

The following preserves earlier source-bound evidence. Earlier dispatch-only and release-after-runtime instructions are superseded by the current automatic normal-release direction above.
# First-preview continuation

The current integration candidate combines encrypted format 2 chunks, real Git history, folder/private GitHub transport, History, Recycle Bin and the editable drive-letter picker. Preview `v0.1.0-preview.16.1` was published from `56020da6982fa03d2bbc78d15b7d1aae1ee8f846`. All four downloaded assets matched their published sizes and hashes, and all package entries passed integrity verification. Its downloaded runtime then failed startup-registration readback for an executable path containing spaces. The release has an explicit known-issue warning and the website download remains disabled pending a verified replacement.

## Corrective preview in progress

- Startup correction `100182f9321a14d9b5bc4ed96feef72ba704329c`, including `81b17d56`, quotes the getter path without changing the setter. Three native-parser startup checks passed, including the direct desktop-check callback.
- Desktop candidate `3733857d934fa6108875a521fbc0c1b60ce8afc4` modernizes the working interface and adds localized, accessible clear controls for editable fields. Source review and focused renderer checks passed; built visual acceptance remains pending.
- Website candidate `96125c436a9ea11fa807916b50571697ba2997c9`, including `d1fac684`, adds source-bound release-proof checks and clear controls for both editable text fields. Twelve source checks passed. Missing receipt hashes deliberately fail eligibility.
- A verification-helper ownership defect could attach older unrelated processes to a reused parent PID. The separately maintained helper now rejects invalid identity ancestry and performs no PID-only termination. Installed bytes and offline regressions were verified. The product adapter is being updated before another real launch. This helper repair is not runtime acceptance of the product.
- Original failed run and uninstall receipts remain unchanged. A separate targeted recovery forgot only the failed run's synthetic saved credential and removed its exact verification-only startup entry after comparing its command. Other startup entries were preserved.

Next: finish the adapter repair, build the integrated source through both root entrypoints, verify real clear-control interactions and source-bound layout captures, repeat packaged and installed lifecycle checks, publish a unique corrective preview, independently download and verify its exact bytes, and refresh current public captures. Do not relabel the earlier passing local baseline as acceptance of the replacement.

## Verified work

- `24e2fd16`: isolated storage subprocess input and bounded output/error/exit cancellation. Core 31, controller eight groups and transport 42 checks passed at that repair.
- `216829e1`: restoration and concurrent-replay identity repairs. Core 34 and controller eight groups passed. Real WinFsp verification passed 39 named checks in 191.873 seconds, with source and executable/DLL hashes unchanged. This includes an actual held deleted FileStream writing without altering the restored file.
- `8105373`: source renderer lifecycle and readable selection headings. The old 48-pixel rule was deliberately red before the repair passed. The source fixture is separate from packaged runtime evidence.
- `4f0a4b48`: integrated JavaScript suite 35 passed, zero failed, one Unix-only skip; ten real private synthetic transport checks; genuine unsigned Squirrel build and complete 739-entry decompression/CRC verification.
- `1e16dea8`: final packaged GUI passed 70 recorded checks. All 73 captures were inspected with recorded timing, matching hashes and privacy review. Real create/unlock controls, picker selection, manual lowercase drive input, persisted mounted bytes, history/recycling, explicit descendants, offline pinning, startup restoration and language/theme transitions passed. Owned processes were absent and the hidden desktop closed. The same source passed 39 JavaScript checks with one Unix-only skip, 34 core checks and eight controller groups; all 739 package entries passed integrity verification.
- `d0c5e036`: a test-only managed-child replacement for the transport cancellation fixture passed 42 checks. It is integrated with identical native source; the transport suite at `1e16dea8` stopped at the fixture's missing `sleep` command and is not reported green.
- Current Squirrel setup exited zero. Installed payload comparison covered 573 manifest entries and registration checks passed. Installed runtime passed 70 checks and 72 inspected captures. Uninstall returned zero but the directory-presence check rejected updater-only residue; a separate strict residue diagnostic passed, and a complete run with the revised checker remains pending on independently downloaded bytes.
- Every authorized branch push and manual dispatch now publishes one unique normal non-draft release after successful build/package production. Optional dispatch source SHA must match the checkout; runtime verification remains explicitly pending. The automation repair is locally verified, with live publication still to be confirmed.

## Runtime evidence and next steps

The `994ff9b` packaged baseline reproduced a synchronization failure. The `24e2fd1` run completed version restoration, recycling, folder-only restore and explicit descendant selection, then stopped at an ambiguous offline-file test selector. Its owned processes and desktop were removed, and the synthetic saved credential was forgotten. Failed receipts remain failed. The corrected selector chooses Runtime.txt by its accessible name.

The completed packaged run at `1e16dea8` preserves real timestamps and hashes for all 73 inspected captures. Four original public-safe images are in the [preview gallery](README.md#verified-preview-captures); path-bearing images and full receipts remain private. The public [verification summary](docs/images/captures/preview/verification-summary.json) contains selected counts, source bindings, timestamps and hashes only. Transport-setup and copy-upgrade visual states remain unverified.

Preserve the failed uninstall receipt. The exact remaining files are `.dead`, `Update.exe` and `app-0.1.0/squirrel.exe`; both executables match the trusted updater hash. No product executable, ASAR, native helper, tools, driver or package store remains. Strict classification at `995dbcf3` passed 17 focused checks and a read-only diagnostic bound to the original failed receipt. The final checker also asserts its last process-absence readback at `75b41ef1`. Preserve the known updater residue and repeat the complete installed lifecycle on the independently downloaded release. The test-only transport fixture is integrated; its native source matches the passing revision.

After local acceptance, integrate into main and verify the remote ref. Dispatch one unique preview publication for that exact source, independently download/hash the released bytes, and repeat installed verification using the downloaded installer. Update public evidence, README, roadmap, categorized documentation and release notes only with observed results. Finish only task-owned ancestry-proven cleanup after the required verified external archive.

## Boundaries and external state

Use synthetic vaults and isolated profiles. Preserve original vaults, existing installations, protected credentials and unrelated work. No host power/login action, automatic updater, permanent history purge or broad operating-system/provider certification is in scope. The private transport fixture is retained, and its identity is kept out of public documentation.

GitHub Projects is unavailable with the current authorization. The wiki is enabled in metadata, but its Git endpoint reports `Repository not found`; no wiki publication is claimed. Categorized documentation is checked in. Packaged runtime is verified at its stated source. Installed runtime passed at the same source. Uninstall acceptance and public release completion are not claimed yet.

Task: https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/1
Progress: https://github.com/Ding-Ding-Projects/material-file-encryptor/discussions/2
Verification: [source-bound results](docs/features/release/preview-verification.md)

## Gallery pipeline candidate

The gallery pipeline now groups the unchanged 14 historical originals by workflow, projects only approved public metadata and preserves every occurrence of identical image bytes. Two exclusions remain explicit. Twenty-seven focused checks pass, including a synthetic 445-occurrence case and privacy/search rejection regressions. Independent source review is complete with no remaining findings. Rendered acceptance and main integration remain pending. No current runtime original or new publication is claimed. See [the evidence contract](docs/features/desktop/runtime-evidence.md#reviewed-gallery-publication-pipeline).

## Delivery-reference refresh

The current review uses parent baseline `785fdf2` with ready revisions `4ca05780`, `455153bd`, `86c5cec`, `6ac06935` and `5f02f6c`. `contracts/feature-delivery.json` retains 208 unverified rows; 88 rows now carry concrete source mappings for 44 requirements on each surface. All 95 distinct referenced files resolve to an available reviewed commit. Ready source is not automatically described as integrated parent behavior, and no build interaction or screenshot is inferred. See [current integration boundaries](docs/features/platform/current-integration.md) before choosing the next verification step.

## Verified main-baseline performance units

PDF map exclusion at `a0239c91d517ca06d9725f36dd76874f5ab33ece` and documentation caching at `187364a3094b1f66e5798d10991f2e3d09d40af9` reached main with exact root builds and their bounded package/component checks. Selected evidence remains published in [main performance proof](docs/evidence/main-performance-20261012.json). Package size and component timings do not certify startup, renderer or installed performance. The `411ce5d` updater source remains a historical verified baseline, not the latest main identity.

## Verified documentation source, rendering and live delivery

Exact main source `5c5c24bfdbe13ea344c0eccfec8a447f04173579` includes the full README route, three bounded source-derived SVG diagrams, the closed two-file public proof allowlist, publication trigger inputs and independently reviewed diagram sizing/text refinements. Its exact `build.bat /s` passed with exit 0. Package privacy accepted 5,717 entries with zero rejected; the archive SHA-256 is `fe3e8f82c2145b35ddfc6a8e5b98f4bd9c9965537dc48b9f10f7296cafb39ccc`. The original build records a modified generated file. Its normalized blob matches HEAD, and all six selected source hashes remained unchanged. This later documentation record does not relabel that build for a newer source.

Twelve genuine page captures were inspected at 1440 × 1000 and emulated 320 × 1000, English/light, with independent visual review. All three diagrams retained native SVG scale and 18-pixel text, computed no text/span stroke, provided named focusable scroll regions and keyboard panning where needed, and kept their final nodes horizontally visible at maximum pan. Body overflow was absent and the accessibility trees had zero unnamed visible interactive controls. The observed intervals contained zero console errors, unhandled exceptions, error-level page logs, failed requests, bad HTTP statuses or unexpected third-party requests. Both proof JSON responses matched staged bytes. These are bounded observations, not the full language/theme/scale matrix or native application acceptance; no captures have been promoted as current public images.

[Documentation deployment 38232506645](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38232506645) completed successfully for that exact source, with clean deployed provenance built at `2026-10-12T09:51:08.178Z`. All 234 live files matched the downloaded deployment archive, including 187 HTML pages, the complete README, three SVGs, both proof JSON files, fonts and required assets. There were 9,010 internal references and 3,033 anchor references with no missing routes or anchors. The [exact deployed home](https://ding-ding-projects.github.io/material-file-encryptor/) returned HTTP 200 and matched archive bytes; the repository About homepage readback matches that URL. Local and deployed rendering sources match after line-ending normalization. The README's displayed raw-source hash independently matches the exact Git object; raw HTML identity with the Windows checkout is not claimed.

Browser.close was acknowledged and the browser root exited. Remaining members were terminated through the retained task-owned job; independent checks established all nine recorded executions absent, both loopback listeners absent and the hidden desktop closed. This is not whole-tree graceful closure. Task profiles remain retained because automatic approval review rejected removal with `blocked by policy`; no alternate deletion was attempted. Both complete audit validators remain incomplete at `cleanup.completed must be true`. Historical negative admission, geometry and lifecycle receipts remain preserved.

## Normal release metadata and remaining acceptance

[Normal release v1.373.1](https://github.com/Ding-Ding-Projects/material-file-encryptor/releases/tag/v1.373.1), [run 38232506647](https://github.com/Ding-Ding-Projects/material-file-encryptor/actions/runs/38232506647), completed successfully with its tag bound to exact `5c5c24b`, draft false and prerelease false. Independently downloaded provenance is 2,160 bytes, SHA-256 `44bcbd102bec95f5d086366b1b1b11900ffb7d136bb6f5f469fe935777acebd0`; RELEASES is 91 bytes, SHA-256 `4e1e5864ada1a0a52ca7688d62ee21577612cd92ecbc3f2f620824b1a6d79f3c`. Run, source and tag bindings match. Large v1.373.1 package-byte, installer and installed-update acceptance remain unverified.

The full required-feature inventory, installed startup/automatic updating/restart, current replacement screenshots and full visual matrix remain unfinished. The one-click application-managed Ollama runtime procedure requires actual installation/runtime proof before shared instructions change; existing installations remain untouched. Other unfinished branches and their evidence remain preserved. This record changes no runtime file and launches no build or application.

## Verified preservation and scoped cleanup result, 2026-10-12

The complete 304,168,229-byte product archive passed integrity and hash readback, covering all 35 pre-cleanup worktrees and the full Git administrative directory. SHA-256: `1C4B5AE7A71827307A6650CCEE0C10F226A2C1CAA89C805CBED718D04DBB0714`. The ignored fixture announcement image has a separate owner-only, hash-verified preservation copy. Cloud upload remains unverified.

Only completed fixture branch `codex/gui-fixtures-01a131a2` at `4f351f28141312550d699af89b2c90414783daf1` and its linked worktree were removed after verified ancestry to main `c5702b2f03589af07093e6e386c56d3e4d7f3c6f`, ownership, clean status and workflow checks. Local and remote absence were read back. All unfinished and ownership-uncertain work remains retained: 34 product and 15 canonical worktrees remain. The existing capture archive is public and serves historical evidence; no new publication or current product capture acceptance is claimed. Account allowance is 3% remaining; the full goal is active and unfinished.

## Final moving-baseline preservation record, 2026-10-12

During preservation closeout, repository owner merge `a98c56b807c1cc904e1ce8aa51118a3d7be4da5e` integrated PR #11 from `codex/gui-reconcile-01a131a2`. Fresh fetch showed zero local-only commits and 221 incoming commits. The primary checkout was reconciled through `git pull --ff-only origin main`; preservation commit `6dc11bc1cd2385e3973c13f51a9288654ec9d8f6` is an ancestor. This records the incoming source, not a new runtime verdict.

Actual GUI acceptance remains 0/4,272. Source declarations are 23 available acquisition routes and 66 unavailable producers. The offline failed-preparation restoration concern is still open and requires independent refutation/repair before runtime acceptance. Frozen GUI production remains source `04bf6c25a9b713e94b1a28084e205cc59c719466`, with exact build exit 0 but full lifecycle closure and installer production unverified. Native converter admission remains unavailable at `18f98d53ca50de31180b7117661be4c55856db2e`; the diagnostic is prepared but unexecuted. Both frozen production branches were pushed and read back at their exact source hashes, without changing frozen source or outputs.

The verified pre-cleanup product archive is 304,168,229 bytes and 21,134 entries, SHA-256 `1C4B5AE7A71827307A6650CCEE0C10F226A2C1CAA89C805CBED718D04DBB0714`. It covers all 35 pre-cleanup worktrees and complete Git administration; ignored fixture image preservation was verified separately. Only the completed fixture branch/worktree was removed after ownership, current-main ancestry and workflow proof. There are 34 retained product worktrees and 15 retained canonical worktrees. Cloud upload and complete fresh canonical archive remain unverified.

Canonical main remains `b81f487c79034c396605952ee0f2014c0854eedc`; recovery `942ced3d093e82d9b5206d7233b7af5347e5efc3` retains reviewed native unit `770f2dfaea4758d4ec9225e25d8c34b45e605a14`. Its complete 91-check sweep and safe integration remain pending. Account allowance was 3% remaining at 2026-10-12T23:30:04Z. The full goal is active and unfinished. Mounted work, original data, existing installation/settings, historical evidence and uncertain ownership are preserved. Initial installation, removal and real-data migration remain deferred.

Next continuation: recheck goal/allowance and current source/ownership, review and separately authorize the exact diagnostic controller, diagnose native admission without weakening production checks, independently refute/repair offline restoration, reacquire frozen GUI lifecycle before packaging, then obtain narrow real GUI proof and complete deterministic state/design references and 4,272 tuples. Current release/download/documentation/wiki/About and installed-update proof remain source-specific and incomplete at the new main. GUI workers use explicit `gpt-6-astra`, non-GUI workers `gpt-6.1-sol`, and image/publication workers `gpt-6-luna`.

Earlier source-specific records below retain their original observations.


## Control guidance and responsive continuation, 2026-10-13

The baseline exact `build.bat /s` passed from source b4eef01c331a2abdd738e2b7f16e3b465a5138ff after refreshing the external private instruction currency lock. Package privacy inspection recorded 6,037 entries and zero rejected paths. This proves the baseline build and package inspection, not installed, GUI or live acceptance.

Reviewed guidance source through 432d0c99cc9238a8796d6e55e847a00593a00d72 and responsive source 78ffe10e2da034e3fce013f33d167f473bc3d11a are combined locally at 0184b363cdd96f5c7f3d37baaddbb8c31c2a266f on the October responsive design branch. Parent tab wiring and defensive helper isolation are now implemented with focused source checks passing. Current candidate build, rendered geometry, keyboard/touch/accessibility, production-side-effect observations and live deployment remain pending. Other playground consumer families continue in the retained independent implementation branch. No unrelated worktree or branch was removed.

## Reviewed motion utility incorporation and frozen build candidate

Exact root build8159470485af6dd1b4db90edd7e19fa5536d34b2 exited0, publication provenance sourceDirty:false, package privacy6054entries/0rejected, archive SHA256adb35d3aa4e98cd73c7d40744c2f98852a874e054e73e0d568d282d721e7c3f9. Frozen269file publication manifest SHA256a81c4ada58acf54deddbe4d6fb1220987daa36c507e0a0d0615cc2318ca8018a. New runtime comparison remains pending and may not be promoted to later source.

The independently reviewed38motion utility templates from615fbf8d3a84d55074f57068acc084306f97e33b were incorporated.35focused motion/utility/shared checks passed after incorporation. Original operation admission and awaited promises remain in place; synthetic examples have explicit native-unavailable states.91remaining control/helper templates are assigned in the existing isolated lane and remain unfinished.

The old diagnostic browser's seven recorded identities and owned Node runner are absent, and its two service ports are absent. One empty desktop is still held by the shared automation service because opening and closing used different registries. Receipts retain that teardown gap; the shared service was not terminated. Current runtime verification uses a separate isolated supported target and keeps the old evidence unchanged. No full visual matrix, installed lifecycle, release, live delivery or cleanup completion is claimed.

## Caller component variants and the latest verified root build

The exact root build at01e62c17acde5890647a8a072cbed652693a898a exited0. Publication provenance records that source with sourceDirty:false. Package privacy inspected6,056entries with0rejected; archive SHA256c73d9898d370fcbf1cadce81054c8fde16c972bd7e44014462691a970877b72b. This verdict does not cover subsequent source edits.

Two app.js callers now provide outlined/primary classes during component creation, selecting actual outlined and filled primitives before callback binding. Actual extracted-caller tests reproduced both wrong primitives before the fix, then eight caller/anatomy checks passed. IDs, dictionary entries, original callbacks, submit types and values remain intact. Independent review accepted the bounded source correction; new built/rendered evidence remains pending.

Frozen8159470485af6dd1b4db90edd7e19fa5536d34b2 passes the focused320x800CSS bilingual/light/DPR2 five-tab comparison: fifteen panel observations[36,284], width248, rail720, one open panel. Synthetic0-to4-toReset0, ArrowRight and Escape focus return passed; observed storage/history/admission counters and sample network requests stayed0. Genuine images and raw proofs remain retained. DPR2 is not browser zoom or operating-system scale acceptance, and these captures do not prove later source.

The isolated lane has represented91remaining motion templates in source, with separately reviewed playback admission and menu deferred-focus repairs. A further two-track asynchronous selection case is under refutation and is not native acceptance. Do not integrate that lane as finished until the review is dry and applicable source checks pass. The original empty desktop handle remains a truthful teardown gap; no shared service was stopped. Full visual matrix, installed lifecycle, deployment, default-branch delivery and cleanup remain unfinished.

## Complete reviewed motion source integration

The guidance branch is preserved atcbed62fb8289e42ae00ab9a3ea38115d2db40c55, containing independently dry source3ecc1f519f62afbe3a749899f14f47655d0575c5.38utility and91remaining templates are represented; all reviewed playback/menu/context findings are repaired at source. Parent integration passed85focused checks with0failures. The caller fix remains separately preserved ata8b144d. New exact root build and genuine runtime/layout verification are pending. Both continuation prompts and historical source receipts remain in commit history; the merge resolves their current prompt into one factual combined handoff.

Latest shared-instruction main readback09704a76c1285c0a612f2cb29919f8eddd7c4249 retainsb15d539f as an ancestor and preserves the exact word-only personal wording rule. Peer root3bb16e13 terminated exit1 with a validation sweep of94discovered checks:90passed,3failed,1unverified(2702.5s). Its PowerShell synchronizer and generated-cache checks passed. Missing managed block, one ordinary plural in private documentation, and C#runtime8selection failed; Linux/macOS Bash synchronization remains separately unverified. Those findings and current-source reconciliation remain open; do not call synchronization complete.


## Current integrated guidance build

Exact root build.bat /s at4840f931f67b16cb4ebde81c471d271908c4b021 finished exit0 with sourceDirty:false. Package privacy6059entries/0rejected, ASARfdc19a65d32748c10a438bf10b4c752a279e17e7fc6c3766aa558f19a5562433. Twenty-four focused files pass159/159checks. Capture of the new source is in progress; older815captures prove only815. Full rendered matrix, current evidence promotion, main integration and live delivery remain incomplete.


## Packaged guidance diagnostic entrypoint, source only

A bounded executable entrypoint now joins the existing packaged opener, native fixture owner and diagnostic-subset acquisition producer. Its strict reviewed configuration binds package source and all three package hashes, exact successful root-build receipt, full inventory, reference, verifier source and hashes, and the installed direct-CLI/Python/native-v1 route. The package remains bound to embedded source4840f931 and its retained archive hash; this verifier revision is separate.

The initial tuple is p-language/1180x850/en/light/1. Extra production-control plans cover five information entries, isolated tab samples and reset, numeric validation/recovery/reset, close/focus, original guided navigation and restoration with independent preference observations. Eleven focused admission/lifecycle and installed-driver source checks passed. No packaged launch, actual interaction, capture, build or native acceptance was performed for this entrypoint. The report remains diagnostic-subset with accepted:false. Source review and explicit package/lifecycle ownership assignment precede execution; the existing capture profile remains untouched. Detailed configuration and unrun menu/motion/native-DPI boundaries are in scripts/gui-acceptance.md.

Follow-up review repaired three adapter seams: actual nested poll results, receipt-admitted capture paths with original-byte hash verification, and full canonical acquisition inventory validation before fixture preparation. Three targeted mutations each failed, and restored source passed all eleven focused checks with zero skipped. Runtime execution remains unperformed.

Initial acquisition also writes its actual tuple directories and original PNGs under the opened receipt output directory, in a guidance-acquisition child. The reviewed configuration output directory retains the top-level binding and summary; the summary records acquisition.outputRoot and the original per-attempt receipt paths. A focused test runs the actual acquireMatrix path construction through the installed driver output check, without taking a capture. Reintroducing the old summary-root destination makes that test fail; restored source passes all eleven checks.


## Slotted clear-control touch ownership, source repair

The isolated renderer run reported a 40x40 slotted clear-action host with a 48x48 internal touch layer. At the scroll boundary, three of the nine minimum-area hit points reached the header. The affected action is the registered trailing-icon child of an outlined text field, not the separate native-input .field-clear wrapper.

The scoped modern.css rule reserves 48x48 host dimensions for direct trailing-icon button children. It changes no callbacks, admission, z-index, vendor touch layer or state-layer tokens. Native-input wrappers retain their existing 40px placement. The existing nine-point runtime assertion is unchanged. The added source assertion failed before the rule and passed afterward; all eight clear-field source checks pass. This is source verification only. The coordinating owner must independently review the revision and run the original isolated renderer case for actual hit ownership.


## History selection column, source repair

Removed only the obsolete rule hiding the first history header and data cells. The actual history-selection controller binds its radio into that first cell, so the hiding rule removed the only row-selection route. Recycle last-column hiding and shared nonwrapping selection headings remain unchanged. Production controllers and restore admission/callbacks were not modified.

Six focused history-selection checks pass. The new source regression failed with the old hiding rule and passed after its removal. The existing renderer test now checks actual radio visibility, keyboard focus and Enter selection, selected metadata, no restore from selection or cancelled confirmation, and exactly one invocation from each independent row/selected restore route. Its prior multilingual narrow/normal heading checks are unchanged. Renderer execution remains assigned to the coordinating owner and has not run for this revision.


## Exact localized renderer navigation fixture

Updated only the Settings and How it works menu-name matchers in test/ui-renderer.test.js. Each now matches exactly its English, Cantonese or middle-dot bilingual name. The real rail activation, menuitem role lookup, visible-view wait and all existing language/width loops remain unchanged. A source-only fixture calls that actual navigation helper for all six names, checks the complete action sequence, and rejects unrelated prefixes, suffixes and cross-language combinations. It failed against the old prefix matcher and passes after repair. No browser, native process, build or capture was launched; full renderer execution remains with the coordinating owner.


## October 13 combined guidance verification checkpoint

Source83e14d8627b9782d5acc12221c22ed4f0b8b2d4c passed exact build.bat /s, clean at start/end, with separately retained executable/archive/native-host hashes. Two packaged diagnostic attempts failed before control observations: enumeration timeout, then unstable native ancestry. Both existing sessions were recovered through supported proofs and graceful closure; each saved six-process record is absent, its desktop closed and its synthetic credential retired. Original receipts and profiles remain retained. Neither attempt proves packaged control acceptance.

Two genuine bilingual/light static-documentation captures from source83 are inspected, byte-exact staged and independently promotion-validated. Normal1280x900DPR1 and narrow320x800DPR2 retain actual capture intervals and complete269-file-manifest binding in docs/evidence/control-guidance-83-inventory.json. Measured controls meet48x48CSS minimum in those two tuples. Browser identity and product package hashes stay separate. README embeds these bounded captures; historical records remain unchanged. Full matrix, native product and installed lifecycle remain incomplete.

Reviewed fixture108b4c25cc3f6b6accef921493c63691160902b2 is integrated on this recovery branch. Its actual unchanged renderer run returned exit1:3cases,2passed,1cancelled at the120000ms main timeout. Scoped-clear passed with two genuine captures. Both owned trees/desktops closed and profiles retained. The source fixture lacks featureRequest and emitted bridge-unavailable messages; the exact timed-out action was not journaled, so timeout causality remains unproved. No timeout or ownership assertion was weakened.

Instruction source68a3cda5915e781f3007970b5bdcd75fe67fd7bc is preserved on its owning branch and its new exact root build is running. Earlier d8source reported95discovered/94passed/0failed/1unverified; Bash has an explicit platform limitation. Current installed instruction targets were read back current at primary3535be06; combined-source installation remains pending while product helper bytes are held fixed. Main integration, complete acceptance, current live deployment and safe task-owned cleanup remain incomplete. Historical8b69a795public source contained one private term, corrected in editable current source83; no history rewrite was authorized or performed.



## Source renderer feature fixture and stall ledger

The prior 108b4c25 isolated run exited 1: three cases, two passed, one cancelled at the unchanged 120000ms deadline, zero skipped. Repeated missing-feature-bridge messages came from app.js:522 because the fixture lacked featureRequest; the exact timeout action was not recorded. Both owned process trees/desktops were subsequently proved absent, with profiles retained. This repair does not relabel that run as passing.

The fixture now supplies featureRequest and onFeatureEvent through test/helpers/renderer-feature-fixture.js. Its finite mount/read inventory is:

| Consumer family | Explicit actions | Synthetic response boundary |
| --- | --- | --- |
| Access bridge and access workspace | displayNameRead, dataFolder, credentialList, credentialGet, historyLock | Null protected display name, labelled synthetic folder, empty lock inventory, absent authored credential keys, lock acknowledgement |
| Personalization mount and accessibility | accessibilityState, sharedRead, listFonts | Unknown accessibility, absent shared override, empty font inventory |
| Update panel | status | Explicit unavailable snapshot, installation disabled |
| Converter mount and polling | catalog, list | Empty catalog and first job page |
| Document/publication workflow mount | documents, templates, editors, accountState, downloads, browserProposals | Separate empty typed collections, no account or transfer operation |
| Local model mount | models, catalog, profiles, cart, sessions, status, runtimeInstallStatus | Empty inventory/catalog, stale catalogue, unavailable runtime, all runtime actions disabled |
| Documentation mounts | catalog, changelog | Object containing an empty documents array, separate empty changelog array |
| Server preparation mount | snapshot | Empty catalogue/operations, four unavailable targets, no startup/license capability |
| Status mount | status | Explicit unavailable state |

Unknown pairs and malformed request payloads reject. No native mutation, network, file picker or publication success is simulated. Responses are cloned per call. Subscriptions use the production feature/callback signature with an idempotent disposer; the only fixture-owned event helper emits the authored accessibility snapshot. No event timer exists.

A bounded progress snapshot records separate last-started/last-completed phase and request identities plus the latest 128 rows. It excludes request payloads, control values and response data. Actual awaited test operations retain their original calls and arguments. Serialized writes replace progress.json atomically beneath a fresh temporary evidence directory printed by the test. The page-error assertion, all navigation/geometry/language/width loops and 120000ms timeout remain unchanged.

Seven source contract checks pass, plus the existing finite navigation fixture. Removing required-method validation or response-shape validation independently makes its causal check fail; restored source passes. No browser/native launch occurred for this repair. Independent review precedes any runtime rerun. Other native and package acceptance remains separate.


## Pre-launch validation ordering repair

Both main and scoped-clear renderer cases now validate the feature fixture as their first step, before evidence directories, servers or browser opening. An inert source test invokes both actual test callbacks with an invalid bridge and proves zero evidence/server/opener calls. Removing the early validation separately from either callback makes that ordering check fail; restored source passes all eight fixture-contract checks. All original operations, assertions and deadlines remain unchanged. No browser or native launch ran for this repair; independent review precedes execution.


## Shared non-dialog error ownership

The 8650ad5 runtime ledger ended with retention validation completed, then dismissal pending. The shared error was inside the hidden Drive view while History remained active. The repair moves the existing main-error alert directly under the persistent main workspace and stops bootstrap from reparenting it into Drive. IDs, alert role, localized message, dismissal listener and dialog-local errors remain unchanged. No view navigation is added.

The existing History runtime case now requires alert and dismiss visibility through every ancestor, keyboard focus/Enter dismissal, History remaining active, and no preference mutation from invalid retention. The Drive error case also checks shared alert visibility and keyboard dismissal. Original assertions and 120000/90000ms deadlines remain. Seven focused history source checks pass; old markup ownership and a separate bootstrap-reparent mutation each turned the ownership check red. No runtime launch occurred for this repair. Independent review and a separately assigned runtime run after the shared build hold remain required.


## Exact imported-file radio fixture

The 5308d0f run progressed through the extended History alert assertions, then timed out with page.check pending after the file-list row appeared. The fixture requested a checkbox, while the production row creates a named file-selection radio. Replace only that obsolete selection action with the exact file-1 row radio. The helper checks the real control through the existing adapter, verifies checked state, selected-file name, selected row and notes.txt label, focuses it, presses Enter and observes exactly the file-1 open request. It does not assign checked state, call production selection directly or accept alternate primitives.

The causal source test executes the actual action helper and control adapter against an inert radio-only page: the old checkbox selector fails and the exact radio passes. Nine fixture-contract checks pass. All later offline/release/resplit/lock/mount assertions, language/width loops and original deadlines remain unchanged. No production control changed and no browser/native rerun occurred. Independent review precedes the next assigned runtime run; retained 5308 journals and profiles keep their original identity.


## Renderer elapsed-time and keyboard diagnostics

The source-renderer run at 776d354 completed with 3 cases: 2 passed and 1 cancelled at the unchanged 120000 ms main deadline. Exact imported-file radio selection and open-request assertions completed, followed by offline selection and the release-dialog cancel focus evaluation at sequence 1022. The previous ledger does not establish whether the following Escape operation stalled or the total budget expired. Both owned process trees and desktops have closure proof, including a later saved-tree confirmation for the main case. Original profiles and receipts remain retained.

The ledger now records monotonic elapsed milliseconds from each actual case start, including launch time. An explicit keyboard adapter records bounded key identities, pending operations and successful completion while forwarding the original arguments, receiver, promise result and rejection. It records no typed values. Ten focused fixture checks pass. Removing keyboard instrumentation makes the causal check fail; restoring it passes. Deadlines, operations, assertions, process ownership and production controls remain unchanged. This diagnostic source has not been launched; independent review and a separately assigned source-bound run remain required.

## October 14 smoke recovery and reviewed browser workflows

The baseline root `build.bat /s` at `b43d0223cdaf4e7b81de396427719f9e6856067b` exited 0. Package privacy inspected 6,111 entries with zero rejected; archive SHA-256 is `270645927e6331917b5a65a5bc18f9881995dfd82e01b9241bf3b810b8e4f655`. The regenerated Material bundle has the same normalized Git blob as HEAD. This build does not prove later browser changes.

Reviewed browser source through `284b8509cd2c312196ab9092f0f7f50f66d54172` adds full safe note reading and native-confirmed external-editor selection with validated language and focus transitions. Browser requests cannot supply paths or arbitrary native actions. Real installed-extension, editor save/return and visual acceptance remain unverified.

Renderer recovery through `0c413e26cecb35df369c0d901a227ac4f4101d33` aligns the read-only probe with the production GUI role. Production evidence-path checks are unchanged. A physically addressed isolated interpreter passed real console and GUI identity probes; 18 focused Python checks passed independently.

Installed Chrome smoke returned 1 passed, 1 failed and 1 cancelled. Exact Playwright headless-shell smoke returned 1 passed and 2 failed. All three admitted browser launches subsequently have independent saved-process absence and desktop closure proof. The fourth case stopped before launch. Original negative receipts remain retained. Two compiled-native tests cancelled at their original 20-second limits. A separate diagnostic measured actual ready latency of 11.9 seconds and working framed communication; longer observation is not acceptance. Host memory pressure was measured. Production deadlines remain unchanged.

Baseline browser checks passed 123 with two native checks initially skipped; surface/translation checks passed 15. Integrated note/editor/surface checks passed apart from one translated command mismatch, then all four translation checks passed after correction. All eight existing extension panels, the note reader and editor trigger are now independently enumerated, without accepted runtime evidence.

The older protected-reset contribution remains separate after review reproduced revoked authorization during final journal completion. Converter candidates `2c563a6` and `91a9042` remain outside this integration pending control-admission, bounded listing, prepared-grant disposal and shared-busy-state repairs. Full required-feature delivery, remaining workflows, installed/update acceptance, visual matrix, release/live documentation and cleanup remain unfinished.

Further integration checks corrected the independent target list, per-path source bindings and options-shell discovery expectation. The focused documentation-platform/options run then passed 46/46, including actual Git blob-reference verification. Translation validation passed 4/4 after aligning the note test command. These are source checks, not installed or visual acceptance.

Incoming main commit `8031746` added a browser-to-desktop design proposal while the baseline build ran. It is preserved unchanged and registered for complete publication and independent document surfaces. The proposal remains proposed; integration does not approve additional capabilities or relabel its historical baseline. The scoped editor implementation follows the separately approved continuation plan. The initial main push was rejected, followed by fetch and a non-destructive merge.

Documentation deployment run `38589298451` failed because the incoming design article was outside the publication validator namespace. The repair admits bounded `docs/design/` Markdown paths, verifies complete feature/design inventory, and preserves traversal and wiki checks. Three focused publication checks passed, including full current catalogue generation and a causal omitted-design case; independent source review accepted the repair. Live deployment remains pending its new run.

Local assistant-state directories were found outside existing package exclusions before another local package was built. The source now excludes and independently rejects both namespaces at exact directory boundaries, preserving unrelated local state. The new regression failed before repair; all nine package-privacy checks passed afterward, and independent source review accepted the change. No publication of that state was observed. Both original compiled-native tests now pass sequentially after the baseline build settled, with their original five-second startup and twenty-second test limits. Live documentation at source93faa72 passed 221 source-hash comparisons,246 route/asset readbacks (one503 succeeded on bounded retry),14 exact image hashes and homepage readback.

## Reviewed browser conversion integration

Candidate `54656363047e108d54f16c3eab31dbb4b04997e6` implements four fixed-option adapters through native file/output choices and confirmation. It contains bounded owner-scoped physical cursors, publication-time admission, accepted-job durability, shared editor/converter request ownership, exact prepared-grant disposal, pending-disposal closure proof and explicit retry of unfinished disposal. The owner passed 58 initial repair checks, nine closure checks and sixteen final recovery checks; independent final closure/review execution passed 9/9. Actual installed conversion, native isolation, full format options, batch and output-open controls remain incomplete. The merge resolves only the options-shell fixture, retaining both the parent discovery assertion and the converter adapter stub.

The converter root and four addressable stages are now independent inventory targets. The family ledger is 260 unverified,28 missing,27 not applicable. All newly enumerated concrete surfaces remain unverified. Source registration and translated article hashes do not imply real interaction.

A controlled source-renderer main-only retry at `0c413e26` produced no ledger rename error but cancelled at its original120000ms deadline and settled at243729ms; actions continued beyond cancellation. Owned closure passed. A separate cancellation-handling repair is assigned; its new evidence must remain source-specific. Earlier scoped clear controls passed with two genuine private diagnostic captures, retained under local `out/evidence/renderer-0c413e26-20261014`. They are not current packaged-product presentation images.

Combined converter integration validation ran 81 checks:80 passed and one exposed the missing handwritten translation-list entry. After registering that entry, all four translation checks passed. All implementation, authority, recovery, surface and source-reference checks were green; actual installed/runtime evidence remains separate.

## Combined converter and local-model integration

Local converter integration a07abb7 encountered incoming main dd833d4. The merge preserves the converter native grant/queue lifecycle and incoming Models tab, loopback controls, rich text, documentation and original captures. Five shared files were reconciled with73/73 focused checks passing. Required declarations now enumerate1038 concrete surfaces and108990 independent assessments, including23 extension targets;262 family rows remain unverified,26 missing and27 not applicable. No new visual or installed-product verdict is inferred. Cancellation repair94bbe888 is preserved on its remote task branch and receives a separate original-deadline smoke.

### Cancellation smoke94bbe888

One main-only case cancelled at120175.55ms before page interaction (total146814.79ms, exit1). Immutable version3 snapshot retained elapsed120140.4585 and null phase/request fields. Normal close acknowledged; saved processes absent. Two20s exact-desktop enumeration checks timed out. Desktop closure remains unverified and original negative receipts are retained; no third unchanged retry or PID-only termination. This is not current-main or installed acceptance.

Focused merge verification: shared-shell73/73; inventory/publication suite61 passed with one npm-path staging failure; after selecting the existing pinned Node distribution, the single affected staging check passed1/1. Independent merge review resolved the four stale model-route paragraphs.

## Cancellation integration and closure recovery

Combined converter/model main3a7307ee739da1ea141316d37c4347e9173ad608 was pushed and read back exactly. Reviewed cancellation repair94bbe88866c3bae15ea478ec837b06cb23f2bb64 is integrated here; actual adapter cancellation and translation checks17/17 passed with original deadlines unchanged. The runtime case still cancelled before interaction, so GUI acceptance remains incomplete. A separately reviewed persistent registered Lowlevel binding verified the retained desktop absent and all five saved identities absent before/after; readiness25367.7355ms, actual query58.4655ms under the unchanged20000ms bound. Final receipt SHA25640eb4d5fdad66590905b0fc6a52b96b662c80f9205a3ca84dd9022c094a397b7. Original negative lifecycle receipts remain unchanged. No browser was launched by recovery.

Next bounded implementation is fresh native authorization for the existing read-profile-summary browser scope, in the existing isolated extension workflow branch. Broader credentials, mutation and installed acceptance are not implied.

## Account-boundary preservation and complete screenshot replacement scope



Continue the approved smoke-testing and required-feature implementation plan. Latest user direction: replace every currently displayed screenshot across the application, README, documentation, wiki, gallery and website. The account preservation boundary was reached at a verified10% remaining. The goal remains unfinished. No new implementation should be inferred from this handoff.

## Main and built evidence

Completed converter/model reconciliation and cancellation verification reached main96ea35efb396b7fa91d4f219983b984d04e702a4, with exact remote proof. The root build.bat /s completed exit0 with clean source bookends. Package privacy:6119entries,0rejected. Executable SHA256982fe6593adfbe62a1f3a11dbd0eca94af9105f10c5626531a0e57af038ebc80; ASAR de80172575122dfe9e1a4e738701dc7ae03e90ee3aa74a09f45e0041574e8bee; native host a2aa4d269b52632a4c467a089651b14bf405b4298e8539b5bff950bf5aae8dd6. The ignored receipt is out/evidence/root-build-96ea35e.json.

Documentation workflow38602119820 and release workflow38602119906 succeeded at96ea35e. Normal releasev1.572.1 is not draft/prerelease, its tag and target resolve to96ea35e, and metadata lists provenance, full package, Setup and RELEASES. Downloaded-byte/installed/update acceptance is not claimed.

After all producers stopped, main fast-forwarded to incoming c374e2d0392056e8edb2b1740ef1be61831abab9. This preserves another contribution adding Status-tab release/coverage controls and two images. Build96 evidence does not validate that newer source. This handoff precedes its own documentation-only commit.

## Preserved isolated work

- feat/extension-workflows-20261014:88fe663bfbce8b01d897f48933ea101ea80509c1, exact remote readback. Native read-profile-summary authorization source8715ac6, documentation9c7806d, registration88fe663. Independent security/lifecycle reviews found no confirmed defect; authorization checks34/34 and documentation22/22 passed.225articles,111pairs,1046surfaces,248routes at that candidate. Full waiting-ladder interface, installed native/browser round trip, accessibility/layout and capture remain incomplete. Not merged into newer main.
- fix/renderer-runtime-identity-20261014:cc874090956d4ffc16f81389bc07511bf136be61, exact remote readback.24-row screenshot replacement map and fail-closed validator,19/19 regressions passed. Actual delivery remains red:24pending,24old admissions,24stale rendered references,3missing output roots. Two new incoming images are not yet in that96-based map. Documentation catalogue integration and current-baseline reconciliation remain pending.
- Both task-owned working trees are clean and retained. Other branches/worktrees are unrelated or ownership-uncertain and retained. No stash or cleanup deletion was performed.

## Screenshot replacement status

No screenshot replacement was completed. Frozen96 inventory identified24 displayed originals:10 README/public-image entries plus14 current home/gallery originals. Incoming c374e2d adds2 Status images, so26 displayed originals now require complete inventory and review. The number445 in existing tests is synthetic data, not a real screenshot inventory. Preserve historical pixels/provenance separately; do not relabel them as current.

A reviewed real packaged seven-tuple attempt could cover11 old references. Admission passed, but native fixture status returned driver.available:false before vault creation, mount, browser or capture. Zero image files were produced. The native client disposed; no owned browser or desktop was created.

Read-only diagnosis: WinFsp is not installed on this physical host. Installation keys, driver services and native DLL locations are absent. The package includes the managed WinFsp.Binding.dll and verified signed winfsp-2.1.25156.msi(2191360bytes). Bootstrap verifies the MSI/signature and prints a version but installs only with -InstallDriver. Supported next step is that verified installer through the user-owned native UAC consent, without automatic restart, then independent registration/DLL/service readback and a fresh helper because driver availability is cached. No installation or service change was started.

The existing public homepage and its16 observed image URLs returned200 during the final evidence check; those were14 older gallery images and2 diagrams. This does not prove all26 current source images or any replacement. No empty gallery, duplicate repository or relabelled publication was created.

## Smoke evidence and limitations

Combined shell checks73/73; focused inventory/publication61passed plus one npm-path staging failure, resolved using existing pinned Node distribution with single retry1/1. Cancellation adapter/translation17/17. Main source94 renderer smoke cancelled at120175.55ms before page interaction, total146814.79ms. Immutable snapshot retained null phase/request fields. Subsequent independently reviewed persistent Lowlevel closure proved exact desktop absent and all5saved process identities absent before/after; readiness25367.7355ms, query58.4655ms under unchanged20000ms bound. Original negative receipts retained. Final closure receipt SHA25640eb4d5fdad66590905b0fc6a52b96b662c80f9205a3ca84dd9022c094a397b7. No timeout was relaxed.

## Remaining work and constraints

Recover actual WinFsp readiness; resume genuine captures of every current display state; inspect pixels and privacy; promote raw bytes with source/build/time/geometry/interaction/closure receipts; update every current reference and actual deployed output. Refresh the replacement map for the2incoming Status images. Finish and reconcile the preserved native-authority slice and its waiting interface. Continue remaining required features, installed/update acceptance and complete runtime matrix. Do not upgrade source checks or historical imagery into runtime proof.

Shared instruction synchronization remains blocked by6unrelated dirty files and0ahead/2behind state; no shared-instruction source was changed or pushed. Status Hub ingest credential is absent. Project discovery lacks read:project. Preserve unrelated installations, settings, worktrees and all negative evidence. No archive/deletion pass is ready because task work and image replacement remain incomplete.

Public milestone: https://github.com/Ding-Ding-Projects/material-file-encryptor/issues/1#issuecomment-6173671909

## Installed icon repair, 2026-10-16

Source through 8846e1942143e160040cf17cb06b710bf88fe3ae replaces the framework default installed branding with the existing folder-and-lock mark. Nine ICO sizes and the PNG are reproducible; executable, shared desktop windows, tray, Setup and updater paths use the product assets. Squirrel reassembly verifies the branded updater against the exact package entry, stages it independently and retains all existing embedded-payload hash checks.

Implementation checks passed 23 focused tests, with six further reassembly checks. Independent runtime review passed 12 focused tests and found no actionable regression. Packaging review caught and verified the source repair for the final Setup/updater reassembly path. Full build, downloaded package, installed update and rendered evidence remain pending. The installed baseline changed independently from 1.607.1 to 1.810.1 during preparation; both observed versions used generic icons.

Tracking: issue #14 and Discussion #15. Existing broader acceptance work is not certified by this icon repair. Retain unmerged fix/renderer-runtime-identity-20261014 at cc874090956d4ffc16f81389bc07511bf136be61. Repository-wide cleanup requires a verified archive and fresh ancestry/inactivity checks.

Closeout limitation: automatic approval rejected the attempted wiki update with the generic reason "blocked by policy"; that write was not retried. The existing wiki snapshot remains historical. The final source documentation records the verified installation independently.

Retain the three evidence-bearing foundation, inventory and mediation checkouts, divergent fix/renderer-runtime-identity-20261014, and the previously rejected residual runtime junction. No stashes exist. The active icon task branch remains retained until all completed text is pushed and a fresh archive plus ancestry proof permits retirement.

## Encrypted registry synchronization implementation, 2026-10-21

The active delivery branch contains immutable OCI registry transport, ciphertext inventory verification, append-only reconciliation through the existing native conflict model, consistent open-session encrypted snapshots and cancellation-safe native leases. A new storage panel provides destination configuration, interval/calendar schedules, cancellation, digest selection and fresh-folder restoration, including before the first local vault exists. Background execution uses an opt-in signed-in Windows task; normal background startup does not unlock or mount the vault.

Focused source/component tests and real local WSL registry round trips have passed at their recorded sources. A root build at 02a19eedbbc1548d87b8996d31bf27de77b75ac4 exited zero with package privacy 6265 entries, zero rejected. Later verification-capability and documentation changes require a new candidate build. These results do not prove actual installed scheduling, production registry access, mounted GUI workflows or the final packaged candidate.

Publication review found inherited catalogue identity and binary-recognition blockers. Current authored identities have a bounded neutral migration, preserved historical/technical literals have individually reviewed external exceptions, and no task source was transmitted publicly while that check remained incomplete. Original recovery refs are retained in a separate private operational repository with Actions disabled. No history was rewritten and no cleanup deletion occurred.

Continue with the integrated candidate, genuine runtime evidence, independent concurrency checks and the complete outgoing publication scan. Production destination selection, downloaded release bytes and matching installed update remain separate acceptance items. See docs/features/storage/registry-sync.md and its Cantonese twin.

## Registry conflict bridge integration, 2026-10-21

Publication repair is on remote main at 06345cbe29f3df8a2740670dbf00023d54ec4cd5. Its publication-language check passed; required main protection is strict and administrator-enforced with the verified Actions check identity. Documentation deployment succeeded and the public homepage returned HTTP 200. The release build remains independently pending.

The local storage candidate integrates that repair at a60a3c40. Selected-session conflict forwarding adds strict version/tombstone validation, main-owned localized confirmation, cancellation without mutation and post-confirmation admission checks. Focused conflict, existing desktop-security and vault-session checks passed 25/25. Native conflict and interface contributions still require reviewed clean-history integration, the exact root build and real mounted/packaged verification. The private runner request is canceled. Production registry acceptance remains pending a user-selected private destination; do not infer it from loopback tests.

## Combined conflict candidate, 2026-10-21

The owned local candidate now includes actual encrypted file-edit, rename, delete/edit and divergent-resolution recovery, its production conflict interface, bounded real encrypted fixture preparation and exact-session main forwarding. Divergence materializes two unique vault-root files without recreating old parents. The bridge accepts the native ordinary null recovery-path field; its new regression was observed failing before correction and passing afterward. Combined JavaScript checks passed 74/74; subsequent inventory/adapter/conflict checks passed 38/38 and trusted bare-object publication checks passed 4/4. These groups overlap and must not be summed into a unique total. The native lane reported eleven focused core cases and controller coverage, independently reviewed at its final source. The exact combined root build remains pending.

The explicit new GUI declaration is frozen at 33 states and 48 tuples each, or 1,584 unverified matrix rows. Declaration and source tests are not runtime evidence. Genuine production fixtures support file edit, rename, deletion and opposite offline decisions; missing actual picker/confirmation/provider capabilities fail explicitly. No renderer service or status injection is permitted.

Complete registry articles are now admitted to the documentation catalogue with exact language receipts. Route declarations were regenerated without granting runtime proof. The existing wiki-continuation publication test has a baseline stale-title expectation; its source and wiki snapshot were unchanged by this work and it remains unresolved pending the required current wiki update.

Publication exception transport now supports a reviewed bounded external gzip/base64 envelope while retaining complete exact per-revision exceptions. The trusted scanner module copy was byte-verified and its actual bare-repository consumer passed compressed positive/negative checks. Protected input and trusted pin rollout still require the new candidate before its public transmission.

Privacy-only release v1.840.1 is normal and bound to main06345cbe. Downloaded Setup, full package and RELEASES bytes/hash match provenance. The existing installation is running1.823.1; no update was applied or forced. Product runtime acceptance remains separate.

User-requested preservation closeout began at a verified18% account allowance. Combined source2bda0c58 is not built or accepted. Existing historical gallery delivery verified76/76 exact image hashes; current storage/conflict captures remain absent. Source gallery backlink is added, public readback pending. Retain unfinished source and the WSL fixture.

## Storage implementation completion, 2026-10-21 UTC

The implementation-first pass resumes from candidate `3faa457f5c5ba6fcafaab3392c31ec863f4d385b`. That earlier candidate passed 57 focused JavaScript cases and two real encrypted-core/WSL convergence cases; the exact root build exited zero. Those results do not verify the new changes.

Current source adds serialized registry state/configuration, startup background registration reconciliation, original calendar occurrence retention during retries, exact operation ownership, durable partial-restore locations and explicit deferred replay for locked synchronization. The renderer/provider lane completes visible progress and real native fixture composition. Two independent source-review findings were repaired before testing: selection of an active secondary vault for cancellation, and validation of an existing task's enabled five-minute trigger.

New fixture machinery creates empty and unsupported directory-conflict vaults, performs independent native readback and a competing post-review edit, and controls bounded real loopback traffic. It neither substitutes renderer services nor injects operation outcomes. Packaged launch explicitly binds the isolated loopback endpoint.

No tests or builds have run on this new implementation pass yet. Native dialog driving, complete packaged/mounted acceptance, installed scheduling, exact private production destination, release delivery and installed update remain separate pending requirements. Preserve all existing task branches and evidence. The earlier automatic approval rejection affecting public delivery remains recorded; do not evade it through a different route.


### Combined interface checkpoint

The interface and real provider/dialog source are incorporated, preserving earlier first-vault restore admission. Forty focused cases passed across two runs; one live-registry case was skipped because that invocation did not enable its endpoint. Python dialog source parsed. The current native build and actual packaged/modal/mounted workflows are still pending. Four provider states explicitly stop as unavailable for the present reproducible route: registry-unavailable, registry-cancelling, conflicts-loading and conflicts-error. No absent row is accepted as runtime evidence.


### Live registry correction

The live WSL composition exposed a progress counter that read a full file array from catalogue summaries. It now uses the declared fileCount. The initial run had three incomplete synchronization cases; after repair all 22 cases passed with zero skips, including two real encrypted-core convergence cases and fresh-folder restore. Eleven native conflict cases and six native fixture preparation/readback scenarios passed separately. The 9895c0b5 root build exited zero with unchanged clean source; the JavaScript correction requires a new source-bound package before GUI acceptance.


### Packaged acquisition navigation repair

The corrected ea52b0ef package built successfully with clean source and retained hashes. Three bounded startup attempts were retained: the first two stopped at process-identity proofs and were recovered with exact process absence and credential retirement; the third launched and closed normally after a recorded 20-second startup settle. It stopped before storage actions because registry state routes were not composed into the acquisition map. The missing verifier route composition is now repaired, and its hand-written inventory regression failed before repair then passed. Nine focused acquisition checks passed. Reuse of the unchanged ea52b0ef package must retain its target source separately from the new verifier source and hashes; no workflow or screenshot success is claimed yet.


### Actual registry preparation and poll-envelope repair

With startup settling and canonical native tool paths, the packaged runtime created/unlocked an owned synthetic vault and saved its destination. Its state predicate matched, but the verifier incorrectly compared the poll envelope to a bare boolean. The verifier now requires matched:true and value:true from the actual envelope. Fixture restoration retries only the exact temporary session-busy response after real idle observation, and cannot remove the original session. Ten focused verifier checks passed. The prior run closed with verified resource absence; no sync or screenshot acceptance was claimed. Product target remains ea52b0ef with a separately versioned verifier.


### Structured acquisition diagnostics

The next package run again completed real fixture preparation/configuration and successful fixture restoration, but acquisition setup returned a nonzero helper result. The wrapper discarded its structured cause before recording it. The verifier now retains the bounded helper payload, exact matched step and process exit code in the private run receipt. Seven producer checks pass, including a real failing-child-process regression. Current declaration counts are 122 states and 99 default unavailable providers; historical counts remain separately labelled. Product package ea52b0ef is unchanged and all prior GUI processes are absent.

## Native verifier and mounted registry continuation, 2026-10-21

The native connected-CDP executor preserves exact process/client proof and bounded deadlines. Observer and dialog helpers read the actual native-v1 endpoint-shaped receipt without conversion, require unchanged native sidecar provenance, and verify current CLI provenance separately. Independent source review approved the implementation hashes. Eleven observer, four actual installed-reader and 37 focused Node checks pass. The latter initially caught three stale inventory expectations; independent explicit lists now preserve 74 original, 15 prior and 33 registry/conflict states, totaling 122 states and 5,856 rows. This is source verification, not complete GUI acceptance.

A separate actual mounted run against packaged ea52b0ef produced one verified registry publication while an ordinary external filesystem process made 287 writes, with no write errors. Its second sync rejected differing existing activity ciphertext. All 49 differing objects were activity records; parts, transactions and header matched. SynchronizeActivity currently re-encrypts absent copies, and snapshot staging prefers cached activity bytes. Preserve the original evidence and repair immutable activity copying before the next candidate build. The test writer and native host exited and the owned drive detached. Restore/reopen byte verification remains incomplete. Read-only installed task discovery found no matching registry task.

Two older native snapshot compatibility cases remain unverified: a root-only listener assumption does not match the supported verified-descendant listener route, and a child startup probe lacks a readiness handshake. No ancestry checks were weakened. GUI acceptance remains pending; the existing package source stays ea52b0ef regardless of later verifier commits. Production destination and the earlier automatic public-delivery approval rejection remain unresolved.

## Activity ciphertext repair source

The independently reviewed four-file repair preserves each authenticated ciphertext buffer when copying an absent activity object. Atomic no-replace publication retains existing equal-content representations and rejects logical conflicts. Snapshot staging validates a frozen activity inventory, then authenticates selected source-first bytes against that inventory before publication. Five new scenarios cover byte identity in both directions, historical representations, tampering/conflicts, replacement after selection and no-overwrite behavior. The original failure is reproduced; compilation, explicit old-core negative and new-core positive tests, and the repaired mounted round trip remain pending. The previous incompatible synthetic registry data stays retained and will not be overwritten.

## Repaired native runtime verified at 0bd72643

The exact root build completed successfully with unchanged clean source. The same new test assembly failed the original Core at the exact-ciphertext assertion and passed the repaired Core's activity group, including all five added scenarios. A fresh real mounted registry run completed two verified publications while an external process made 59 writes with zero errors, restored without an existing local vault, unlocked/remounted, and compared 274,432 bytes exactly. Both mounts and test processes closed with independent absence readback. Two live independent-device cases and one native encrypted-snapshot group also passed. Sanitized source/hash-bound evidence is in docs/evidence/registry-native-0bd72643.json. Original raw evidence and the incompatible earlier namespace remain retained.

GUI acceptance remains incomplete. Two attempts at the repaired package reached real fixture/configuration work; the second also passed acquisition setup and ready-state assertion. Both stopped before sync activation because a native process executable-identity query failed during ownership re-observation. No partial identity proof was accepted. Restoration and teardown succeeded. Narrow held-handle/Win32 diagnostic instrumentation is the next step before the remaining bounded attempt.

The next verifier adds failure-only diagnostics to the observed prove-cdp path: immediate Win32 query result, selected/held PID, independent held-handle state and creation reread, with unknown values explicit. Two focused native diagnostic checks pass, and independent review found no acceptance weakening. The private traceback remains retained. Existing checked lifecycle wrappers keep their generic failure behavior; this is not a claim of diagnostic coverage for every lifecycle operation. Retry classification, ancestry admission and teardown semantics are unchanged.

## GUI diagnostic and semantic startup readiness

The third bounded attempt used package 0bd72643 and verifier 9e0f0ab4. Setup and the ready-state assertion succeeded, but sync activation remained blocked by a native image-identity query failure. Structured evidence retained Win32 code 5, stable creation identity and sequential liveness observations. The records do not identify the failed executable or prove the query's cause. All owned resources were restored and closed; no fourth unchanged launch is permitted.

Read-only source tracing found that the automatic model runtime inspection can start PowerShell after initial renderer work. Its actual pending requests are already tracked internally, but the renderer status does not expose them; storage idle is therefore insufficient readiness evidence. A minimal read-only startup-readiness projection and setup wait are being implemented, with no new probe started by the status read, no private arguments or paths exposed, and no weakened native proof. The verifier will also avoid firing unchanged setting events. This productive change needs independent review, preservation and a new root build before runtime verification. It does not establish the missing process's identity retrospectively.

## Immediate preservation and public storage direction

The user requested immediate preservation, then selected public Docker Hub storage to use the free public-repository allowance. No destination exists yet. Discover the authenticated account and create the scoped public encrypted-storage destination before a synthetic production round trip; verify actual public visibility, retain encryption and rate/fair-use limits, and do not enable a paid upgrade. This choice does not change private source-recovery visibility or the existing public-delivery approval boundary.

The model-startup projection passed review and 19 tracker/acquisition plus 2 actual service checks. An additional initial read-only readiness hook is saved in gui-acceptance-readiness.mjs, gui-acceptance-acquire.mjs and gui-acceptance-producer.mjs. That latest hook has no new focused tests or runtime verdict yet. It is being preserved unfinished before further work. The local Checkpoint commit b910168c is retained; all available task changes remain in their existing lineage. Next: complete focused hook and ordering tests, independently review, rebuild the productive candidate and resume bounded runtime work with unchanged native proof.

## Requested preservation closeout, public delivery and guided sign-in

This section supersedes the preceding pending-destination and untested-readiness statements. The owner explicitly requested a public-source push and guided sign-in inside the storage interface, then requested preservation and scoped cleanup before more implementation. The current allowance readback was 14% remaining at closeout start; this is a user-requested closeout rather than a claim that the automatic threshold was reached.

The public Docker Hub destination `transitdc/material-file-encryptor-storage` was created through the authenticated API. Authenticated metadata confirmed write permission and `is_private: false`; a separate anonymous read confirmed public visibility. The official CLI device login completed beforehand. No vault objects or real user data were uploaded. Public objects and metadata remain downloadable, and provider limits and fair-use terms still apply.

Guided sign-in and explicit destination visibility are implemented in the main-process service, bridge and storage panel. Legacy saved settings without visibility remain private. Public access requires exact namespace/name, actual public visibility and write permission, with fresh authorization before manifest publication. Device-flow output is bounded and parsed; only a temporary code and fixed states enter the renderer. Existing sign-in is verified and preserved. The official authorization page is fixed, and copy/open/cancel/retry are explicit controls.

Independent review found and source-repaired two integration defects before publication: authorization state appeared before its code/expiry, and the PowerShell relay path would have been virtual inside the application archive. The backend now stays checking until code and official URL are present. The relay is one explicit physical extra resource with a validated packaged path. The latest repair run passed 26 checks. Earlier backend coverage passed 72 of 74 checks with two existing real-endpoint skips; renderer coverage passed 30 checks before the added forwarding regression, then all eight login checks. These overlapping runs must not be summed. C# interop compilation, actual ConPTY login, native child teardown, rebuilt resource layout and live GUI acceptance remain unverified.

Readiness ordering is now independently reviewed and preserved at `0742bf62d942896dc86671de21ba266ab1cb2a61`, with eight focused checks passing. No newer package was built. The last verified mounted candidate remains `0bd72643f7da2616f1b06cab64d921ea4c12b519` with its recorded hashes and restored-byte evidence.

Public source preparation is no longer blocked by the earlier rejected operation. The explicitly authorized clean public lineage contains `c9d3b3cd29e103d7e141ea93848ae56ca9e87915` on `ai/fix/20261021-publication-codec`, with remote readback. Its first workflow failed with 65 publication findings. A causal local check reproduced all 65 at existing reviewed exact locations without the protected exception input, and passed with zero findings and history proof using the complete compressed reviewed carrier. The exact reviewed public revision is now pinned as the trusted scanner; protected inputs were provisioned through stdin without printing values, and workflow 39680749704 was rerun. Its terminal outcome and default-branch integration still require readback. Do not bypass the required publication check or publish the original private task history.

The existing public historical gallery was rechecked: 76 of 76 image requests succeeded and matched their inventory hashes. No new accepted storage/login screenshots exist. Generated private announcements, raw machine-bearing evidence and local packages remain excluded. Retain every active or unmerged branch and worktree. Next owner should read the current closeout prompt, complete source-bound relay/package/runtime verification, run the synthetic public round trip, verify installed scheduling, then integrate through the normal protected public route.

## Final public-main and preservation readback

The required publication check passed, and public main now contains c9d3b3cd29e103d7e141ea93848ae56ca9e87915. Pull request 17 was read back as merged at that exact commit. The packaging job remains running. A fresh public ref readback also found ai/feature/20261021-storage-delivery already at 0742bf62d942896dc86671de21ba266ab1cb2a61; the reviewed new preservation commit 16066f3b4abbf7ea58d11482cca305787382e7c1 is its single descendant. Only reviewed descendants of that existing public prefix may be transmitted. The private recovery ref was independently verified at 16066f3b. The later account readback reached 10% remaining. No further implementation or runtime build is started during closeout.

## Resumed GUI discoverability and native relay verification

The owner resumed work and reported that the storage controls were not visible. The current installed and running application is version 1.840.1, whose source lacks the new registry panel. Release 1.845.1 completed successfully at 81cb8ca5, and its downloaded full package hash matches release provenance. It has not replaced the active installation.

The native console relay from that package compiled under the exact supported PowerShell host and passed actual ConPTY initialization, service cancellation with exact owned-child absence, and natural exit code 23 propagation using a fixed synthetic child. The physical packaged resource is present outside the application archive and matches source after line-ending normalization. The sanitized receipt is docs/evidence/registry-login-native-81cb8ca5.json. No official device authorization, credential replacement or browser interaction was performed by that verification.

A new direct localized Docker Hub storage navigation entry now opens the existing storage view. The same registry and conflict panel instances precede packing and image export, with no duplicated destination state or service. Twenty-four focused navigation/storage checks pass. Current GUI verification is pending a source-bound rebuild. The first hidden launch of 1.845.1 stopped before interaction on changing descendant membership; it was safely closed through the retained lifecycle with fresh complete ownership proof. No successful GUI interaction is claimed for that attempt, and the existing user installation remains open and unchanged.

## Built navigation proof and production blob-delivery repair

The exact root build at a67d5ed5d91bd71fe16876ea941117679830ea42 passed with clean unchanged source. Its ASAR hash is 49aed70e68f94c6cd1df940dae0c3742a246bb50d83d599257ef0f4cc5f3a9c5. A fresh native hidden-desktop run reached the direct storage entry, verified the existing sign-in through Start then Check, saved explicit public visibility and listed revisions through the owned WSL verification transport. Three genuine images were inspected privately. No GUI production-access or full-matrix result is claimed. The wrapper retained a close-response timeout, while independent process absence, desktop closure and synthetic credential retirement were verified.

The first synthetic production round trip authenticated and verified the public destination, uploaded encrypted blobs and published one immutable manifest, then failed while verifying its config blob. A bounded read-only probe confirmed HTTP 307 to the officially documented production.cloudfront.docker.com origin. The old client rejected every redirect. The retained synthetic vault and publication must be reused; no reset, fresh initialization or public deletion is permitted for the retry.

The narrow repair admits only blob GET redirects, at most three hops with one shared timeout, exact approved origin and digest-derived path, no cross-origin credentials or referrer, and unchanged byte-length/digest verification. Manifest and upload boundaries remain unchanged. Seventeen focused checks returned sixteen passes and one existing endpoint skip. The positive regression failed against the original implementation and passed with the repair. Independent security review found no actionable concern. Production resume and a rebuilt package remain the next verification steps.

## Verified synthetic production round trip and integration

Client 6bf655f96314fa13d75d50e8d6fd53ff54006714 verified the retained publication first, completed five synchronizations and added three immutable publications. Both independent devices converged on four files preserving both concurrent edits and both device-only values. An unbound restore supplied neither original source path; native decryption in a separate owned root matched all four entries, contents, identities, lengths and hashes, totaling 26 plaintext bytes. The native assembly build remains separately bound to a67d5ed5, with exact native-subtree equality verified. The public receipt is docs/evidence/registry-public-6bf655f9.json. All services and snapshot leases settled; no mounts were created by the production lane and no public history was deleted.

The main publication-codec lineage is now being merged normally into the feature branch. The acquisition adapter was updated for the new direct storage navigation; its causal regression failed before the fix and the focused file now passes sixteen checks, including construction of 5856 declared plans. Plan construction is not runtime acceptance.

The last geometry diagnostic stopped before measurement on unavailable native process-image proof. Its exact hidden process tree subsequently exited through the inspected Settings-menu Quit control; eight recorded processes were independently confirmed absent and the desktop closed. No CSS change was justified by the incomplete measurement. The normal/minimum bilingual layout matrix remains unverified. Existing private GUI images have source/package/native ownership evidence but lack complete tuple measurements, so public promotion remains pending. The active user installation 1.840.1 is untouched; apply the accepted new release only at a safe normal lifecycle boundary.

## Resumed accepted-release and navigation verification

Accepted normal release v1.851.1 and its successful promotion are bound to 015bfac74d10fe49fbf785f2ba99616be19b460f. The downloaded three payloads match provenance SHA-256 values; the full package also matches RELEASES SHA-1 and length, and Setup is NotSigned. Independent package inspection found 1,016 entries with the expected executable, ASAR and native Host. The existing 1.840.1 processes remain active. The owner has been asked to save and quit normally; no update or forced closure has occurred.

The exact root build at 015bfac7 passed from 2026-10-22T01:48:10.0456897Z to 01:57:32.0731410Z with unchanged clean source. Its current Core.Tests assembly SHA-256 is cb8ded4a34f1d7ab69d06f5ba2880bda26992285d76e6b2bfaf6d86590e60044. Public build evidence is docs/evidence/registry-build-015bfac7.json. Local build bytes and downloaded release bytes are separately bound and must not be relabelled.

Two real downloaded-package diagnostics passed native admission and reached storage. The first exact-tuple poll timed out; the second measured 1180 by 850, English/light and DPR 1.0000000298023224, identifying the diagnostic's strict floating-point equality as its timeout cause. The diagnostic now uses the existing bounded tolerance. Neither attempt produced an accepted matrix row. Both exact six-process trees were independently confirmed absent, their desktops closed and synthetic credentials forgotten; original closure errors remain retained as history.

The registry verification provider still used the obsolete Tools menu. It now activates the direct storage control, opening the real narrow navigation drawer when necessary, with visibility checks and bounded waits. Independent review approved the correction; 24 focused checks passed. The old route failed the same destination contract before replacement. This is renderer-control wiring evidence, not pointer, keyboard or complete runtime acceptance.

Four declared state producers still lack reproducible native paths, and physical display-scale proof remains unavailable. Keep the full 33-by-48 matrix and installed background execution incomplete. All seven historical original branches remain verified in the private recovery repository and must not be merged into public history.

## Docker Hub drives without folders, 2026-11-17

Branch `ai/feature/20261117-docker-hub-drive`, started from the split storage integration branch. Host: `src/main/drive-locations.js`, `hub-catalog.js`, `hub-registry-reader.js`, `registry-restore.js`, `hub-drive-requests.js`, wired in `main.js` with `hub*` methods in `validation.js` and `preload.cjs`; read-only Hub API paths and a pull-only registry token in `vault-image-docker.js`. Renderer: `src/renderer/features/docker-hub-drive/` (copy, model and flows, picker, dialog), opened from the create and unlock dialogs and the command palette. Design boards `NewDockerHubDrive.dc.html` and `OpenFromDockerHub.dc.html` in `design/redesign-2026-11/`.

Decisions: the host allocates every folder, so the renderer never calls a folder chooser for these flows. The restore only accepts a digest the catalogue itself found. The drive name is a manifest annotation, not part of the validated snapshot config, so older apps still read new snapshots. The catalogue lists tags through the Docker Hub API and verifies one snapshot per device through the registry client, so a repository cannot make the app invent a drive.

Fixed on the way: the sign-in relay now passes real console handles to Docker 29 (STARTF_USESTDHANDLES with null handles) and the parser treats cursor moves as line breaks; the multi-drive listing filter used the vault id where tags carry the device id, so it now reads foreign devices once and keeps snapshots whose verified config matches.

Open: live Docker Hub proof (organization namespace endpoint, tag listing, restore), packaged app proof and screenshots, sharing the picker with the Docker Hub storage page.

## Share a file through Docker Hub, 2026-11-17

Branch `ai/feature/20261117-share-via-docker-hub`, from `origin/main` 7dde79c4. Host: `src/main/share/` (`share-crypto.js` format and passphrase wrap, `share-command.js` parser, `share-registry.js` artifact upload and anonymous fetch, `share-list-store.js` protected list, `share-service.js`, `ipc.js`, `share-protocol.js`), wired in `main.js`, `validation.js` and `preload.cjs`; `registry-storage.js` gained an `artifacts` API that refuses `mfe-` tags; `vault-image-docker.js` gained `deleteShareTag` and `registryDeleteAuthorization`, both limited to `material-file-encryptor-shares`. Renderer: `src/renderer/features/share/`. Squirrel hooks call `registerShareProtocol`.

Decisions: the plaintext is read from the mounted drive like Open, so sharing needs a mounted drive. The ciphertext is held in memory because the blob digest is needed before upload. A link or `--receive` argument is parsed and held in the main process; the renderer only gets an id. Revoke deletes the manifest by digest with a `pull,push,delete` token, because deleting only the tag left the untagged manifest downloadable by digest on Docker Hub (seen live), and the command is forgotten only after an anonymous 404 on both tag and digest.

Live proof on the development computer with the signed-in test account: two shares of a 10-byte file whose content was `share test`, created that account's public `material-file-encryptor-shares` repository, anonymous receive decrypted to identical bytes, the first revoke attempt (tag only) left the digest at 200 and was reported unverified, the second design deleted the manifest (202) and the digest then returned 404 with no tags left. This ran the real host modules from Node, not the packaged app or its window.

Open: packaged app proof, link opening from a browser, screenshots, byte progress, streaming upload near the size limit.
## Version 2 frame and pages, 2026-11-17

Branch `ai/feature/20261117-redesign-v2` (issue #25). Shell: `src/renderer/features/shell/navigation.js` (navigation tree and title bar tools), `drive-list.js` and `drive-list.css` (drive list with the inline unlock bar), `v2-frame.css` (visual system), `src/shared/surface/help-hints.js` (tooltip and help mode), the hint presentation in `control-guidance.js` and `info-icon-mount.js`, and the title bar strip in `model.js` and `workspace-shell.js`. Pages: `features/home-dashboard`, `features/local-tools`, `features/settings-layout`, `features/storage-maintenance/hub-overview.js`, and the easy path and New repository row in `features/docker-hub-drive`.

Decisions (also in `design/redesign-2026-11/v2-decisions.md`): pages no longer open as tabs by themselves, the tree reaches every page and the New tab catalog with Open every tab still opens them as tabs; desktop help moves from (i) icons to tooltips, accessible descriptions and help mode; comfortable density keeps 48 px rows; backup options that need backend work are disabled with "Coming in a later update".

Open: packaged-build captures and README replacement (see the branch report), automatic backup and retention backends, context-menu filter removal, per-drive figures, Share and Shared files (separate lane).

## Seamless Docker Hub backup and retention, 2026-11-18

Branch `ai/feature/20261118-seamless-backup` (issues #26 and #27). Host: `src/main/auto-backup/` (`retention.js` pure selection, `prune.js` drive-scoped removal with 404 readback, `read-guard.js` snapshots a restore is reading, `tag-dates.js` Docker Hub push times for older snapshots, `settings.js` stored settings and per-drive switches, `controller.js` triggers and retry, `ipc.js` requests). `registry-sync-service.js` prunes after every verified backup and has `pruneNow`; `registry-storage.js` writes the `org.opencontainers.image.created` annotation, returns `createdAt` and the repository tag count from `list`, and has `deleteSnapshot` and `snapshotGone`; `vault-image-docker.js` has `registryBackupDeleteAuthorization` and `deleteSnapshotTag`, both refusing the shared-files repository. Renderer: `features/storage-maintenance/auto-backup/` (model and copy), `hub-overview.js`, and the Backup category in `features/settings-layout`.

Decisions: pruning only considers tags whose device id is this computer's and whose config names this drive's vault, so other drives and other computers are never touched. The newest verified snapshot and digests held by a restore are always kept, and a digest also used by a kept tag is never deleted. Nothing is uploaded automatically until the public notice has been acknowledged. A drive configured with a private repository is left to its own schedule. Backup while the app is closed stays off (scheduled task decision pending). Change detection uses the `revision` field the native status already reports.

Live proof: pruning ran against real Docker Hub (`transitdc/mfe-auto-backup-test`) through the production sync service, storage client and Docker Hub transport, with two synthetic drives and a stub native lease, from Node rather than the app window.

Open: packaged-app proof with real drives and screenshots, read-only rows for drives from another computer, Rename label, Remove this drive's backups, a size column, the status bar text, and command palette entries.

Follow-up 2026-11-18, branch `ai/docs/20261118-seamless-backup-proof` from main b83b1a38. Packaged-app proof against a test repository on Docker Hub: notice, first automatic backup, a change backed up automatically about 150 seconds after the write (the native history revision keeps moving for about 50 seconds after a write, then the idle delay runs), pruning with a lowered rule, Remove this drive's backups (own tags 2 to 0, 13 other tags untouched), Needs attention for an uncreatable repository with no upload, and a simulated offline summary. Fixes in this follow-up: Settings > Backup reads the status again when the category opens (it showed the signed-out fallback forever), wider retention number fields (values were cut off), singular "Remove 1 snapshot", and the warning and error tones use the frame's warn and bad colours.

Lessons: Docker Hub counts every manifest GET as a pull (200 an hour for this account); listing must use HEAD and the verified snapshot cache. Native status events are not pushed per write; the controller polls each open drive's cached summary. A tag deleted moments ago can stay in the tag list; listing skips a 404. Open: the older panel below the table still says "each drive becomes its own repository, and an hourly sync", the status bar still shows the older sync wording, and a capture that shows the word "Paused" was not obtained (the backup yielded and resumed within seconds).

## File hosting for shared files, 2026-11-18

Branch `ai/feature/20261118-file-hosting`. Server: `file-hosting/` (Node, no dependencies, `Dockerfile`, `compose.yaml`). Desktop: `src/main/file-hosting/` (plan, store, service, IPC) and `src/renderer/features/file-hosting/` (dialog, model, QR). Docs: `docs/features/storage/file-hosting.md`. Workflow: `.github/workflows/file-hosting-image.yml`.

Verification: `test/file-hosting-server.test.js` 8/8, `test/file-hosting-desktop.test.js` 8/8, `test/file-hosting-renderer.test.js` 5/5. Live on the development computer: image build, tracked Compose start, LAN health check, a one-click deployment through the wizard, the management page, browser decryption of a test file byte for byte and the QR decoding back to its link. The full suite shows 33 failures on this branch against 26 on `main` on the same machine; the extra ones are the extension staging tests (an ignored generated font receipt missing in a fresh checkout), a world generation test that collided under parallel runs, and the README time estimate (refreshed in this change).

Open: the first hosted image run and GHCR package visibility, a real Docker Hub share through a deployed server, SSH and tunnel runs, `host.bat`, the portable wizard and the appliance image. The workflow inventory check was already failing on `main` (two publication-language jobs are not listed); the two new jobs are listed.

## Backup progress and inherited history, 2026-11-29

Issue #41. Backup progress advances when the registry accepts bytes. New drives use automatic backup without an extra hourly schedule. Restored drives direct the user to Backup settings. The repair action checks the recorded identity of an idle, unmounted folder drive and preserves mismatched history in a separate sibling directory.

A local Distribution 3.1.2 instance accepted an 8,388,608-byte PATCH and a 37-byte closing PUT from the production registry client. A second snapshot reused the layer, and the restored bytes matched. The native history fixture preserved the old revision, started current history, and verified idempotent retry. The changed renderer controls passed focused source tests. Current packaged backup screenshots and the device-code screen remain open. No external registry or real user drive was written for acceptance.

## Clear layouts, 2026-12-01

Shell work in `clear-layout.css`, `page-intro.js` and `navigation.js`, guarded by `test/clear-layout.test.js`; the narrow parity test now accepts the drive switcher as the narrow drive picker. The design is in `design/clear-layouts-2026-12`. A layout probe over 15 pages at 1280, 960, 600 and 360 px, in English and bilingual, reports only deliberate truncation and scrolling tab strips. It ran on development source without a working native helper, so unlocked-drive screens were not covered. Not verified: the packaged app, light theme, Cantonese only, display scales above 100 percent.

## Living vault redesign, 2026-12-01

Design: `design/living-vault-2026-12/` (twenty boards). App: `src/shared/drive-art.js`, `src/renderer/features/living-vault/`, `src/renderer/features/moments/`, `src/renderer/features/shell/drive-search.js`. The full suite ran on the redesign tree (4,031 tests, 44 failures) with `registry-sync-yield` left out because it hangs. Compared with the failing files run on the content of `main`, six failing tests belonged to the redesign and are repaired; the remaining extra ones passed when run alone. `quicktype-studio` fails on `main` too (a missing package).

The location map, backup panel, alarm triggers, history timeline, tool cards and settings look are merged (369 affected tests pass; the full suite was not run again after that merge). A layout probe found nothing over 15 pages at 1280 px in Cantonese and bilingual; 960 and 360 px were probed before the last field-size fix. The packaged build, light theme, several drives and an unlocked drive are not checked.

## Packaged application walk-through and fixes, 2026-12-02

The packaged application was built with `build.bat /s` from this branch and driven on a hidden desktop with an isolated verification profile and throwaway storage and cache folders.

Driven end to end: the five-step drive wizard with the Cheap LFS step on and a made-up repository, file import through the system picker, lock (the normal lock was refused because Windows Explorer held the new drive, so Force lock was used), unlock with a wrong password, then the right one. The Docker Hub restore unlock was exercised by running the restore flow's unlock and link steps against a copied storage folder through the real native host: a wrong password is reported as a wrong password, and the right one unlocks the drive with the Docker Hub link reported separately.

Fixed:
- `build.bat` stopped before unpacking any tool when started from PowerShell 7: Windows PowerShell inherited a module path whose `Expand-Archive` calls a `ZipFile` overload .NET Framework lacks. The bootstrap now extracts archives itself.
- Over 600 content policy refusals on start: button icons set a `style` attribute. Sizing now goes through `element.style`.
- Every choice list carried two help elements with one id, because a later help mount looked for the help directly after the list and found the search button.
- The Cheap LFS controls had no help entry (the coverage test failed).
- With no GitHub sign-in the wizard still saved a Cheap LFS mirror, said the backup was on and then raised a failed-sync alarm. The mirror is now saved only after the sign-in check finds an account; otherwise the drive is created and the notice says Cheap LFS could not be set up. The backup step no longer claims a signed-in account when the check fails.
- The alarm's Dismiss button carried the humour line ("Dismiss The fine print has nowhere to hide.").
- The Documents and downloads page showed Electron's "Error invoking remote method" wrapper; feature requests now reject with the message alone.
- A wrong password read "Unlock failed. Check your password or key file." followed by the humour line, below the scrolled dialog body. Dialog errors keep the exact message and scroll into view.
- The Transfers list showed the internal operation id; it now reads, for example, "Import: Completed · 3 of 3 files", in English and Cantonese, and the last-sync time uses the 24-hour clock.
- At 360 px the Files search was pushed out of its row and the drive name ran past its title bar button.
- The active tab could be left cut at the tab strip's edge after its Close label appeared; it is now settled after every activation and again once dockview stops scrolling.
- The unlock dialog showed the create wizard's review list (the last new drive's folders and Cheap LFS repository).
- The wizard's backup step drew the repository field at its narrow default width.

Captures: `docs/images/captures/packaged-20261202/` with `provenance.json` (source commit `f1900c52`, executable and `app.asar` hashes, viewport, theme, language, date): all 16 navigation tree pages in light and dark at 1280, the New tab catalogue and 17 pages opened from it, 11 pages at 360, five pages in Cantonese, the wizard steps, the Cheap LFS notice and the Force Lock confirmation. Four captures that showed a local user path are withheld and listed there. The last two fixes (active tab after dockview scrolling, the unlock dialog review) came after that build and are not in the captures.

Not verified: the installer build (`build-installer.bat /s`) and an installed update; a real Cheap LFS upload or Docker Hub backup or restore (both are refused in verification runs, so the Docker Hub backup page shows "Backup status could not be read" there); the board comparison beyond visual review (several pages differ in layout from their boards, for example the drive wizard is a dialog rather than a page).

Seen, not changed: an ordinary lock right after a drive is created is refused because Windows Explorer opens the new drive; Force lock asks twice (the in-page confirmation and then a message box); with the drive locked at start, Documents and downloads keeps its "unlock first" message after unlocking until it is reopened. Pre-existing test failures: `ui-history` IPC parameter names, two `ui-renderer` cases, `browser-native-access-context`, `documentation-translations` source inventory, and the clear-layout stylesheet order test.

## Merge of main into the Living Vault redesign, 2026-12-02

Merged `origin/ai/feature/20261201-living-vault` (8dfea8ac) into a branch from `main` (8edca6f0). Where both sides changed the same surface the redesign's board-built version was kept; logic that main added and that still applies was carried over.

Carried over from main: interrupted file hosting recovery (and Create link stays disabled while a deployment is incomplete), the pinned file selection actions on the Offline page (select all shown, invert, clear, export selected), the Files card beside File details, the Docker Hub backup card on Home (polled only while Home is shown), the drive's own used and capacity line on Home cards, the accessible navigation drawer (modal, inert background, focus return, close button, effective width), the Settings category keyboard orientation and Home/End keys, safer Recycle Bin restore and empty checks, a Restore button on each Recycle Bin row, and an accurate Offline count (the drive's reported count, a partial page shown as "N+", nothing while locked) in the board's Offline panel.

Workspace panes: main's custom split and floating panes are replaced by the dockview workspace. Their named layouts are served by the dockview Layouts dialog (one store and one dialog while docked); the New tab catalog entry Saved workspace layouts opens it. The plain tab strip keeps main's saved tab layouts only when dockview cannot start. `docs/features/interface/workspace-panes.md` (and its Cantonese page), `scripts/capture-workspace-panes.mjs`, the evidence workflow paths and the browser tests now describe and exercise the dockview workspace.

Kept from the redesign instead of main: page header, History, Recycle Bin and Offline layouts (main's History board, Recycle summary card and Offline summary card are not used), Home layout, setup guide, Settings band and file details version rows.

Not wired any more, files kept for review: `src/renderer/features/shell/workspace-dock.js`, `workspace-dock-many.js`, `workspace-dock-placement.js`, `workspace-dock.css`, `src/shared/surface/workspace-dock-state.js`, `src/renderer/features/living-vault/history-board.js`, `offline-board.css`, `recycle-board.css`. Their unit tests still run against them.

Verification: every test file run on its own with a 240 s limit, on this merge and on `main`; see the merge commit message for the comparison.

## README screenshot refresh from the packaged captures, 2026-12-02

Branch `ai/feature/20261201-docs`, started from `8dfea8ac`. Documentation, the README image allowlist, the presentation inventory and one test only; no application code changed.

Done:
- Every README image now points into `docs/images/captures/packaged-20261202/` (source `f1900c52`): 80 distinct captures, every non-withheld one in that folder, grouped into Home and help, creating and unlocking drives, files, protection and sharing, local tools, settings and the 360 px window. New coverage: wizard steps 2 to 4, the Cheap LFS notice, Force Lock, File hosting, Shared files, the New tab catalogue and each local tool. Captions were written after viewing the images; the provenance file says which captures were viewed by eye and which were checked automatically.
- The 77 images the README showed before are appended to `design/superseded-captures.md` with their original build, capture date, source commit, SHA-256 and size, and the nearest current page where the same state was not recaptured. No image file was deleted.
- `docs/site/public-images.mjs` gained an entry with hash, size and dimensions for each new image (older entries kept for other pages).
- `contracts/current-presentation-images.json` records the new set (`currentReadmeSet`) and, for each README record, the current image or why none matches. No record is marked accepted: the captures have a provenance file, not the receipts `verifyReplacement` requires.
- `test/current-presentation-images.test.js`: two tests failed on `8dfea8ac` because the 24 old originals left the working tree in `7dfe3c41` and are no longer admitted by publication. The byte fixture now reads the original from Git history, and the pending-state test asserts that no old image is admitted and the missing originals keep the check red.
- README: the Contents line moved above the first section (that test failed on `8dfea8ac` too) and the human-time estimate was refreshed with `node scripts/human-time-estimate.mjs --write`.

Checks: `current-presentation-images`, `readme-public-images`, `readme-tabs-and-estimate`, `site-vocabulary-copy` and the site capture tests pass. Still failing, unchanged from `8dfea8ac`: `site-publication` "wiki underscore basename renders the actual continuation snapshot" and `documentation-translations` source inventory.

Not done: recaptures listed in `ROADMAP.md` (bilingual, menus, signed-in Docker Hub and sharing states, wizard steps 1 and 5, the wrong-password dialog, and anything after `e626b31c` and `eb50af63`); the installer; real Cheap LFS and Docker Hub traffic; board comparison beyond a visual review. The Force Lock confirmation shows a Cantonese Keep running button in English mode (seen in the capture, not fixed). The estimate and captures describe this branch; the merged tip will differ.

## Drive creation and Cheap LFS mirror provisioning, 2026-12-03

Create & mount uses a separate session when the selected vault is open on a different storage folder. The selected original is left mounted. A missing Cheap LFS mirror destination is provisioned privately, with an initial commit and readback of the exact destination and write permissions, before the mirror sends any files. The first real-time sync is scheduled when settings are saved.

Verification covers request routing, wizard state, organization and personal destinations, destination privacy and write permissions, and mirror retry behavior with local fixtures. A live GitHub creation and an installed WinFsp run remain separate acceptance checks.

## Large Explorer copies, 2026-12-03

Removed whole-file record map copies during range preparation and skipped part counting in WinFsp file-information requests. Existing journal durability and hydration retry checks stay in place. Append preparation allocated 2,176 bytes per call both initially and after 24 MiB. The same test on the preceding core failed with growth from 2,808 to 14,928 bytes. The new metadata check measured 384 bytes without the part count and 7,976 bytes with it. The reopen and existing hydration checks passed.


The root `build.bat /s` completed for source `845307c9b639b81a8273932d4d51520555c36418`; the package privacy check passed. A packaged isolated-profile check rejected seven live-provider routes while retaining loopback status. The recorded fixture processes exited and its hidden desktop closed. Dedicated isolated catalog, automatic backup, sharing and hosting transports remain unimplemented. Full desktop restore after restart and real in-app repository creation remain unverified.
