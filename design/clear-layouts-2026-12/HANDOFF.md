# Clear layouts, December 2026: design handoff

Checked-in copy of the design canvas. A board is a design, not shipped behaviour.

- `project/canvas.json` and `project/*.dc.html`: ten boards on six pages (Workspace, Protect, Settings, Tools, Reminders and updates, Narrow window). Every board has its own sticky note.
- `frames/`: local renders of the main stages. They were filmed with a stand-in runtime in headless Chromium, not in the canvas viewer.

Every board has the Tweaks accent, motion and dark with the same names and defaults. Extra Tweaks: stage on Backup (empty, running, done, failed), SplitStorage (synced, syncing, offline), DataFolders (idle, moving, done, failed), UpdateComing (building, published, failed) and Narrow (files, drawer, details); language on CleanMess.

Motion: staged entrances on every board; stronger motion for backup running, done and failed, the folder move, the real-time mirror, and the update build. The motion Tweak and reduced motion stop all of it.

## Decisions

1. One visible header per page: title, one line of purpose, main action.
2. One way to pick a drive: the drawer and tabs when wide, the switcher when narrow.
3. Drawer groups: Drives, This drive, Protect, then tools, settings and help. Labels wrap.
4. Tables become cards when narrow (700 px on the boards: file names broke inside words at 600).

## Review

The first pass was checked at 1280, 960, 600 and 360 px in dark, and at 1280 px in light: no overflow, no clipped text, no unlabelled icon button, contrast at least 4.5:1 with the default accent on solid backgrounds. Not checked: every accent, and the real canvas viewer. The moving stage of DataFolders scrolls by 12 px. The Stageshow skill was installed fresh at 299140f; only the opening parts of its guide and craft reference were read, no gold example was copied, and marketing framing rules did not apply.

## In the app already

The page header, drawer groups and wrapping, the single drive picker, window buttons at 360 px, card tables and the dark warning colour are implemented in `src/renderer/features/shell/clear-layout.css`, `page-intro.js` and `navigation.js`. Not built: drive cards with banners, the backup lane, the share bar sliders, tool cards with pins, and the header's main action.
