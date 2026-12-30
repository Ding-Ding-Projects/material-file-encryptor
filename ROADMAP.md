## Workspace wording

- [x] Verify priority text updates and restoration during a pending document scan with synthetic mappings.
- [x] Verify the backup title, description, tab and visible drawer label in the packaged desktop build after import, navigation and reload.
- [ ] Confirm immediate visible and accessible names on the installed build, including profile transitions.

## Cancel and continue

- [x] Verify completed small objects, partial ranges, expired sessions and cancellation across a simulated restart.
- [ ] Check a live cancelled upload, resume after restart and restore the verified result on a separate test drive.

## Registry continuity

- [x] Exercise large metadata and automatic continuation around 1,000 tags with a simulated registry.
- [ ] Verify continuation and restart recovery against an authorized live test account.

## Background transfer lifetime

- [x] Check task ownership, migration and unlimited active runtime with the simulated scheduler.
- [ ] Observe a real scheduled upload continuing beyond one hour while the user stays signed in.

## Transfer verification

- [x] Verify backup metadata and readback for 500 GiB of existing layers against a simulated registry.
- [x] Confirm duplicate review preserves protected or changed copies using disposable native fixtures.
- [ ] Verify a real 500 GB transfer, recovery and peak storage use on a sufficiently large test volume.
- [ ] Verify an opted-in scheduled backup in an installed session without changing unrelated scheduled tasks.

## Large backups and workspace controls

- [x] Verify cache protection, snapshot leases and entry addition dates with native tests.
- [x] Test large snapshot metadata, queued concurrent writes, in-place restore validation and inspection exports.
- [ ] Verify a full 140 GB transfer against a live destination during concurrent Explorer writes.
- [ ] Verify all updated controls in the installed build, including native file dialogs and physical display scaling.

## Locked drive layout, 2026-12-29

- [x] Size the unlock form and drive rows to the available pane and keep inline actions reachable above the footer.
- [x] Exercise the configured drive in the renderer fixture and verify the packaged empty drive at narrow, split and wide sizes. See [layout evidence](docs/evidence/locked-drive-40eec7ab.json).

## Internet bandwidth limiter named My brother is mad, 2026-12-28

- [x] Add a global KB/s titlebar button and exact My brother is mad menu with independent upload/download limits, presets, validation, active state and persisted settings.
- [x] Throttle main-process fetch plus workflow and schedule-source response loops without changing host network settings or CLI child processes.
- [x] Cover validation, scheduling, live changes, payloads, persistence, damaged settings and exact button/menu identity. Unit checks pass.
- [x] Build and verify the menu, save and read back a 64 KB/s limit, restart with the same values and inspect both screenshots with zero runtime errors.

## Resume without repacking and show the whole backup, 2026-12-28

- [x] Hold person-paused uploads at a safe boundary and resume the original publish operation instead of restaging or repacking. Restart resumes still reuse verified registry objects.
- [x] Skip packing when native diagnostics already report 80 MiB with an empty queue, and count storage-resident plus cache-only parts in full snapshot progress.
- [x] Show full snapshot totals, average speed, elapsed time and an hour/minute/second ETA beside the incremental upload count.
- [x] Prove pending cache-only files publish to storage on reopen and read back intact, plus mixed snapshot progress and no second pack on Resume. Focused checks pass.
- [x] Rebuild and verify the packaged backup stage and resume behavior with full-detail screenshots, zero renderer errors and no clipping.
- [ ] Verify the real 62 GB drive after the user supplies its password through the normal unlock flow.

## Open large drives without recovery state and stop refresh redraw, 2026-12-28

- [x] Omit the duplicate journal baseline when it matches current entries, reconstruct it on load, and raise the metadata bound to 1 GiB so large pending commits can save and unlock. Core checks pass 90/90.
- [x] Remove the interrupted-session recovery-required flag and allow normal unlock or automatic unlock after an interrupted previous session.
- [x] Keep the Docker Hub backup overview shell, stage, controls and list header in place while refreshing, and stop action messages from re-rendering on every poll. Focused renderer checks pass.
- [ ] Verify the rebuilt package against a large drive unlock and confirm the real drive opens on the user's installed app.

## Pause and resume Docker Hub backup uploads, 2026-12-28

- [x] Add Pause backup and Resume backup controls to the backup status panel, expanded drive rows and row menu, plus persisted pause state that automatic schedules and close-time backups skip until resumed. Focused registry, controller, stage, panel and validation tests pass.
- [x] Verify Pause backup and Resume backup in the rebuilt packaged app with a synthetic upload fixture: running stage, pause call, paused stage with retained 38 of 60 parts, Resume call, expanded row control and zero runtime errors. Captures and receipt are in `out/evidence/task-pause-upload-ui/`.
- [ ] Exercise a live Docker Hub upload pause and resume across a production restart.

## Faster imports and visible repository switching, 2026-12-27

- [x] Verify the new **Change repository…** row action, destination save and repository readback in the packaged build with a synthetic fixture; receipt is in `out/evidence/task-import-repository-ui/receipt.json`.

- [x] Batch durable part and import-journal flushes every 16 MiB instead of every 64 KiB, keeping atomic commit and unpublished crash recovery. Core checks pass 90/90 and full lifecycle checks pass; 512 MiB native import dropped from 15.9 s to 1.75 s and managed import from 29.1 s to 2.6 s.
- [x] Label native import operations as Importing in the transfer strip instead of Uploading.
- [x] Add visible **Change repository…** on expanded backup rows and a destination-card save button so a drive can be pointed at an exact repository, including its original one.
- [ ] Verify the new controls in the packaged build and confirm the original repository and imported file become visible after updating the installed app.

## Opaque menus and Docker Hub drive dialog, 2026-12-27

- [x] Use an opaque themed menu surface and fitted row widths so narrow menus stay inside the viewport without horizontal scrollbars. Focused source checks pass.
- [x] Give the Docker Hub drive dialog its own opaque native-dialog surface, backdrop scrim, single-row narrow header, wrapped step grid and contained scroll area. Focused source checks pass.
- [x] Verify the rebuilt package on a hidden desktop at 360 by 480 and 1180 by 850 with zero runtime errors and inspect the captures in the local layout evidence folder.
- [ ] Verify other languages, dark/glass tuples, physical display scales, and the real Docker Hub flow in the installed app.

## Faster unlock for restored large drives, 2026-12-27

- [x] Share encrypted-part availability across a sync so each distinct part is checked once instead of once per 64 KiB record; cover 4,096 records sharing one part with a regression.
- [x] Seed the replay guard from the journal, load cached commit bodies only for replay, skip unchanged journal rewrites and skip rebuilding an unchanged namespace diff. Core tests passed 90/90, controller tests 11/11 and lifecycle tests 30/30. `--unlock-scale` measured 3.0 seconds before and 1.3 seconds after on the existing cache, and 1.2 seconds on the fresh-cache restored path.
- [ ] Measure unlock after updating on the real large restored drive with its own credential, and on the private Git transport.

## Pause and resume Docker Hub restores, 2026-12-27

- [x] Add source controls and persistence so large Docker Hub restores can pause, keep verified downloaded files, resume in the same flow or a fresh request handler, and remove paused data on cancel. Focused source tests pass.
- [x] Verify Pause restore and Resume restore in the rebuilt desktop package with a controlled restore fixture: sticky opaque action bar, pause at 20/96, resume from 21/96, second pause at 24/96 surviving a fresh packaged launch and resuming at 25/96, then reaching unlock. Evidence is in `out/evidence/task-restore-pause-ui-final/`.
- [ ] Verify Pause restore and Resume restore against a live Docker Hub restore and production main-process persistence across an actual app restart.

## Batch deletion and Recycle Bin choice, 2026-12-27

- [ ] Complete desktop acceptance for both delete choices. The latest packaged predecessor verified both separate two-key confirmations and results in English at 1196 by 858: ordinary Delete created Recycle Bin entries, and Skip Recycle Bin created none while retaining earlier History versions. Source-bound captures are retained in `out/evidence/task-delete-ui-pre-latency/`. The final latency-revised build, keyboard-only interaction, accessibility, all language/theme/scale tuples, and built partial-failure reporting remain unverified.

## Home drive removal, 2026-12-09

- [ ] Implement dedicated isolated account, drive-catalog, automatic-backup, sharing and file-hosting transports for verification profiles; their real-provider actions are blocked there until safe fixtures exist.

- [x] Verify the actual title-bar close control while idle and during a task-owned native mount. The idle window hid; the busy mount showed the keep-open prompt and completed, and the fixture was locked afterward.

- [ ] Verify each Home drive card offers safe removal for locked, idle drives, preserves stored files, and blocks mounted, busy or recovery-needed drives in the built application.

## Restore retries and GitHub repository setup, 2026-12-09

- [ ] Keep the restore and unlock dialog visible while either action is running; prevent duplicate unlock requests and check the live mount state before attempting the same mount again. Source changes are present; built-app verification is pending.
- [ ] Persist the source identity of a completed automatic restore and reuse its local drive folder on a later attempt, while always creating a new destination for an explicitly chosen parent. Source changes are present; restore-after-restart and data-preservation verification are pending.
- [ ] Add an in-app GitHub account and organization browser for Cheap LFS, with independent repository and owner searches, assisted GitHub CLI sign-in, repository creation and a verified private/public choice. Source changes are present; built-app interaction and actual GitHub readback are pending.
- [ ] Verify the browser's Load more controls in the built application. Source checks cover later pages and switching accounts while a request is pending; the real read-only GitHub service returned 200 repositories followed by 43 more with no overlap.
- [ ] Capture the changed restore, unlock, repository-browser and create-repository states from the rebuilt application. The existing README images predate these changes and remain historical evidence only.
- [ ] Complete the required design-board handoff and inspect the built layout matrix. The configured design tools were unavailable during this task, so this acceptance item remains open.

## Faster unlock for drives with many files, 2026-12-06

- [x] Replace the per-item namespace scans on the unlock path (stale packing work, journal replay of update frames, packing work selection) with one id lookup per pass.
- [x] Add the `--unlock-scale` performance check and watch it fail on the previous code and pass on the fix.
- [ ] Measure unlock time in the installed application on a real large drive over the private Git transport; the local restored-drive credential check also remains pending.
- [x] Keep the controller's second synchronization after opening. Unchanged syncs now skip replay, cached commit reads, journal rewrites and namespace diff rebuilds, so the extra pass is cheap and retains the hydration and split-storage hooks.
## Drive creation and Cheap LFS mirror provisioning, 2026-12-03

- [x] Route creation beside a mounted vault to a separate native session.
- [x] Queue the initial real-time mirror and provision missing destinations with the saved visibility (private by default) before uploading.
- [ ] Verify both paths in the installed Windows application with WinFsp and an authorized GitHub backup destination.

## Large Explorer copies, 2026-12-03

- [x] Bound copy preparation to the requested records and skip unused part counts in WinFsp metadata.
- [x] Reproduce the old allocation growth and verify fixed allocations, durability and hydration.
- [ ] Measure sustained installed copy throughput with a representative large file and storage destination.

## Packaged captures and README refresh, 2026-12-02

- [x] Build the packaged application with `build.bat /s` (source `f1900c52`) and capture it on a hidden desktop with an isolated verification profile: 80 captures with provenance (hashes, viewport, theme, language), four withheld because they showed a local path.
- [x] Replace every README screenshot with those captures, cover the pages that had none (wizard steps 2 to 4, the Cheap LFS notice, Force Lock, File hosting, Shared files, every local tool, the New tab catalogue) and list the replaced images with their original provenance in `design/superseded-captures.md`.
- [x] Keep the README image allowlist, the current-presentation inventory and their tests in step with the new set.
- [ ] Mark the current-presentation records accepted: the packaged captures have a provenance file, not the promotion, geometry and build receipts the checker requires, and several planned tuples (bilingual, light Cantonese, the model connection prompt, the extension chat, the website guidance) were not captured.
- [ ] Recapture the states the old README showed that the packaged set does not: bilingual frames, the New and file menus, tooltips and help mode, signed-in Docker Hub backup states, the Docker Hub drive and open-from-Docker-Hub flows, share and receive dialogs, the personal wording celebration and the quit prompt.
- [ ] Recapture wizard steps 1 and 5 and the wrong-password dialog with throwaway folder names, so no local path shows.
- [ ] Recapture after `e626b31c` (active tab cut at the tab strip edge) and `eb50af63` (unlock dialog showed the wizard review); both fixes are later than the capture build.
- [ ] Fix the Force Lock confirmation, whose Keep running button shows Cantonese while the app is in English (seen in the capture).
- [ ] Build and run the installer (`build-installer.bat /s`) and an installed update.
- [ ] Observe a real Cheap LFS upload: GitHub sign-in is refused in verification runs, so only the not-signed-in path was driven.
- [ ] Observe a real Docker Hub backup and restore from the app: registry requests are refused in verification runs, so the backup page shows that its status could not be read. The restore unlock was driven against a copied storage folder through the real native host only.
- [ ] Compare every page with its design board beyond a visual review; several pages differ in layout (the drive wizard is a dialog, not a page).
- [ ] Per-file status chips drawn on the boards: excluded from this pass by decision and not built; they stay open.

## Living vault redesign, 2026-12-01

- [x] A picture for every drive, drawn from its storage folder, on cards, tabs, the drawer and the page header.
- [x] Home as drive cards and live panels, drawn empty scenes, expressive shapes and spring motion, with a still state for reduced motion.
- [x] Drive search in the navigation drawer, with the regular expression builder, checked in a development run with one real drive and with fourteen test rows.
- [ ] Drive search checked in a packaged build with several real drives, in Cantonese and with touch.
- [ ] Dramatic moments for unlock, lock, create, back up, split, restore, delete and undo: built and tested, not checked in a packaged build. The failure alarm is wired to a failing Cheap LFS location, a missing location and damaged parts, and was not seen with a real failure.
- [ ] Split storage map and share sliders, backup panel, history timeline, tool cards with pins, parts drawing and header actions: built and tested; checked with example data, not with a real unlocked drive.
- [ ] Still to bring to the boards: converter, dialogs, quick add on Settings rows, and the card-to-header transition.
- [x] Folder button for every drive: encrypted storage, cache and parts.
- [ ] Guided GitHub sign-in for Cheap LFS: built and tested with a fake tool; the tool's real device prompt was read, but no real sign-in was completed in the app.
- [ ] The redesign captured and checked in a packaged build, in light theme, with several drives and an unlocked drive. Captured on 2026-12-02 in light and dark with one unlocked drive; several drives are not checked.

## Clear layouts, 2026-12-01

- [x] One visible header with a title and purpose on every page, in English, Cantonese and both.
- [x] Drawer grouped by task, labels wrap, Split storage reachable from it, version line in its own footer.
- [x] One drive picker per width: tabs and drawer when wide, the switcher when narrow.
- [x] Window buttons reachable at 360 px; History, Recycle Bin, Home drives and Local tools become cards when narrow.
- [x] Dark theme warning text readable; bilingual text fills every placeholder.
- [x] Layout probe over 15 pages, 4 window sizes, English and bilingual, on a hidden desktop in development mode.
- [ ] The same probe in the packaged app, in light theme, in Cantonese only, and at 125, 150 and 200 percent scale.
- [ ] Drive cards with banners, backup lane, share sliders, tool cards and header actions from the design boards.
- [ ] Remove the remaining duplicate titles inside feature panels such as Split storage.

## Required features without an inventory row, 2026-12-01

Ten required features had no row in `contracts/feature-delivery.json`. Nothing here is claimed before it is verified in a built app.

- [ ] Reminder "Did you clean the mess yet?" (in progress).
- [ ] Update coming soon, with detailed progress (in progress).
- [ ] Quick add beside every Settings pointer (in progress).
- [ ] Choose the profile folder and the save folder (in progress).
- [ ] The installer puts the command on PATH (in progress).
- [ ] Layout matrix for every built surface: a development-mode probe exists, the packaged matrix does not.
- [ ] First account becomes the owner: not assessed for the hosted file server.
- [x] Docked workspaces: built on the MIT dockview core pinned from the clean public fork `Ding-Ding-Projects/dockview-material` (branch `material`, commit `02097473`), with its licence and hashes in `src/renderer/vendor/dockview/`; the private docking component stays private. Seen in the packaged captures of 2026-12-02.
- [ ] One rich text editor for every rich text box: no rich text box was found in the desktop renderer; the other surfaces are not assessed.
- [ ] One-command setup for the hosted server: not assessed.
- [x] Extension action sounds and activity chart built and tested with fakes.
- [ ] Extension action sounds and chart verified in an installed extension.
- [ ] Re-assess the inventory's source baseline so new rows and references can be bound; two surface-registry tests were already failing on main because new articles are not registered.

## Cheap LFS storage location, 2026-12-01

- [x] Cheap LFS (GitHub release files) as a Split storage share or mirror, with a 1.5 GB limit per file enforced before upload and in the planner.
- [x] Verified uploads (size and SHA-256), deletion of any upload that does not verify, and numbered releases of at most 900 files.
- [x] Real-time mirror sync a few seconds after the drive stops writing, with live progress and an off switch.
- [x] The native engine fetches Cheap LFS parts on demand, like Docker Hub parts.
- [ ] Observe a real upload, mirror sync and on-demand fetch against GitHub in an installed build.
- [ ] Build the native projects with the pinned .NET SDK 8.0.425 and run the native test suites.
- [ ] Add the Cheap LFS rows to the Split storage design board and capture the built page.

## A restored drive unlocks even when its Docker Hub link fails, 2026-11-30

- [x] Task Scheduler task verification reads an absent RunLevel, WakeToRun or Enabled as its default, and still refuses elevation, wake, another command or another principal.
- [x] A background registration failure is recorded on the saved destination instead of failing the destination or a restore's unlock step.
- [x] The mounted screen reports a link problem and offers Try linking again without asking for the password again.
- [ ] Observe a completed restore and link in an installed build.
- [ ] Confirm the scheduled background run executes and uploads on an installed build.

## Docker Hub backups of large drives, 2026-11-29

- [x] Activity records left out of Docker Hub backups, a longer manifest publication limit and the HTTP status in the failure message.
- [x] File history off by default for new Docker Hub drives, with a switch in Storage maintenance.
- [ ] Observe a completed live backup of the affected drive. The cause of its failure is not proven: no status was recorded.
- [ ] Include version labels and, if wanted, bundled activity records in backups.

## Material 3 redesign, 2026-11-18

- [x] Material 3 colour roles, shapes, type scale and components across the app, with dark, light, high contrast and the personal accent.
- [x] Navigation drawer with a New drive button, pill items and no sideways scrolling.
- [x] An icon on every labelled button in the main window, Home and the feature pages, with a scan test.
- [x] Docker Hub backup page for many drives: pinned running strip, filter chips with counts, search with regex, sort, expandable dense rows.
- [x] Material 3 right-click menus with icons, groups, shortcuts and a red Delete; icons on the backup row menu.
- [x] Settings categories with icons and a filled selected pill; rounded settings search.
- [x] Checked in the built app on a hidden desktop: Home (dark and light), backup page, backup row menu and Settings.
- [ ] Home drive cards with banners and a running-backup card, as on the Home board.
- [ ] Rename, Copy, Open with and Create a download link in the file menu.
- [ ] Bottom navigation bar under 600 px wide.
- [ ] Fresh captures for every README section; the older captures below show the version 2 look.

## Clear unfinished copies, 2026-11-28

- [x] Preview and confirmed deletion of unused cache files, refusal without readable history or a connected storage folder, and a failed packing attempt that waits for a retry.
- [x] One edit record per written file, and running backup progress above and below the drive list.
- [ ] File history off by default for new Docker Hub drives; what it covers is still to be decided.
- [ ] Observe the action in an installed build.
- [ ] Dedicated checks for split storage copies, unapplied history entries, open parts and running snapshots.
- [ ] Let the host accept cancellation so a long clear does not delay a force lock.

## Full-size parts during a copy, 2026-11-28

- [x] A file being written fills one part up to the part size; open parts are never published, and recover after an interruption. Native core checks 73/73.
- [x] Metadata bound raised to 512 MiB, packing errors named in the backup status, automatic startup unlock moves small part sizes to 80 MiB.
- [ ] A mounted Explorer copy and the Docker Hub backup of an affected drive, observed on an installed build.
- [ ] An explicit, confirmed way to reclaim small parts that only saved history still uses.
- [ ] Store large record maps outside the journal so metadata does not grow with file size.
- [ ] Repair the checks that already failed before this change: one legacy edit size check and the idle status event check in the native lifecycle tests, and the registry synchronization tests whose fake host has no packing request.

## File hosting for shared files, 2026-11-18

Branch `ai/feature/20261118-file-hosting`. Design boards: `design/file-hosting/`. Ticks mean implemented with focused tests passing; live proof is stated per item.

- [x] Download server in `file-hosting/server`: anonymous Docker Hub fetch by digest with manifest, config and layer checks, a ciphertext-only cache with eviction, links with expiry and a download limit, an admin API with a bearer key and lockout, a strict-CSP download page. 8 server tests.
- [x] Browser decryption of the share format with WebCrypto, including passphrase shares through a scrypt port that matches Node. Verified in a real browser: a 48 KB test file decrypted byte for byte, a wrong passphrase refused, the right one accepted, and the 375 px phone layout.
- [x] `Dockerfile` and tracked `compose.yaml` with quick and own Cloudflare tunnel profiles. Built locally, started with the tracked Compose file and reached on the LAN address.
- [x] Desktop deployment to this computer or an SSH host (owner-only secret files, exact quoted commands, SSH port forward for admin calls), health wait, LAN address from the routed interface, quick tunnel address read from logs, several instances. 8 desktop tests.
- [x] File hosting dialog: setup wizard, management with live health and instance actions, Create link with expiry, delete-after, Docker Hub removal, QR code (decodes back to the link) and PNG save; Web link on each shared file; command palette entries; two-key confirmation for remove, stop, restart, update and end link. A real one-click deploy through the GUI passed its health check.
- [x] GitHub Actions workflow `file-hosting-image.yml` for amd64 and arm64 to GHCR (no tests or lint).
- [ ] First hosted run of the image workflow, and public visibility of the GHCR package so hosts can pull without signing in.
- [ ] A real Docker Hub share hosted end to end, SSH host deployment, both tunnel kinds, and an installed packaged build.
- [ ] A sidebar page for File hosting (the board shows one; it opens as a dialog from the command palette, New tab catalog and Shared files for now).
- [ ] `host.bat` with detached and log modes, the portable setup wizard `.exe`, the appliance OS image, and the deploy app targets for VirtualBox, VMware, USB and Raspberry Pi.
- [ ] Cantonese screenshots and design boards for the Cantonese layout.

## Seamless Docker Hub backup and retention, 2026-11-18

Issues #26 and #27. Ticks mean implemented with focused tests passing; live proof is stated per item.

- [x] Retention per drive: latest 10, 1 per day for 7 days, 1 per week for 8 weeks, all adjustable; applied after every verified backup and on demand. Proven live against Docker Hub through the production sync service with two synthetic drives in one repository: only the first drive's old snapshots were removed, the second drive's stayed, a deleted digest returned 404, and the newest snapshot restored intact.
- [x] Pruning removes only this computer's snapshots of the drive, keeps the newest verified one and any snapshot a restore is reading, deletes by digest with a delete-scoped token, verifies 404 on digest and tag, and retries failures after the next backup.
- [x] New snapshots carry a created time; older ones are dated from the Docker Hub tag list.
- [x] Automatic backup controller: on by default once signed in and the public notice is acknowledged, 1 minute after idle, hourly check, on lock, on close with pending changes (bounded to 2 minutes), on reconnect, retry 1, 5, 15 minutes then hourly, per-drive switch, shared repository `<account>/material-file-encryptor-storage` or one per drive.
- [x] Docker Hub backup page: summary line, one-time public notice, drive table grouped by repository with the tag meter (amber at 800 with Move drives to their own repositories), per-drive switch and row menu (Back up now, Restore, Prune old snapshots now, Move to its own repository, Stop or Start backing up, Open this drive).
- [x] Settings > Backup: automatic on or off, idle delay, periodic check, back up on lock, repository layout, default repository, retention numbers.
- [x] Packaged-app proof with real drives against a test repository: automatic backup after a change, pruning, Remove this drive's backups (own tags only, others untouched), Needs attention, and captures of the page and Settings (kept outside the repository for the README refresh).
- [x] Remove this drive's backups from the row menu, with the exact tag list, Copy list and a host-side check that every tag is the drive's own.
- [x] At most one Docker Hub pull per backup (HEAD listing and a verified snapshot cache), after a live run exhausted the account's hourly pull limit.
- [ ] Back up while the app is closed (needs the scheduled task decision; shown disabled).
- [ ] Drives backed up from another computer shown read-only in the table, Rename label, a size column, the status bar backup text (it still shows the older sync wording), and the older Docker Hub panel text below the table that still describes one repository per drive and an hourly sync.
- [ ] Command palette entries for Back up now and Prune old snapshots now.

## Share a file through Docker Hub, 2026-11-17

Branch `ai/feature/20261117-share-via-docker-hub`. Ticks mean implemented with focused tests passing; live proof is stated per item.

- [x] Chunked AES-256-GCM share format with a fresh key per share, counter nonces with a final-chunk flag, an authenticated header and encrypted metadata.
- [x] Optional passphrase wrap (scrypt N=2^17, r=8, p=1).
- [x] Strict `mfe-share:v1` command, link and command-line parsing that refuses foreign hosts and repositories and never echoes input.
- [x] Upload as a single-layer OCI artifact tagged `share-<hex>` in `<account>/material-file-encryptor-shares`, created public if missing. Proven live once with a 10-byte test file.
- [x] Anonymous receive with digest checks, name and size before saving, Save as or save into the mounted drive. Proven live once (download, decrypt and byte-for-byte compare) outside the app window.
- [x] Revoke and revoke all: delete the manifest with a delete-scoped token, then the tag, and confirm both are gone for an anonymous reader. Proven live once: the digest returned 404 afterwards.
- [x] Shared files list encrypted with protected storage, in memory only when that is unavailable.
- [x] Share, receive and list dialog in `src/renderer/features/share/`, command bar button, file right-click, command palette and New tab catalog, Shared files link on the Docker Hub storage page, information icons.
- [x] `material-file-encryptor://` link handler registered and removed by the Squirrel hooks (HKCU), `--receive` on first launch and through the single-instance handler.
- [ ] Packaged app proof: share from a mounted drive, open a link from a browser, receive into the drive, and screenshots of the three dialog modes.
- [ ] Progress for large uploads (the phase is shown; bytes are not).
- [ ] Streaming upload for shares near the 1 GiB limit (the ciphertext is currently held in memory before upload).
## Version 2 frame and pages, 2026-11-17

- [ ] Navigation tree replaces the page tab strip as the main navigation: Home, drives with their folders, offline, history, Recycle Bin, Docker Hub backup, Local tools, Settings and Help, with the Settings and Help pages as child rows. Implemented with source tests; packaged-build proof pending.
- [ ] Decision recorded: pages no longer open as tabs by themselves; the title bar keeps drive tabs and tabs opened from the New tab catalog, and Open every tab still opens every page as a tab. See design/redesign-2026-11/v2-decisions.md. Implemented with source tests; packaged-build proof pending.
- [ ] Title bar: drive switcher, search field with a `.*` toggle that hands off to the command palette, help-mode button, notifications. Implemented with source tests; packaged-build proof pending.
- [ ] Help without information icons in the desktop app: tooltip on hover and keyboard focus, accessible description, help mode inline text; the guard now checks reachable help per control. Implemented with source tests; packaged-build proof pending.
- [ ] Drive list with an inline unlock bar and the New menu (on this PC, Docker Hub, open from Docker Hub). Implemented with source tests; packaged-build proof pending.
- [ ] Home status dashboard, Local tools dense list, Settings categories with Backup and Updates, Docker Hub backup drive table grouped by repository. Implemented with source tests; packaged-build proof pending.
- [ ] New Docker Hub drive easy path with the default repository preselected; repository chooser lists each repository once and has a New repository row (public only). Implemented with source tests; packaged-build proof pending.
- [ ] Context menus fold panel layout and appearance tools into Customize. Implemented with source tests; packaged-build proof pending.
- [ ] Packaged-build captures of every page at 1440 by 900 light and dark and at 360 px, compared with the boards, replacing the README captures.
- [ ] Automatic backup, backup on lock, retention, pruning, the tag meter and moving a drive to its own repository. Implemented with tests; see "Seamless Docker Hub backup and retention" for the live proof state.
- [ ] Remove the filter field and regex button from context menus while keeping type-to-filter.
- [ ] Per-drive size, snapshot count and last-opened figures in the drive list and Home.
- [ ] Share, Receive and Shared files pages (separate lane; the tree shows Shared files when that feature registers).

## Docker Hub drives without folders, 2026-11-17

Branch `ai/feature/20261117-docker-hub-drive`. Ticks mean implemented with focused tests passing against a fake registry; nothing here has run against a real Docker Hub account except the sign-in relay.

- [x] Create a drive: On this computer or Docker Hub; Docker Hub shows no folder picker and the host allocates per-drive storage and cache folders (owner-only where the platform allows).
- [x] Guided Docker Hub sign-in inline in the flow. The relay fix makes Docker 29 print its device code (proved with the real `docker.exe`, then cancelled).
- [x] Repository picker with search and the shared regex builder, All, Has drives, Empty, Public and Private filters, visibility, last pushed, size, drives found, per-row errors, progress, Refresh, keyboard navigation.
- [x] Auto-detect drives per repository from verified snapshot configs, with the drive name as an optional manifest annotation on new snapshots.
- [x] Create runs folders, create and mount, repository, destination with an hourly schedule, first sync; a later failure keeps the drive and retries only that step.
- [x] Open from Docker Hub: drive cards, latest snapshot preselected, automatic restore folder, Advanced: choose folder, unlock, schedule off.
- [ ] Live Docker Hub: namespace listing endpoint for organizations, tag listing, pull-token restore against a real account.
- [ ] Packaged app proof of both flows and screenshots of the new dialogs.
- [ ] Share the picker with the existing Docker Hub storage page (the backup page still has its own naming fields).
- [ ] Manual repository entry for a repository outside the signed-in account's listing.

## Split storage and mirrors, 2026-11-17

Branch `ai/feature/20261117-split-storage-core` (engine, host, desktop process). Ticks mean implemented with focused tests passing.

- [x] Native read path: placement.json, folder shares and folder mirrors copied into the cache and authenticated, registry parts fetched through the `hydratePart` pipe event, a clear message naming an unplugged location.
- [x] Placed parts count as present for history, publication, snapshots, packing sizes and cache eviction.
- [x] Planner (weighted rendezvous hashing, copies, caps, path-rule pins), mover (verify-then-delete, resumable, cancellable), Safety backup on by default, Bring everything back.
- [x] Folder and registry locations, folder and registry mirrors, desktop IPC and the locked-folder lease.
- [ ] Packaged app proof: apply, hold, retry and bring back on a real drive, and reading a moved file through the mounted drive.
- [ ] Live Docker Hub: registry share upload, read-back and hydration, registry mirror publish.
- [ ] Native drive-type query for removable drives (currently a heuristic).
- [ ] Moves while the drive is unlocked (currently refused; the drive must be locked).
- [ ] Locked-folder images and registry backups of a split drive (currently refused while parts live elsewhere).

## November 2026 redesign and required features, 2026-11-16

Design canvas: `design/redesign-2026-11/`. Integration branch `ai/feature/20261116-redesign-integration`, pull request #20. Ticks below mean implemented in source with focused tests passing; nothing here is yet proven in the packaged or installed app.

- [x] Check in the design canvas (ten boards on six category pages, each with accent and motion tweaks and a sticky note), rendered frames and the review.
- [x] Dense three-pane workspace shell: drive tabs in the title bar, command bar, folder tree, sortable table, inspector with part map, versions and backup status, transfers strip, status bar, unlock inside the drive tab.
- [x] Narrow window parity: minimum width 360 px with a parity check that fails if a wide-screen action is unreachable at 360 px.
- [x] High contrast, text size 90 to 200 percent and row density settings.
- [x] Token-driven motion layer, the animation and transition editor (profiles, speed, master switch, per-kind controls, easing editor, JSON import and export) and installation success and failure takeovers.
- [x] One-click public Docker Hub backup of current drives (ciphertext objects only, repository created as public when missing, hourly sync with 15 minute retry) and the guided sign-in fixes.
- [x] Sound effects with a Settings switch and volume, wording drop outcome cues, and the New tab catalog with its own search and regex builder.
- [x] Regex builder modes (Create, Analyze, Test, Replace, Split, Grep, Debug, Library, Use, flavours) with a topic coverage inventory.
- [x] Base64 toolkit, live charts, screen recording, sketch board, type generator, virtual disk manager and Minecraft world generator.
- [x] Refreshed required-feature inventory, low stimulation, monetization disclosure, dim sum catalogue, late info icons, collapsible filters, bulk actions and Settings palette coverage.
- [x] Documentation site: task-led home and library, article reading layout, cross-article search with regex, motion with reduced-motion fallbacks, public motion editor, features page, interactive examples, sound cues, wording drop, sitemap and print styles.
- [ ] Packaged and installed app proof of every item above, with current screenshots replacing the README captures.
- [ ] Live Docker Hub sign-in, public repository creation and first sync against a real account.
- [ ] Background sync while the app is closed (needs a decision: it would register a Windows scheduled task).
- [ ] Real virtual disk operations (need administrator consent) and a real Minecraft data generator run (needs Java).
- [ ] Type generator inputs beyond JSON and JSON Schema; drawing contract items beyond the eight tools; regex builder topics marked partial or unsupported in its coverage file.
- [ ] Split the legacy site.css into the new css/ files and update the tests and contract that read it.
- [ ] Deployed documentation site verification and a normal release built from this branch.

## Feature inventory refresh and comfort features, 2026-11-16

- [x] Extend the required feature inventory with twelve entries (action sounds, live charts, extension support, Base64 tools, type generator, virtual disk manager, world generator, drawing, animation editor, paired hosted forms, three delivery forms, job document wording). Each row is unverified, partial or missing and none is marked implemented.
- [x] Record specific not-applicable reasons per surface in contracts/feature-delivery.json.
- [x] Delivery forms: the paired hosted forms (a Docker-hosted web app and an appliance OS image) and the three-delivery-forms duty do not apply. This product is a Windows drive built on WinFsp with a native .NET engine and a desktop shell, which cannot run inside a Linux container. The desktop build is its only delivery form. This is a recorded decision, not a gap; revisit only if a container-capable core is ever split out.
- [ ] Installation takeover: no contract text was found in the local feature catalogue, so it is not inventoried yet.
- [ ] Every row above still needs built-application interaction proof before any status can become implemented.

## Installed product icon repair, 2026-10-17

- [x] Reproduce the default framework icon in installed executables and shortcut references.
- [x] Generate reproducible multi-resolution product icons and wire desktop windows and tray.
- [x] Verify final Squirrel Setup and embedded updater branding, auxiliary resource preservation and unchanged payload bytes after reassembly.
- [x] Run both exact build entrypoints successfully at ca91b020 and verify all 909 extracted package files.
- [x] Verify the local packaged window's native icon handles and preserve a genuine source-bound initial-state capture.
- [x] Verify accepted 1.823.1 in the ordinary user installation: 910 payload files, four opened physical paths and existing-Explorer Desktop/Start menu shortcut targets. Installer exit 0 recovered separately; original continuous observer remains failed.
- [ ] Resolve release-source versus verifier-checkout binding before promoting the ordinary-installed capture; separate recovery is recorded, original observers remain failed.
- [ ] Inspect rendered installed taskbar/tray/Explorer icons and complete a disposable fresh-install acceptance run.
- [ ] Complete final archive-backed branch retirement; retain divergent history and three checkouts holding unique ignored evidence.

## Release package re-proof fixes, 2026-10-16

- [x] Lock an element panel stays inside the window and keeps its action row visible (source overlay in the packaged runtime, hidden desktop).
- [ ] Local profile setup message on the release package: not reproduced, hardening only. Repeat on a real release package.
- [x] Refused wording file is a transient notification that clears on view change and after a successful apply.
- [x] Compact information icons with a 44 pixel hit area.
- [ ] Promote refreshed captures of these surfaces into the README after the next release package run.

## Inventory: wording drop and private delivery, 2026-10-16

- [x] Track the wording drop and private packaged-delivery identities in the required-feature inventory (109 families per surface) with an honest verdict on each surface.
- [ ] Prove the wording drop on an installed build: drop a valid file, refuse an invalid file, reduced motion, screen reader announcement and restart persistence, on the desktop app and the browser extension.

## Information icons and setup guide, 2026-10-16

- [x] Track the information icon and setup wizard identities in the required-feature inventory (107 families per surface) with an honest verdict on each surface.
- [x] Give every control in the desktop shell markup, the website home page and preferences dialog, and the extension popup and workspace an information icon with a control-specific explanation, guided steps and an isolated sample.
- [x] Add a guard test that removes the icon, the target binding, the keyboard action and the contextual panel one at a time and requires each to fail, plus markup-scanning coverage tests for each page.
- [x] Add a desktop setup guide with real actions, progress, Back and Next, skipping, saved progress, keyboard movement and three language modes.
- [ ] Give the controls that feature modules create after start-up (file rows, history and recycle rows, access, converter, local models, server manager, storage, updates, status, and the extension notes, tickets, models, publishing, servers and converter panels) their own icons.
- [ ] Capture the icons and the setup guide from the installed build in the language, theme and scale matrix; none is recorded.
- [ ] Run the setup guide on a real device: install the driver, create and unlock a drive, and show a pairing code.

## Website usability, 2026-10-15

- [x] Independently review the scoped navigation, localized search, and article-reading design.
- [ ] Implement and verify responsive navigation, repeated section links, localized preference search, and article spacing in the staged website.
- [x] Publish the initial modernization and translation correction through `75d3ce3`; verify all 326 live files and the exact repository homepage.
- [ ] Rebuild and verify the preserved compact-grid correction; finish the five remaining narrow bilingual tuples and article/1100-pixel probes.
- [ ] Repair and verify palette focus restoration after its launcher is collapsed (7 of 8 staged interaction checks pass).

## Material conversion sweep, 2026-10-14

- [x] Replace hand-built section tabs with Material tabs in the converter, local models and file details (hidden-desktop captures, English, light theme).
- [x] Move clear actions inside workflow and local access fields as trailing icon buttons.
- [x] Label selects on the select itself and remove duplicated external labels.
- [x] Replace native disclosures in the document workflow filter with a Material text button.
- [x] Replace tab-strip scroll glyphs with chevron icon buttons.
- [x] Explain update reasons in words and show the unsigned warning as a Material card.
- [x] Render application message boxes as Material dialogs in main-owned windows with a nonce-bound response (real consent prompt captured and cancelled with no change).
- [x] Stop read-only requests from holding the application open at exit.
- [x] Name the unfinished work in the shutdown prompt and keep workflow reads out of the shutdown guard (idle startup closes at 8, 15 and 22 seconds with no prompt).
- [x] Confirm the outlined select width, documentation active pill and workflow chevron in a rebuilt capture.
- [x] Capture all 19 views in light, dark, Cantonese and bilingual at 150 percent display scale, and the consent dialog in light and dark (main 2a9cb38).
- [ ] Capture at 100, 125 and 200 percent display scale (changing the host display scale is an owner action).
- [x] Fix the bilingual "All tabs" label, which is clipped in the tab strip (bilingual capture, build c341036c).
- [x] Use one bilingual separator: the converter, local models and image transform copy now use the middle dot like the rest of the application.
- [x] Make Material dialogs follow the in-app theme setting instead of the system colour scheme.
- [x] Show main-process dialogs in the interface language: Cantonese and bilingual copy for every reviewed prompt, labelled detail lines keep their values, prompts written bilingually show one language in single-language modes (credential prompt captured in English, Cantonese and bilingual).
- [ ] Capture each remaining message box individually (licence, pairing, import, update); the credential, consent and shutdown prompts are captured.
- [x] Browser extension workspace, ninth batch: https-only links in notes that open without referrer or opener, and a plain statement that nothing is for sale (headless browser captures).
- [x] Dim sum catalogue in the extension: loaded from GitHub only on request (owner decision), with the page policy allowing just the two catalogue hosts, search, honest illustration labels and missing states, and a local list (headless browser run against the live catalogue).
- [x] Browser extension workspace, eighth batch: narration through the browser speech engine, local support tickets with bounded attachments and reviewed diagnostics, and screen recording that saves only after a privacy review (headless browser runs with trusted input; recording used a synthetic surface).
- [x] Browser extension workspace, seventh batch: the complete documentation catalogue readable offline with search, internal links and Cantonese articles; native messaging documented as having no HTTP API (headless browser captures with trusted input).
- [x] Browser extension workspace, sixth batch: scheduled theme and language changes with time zone, clash refusal and missed-change recovery; all-or-nothing personal wording that touches interface copy only; bundled Noto Sans checked against the font receipt with no external font requests (headless browser checks).
- [x] Browser extension workspace, fifth batch: a Notes tab with an empty-page editor in a three-step side-sheet form (inline validation, Back, recoverable draft, focus return), and bulk export and confirmed bulk delete with per-note results (headless browser captures with trusted input).
- [x] Browser extension workspace, fourth batch: manifest icons at 16 to 128 pixels in the application green (site favicon recoloured to match), a type- and size-checked local logo, local focus, reduced stimulus and guided attention modes, and the exact documentation link (headless browser captures).
- [x] Browser extension workspace, third batch: local product name, contrast-checked accent colour with opacity, recent changes with restore and confirmed clearing, collapsible changelog filters and version 2 to 3 settings migration (headless browser captures).
- [x] Browser extension workspace, second batch: validated changelog exports, setting explanations, a deliberate reset confirmation, Alt+1 to Alt+4 tab shortcuts and end-aligned dialog actions (headless browser captures).
- [x] Browser extension workspace: Material tabs with panel motion, an offline changelog with filtering, build source details, a Ctrl+K command palette and complete derived colour roles (headless browser captures of the staged extension; installed acceptance not claimed).
- [x] Integrate the sweep into main.
- [x] Refresh the README with current desktop captures and provenance.
- [x] Seat the local access fieldset legend inside its outlined card (capture, main 862444b).
- [x] Complete the Material colour roles (secondary, tertiary, inverse, error container, highest and lowest surfaces) from the theme, so focus rings and other component states no longer fall back to the baseline purple scheme (dialog capture).
- [x] Animate the remaining state changes: the navigation rail fades between destinations, table rows fade between hover and selection, and guidance panels expand in; reduced motion disables each (live computed styles read from the built application).
- [x] Let data table header rows reach the right outline by dropping the reserved scrollbar gutter (History capture, main 4a30e82).
- [x] Let workflow document name and content fields span their column (capture, main a36600b).
- [x] Keep converter, local model and server preparation buttons at their own width instead of stretching across the grid (converter capture).
- [x] Place guidance information buttons in a trailing column beside the field, action or search they explain; an open guidance panel takes the full row (personalization captures, closed and open). Tab guidance stays aligned above its tab, since a tab cannot contain a button.

## Current preservation boundary

- [x] Integrate independently reviewed focus correction and preserve its measured limits.
- [x] Preserve all four current task branch tips on the remote.
- [ ] Repair reset final authorization at the writer-owned persistence boundary.
- [ ] Resolve the later renderer failure and obtain an uninterrupted full sequence.
- [ ] Verify the pending release producers and remaining installation lifecycle.
- [ ] Complete eligible cleanup after all preservation and execution requirements permit it.

## Verified focus repair

- [x] Restore the complete table keyboard-focus ring above sticky headers, with independent review and real English light/dark captures at both desktop sizes.
- [ ] Complete other language, display-scale and populated-state acceptance.

## Resumed source-bound delivery

- [x] Repair producer-tag retention for promotion retries and independently verify exact provenance admission.
- [ ] Verify authenticated promotion on the repaired source.
- [x] Verify downloaded v1.472.1 asset hashes, package CRC and866 extracted payload files.
- [ ] Finish native reset authorization/recovery review, full-ring capture and original renderer sequence.

## Explicit preservation closeout, October 14

- [x] Preserve unfinished focus and native reset candidates on their own remotely verified branches.
- [x] Record independent reset authority/recovery defects and the remaining focus top-edge occlusion.
- [ ] Repair and independently verify those defects before integrating the unfinished candidates.
- [x] Verify complete archive, private evidence preservation and exact eligible ancestry.
- [ ] Remove only eligible task-owned candidates through an approved route; the attempted removal was rejected before execution, so all remain.
- [x] Publish and verify the 64-image public gallery, retaining explicit candidate and historical limits.

## Current complete-interface implementation

- [x] Independently review exact interpreter redirector admission at 8f558657, with 17 focused checks and causal negative coverage.
- [x] Register its English/Cantonese documentation, 935 concrete declarations and 224 public routes; 16 focused documentation checks pass.
- [x] Repair and independently review confirmation close ownership and asynchronous Cancel focus with causal source checks.
- [ ] Complete the unchanged full renderer sequence, including release-dialog Escape, without extending deadlines.
- [x] Integrate independently reviewed browser mediation and five composition hosts with registered documentation.
- [ ] Complete production authentication composition and source-bound visual acceptance.
- [x] Independently review and register extension assessment ownership and validation while preserving all 210 historical rows; 33 combined checks pass.
- [ ] Complete remaining feature groups, current builds, native outcomes, three-surface visual matrix and current publication.
- [ ] Verify fresh installation/removal only with safe isolation; preserve the existing installation.

## Reviewed guidance source integration

- [x] Retain the finite28-pair fixture, causal prelaunch ordering and exact radio-action source checks, with independent reviews.
- [x] Record actual History alert, radio/open and offline observations with their partial source-renderer boundaries.
- [ ] Complete the remaining renderer actions and responsive loops under the unchanged deadlines; the current whole case still times out.
- [ ] Verify genuine complete alert captures and the full native/installed/visual matrix.
- [ ] Pass the exact combined root build, verify current package/release/live documentation and deliver completed source to main.

## October 13 documentation publication correction

- [x] Preserve the exact f1 root-build failure and skipped packaging/publication result.
- [ ] Review exact two-image registration, byte-preserving staging and negative admission checks.
- [ ] Pass the corrected exact root build and verify its source-bound output.
- [x] Independently review the finite synthetic bridge and both actual callbacks' causal prelaunch checks at8650.
- [ ] Complete the pinned actual renderer run with unchanged assertions and verified owned closure.
- [ ] Complete main integration, release bytes and live documentation delivery without inheriting older runtime verdicts.

## Current combined-suite repair, October 13

- [x] Preserve the actual 1,733-test non-green result and separately verify the missing declarations, translated inventories and current wizard fixtures.
- [x] Independently review exact interpreter-role source admission and verify positive and negative checks without relaxing default caller identity.
- [ ] Run actual source-bound renderer interactions and verify owned closure after the admission repair.
- [ ] Integrate and run the reviewed diagnostic entrypoint with exact package, verifier and lifecycle identities.
- [ ] Promote genuine current captures, verify deployed documentation and integrate completed work into main.

## Active continuation, 2026-10-12

- [x] Integrate reviewed permission-launcher retirement and fixture repairs through f0d95; all four original focused failures are corrected.
- [x] Verify exact-source normal releases 96dd/v1.403.1, f0d95/v1.404.1 and 80f6/v1.405.1.
- [x] Verify all 234 live documentation files against the 80f6 deployment archive and the exact About homepage.
- [x] Repair the malformed article byte at e7099d37, verify strict UTF-8 and both article hash bindings, and preserve unchanged translation and history.
- [x] Verify the e7099d37 complete deployment archive, all 234 live files, strict UTF-8 article bytes and exact About homepage at the recorded observation.
- [x] Preserve native 18f98d53 with remote proof, 25 component checks and independent source review; keep it separate from main.
- [x] Complete exact native r7 build and installer production with exit 0, natural job settlement and 764 ZIP/665 payload/5,718 ASAR entries with zero rejected.
- [ ] Execute real source-bound native behavioral acceptance; successful production does not establish runtime isolation.
- [x] Record actual converter d6e3 admission accepted=false, BEHAVIORAL_PROBE_FAILED/provider-probe, root exit 1 and natural closure (10 total, 0 terminated).
- [ ] Implement and execute the planned minimal typed diagnostic; the omitted failed subpredicate remains unknown, with no input or hex sanity reached.
- [x] Preserve reviewed GUI merge 04bf6c25 with exact parents 9d3b0130/07a9d286 and 34 focused source checks.
- [ ] Complete the frozen 04bf6c25 producer started 2026-10-12T22:58:04.8123288Z; package/runtime pending.
- [ ] Review and accept the in-progress offline-populated source unit separately.
- [ ] Complete review and full verification sweep for the canonical instruction native selector/compiler unit; recovery 259/main b81 is preserved.
- [x] Independently review GUI source 8659 with 36 focused checks; retain source-only scope.
- [ ] Resolve 74 addressable design gaps and verify actual GUI targeting, focus, dismissal, persistence and restoration.
- [ ] Complete 89 states × 2 viewports × 3 languages × 2 themes × 4 scales: 4,272 visual tuples, currently zero accepted; 22 routes declared and 67 providers unavailable.
- [ ] Complete applicable behavior, localization, persistence, documentation and runtime acceptance across 105 families and 210 rows.
- [ ] Resolve the historical incomplete broad result: 870 passed, 29 failed and 40 skipped.
- [ ] Verify accepted-channel installed update, ready/Later/restart continuity and rollback at the authorized safe boundary.
- [ ] Keep initial installation, removal and real-data migration deferred and unticked.
- [ ] Obtain the unavailable archive destination, verify a fresh archive and complete ownership/preservation/remote/ancestry proof before deletion.

## Historical preservation record

## Preservation closeout, 2026-10-12

## GUI reconciliation, 2026-10-12

- [x] Reconcile preserved interface source with current main and retain both histories. Source checks only.
- [x] Parameterize owned context activation for separate Enter and Space observations with bounded key admission.
- [ ] Independently review the merge and complete frozen production plus the startup/context/persistence acceptance sequence.
- [ ] Complete remaining visual matrix and physical display-scale evidence; no new tuple is accepted by this reconciliation.

- [x] Stop new implementation and retain the proposed next-phase sequence in HANDOFF.md.
- [x] Verify accepted source 5f76e81, normal v1.400.1 publication/promotion, downloaded release hashes and delivered package inspection.
- [x] Verify clean local main branches and retain historical remote branches and private evidence.
- [ ] Resume converter sandbox capability repair, then platform-correct verification and reviewed GUI integration.
- [ ] Obtain the required verified off-disk archive before any qualified deletion; no deletion occurred in this pass.
- [ ] Complete installed lifecycle and full GUI/feature-matrix acceptance.

## ASAR integrity inspection, 2026-10-12

- [x] Reproduce same-length packed and unpacked corruption passing the previous length-only inspector.
- [x] Validate content hashes, block hashes and metadata; independently check unpacked file type and length, including empty files.
- [x] Pass eight focused synthetic regressions after four new tests failed before the repair; complete independent bounded source review.
- [x] Retain exact-source Windows production and released-byte verification separately from installed lifecycle acceptance: source 5f76e81, release v1.400.1.

## Current preservation pass

- [x] Preserve reviewed interface source e1891f08 and original task tips on their remote branches.
- [x] Record exact e189 build exit0 and interrupted installer with unavailable terminal proof.
- [ ] Complete final installer, current interaction and89-state/4272-tuple visual acceptance.
- [ ] Complete combined JavaScript verification and diagnose four synthetic password-verification failures.
- [ ] Verify complete archives, safe ignored-evidence preservation and exact cleanup ancestry.

## Active redesign acceptance, 2026-10-11

- [x] Independently verify and publish the native 80 MiB storage unit at main f6990e24 and normal release v1.275.1.
- [x] Complete exact build.bat /s and build-installer.bat /s at dc498289; verify 963 archive entries and 861 extracted payload files.
- [x] Independently review the measured registered-button reset and live-announcer source repair; observe focused red/green regressions. Source acceptance only.
- [x] Verify the held-handle quiet observer native smoke and normal owned closure; retain the original parser rejection separately from the reviewed corrected verdict.
- [x] Preserve the exact unsuccessful 7192b4c build result, omitted installer phase and normal owned closure. This does not certify production.
- [x] Independently review context/access fixture source, causal negatives, restoration and merged producer composition. Packaged acceptance remains pending.
- [x] Complete reviewed quiet production at 375373a through both exact entrypoints, actual exits, package validation and owned closure.
- [ ] Rebuild and verify the newer context-provider and startup-readiness repairs.
- [ ] Complete combined JavaScript verification. Current 375373a result: 1326 passed, 23 failed, 24 skipped. A later bounded run had 49 passed and four password-verification failures; it does not replace the combined verdict.
- [x] Observe genuine startup/Help frame and real composed-target context dismissal by Escape, outside pointer and navigation at 375373a. Diagnostic evidence only.
- [ ] Verify repaired startup, working appearance/lock actions, persistence, live announcement behavior, full button geometry and all registered controls in a fresh rebuilt runtime.
- [ ] Complete 89 states across 4272 visual tuples, plus separate physical DPI proof. Zero tuples are accepted.
- [ ] Complete applicable finite-ledger behavior, including the full interactive server manager and protected complete-reset transaction.
- [ ] Resolve actual main-runtime cryptographic comparison with exact process ownership evidence.
- [ ] Real-data migration is deferred by the user while the existing drive remains mounted.
- [ ] Initial installation and removal remain deferred. Automatically update the existing installation after an accepted release, preserving mounted work and verifying the installed version.
- [x] Verify the complete 30-checkout source/admin archive and separate 273-file private announcement copy at main97a87c2.
- [x] Assess exact cleanup ownership and ancestry; retain every candidate because unclassified ignored data, incomplete work or uncertain ownership prevents deletion. No deletions performed.
- [ ] Classify remaining ignored runtime evidence and verify archive cloud synchronization before a future qualified cleanup.

# Storage packing implementation, 2026-10-11

- [x] Implement 80 MiB defaults, durable snapshot packing, resumable queue and generation-aware pause/resume.
- [x] Verify bounded history batches, authenticated content, concurrent mounted writers, reopen and normal teardown on synthetic data.
- [ ] Migrate the explicitly requested existing drive after active copying and conflicting ownership end normally.
- [ ] Complete the separate GUI, documentation, package/release and installed-lifecycle acceptance boundaries recorded in the active plan. Initial installation and removal remain deferred. Accepted-release updates of the matching existing installation are authorized at a safe boundary, with actual installed-version verification.

# Final source preservation, 2026-10-11 UTC

- [x] Preserve exact property repair0e7b717 on its owning branch with remote proof; two source reviews and focused mounted regressions pass.
- [x] Preserve incomplete capture diagnostics3fd3fb7 on its owning branch with remote proof; keep it unmerged.
- [ ] Implement and verify the capture attempt/result markers in a later authorized implementation session, then rerun exact-source genuine scenes.
- [ ] Verify a fresh complete source/admin archive and separately inventoried private images. Prepared machinery is not a backup; no deletion qualifies.
- [ ] Complete separate public-gallery source/hosting/image verification or preserve its exact blocker.
- [ ] Resolve the historical99e07c8 source-history publication finding through an explicitly authorized route; current editable surfaces are corrected.

# Preservation closeout, 2026-10-11 UTC

- [x] Rewrite README opening with independently accepted v1.259.1, exact evidence boundaries and retained historical records; all 31 local references exist.
- [ ] Finish atomic property/capture source review and preserve every coherent owning branch; do not integrate incomplete work.
- [ ] Verify final main remote proof, source archive and separate ignored-image preservation before processing any deletion candidate.
- [ ] Complete the one reviewed public capture-gallery lane, or record its exact publication blocker.
- [ ] Resume full pure Material Design 3, unique guidance/Clear, complete editor/motion, 105-ID/210-row and installed lifecycle acceptance after this user-requested closeout. The full goal is not complete.

- [x] Independently review native observer standard-input compatibility and actual bounded installed-reader restoration/invalid-input checks; parent2reader+3journal cases pass. Nonlaunch source proof.
- [ ] Create fresh repaired-source native plan/admission and observe actual startup/update readiness/graceful closure without old-state reuse.

- [x] Independently review and integrate registered logo Fit/Reset plus detached-direct lifetime repair, with observed old-red/fixed-green mounted negatives. Source only.
- [ ] Convert remaining logo upload/focal controls and verify actual logo keyboard/accessibility/pixels.

- [x] Independently review source-only ten-scene capture prerequisites, including empty locked history and original nonmodal appearance actions.
- [x] Verify exact5e63 complete live delivery:227files/8698references/163articles/fullwiki/About, including new paired history content.
- [ ] Execute/inspect changed-source history and appearance scenes; repair actual unavailable/occluded states without injection.
- [ ] Integrate reviewed native stdin compatibility repair and run distinct source-bound admission/observation; retain prior unknown launch/closure receipts.

- [x] Independently review and integrate registered appearance action/Close source with original bindings, locks, rejection and focus semantics. Source only.
- [ ] Convert remaining appearance state-tab anatomy, typed fields/uploads and nested controls; verify genuine appearance keyboard/accessibility/pixels.

- [x] Independently review history registered-control source and red-before/green-after selection/session/away-back regressions;10 mounted checks pass.
- [ ] Verify genuine history keyboard/accessibility/pixels, remaining date/search controls and deployed new history articles.

- [x] Inspect exact6d016f7 genuine six-scene capture including registered selects, textfield, sliders and checkboxes; verify raw hashes and owned cloud closure.
- [x] Independently review supported host caption-wrap source repair and additive private-safe label measurements.
- [x] Inspect exact0df identical English320x844/DPR1dark recapture: full reset caption across two lines, matching label geometry and raw/closure hashes. Other tuples remain pending.

- [x] Independently review shared genuine Material select/slider source, supported option initialization, numeric precision and noncancelable late-lock negatives. Source only.
- [x] Verify exact940 raw capture hashes and complete cloud closure, while retaining its missing textfield/checkbox pixel coverage.
- [ ] Execute and inspect new exact-control scenes, actual select menu/slider keyboard/accessibility and full responsive matrix.

- [x] Independently review and integrate supported shared semantic text/password/URL/number/checkbox adapters, preserving original callbacks, clear rollback and secret-help privacy. Source only.
- [x] Inspect genuine source127e English320x844 navigation captions and Appearance light/dark pixels with independently verified raw hashes and complete cloud closure.
- [ ] Verify real component labels, keyboard/validity/focus behavior and current adapter pixels.
- [ ] Convert remaining select/range/date/time/color/file/search, public shell and nested editor controls to genuine registered Material components.
- [x] Verify exact127e complete live delivery and discover the separate workspace entry missing from179/180 font links.
- [x] Independently review the workspace local font-link source correction.
- [ ] Verify updated180/180 live linkage, current compact-caption/font pixels and actual font decoding/glyph identity.

- [x] Integrate reviewed concise localized navigation-caption source, preserving full accessible names.
- [x] Independently review declarative local font linkage for website home and desktop initial entries. Source only.
- [x] Independently review and integrate generated article/category/wiki initial font linkage with actual route-output negatives. Source only.
- [ ] Verify current live assets and inspect fresh font/caption/action pixels.

- [x] Independently review genuine registered shared action buttons and original-operation/lifetime consumers. Source acceptance only.
- [x] Verify genuine source2f59 Appearance light-to-dark interaction and palette tuple.
- [x] Repair navigation caption truncation and inspect genuine127e and940 English320x844 pixels. Other languages/scales remain pending.
- [ ] Complete initial font registration/decoding, native field/select/public-shell conversion and full pure Material Design 3 matrix.

- [x] Independently validate corrected-source raw capture integrity while recording its missed requested scene.
- [x] Review stable-target, separate-navigation and post-rerender current-control capture mechanics. Source only.
- [ ] Run the corrected producer against exact2f59 static bytes and inspect actual navigation/Appearance/dark pixels.
- [ ] Replace remaining native visible preferences controls with registered Material adapters and preserve original operation semantics.

# Preserved native contribution integration, 2026-10-11 UTC

- [x] Independently prove all four preserved verifier patches already have exact equivalent source in main.
- [x] Resolve ancestry merge without changing the implementation tree or newer build/workflow additions.
- [x] Correct historical compiled synthetic evidence in verifier documentation.
- [ ] Complete current installed/native/GUI acceptance and current full preservation before qualified cleanup.

# Confirmed preferences presentation repair, 2026-10-11 UTC

- [x] Reproduce the reported visible preferences mismatch with normal controls in genuine source-bound capture38142263991.
- [x] Independently trace missing shared palette/font authority and guidance-expanded tab composition from actual visible measurements.
- [x] Independently review and integrate palette/font/registered-tab source repair, stable accessible associations, optional per-tab guidance and five-column alignment. Source acceptance only.
- [ ] Rebuild and verify genuine corrected source-bound pixels and the complete responsive/language/theme/scale matrix.
- [ ] Complete all language/theme/viewport/scale tuples, full210surface acceptance and installed lifecycle.

# Latest capture and wiki delivery, 2026-10-11 UTC

- [x] Integrate independently reviewed explicit full-Chromium binding into main4cd and pass focused launch/inventory/translation checks.
- [x] Import complete wiki0375 with exact raw hashes and pass 18 publication checks. Deployment pending.
- [ ] Produce genuine preferences images. Changed-source capture38141498203 failed with sandbox-rejection/SIGABRT, no PNGs.
- [ ] Verify a supported sandboxed hosted route, inspect actual pixels and repair the demonstrated preferences mismatch.
- [ ] Complete pure Material Design 3, full feature and installed lifecycle acceptance.

# Current appearance and capture boundary, 2026-10-11 UTC

- [x] Reconcile GOAL.md historical preview checks with current unfinished completion criteria.
- [x] Verify normal v1.221.1 exact 7af package, promotion and complete live content.
- [ ] Integrate independently reviewed explicit Chromium launch binding and inspect a changed-source raw capture. First run 38140563614 failed at startup without pixels.
- [ ] Repair the preferences visual mismatch and prove pure Material Design 3 on every visible surface.
- [ ] Complete all 210 surface rows, installed lifecycle and full settings/editors/motion/server workflows.

# Genuine capture route, 2026-10-11 UTC

- [x] Independently review source-bound raw capture production, bounded observations, truthful unknown states, pinned bootstrap and five-job inventory negatives. Source acceptance only.
- [x] Verify normal v1.219.1 package bytes, exact current-main promotion and full 223-file live documentation delivery. Installed and rendered acceptance remain separate.
- [ ] Execute the manual frozen-artifact capture and inspect real preferences pixels and computed styles.
- [ ] Repair the evidence-backed preferences mismatch and prove pure Material Design 3 throughout all 210 complete-surface rows.
- [ ] Finish original installed lifecycle, full editor/motion/settings and four-target server acceptance.

# Typed transition source, 2026-10-11 UTC

- [x] Independently review and integrate explicit version 2 transition-property endpoints, portability, original mutation authority and shared preview resolution. Source acceptance only.
- [ ] Complete per-property timing, full timelines, motion paths and actual interpolation acceptance.
- [ ] Verify this main integration through cloud production and independent release/documentation readback.
- [ ] Collect genuine preferences pixels and prove pure Material Design 3 across all 210 complete-surface rows.

# Updater and image integration, 2026-10-11 UTC

- [x] Independently review image source and updater ancestry admission, preserving original persistence, locks and history. Source acceptance only.
- [x] Implement serialized main-only default promotion, executable resolution, explicit job dependencies and meaningful workflow omission checks. Cloud execution remains unverified.
- [ ] Verify combined main delivery, exact cloud entrypoints, independently downloaded new release assets and live documentation.
- [ ] Diagnose and repair the mobile preferences mismatch from genuine source-bound pixels and computed styles.
- [ ] Prove pure Material Design 3 across every visible surface and all 210 complete-surface rows.
- [ ] Complete installed corrective installation, removal, startup, automatic update ready/Later and native restart.
- [ ] Finish full editor, animation/transition, optional guidance and four-target server workflows with real interaction evidence.

## Verified color/server delivery and typed motion, 2026-10-11 UTC

- [x] Deliver source9fa as normalv1.212.1 with independently downloaded package and complete live-content acceptance.
- [ ] Deliver reviewed typed-motion source through main cloud production and genuine rendered acceptance.
- [ ] Complete and wire the typed image crop/fit/focal inspector through original history and locks.
- [ ] Prove pure Material Design3 on all210 complete-surface rows with real built interaction and captures.

## Server preparation source integration, 2026-10-11 UTC

- [ ] Deliver reviewed registered preparation source and verify built runtime behavior.
- [ ] Enable all four execution targets only after owned runtime/native lease supervision and actual acceptance.
- [ ] Complete pure Material Design 3 rendered acceptance for preparation and the color editor.

## Color source integration, 2026-10-11 UTC

- [ ] Deliver the independently reviewed color foundation through main cloud production and real rendered acceptance.
- [ ] Verify and integrate corrected server preparation; all four execution targets remain unavailable.
- [ ] Prove pure Material Design 3 on every visible surface through genuine built captures and interaction evidence.

## Verified unit delivery, 2026-10-11 UTC

- [x] Deliver typed typography and optional workbench guidance source 727 as normal v1.205.1 with independent package and live-content acceptance.
- [ ] Complete rendered Material Design 3, installed lifecycle, current captures and the full 210-surface inventory.
- [ ] Complete and independently verify the color-picker and owned local server-preparation source units.

## Current source integration, 2026-10-11 UTC

- [x] Revamp README and verify exact d2 cloud/package/live documentation delivery.
- [ ] Optional workbench guidance: source and focused consumers pass; built visual and accessibility acceptance pending.
- [ ] Typography: source integrated with inherited stepping and visible enhanced-search repairs; 60 focused checks pass, cloud and rendered acceptance pending.
- [ ] Pure Material Design 3 on every visible surface: mobile preferences diagnosis and full rendered matrix pending.
- [ ] Complete the original installer/updater and all 210 surface acceptance rows.

# Current continuation, 2026-10-11 UTC

- [x] Verify exact main738 cloud production, normal v1.194.1 classification/source and all five independently downloaded release assets.
- [x] Pass all 763 archive CRC entries, 664 actual Squirrel files, exact Setup embedding and 6,242-entry package privacy acceptance for v1.194.1.
- [x] Verify exact main738 live delivery: 209 files, 6,666 internal references and exact stored homepage.
- [x] Preserve all eight working trees and Git administration in a dated verified private archive, including 150 announcement files and owner-only access.
- [ ] Verify archive cloud synchronization and preserve remaining ignored runtime evidence before any qualified cleanup.
- [x] Complete the requested README revamp at `5c5c24b`, with verified links, honest feature status, three reviewed diagrams and preserved historical evidence.
- [ ] Reconcile every current canonical feature and subrequirement against desktop and website implementation and acceptance.
- [ ] Reproduce and repair the reported mobile visitor-personalization theme, typography and navigation defect using real source-bound rendered evidence.
- [ ] Demonstrate Material Design 3 conformance across every visible nested surface.
- [ ] Complete corrective installed startup/download/ready/Later, native update/restart and removal without lowering resource or isolation requirements.
- [ ] Complete every full editor/settings/motion/guidance/server workflow and all 210 per-surface acceptance rows.
- [ ] Replace all current screenshots with genuine inspected current captures, preserving historical originals.
- [ ] Integrate each verified unit, verify its own cloud delivery and retain all unqualified cleanup candidates.

# Current integration acceptance

- [x] Verify main f8 cloud production run 38118239407 and independently downloaded normal v1.158.1, including 761 CRC entries, 663 extracted files, source/feed/privacy and unsigned checks.
- [x] Pass genuine mounted lifecycle against exact f8 product bytes with the separately cloud-compiled b516 verifier; retain exact source-specific receipt and normal process/drive/fixture absence proof.
- [x] Independently review and integrate f020 documentation/motion/guidance/server/font foundations, with 105 canonical IDs, 210 acceptance rows and 160 public routes.
- [x] Verify main acbdf10 push and exact deployed documentation provenance, all 198 files, 6,430 internal references and repository homepage.
- [x] Verify corrected main 6f cloud production and independently downloaded normal v1.190.1 : 763 CRC entries, 664 actual files, unsigned Setup embedding and zero of 6,242 privacy entries rejected.
- [x] Verify main 10bfb081 cloud run 38124909972, normal v1.192.1 publication metadata and exact live delivery of 207 files / 6,596 internal references.
- [x] Independently review native sharing lease 66b21b8, pass both exact cloud entrypoints and execute its admitted DLL across eight synthetic boundaries.
- [ ] Finish trusted server IPC/runtime admission and usable provider integration; full four-target management remains incomplete.
- [ ] Verify each subsequent integration against its own cloud source and package; earlier failures remain historical.
- [x] Reproduce and independently refute actual Framework Task success-stream pollution at 3aa6eb6, including real portable activation output shape.
- [x] Independently refute bounded download cache/replacement/junction recovery at 42ccd93; production HTTPS delivery remains separate.
- [x] Verify exact 617320a live content: 207 files and 6,594 internal references, with stable source and exact homepage.
- [x] Independently verify downloaded normal v1.179.1 package for exact d8 source, including 761 CRC entries, 663 files and zero rejected privacy entries.
- [x] Repair and independently refute installed-font mount rollback/subscription recovery and cached bundled-font cancellation; source acceptance only.
- [x] Integrate independently reviewed bundled-font build/site hooks and loaded-alias consumer admission; source/cache checks only.
- [x] Independently verify seven font outputs and five exact font/license pins in downloaded normal v1.181.1 package, bound to docs 2fea.
- [ ] Verify real browser decoding, exact rendered face behavior and controls; package presence does not establish rendering.
- [ ] Verify persistent launch observer on the intended installed candidate and the restart isolation selector before any actual native update.
- [ ] Prove installed automatic download, ready/Later behavior, active-work refusal and native update/restart without real-profile access.
- [ ] Complete every app/site/settings/editor/motion/guidance/server feature and its genuine built-surface evidence; all 210 complete-surface rows remain unverified.
- [x] Correct historical homepage labels and accessible names without changing original images/provenance; independently refute thirteen presentation mutations, with 17/17 focused integration checks.
- [x] Independently verify deployed 6f historical-label correction, 207 files and 6,596 internal references, with stable source/homepage.
- [ ] Replace every current presentation screenshot from accepted current captures, preserving historical originals.
- [ ] Finish source/default-branch delivery, release/live verification, complete preservation archive and qualified cleanup.

# Current cloud production and native acceptance, 2026-10-11 UTC

- [x] Pass both exact root entrypoints on GitHub Actions for a82 and b516, with source-bound output and no CI tests or lint.
- [x] Independently verify normal v1.148.1 downloads, provenance/tag, 761 archive CRC entries, 663 actual Squirrel extracted files, Setup embedding, unsigned status and privacy.
- [x] Verify actual v1.133.1 installation and version registration, matching all 663 installed files to source 6b.
- [x] Download the cloud-compiled b516 verifier, pass its local injected self-test and verify actual installer/renderer exclusion.
- [x] Pass genuine mounted lifecycle, descriptor vetoes, cancellation, authenticated reopen and normal owned teardown for product a82 with verifier b516; preserve the distinct-source receipt.
- [x] Integrate independently reviewed verifier-only settlement/retention and cloud delivery changes into main.
- [ ] Push current main integration, verify exact remote source and its separate cloud production verdict.
- [ ] Complete packaged GUI, installed startup and automatic-update acceptance using genuine downloaded bytes.
- [ ] Finish full settings/editor/motion/guidance and four-target server-manager workflows with built-surface evidence.
- [ ] Replace every current screenshot reference, retaining original historical provenance.
- [ ] Finish complete main integration, normal release, live documentation and preservation-qualified cleanup.

# Earlier preservation boundary, 2026-10-11 UTC

## Installation and update repair

- [x] Reproduce incomplete extraction from independently downloaded v1.122.1 and identify the stored nested ZIP boundary with the exact Squirrel extractor.
- [x] Verify the shared .NET recompression helper against the actual extractor and inspect original Setup's embedded package, updater and feed separately from installed acceptance.
- [x] Repair publication inventory omissions for the new bilingual installer article.
- [x] Complete the Deflate-writer regression and both exact root production entrypoints on 11268c2, with all 663 actual Squirrel payload files matched and source-bound preserved outputs.
- [x] Restore the current dynamic personal-wording inventory contract with no entry-count ceiling; verify both schemas accept 10,001 valid entries within byte/depth/string limits, and correct the temporary stale-rule cap.
- [x] Repair publisher JSON compatibility and verify normal v1.133.1 source/tag, five attached assets and successful run 38113069082; independent download and installed acceptance remain pending.
- [x] Verify real ASAR version/source matching and mismatch rejection in child Windows PowerShell, with framework digests independent of the Utility hash command.
- [ ] Repair missing public home/article controls directly, including language-specific tone, regex search, tabs, palette, settings and per-route contract enforcement; verify the deployed result.
- [ ] Publish version-coherent corrective packages and independently verify downloaded installation, installed launch and a real update.
- [ ] Complete preservation, verified archive and ownership-qualified branch/worktree cleanup.

- [x] Verify normal `v1.121.1` source/tag/provenance, all five independent downloads, hosted hashes, release feed, 761 archive CRC entries and renderer-archive privacy; keep downloaded execution and installed acceptance unverified.
- [ ] Update the legacy four-asset download-preparation helper for the current complete provenance inventory without weakening its safety checks.
- [x] Preserve the eight task branches and integrated source remotely.
- [x] Verify managed import, completed-file preservation, standalone cancellation and selected-file history on their recorded runtime candidates.
- [x] Verify native local-model runtime start and normal owned shutdown on `5230188`.
- [x] Preserve the final `bc3f481` root build and its exact package hashes.
- [x] Preserve all 49 private announcement originals with a separate owner-only, SHA-256-verified backup; retain source histories and every incomplete fixture.
- [x] Read back normal isolated-storage release `v1.109.1`, with its four assets and distinct source recorded; do not treat it as final-main acceptance.
- [ ] Complete the PNG decoder diagnosis; current GUI result is a native sandbox startup failure.
- [ ] Complete remaining layout configurations, physical-scale evidence and localization gaps.
- [ ] Verify model download, chat, history and export workflows.
- [ ] Finish every applicable desktop/site delivery contract; all 208 complete-surface rows remain unverified.
- [ ] Verify the latest hosted release, downloads, final live documentation and any accepted capture promotion.
- [ ] Complete the now-authorized actual installation, installed update and removal using independently downloaded corrective bytes; historical deferrals below are superseded.
- [ ] Preserve ignored evidence and prove all ancestry and archive requirements before any task cleanup.

# Current integrated workspace checklist

- [x] Record current source `1faecd9` and source-bound native receipt `3b9c5b4`, preserving historical evidence.
- [x] Verify a real 512 MiB import with full mounted SHA-256 comparison for that receipt.
- [x] Verify cancellation during a second 2 GiB import at 1,419,575,296 bytes, reopening with only the completed file and exact hash, cancelled file absent, and final lock.
- [x] Verify owned-process absence and hidden-desktop closure for that run.
- [x] Record canonical upload with 145 real entries, 17 mapped DOM checks, 17 reload checks, and a separately accepted 1,025-entry synthetic file, with no payload network transfer or export.
- [ ] Instrument cancellation acknowledgement latency and the final cryptographic block.
- [ ] Diagnose the unavailable PNG GUI decoder; diagnostic source `1faecd9` awaits a build and direct frozen-archive provider success does not prove the GUI route.
- [ ] Complete the broad JavaScript run: earlier-source result is 586 total, 564 passed, 2 failed from missing Playwright Chromium revision 1248, and 20 skipped.
- [ ] Resolve or retain the shared-instructions Windows Bash check as unverified: 84 total, 83 passed, zero failed, one unverified; separate exact Linux check passed.
- [ ] Complete every required proof dimension independently for all 208 desktop/site inventory rows, all currently unverified.
- [ ] Complete the full native-scale and language/theme interaction matrix for the final candidate.
- [ ] Installed execution, native update and removal: explicitly deferred by the maintainer, unverified.
- [ ] Finish final publication and source-bound release acceptance without substituting historical receipts.
- [x] Push and verify main `3f3e97c` through the integration owner.
- [x] Run exact build and installer entrypoints for `3f3e97c`, verifying unsigned status and archive CRC without installed execution.
- [x] Exercise four Updates controls in the real mounted GUI without exceptions; portable installation remains disabled with `INSTALLED_WINDOWS_SQUIRREL_REQUIRED`.
- [x] Verify deployment `38101869288`: 169 live files, 115 article/wiki documents, 4,662 internal references and exact repository homepage.
- [ ] Repair component extraction after release workflow `38101869261` failed without publishing a release.

# Historical source-bound checklists

# Current resumed verification

- [x] Reconcile and preserve the older documentation draft in main ancestry without replacing the later complete implementation.
- [x] Build and package source 289f1b7 through both exact root entrypoints; inspect 812 privacy entries and all 739 archive CRC entries.
- [x] Independently download normal v1.75.1 and verify all four asset hashes/sizes, actual payload privacy and archive integrity.
- [x] Preserve and inspect the unsuccessful 83-image runtime before modern-matrix entry, with separate supplemental fixture retirement.
- [x] Integrate independently reviewed upgrade-letter and fixture-retirement source repairs; pass three and 32 focused checks respectively.
- [x] Rebuild source ff244c78 through both exact root entrypoints; verify 812 privacy entries, 739 CRC entries and independently downloaded v1.87.1 assets.
- [x] Build immutable source 21e6274 through both exact entrypoints; preserve and verify package-r4 and independently downloaded normal v1.93.1, with native DLL/PDB differences explicitly retained.
- [x] Integrate independently reviewed modern-only verification and bounded startup readiness, keeping target 21e6274 and verifier 1c86e9a distinct; 41 independent focused checks passed.
- [x] Preserve terminal RRFA1q:48/48 workspace configurations,32/48 dialog configurations and13 baseline clear controls; original closure and fixture retirement passed, while the runtime result remains false after CLI_INVALID_RESULT.
- [x] Inspect all403 available originals and verify the1205-file stable copy; retain three unvalidated images and45 missing planned images explicitly.
- [ ] Retain bounded direct-transport results before JSON validation, record actual UTC producing-build timestamps, and complete the affected/missing exact-source matrix after reviewed localization repaira90fd99.
- [ ] Complete actual integrated runtime acceptance: DYWZMv retained 75 originals and zero modern tuples; original ancestry/closure failures remain unchanged.
- [ ] Complete 432 matrix state captures and 13 baseline clear-control captures, plus native and workflow evidence.
- [x] Inspect all 127 responsive candidate 1028f4d page originals from 90 tuples and 108 clear checks, with no visible privacy or overflow findings.
- [ ] Complete candidate 1028f4d browser lifecycle acceptance; category and gallery original closure remain rejected. Preserve preceding captures and exclusion records.
- [ ] Resolve browser identity-evidence gaps without weakening strict ownership checks or substituting later absence.
- [x] Preserve independently reviewed gallery grouping/projection candidate 67c19965 with 27 focused checks; inventory remains 14 historical originals and two exclusions.
- [x] Build gallery candidate 67c19965 through the exact root entrypoint; preserve all 52 website files and 14 historical originals.
- [x] Verify gallery67c1996 in18 isolated browser tuples, inspect37 originals, and confirm original browser/server closure with8/2 exact identities held.
- [ ] Publish every eligible unique current original with complete provenance; current desktop promotion remains pending.
- [ ] Resolve the verified promotion blocker: local producing receipts omit artifactBuiltAt; current original promotion remains zero and filesystem dates cannot supply missing proof.
- [x] Complete and independently review the separate modern-phase verifier without changing the full-workflow verdict.
- [ ] Complete final-release downloaded execution, genuine installation, installed workflows and removal.
- [x] Verify deployed ef2a8d6 bytes: 52 files, 18 complete articles including two wiki pages, 790 valid references, 14 decoded originals and exact About homepage.
- [ ] Verify both clear controls and actual browser closure on the final changed website surface; retain previous source-bound evidence separately.
- [ ] Establish native physical-scale evidence or retain its explicit unsupported-route limitation.
- [ ] Finish preservation-backed, ownership-proven and ancestry-proven closeout; retained active and uncertain work remains untouched.

# Historical source-bound checklists

# Preservation checklist at source I

- [x] Preserve and verify source I on task and main branches; complete focused 15/15 source checks and two dry reviews.
- [x] Preserve unsuccessful G matrix run and its five passing clear-control measurements, normal closure and 91 originals.
- [x] Record actual H normal release metadata and documentation delivery separately from runtime acceptance.
- [ ] Complete local root production and actual runtime for source I; both remain unperformed. Hosted release runs 38071084426/38071217163 succeeded and normal v1.72.1/v1.73.1 list flags are false; full tag/source/assets readback remains pending.
- [ ] Complete public capture gallery publication; assigned, pending.
- [ ] Complete full runtime, 48 configurations, 13 clear controls, installed lifecycle, mounted-copy upgrade/transport, browser acceptance and physical scaling.
- [ ] Verify preservation publication and retain all five working trees and ignored variants; no deletions.

# Historical source-bound checklists

# Current G continuation checklist

- [x] Preserve G repair on its task branch and verify local main contains it; remote main remains F pending publication.
- [x] Obtain two dry independent source reviews, preserve the first unsuccessful build and pass the isolated parser probe.
- [x] Complete exact G build attempt 2 and installer production at unchanged source; verify 739 CRC entries, 812 privacy entries and 644 produced files.
- [ ] Execute the prepared 51-input G runtime candidate; no actual G GUI evidence exists yet.
- [ ] Resolve browser v16 interrupted-run evidence boundary: 14 Home tuples retained, original normal closure unproved, category/article unlaunched.
- [ ] Publish G main integration and current documentation with exact remote proof.
- [ ] Complete full runtime, 48 configurations, 13 clear controls, installed lifecycle, mounted-copy upgrade/transport, browser acceptance and physical display scaling.

# Historical source-bound checklists

# First installable preview

## Current 28f continuation snapshot

- [x] Independently review the worker-context repair twice; retain 8 Python/13 JavaScript tool-return strings with missing original timestamps and full streams explicitly disclosed.
- [x] Complete both exact root entrypoints at frozen 28f/tree ab8; verify 739-entry CRC/decompression, 812-entry privacy, 644 produced files, 642 common-file matches, unsigned status and RELEASES checks.
- [x] Preserve earlier ad473 outputs and first 28f outputs; verify task-branch preservation separately from pending main publication.
- [x] Verify normal v1.65.1 metadata and source63 documentation delivery: 52 files, 18 articles including two wiki pages, 70 anchors, 27 HTML routes, 870 links and eight excluded 404s.
- [x] Prepare modern28 v2 with 51 inputs, six host-pin checks and two dry reviews.
- [x] Preserve all 80 actual OpMyor originals, two genuine baselines and three intermediate clear-control PNGs without a final probe or acceptance verdict; record first-tuple SELECTOR_ACTION_FAILED, zero tuple acceptance, normal owned recovery and separate final 51-input/producer readback.
- [x] Independently locate and hash-bind the one successful native observation before the selector stop; exact ownership, desktop restoration/handle closure and DPI144/effective1.5 are recorded, with physical-scale matrix false.
- [x] Independently confirm reversed verifier host/wrapper selector topology in two source/receipt reviews; actual failed-query state remains unavailable and no product clear-control defect is proven.
- [ ] Repair the verifier selector separately, rebuild and rebind before any actual retry; full runtime/matrix acceptance remains false.
- [x] Record owner acknowledgement and closure of only this run-specific installed-helper/runtime/configuration hold; unrelated holds remain unaffected.
- [ ] Complete remaining browser v12 readiness and actual deployment rebinding. Three actual synthetic stream cases record zero dispositions and 15 closes each; both reviews are dry and the closure producer remains unlaunched.
- [ ] Publish the completed 28f main integration and this documentation update with exact remote proof.
- [ ] Complete installed lifecycle, full mounted/copy-upgrade/private transport workflows, 48 modern configurations, 13 desktop clear controls, full browser acceptance and physical display-scale verification.


## Bounded native observer diagnostics

- [x] Complete independent source review and both exact root entrypoints for fixed native observer diagnostic categories at ad47307. Three Python and thirteen JavaScript checks passed; actual modern run supplies before-owner/WINDOW_OWNER_UNAVAILABLE, with cause unverified.

## Current source-bound acceptance, 2026-10-10

- [x] Verify normal v1.64.1 and v1.63.1 at ad47307, both classification flags false, exact direct tags and four uploaded assets; downloaded-byte and installed acceptance remain separate.
- [x] Preserve the actual ad47307 modern stop and two independently inspected private baselines; normal owned recovery, credential retirement and final 50-input/producer readback passed separately.
- [ ] Establish or refute the exact before-owner/WINDOW_OWNER_UNAVAILABLE cause, review any repair, rebuild and rebind before a new actual modern run.
- [ ] Complete recursive browser-profile readiness evidence before fresh isolated browser acceptance; eight bounded synthetic cases do not finalize an audit.
- [x] Verify the actual d683 documentation deployment, run 38044356274 and deployment 6979358841: 52 live files, 18 articles including two wiki pages, 66 anchors, 860 links and eight excluded 404 results; exact homepage read back.
- [x] Verify normal v1.60.1 at d683 with both classification flags false and four expected assets. Downloaded runtime acceptance remains v1.54.1 at ccde.
- [x] Import the complete published two-page wiki revision 74983adf byte for byte and record its exact catalogue inventory in this source unit.
- [x] Build, publish and independently verify deployment of the refreshed wiki snapshot at ad47307: 52 live files, 18 articles and two complete wiki pages, 69 anchors and 869 resolving links, with eight excluded 404 results.
- [x] Preserve and independently inspect all 42 historical 4f browser diagnostic images and 6,040 tuple observations. Forty-one home tuples completed; zero audits are finalized.
- [x] Independently review the bounded current Document/request-lifecycle correlation repair in the private collector; it remains unlaunched.
- [ ] Complete full browser acceptance without weakening exact-byte or ownership checks.
- [x] Preserve downloaded native-run originals and the strict ancestry stop separately from earlier successful supplemental recovery.
- [x] Verify default-off native-child diagnostic root build and direct 36 checks at b43b4fd; synthetic diagnostics do not establish native workflows.
- [x] Preserve original modern v2 NATIVE_OBSERVATION_FAILED and PROCESS_IDENTITY_CHANGED receipts unchanged; separate exact-identity normal recovery proved process/desktop absence and subsequent owned credential retirement.
- [ ] Complete modern v2 acceptance: two baselines were reviewed, but zero measured captures completed; supplemental recovery does not satisfy the matrix.
- [ ] Complete mounted, copy-upgrade, transport, modern matrix, downloaded installation, installed runtime and uninstall acceptance.

## Exact restore selection verification, 2026-10-10

- [x] Replace backend-index/DOM-position correspondence with exact rendered version identity, completed archive generations and bounded pre-action observations; twenty focused checks and independent source reviews passed.
- [x] Preserve the original restore-action exception when diagnostic query or write fails, with combined behavioral regressions.
- [x] Rebuild frozen `ccde68a8` through both exact root entrypoints; both exit zero, with unchanged source/index, 812-entry privacy and 739-entry archive integrity.
- [x] Observe exact-ID history restore in fresh source-bound local and independently downloaded native workflows at ccde. Both later stop at strict ancestry; full workflow acceptance remains incomplete.
- [x] Independently download normal `v1.54.1` at `ccde68a8`, verify all four hosted assets, safely extract 644 files and pass complete archive/privacy checks. Native DLL differences from the local build are recorded separately.
- [ ] Complete the downloaded installed lifecycle, 48 renderer-emulation tuples, 13 clear controls and full browser acceptance; partial captures and normal release metadata do not satisfy these items.

## Encrypted storage and recovery

- [x] Verify integrated format 2 fixed ciphertext chunks, 10 MiB default and 90,000,000-byte physical maximum in core/controller checks at `1e16dea8`.
- [x] Verify changed-chunk reuse, authenticated reads and explicit re-split in the core checks at `1e16dea8`.
- [x] Verify actual Git history and folder synchronization with mounted runtime recovery at `1e16dea8`.
- [x] Verify lazy private GitHub transport with ten real source-bound checks at `4f0a4b48`.
- [x] Integrate the test-only cancellation fixture repair from `d0c5e036`, which passed 42 transport checks, and confirm identical native source in the integration tree.
- [x] Verify quiet-save version timing in core checks and manual versions/restore through the packaged GUI at `1e16dea8`.
- [x] Verify file/subtree recycling, bulk restore, collision preservation and history after emptying the bin in core checks and packaged recovery flows.
- [x] Verify non-destructive copy upgrade and rejection of original-folder overlap in core checks at `1e16dea8`.
- [x] Repair restoration identity reuse while deleted handles remain open; prove original-handle write isolation through actual WinFsp operations.
- [x] Persist concurrent live-identity reconciliation and verify repeated replay, a new live lease and another device reopening.

## Desktop and delivery

- [ ] Verify the modern workspace and every editable-field clear control in the real built application; source candidate `3733857d` is reviewed and tested.
- [ ] Verify the startup-readback correction for paths containing spaces in the packaged and installed application; native-parser checks at `100182f` pass.
- [ ] Verify the website's two clear controls and source-bound download eligibility in its built/live surface; the 18-tuple live control matrix passed, while downloaded runtime eligibility remains pending.
- [x] Verify both website clear controls across 18 actual responsive tuples with 36 action/focus checks and exact decoded capture dimensions; retain canceled-media and temporary-profile limitations separately from the positive control result.
- [x] Publish `v0.1.0-preview.16.1` from `56020da`, independently download all four assets, verify their sizes/hashes, and retain its failed runtime verdict with a known-issue warning.
- [ ] Publish a corrective normal release and independently verify its downloaded runtime; publication and runtime acceptance have separate verdicts.

- [x] Verify History, Recycle Bin, explicit descendant selection, offline pinning and readable selection headings in the packaged Windows application at `1e16dea8`.
- [x] Verify real create/unlock dialogs, picker selection, manual lowercase drive input and mounted-byte persistence at `1e16dea8`.
- [x] Verify dark/light themes, English/Cantonese/bilingual controls and startup registration restoration in the packaged flow at `1e16dea8`.
- [ ] Verify transport-setup visual states in the built Windows application.
- [ ] Verify copy-upgrade visual states in the built Windows application; core behavior is verified separately.
- [x] Resolve installation registration detection and verify 573 installed payload entries plus the real installed 70-check desktop flow.
- [x] Verify exact updater-only residue with 17 focused cases and a read-only diagnostic; preserve the original directory-presence failure.
- [ ] Run the revised full installer lifecycle against independently downloaded release bytes.
- [x] Build and publish unsigned Squirrel normal release v1.19.1 with exact source and package evidence.
- [x] Independently download and hash v1.19.1 installer/package/feed/provenance; retain runtime verification as a separate unfinished item.
- [ ] Refresh documentation and real captures from the final verified candidate.
- [x] Promote four original public-safe captures from the reviewed 73-capture packaged run at `1e16dea8`; retain path-bearing captures privately.
- [x] Replace the old archive writer and verify every Squirrel package entry through decompression and CRC checks.
- [x] ~~Make preview publication an explicit source-pinned dispatch rather than a side effect of documentation pushes.~~ Superseded on 2026-10-09 by automatic normal releases for every branch push and manual dispatch.

## Explicit follow-up work

- [ ] Automatic updates and update lifecycle verification (outside this preview).
- [ ] Fresh sign-in and broad Windows version certification (outside this preview).
- [ ] Real cloud-provider certification (outside this preview).
- [ ] Permanent history purge (outside this preview; emptying the bin retains historical recovery).

- [x] Confirm automatic normal release delivery at v1.19.1, source 57a04e16, workflow 37993136207; independently verify all four assets and recorded timing.

- [x] Promote the existing release in place to non-draft and non-prerelease, retain its tag and bytes, and verify GitHub classification readback.

## Preservation follow-up

- [x] Inspect rebuilt packages after private local task-data exclusion. Candidates through `3e416a7` passed actual 812-entry privacy and 739-entry integrity checks. Independent v1.25.1, v1.27.1 and v1.31.1 payload inspection also found zero private task-directory entries. Local 57a04e16 outputs stay quarantined.
- [x] Retain exact incomplete process rows privately and verify bounded pre-attachment proof routing without partial-action replay; runtime acceptance remains a separate unchecked item.
- [ ] Complete the final modern 48-tuple runtime matrix and source-bound installed verification.
- [x] Verify production recovery using pinned NuGet 7.9.0 at `15e5c70c`: both exact root entrypoints, 812-entry privacy inspection and all 739 archive-entry checks passed with unchanged source.
- [x] Verify the strict native empty-root proof in the real 1c9e6e39 run with stable retained/reopened identity and exact empty status.
- [x] Repair synthetic legacy fixture/history mismatch with fresh storage identity; 26 focused checks and the bounded native sync replay passed.
- [ ] Complete full copy-upgrade and modern matrix replay after the verifier repair.
- [ ] Complete responsive website acceptance with actual captured dimensions and strict target isolation.

## Preserved documentation expansion

- [x] Integrate the corrected article/wiki/gallery generator at `aac061e1`, with 19 focused checks, two independent reviews and complete live content/link/hash verification.
- [ ] Finish current browser interaction, responsive geometry and accessibility acceptance for the expanded documentation.
- [x] Publish 14 reviewed historical originals with exact source/hash boundaries and verify every live byte; exclude two path-bearing originals and unreviewed recordings.
- [ ] Add current source-bound captures after the final runtime acceptance.

## Current verifier and downloaded-package preparation

- [x] Repair real TEMP-root preparation and never-launched credential retirement at `ae4ce996`; retain 28 focused checks and dry independent reviews.
- [x] Build frozen `ae4ce996` through both exact root entrypoints with unchanged source and retained executable/ASAR hashes.
- [x] Integrate downloaded payload/verifier source separation and 11 rejection checks at `9d693652`.
- [x] Independently download normal `v1.43.1`, verify all four assets, all archive entries, 644 extracted files and the 84-entry ASAR privacy inventory.
- [x] Integrate actual direct-CLI launch binding at `55ebe8bb`, with dry correctness/privacy reviews and focused mismatch rejection checks.
- [x] Complete both exact local entrypoints at frozen `55ebe8bb`, with unchanged source/index/owning branch, 812-entry privacy and 739-entry package integrity.
- [ ] ~~Complete actual runtime acceptance at frozen `55ebe8bb`.~~ Superseded by the reviewed restore-verifier candidate `ccde68a8`; original attempts and bytes remain preserved.
- [x] Update the public wiki handoff at `761258a8` and verify its remote HEAD.
- [x] Deploy the complete refreshed two-page wiki snapshot from source8500ca1d and verify all 52 live files, 18 articles, 64 anchors and 773 local links/assets; browser acceptance remains separate.

- [x] Independently download normal v1.50.1 at source55 and verify four hosted assets, 644 extracted payload files, all 739 archive entries and 812-entry privacy.
- [x] Repair safe underscore wiki basenames with eight focused checks, deliberate old-rule red replay and independent review.
- [x] Preserve all 120 files of the partial source55 runtime, inspect 38 original captures and prove owned recovery/closure without upgrading its failed verdict.
- [ ] Diagnose the incomplete descendant executable-path observations without weakening exact process identity or ancestry.
- [ ] Complete the 144-tuple current documentation-browser acceptance. The latest diagnostic retained 24 completed desktop tuples and one partial narrow tuple, then stopped on a resource-body protocol rejection. Its profile remains retained and zero audits are finalized.
- [x] Hash-preserve all 4,068 nonprofile files from that closed diagnostic and independently inspect all 25 genuine PNGs with their available raw observations. The bounded protocol projection repair passed 110 focused checks and independent review.
- [x] Repair the README/two proof JSON publication trigger inputs and verify exact `5c5c24b` deployment, all 234 live files and the stored About homepage.

## Gallery pipeline candidate

- [x] Implement explicit public metadata projection, workflow grouping, preserved exact-byte duplicate occurrences and searched empty-group hiding with focused negative regressions.
- [x] Independently review and render grouped gallery67c1996, preserving its exact-source evidence and genuine owned closure.
- [ ] Promote eligible current originals only after complete source, lifecycle, privacy and pixel evidence; the current 14 historical originals and two exclusions remain unchanged.
# Pure Material Design 3 typed-field continuation, 2026-10-11 UTC

- [ ] Complete registered appearance number/name fields: candidate c5d412f passes focused source checks and two reviews; genuine keyboard, accessibility and pixels remain pending.
- [ ] Complete optional unique guidance and Clear actions for those fields; both were inherited gaps and remain open.
- [ ] Convert remaining specialized property, color, mesh, path, file and state-tab controls through real supported workflows.
- [ ] Repair the three unsuccessful exact-source ten-scene capture states, then verify the newer typed-field source separately.
- [ ] Complete installed startup/updater lifecycle after independently accepted corrective v1.259.1 bytes. Repaired observer preparation passes, but fresh memory remains below the unchanged launch floor.

## Main-baseline packaging optimization

- [x] Verify PDF debug-map exclusion at `a0239c9` through the exact root build, 994 retained-file hashes and five PDF checks; source reached main. Package-size evidence does not establish application-speed improvement.

## Main-baseline documentation performance

- [x] Verify catalogue cache at `187364a` with eight focused checks, independent review, exact root build and source-bound component measurements; source reached main. Installed and renderer performance remain separate.

## Current main documentation and remaining delivery

- [x] Verify PDF exclusion at `a0239c9` through the exact root build, 994 retained-file hashes and five extracted PDF checks.
- [x] Verify catalogue cache at `187364a` through independent focused checks, exact root build, production-byte identity and bounded same-input component timings.
- [x] Deliver the rewritten README, three explanatory diagrams and selected public proof at `5c5c24b`; exact root build, bounded 12-capture review and 234-file live delivery passed.
- [ ] Finish installed startup and actual automatic-update acceptance; updater controller and future-feed source are on main, with local installer production passed and hosted/native apply pending.
- [ ] Verify the one-click application-managed Ollama runtime procedure before updating shared instructions; preserve existing installations.
- [ ] Replace current screenshots only after genuine rebuilt capture acceptance, preserving historical originals.

## Documentation publication correction

- [x] Verify actual `6536fa0` publication bytes, stored homepage and static navigation; retain the missing README/proof and unrendered-diagram findings.
- [x] Independently review and deliver the explicit README route, bounded source-derived SVG diagrams and two-file public proof allowlist at `5c5c24b`.
- [x] Verify exact `5c5c24b` live inventory/proof links and bounded 1440/320 px diagram pixels/scrolling; 12 captures and 234-file delivery passed.
- [ ] Complete retained-profile cleanup and the full audit: automatic approval review rejected deletion; profiles remain retained and no alternate route is attempted.
- [ ] Verify large v1.373.1 package bytes, installer and installed update; normal release metadata/provenance/RELEASES are verified separately.
- [ ] Complete the wider language/theme/scale matrix and current-image promotion; the bounded diagram result does not certify these outcomes.

- [x] Reconcile the encrypted personal-wording upload callback fixture with current persistence functions; focused source check passed, browser acceptance remains pending.

- [x] Add missing history-pruning translations and exact technical-literal classification with negative source checks; rendered localization remains pending.

- [x] Refresh generated public-route declarations to 187 routes and verify safe refresh refusal/preservation behavior with six focused checks; browser evidence remains unverified.

## Preservation closeout, 2026-10-12

- [x] Preserve reviewed documentation on main4f351f2 and GUI59323c4/canonical770f2df recovery branches, with remote-ref proof.
- [x] Retain exact negative native admission and prepared unexecuted diagnostic variants separately.
- [ ] Reacquire the frozen04 GUI observation lifecycle; root build exit0 and recorded-child absence do not prove full job closure or packaging.
- [ ] Independently refute/repair offline failed-preparation restoration and obtain actual runtime evidence.
- [ ] Complete full candidate verification and safe canonical integration.
- [x] Verify the complete fresh product archive before processing the completed fixture cleanup candidate; fresh canonical archive remains pending.
- [ ] Publish only independently reviewed, genuine product captures; private status captures remain excluded.

## Verified preservation archive and scoped cleanup

- [x] Verify the complete pre-cleanup product archive, full Git administration and separate ignored fixture image preservation.
- [x] Remove only the completed fixture branch/worktree after current-main ancestry and ownership proof; verify local/remote absence.
- [x] Retain all unfinished and ownership-uncertain work, with 34 product and 15 canonical worktrees remaining.
- [ ] Verify cloud upload of the local preservation archive.
- [ ] Complete a fresh full canonical archive before any canonical cleanup.
- [ ] Complete the full feature, runtime, visual and installed-update goal; preservation is not product completion.

## Incoming GUI source during preservation

- [x] Reconcile owner merge a98c56b through a non-destructive fast-forward and prove final preservation ancestry.
- [x] Preserve both frozen production branches at exact 18f98d53/04bf6c25 sources, with remote-ref readback.
- [ ] Refute/repair offline failed-preparation restoration and obtain actual acceptance at the incoming main; 0/4,272 tuples remain accepted.
- [ ] Refresh current source-bound release, documentation/wiki/About and installed-update proof before completing the full goal.

## Complete branch integration

- [x] Merge every unmerged local and remote branch into main with reviewed conflict resolution, keeping the suite at main's baseline.
- [x] Verify a pre-cleanup archive that excludes Git-ignored files.
- [x] Remove every merged branch and checkout so only main remains.
- [ ] Obtain actual runtime, GUI and installed acceptance for newly integrated branch work.

## Control guidance and responsive continuation, 2026-10-13

- [x] Preserve independently reviewed guidance design references.
- [ ] Complete every control-specific playground family, including remaining motion, keyframe, transition, color, image, workbench, typography, logo and server controls.
- [ ] Verify information icons, tab-panel geometry, actual examples, isolation and keyboard behavior in the current built application.
- [ ] Verify public documentation controls and navigation at 320 px upward in English, Cantonese and bilingual, both themes and all four display scales.
- [ ] Refresh genuine current captures and documentation, verify deployment and repository homepage, integrate verified work into main and verify remote delivery.

## Integrated guidance source and focused diagnostic proof

- [x] Implement and independently review38motion utility plus91remaining motion control/helper templates, including unavailable-runtime, promised completion, deferred menu focus and stale-selection source repairs; integrated85focused checks passed. This source item does not claim runtime acceptance.
- [x] Repair actual outlined/filled caller selection at creation with retained callback/submit identity and observed red-to-green regressions.
- [x] Verify the focused frozen8159470five-tab panel comparison at320x800CSS bilingual/light/DPR2, with genuine inspected images and recorded keyboard/sample isolation; retain its exact source and scale limits.
- [ ] Build the complete integrated candidate through the exact root entrypoint and bind its new output hashes.
- [ ] Verify the complete control/practice inventory in the new built application and public documentation, including real menu focus, keyboard behavior and supported language/theme/scale tuples.
- [ ] Promote current genuine captures, complete live documentation and homepage readback, integrate verified source into main, and prove remote delivery.


## Packaged guidance diagnostic entrypoint

- [x] Implement strict reviewed configuration, production opener/subset composition and bounded guidance-control plans; eleven focused source checks passed, including actual driver poll/output contracts.
- [ ] Independently review the entrypoint and assign exclusive package, hidden lifecycle and output ownership before execution.
- [ ] Execute the p-language diagnostic and guidance interactions against the retained package, inspect raw captures and verify restoration/closure; accepted remains false.
- [ ] Extend separately assigned runtime coverage to menu keyboard and motion consumers without claiming full matrix, physical DPI or design parity from this subset.

Initial acquisition also writes its actual tuple directories and original PNGs under the opened receipt output directory, in a guidance-acquisition child. The reviewed configuration output directory retains the top-level binding and summary; the summary records acquisition.outputRoot and the original per-attempt receipt paths. A focused test runs the actual acquireMatrix path construction through the installed driver output check, without taking a capture. Reintroducing the old summary-root destination makes that test fail; restored source passes all eleven checks.


## Slotted clear-control geometry

- [x] Reserve 48x48 host layout for outlined text-field trailing actions, preserve native-wrapper placement and callbacks, and verify eight focused source checks including a red-to-green geometry assertion.
- [ ] Independently review the source repair and rerun the original nine-point isolated renderer check; rendered ownership remains unverified for this revision.


## History selection visibility

- [x] Remove obsolete history first-column hiding while retaining recycle action hiding and nonwrapping headings; six focused source checks pass with a red-to-green regression.
- [ ] Run the extended actual renderer case for radio visibility, focus, selection, cancelled restoration and independent restore actions after source review.


## Localized renderer navigation fixture

- [x] Match only the six supported complete Settings/How it works names and verify the actual helper action sequence with a red-to-green source fixture.
- [ ] Rerun the complete actual renderer language/width case after independent review; no runtime verdict is claimed by the source fixture.


## October 13 representative guidance evidence

- [x] Inspect and validate byte-exact source83documentation captures at normal and320pxbilingual viewports, with exact capture intervals, hashes, touch bounds and owned closure.
- [x] Embed those bounded documentation captures in README and retain historical originals.
- [ ] Complete packaged guidance interaction admission after retained timeout/ancestry failures.
- [ ] Resolve the actual source-fixture timeout without weakening assertions or fabricating an action journal.
- [ ] Complete combined instruction-root sweep and current installed readback.
- [ ] Complete native/full visual matrix, main integration and live deployment acceptance.


## October13 timing diagnostic preservation

- [x] Add independently reviewed monotonic elapsed timing and keyboard operation diagnostics;10focused checks and causal negative passed.
- [ ] Run the new source-bound diagnostic after allowance recovery; retained full runtime remains2passed/1cancelled.

## October 14 scoped continuation

- [x] Independently review safe note reading, draft recovery and native-confirmed editor source with focused checks.
- [x] Restore an isolated physical-path interpreter and verify native binding probes without weakening admission.
- [x] Run the exact baseline root build and package privacy check; keep later-source acceptance separate.
- [x] Verify closure of all admitted browser attempts and preserve negative receipts.
- [ ] Pass current renderer and compiled-native acceptance under original deadlines after host pressure permits it.
- [ ] Repair, review and integrate the bounded converter increment and verify actual conversion.
- [ ] Complete remaining feature rows, installed lifecycle, visual evidence and public delivery.

## Browser conversion source increment

- [x] Implement and independently review four native-selected conversion adapters, bounded physical paging, shared request ownership and explicit disposal recovery.
- [x] Verify focused causal admission, cancellation, ownership and recovery checks; preserve runtime limits.
- [ ] Verify real packaged conversion, native isolation and output validity through the installed extension.
- [ ] Complete remaining adapter options, batch controls and direct output opening/export.

## Combined workflow acceptance

- [ ] Verify combined converter and local-model workspace in the installed product; source merge checks73/73 pass, runtime evidence remains pending.
- [ ] Integrate cancellation repair94bbe888 after its source-bound smoke and retain any remaining original-deadline limitation.

## Current screenshot replacement continuation

- [ ] Reconcile the24-row replacement map with the2incoming Status images, for26 current displayed originals.
- [ ] Independently verify existing WinFsp readiness through the bundled helper and a real mount; its launcher service was observed running on 2026-10-21, which does not establish mounted acceptance.
- [ ] Capture and inspect genuine replacements for every current reference; zero replacements completed in this pass.
- [ ] Integrate preserved native authorization88fe663 and presentation validationcc87409 only after their remaining source/runtime acceptance requirements.

## Encrypted registry synchronization, 2026-10-21

- [x] Implement live progress, scheduled-owner selection, owned-trigger repair, durable restore recovery and real native workflow fixtures; focused and live WSL checks passed. Packaged runtime acceptance remains separate below.
- [ ] Verify immutable backup, first-vault restore, mounted snapshots and independent-device conflict preservation in the integrated candidate. Source and focused synthetic checks exist; complete runtime acceptance remains pending.
- [ ] Verify configurable schedules and the signed-in per-user installed background task.
- [ ] Complete isolated WSL registry acceptance before a separate synthetic production round trip using the explicitly selected public destination.
- [ ] Complete source-bound GUI evidence, release/download/installed verification, publication checks and archive-backed task cleanup.

- [ ] Verify version-bound file-conflict review and main-owned localized confirmation in the packaged product; 25 focused bridge/security/session checks pass, built evidence remains pending.

- [ ] Verify all 33 registry/conflict states across 48 declared tuples each; 1,584 new runtime rows remain unverified despite completed declaration and source checks.
- [x] Repair re-encrypted activity copies, prove the same regression fails with the original Core and passes with the repaired Core, then verify two mounted publications and 274,432 restored bytes without weakening immutable-object checks. Evidence: `docs/evidence/registry-native-0bd72643.json`.

- [ ] Verify the rebuilt guided device sign-in, physical packaged console resource and actual owned-process teardown. Source implementation and 26 focused integration checks are preserved; native execution remains unverified.
- [x] Verify a synthetic encrypted round trip against the public destination. Four immutable synthetic revisions, five synchronizations and fresh native restore are recorded in `docs/evidence/registry-public-6bf655f9.json`.
- [x] Independently review the initial model-readiness observer and pass its eight focused ordering checks without weakening native ownership proof. Productive-source rebuild and runtime acceptance remain separate unfinished items.

- [x] Verify the downloaded 1.845.1 physical console relay with actual C# compilation, ConPTY initialization, owned synthetic child cancellation and natural-exit propagation; official authorization and installed behavior remain separate.
- [ ] Verify the direct Docker Hub storage navigation and leading sign-in/destination controls in the new built GUI, then update the existing installation at its safe lifecycle boundary.

- [x] Verify the direct navigation, existing-account sign-in and explicit public destination Save/List wiring in the real a67d5ed5 package through owned WSL transport. Installed update and full layout/localization acceptance remain separate pending items.
- [x] Verify the real public synthetic round trip: retained publication readback, five synchronizations, independent-device convergence, fresh unbound restore and native decryption comparison. Evidence: `docs/evidence/registry-public-6bf655f9.json`.
- [x] Build exact source 015bfac7 through the root entrypoint with unchanged source and verified native fixtures; package privacy reported 6,276 entries and zero rejected entries. Evidence: `docs/evidence/registry-build-015bfac7.json`.
- [x] Correct the registry verification driver's direct navigation and narrow drawer path; 24 focused checks passed with independent source review and an old-route causal negative. Runtime matrix acceptance remains separate.
- [ ] Apply the verified v1.851.1 download after normal application exit and prove actual installed version, storage controls and scheduled execution. No forced exit or installation replacement has occurred.
