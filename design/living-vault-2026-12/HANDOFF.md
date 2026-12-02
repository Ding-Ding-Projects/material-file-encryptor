# Living vault, December 2026: design handoff

The full redesign. Checked-in copy of the design canvas, 51 boards on ten pages. A board is a design, not shipped behaviour. It replaces the first pass in `../clear-layouts-2026-12`, which stays as it was.

- `project/canvas.json` and `project/*.dc.html`: the boards, each with its own sticky note and the Tweaks accent, motion and dark.
- `frames/`: local renders of the main stages, filmed with a stand-in runtime in headless Chromium, not in the canvas viewer.
- `INVENTORY.md`: 128 pages, dialogs and states of the app, 126 with a board and two with a reason.
- `REHEARSAL.md`: what was read, filmed, found, fixed and not checked.

## Pages

| Page | Boards |
| --- | --- |
| Workspace | Main, Home, OpenFolder, Offline, History, RecycleBin, FileDetails, DockWorkspace |
| Shell and dialogs | Dialogs, DriveWizard, Search, RegexBuilder, Onboarding |
| Protect | Backup, SplitStorage, CheapLfs, SplitSetup, BackupAdvanced, Share, FileHosting |
| Settings | Settings, DataFolders, SettingsAll, Personalization, MotionEditor, LocalAccess, Updates |
| Tools | Tools, Converter, TextTools, MediaTools, LocalModels, VirtualDisks, Servers, PairBrowser, Extension, CareTools |
| Help | Help |
| Reminders and updates | CleanMess, UpdateComing |
| Narrow window | Narrow |
| Dramatic moments | UnlockMoment, LockMoment, CreateMoment, BackupMoment, SplitMoment, RestoreMoment, DeleteMoment, AlarmMoment |
| Language and foundations | Motion, States |

## Motion tokens (Expressive profile)

| Token | Duration | Curve |
| --- | --- | --- |
| spatial-fast | 350 ms | `cubic-bezier(.42,1.67,.21,.9)` |
| spatial-default | 500 ms | `cubic-bezier(.38,1.21,.22,1)` |
| spatial-slow | 650 ms | `cubic-bezier(.39,1.29,.35,.98)` |
| effects-fast, default, slow | 150, 200, 300 ms | `(.31,.94,.34,1)`, `(.34,.8,.34,1)`, `(.34,.88,.34,1)` |

Stagger 40 ms for rows and 50 to 80 ms for cards. Corners 22 at rest, 16 on hover, 10 when pressed. The motion Tweak and reduced motion stop everything.

## In the app and not in the app

Built on the same branch: the page header with drive art, drive cards, drawn empty scenes, drive avatars, the dramatic moments and their switch, the narrow layouts, the reminder, the update card and the data folder page. The app draws its own art from the drive identifier, so its pictures differ from the boards.

Not built yet: the Split storage location map and share sliders, the backup part lane, the history timeline, the grouped tool cards with pins, the settings quick-add look, the card-to-header transition. The alarm moment exists but nothing triggers it.

## Open decision

Drive art is drawn from the drive's identifier. The boards seed one stored identifier at creation; the app uses the vault id, then the storage folder.

## Drive search in the drawer

Added to the Files and Narrow boards: a search with its regex builder above the drives, a match count, a no-match scene, the open drive always in view, and a scroll area when the list is long. The app has it in `src/renderer/features/shell/drive-search.js`; its rows fade in when the filter changes, while the boards also animate them out. Every board with the drawer draws it.

## Full pass over every page

Thirty boards were added and the older ones brought into line. In the app already: the folder button on every drive and the guided GitHub sign-in for Cheap LFS, both simpler than the boards (a folder menu instead of a split button; no drawn tiles for the code; no Sign out). Most other new boards are proposals for pages that exist with an older look. The deep Personalization inspectors are cards, not drawn panel by panel.

Checked in a headless stand-in: 180 board stages, 2,555 button presses, no overflow, no cut text, contrast at least 4.5:1 with the default and blue accents. Not checked: the real canvas viewer, touch, a screen reader, the other two accents.
