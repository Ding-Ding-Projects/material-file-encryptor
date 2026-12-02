# Inventory: every page, tool, dialog and state, and the board that draws it

Taken from the source on 1 December 2026: the `mountFeature(` list in `src/renderer/app.js`, the navigation groups in `src/renderer/features/shell/navigation.js`, the feature folders under `src/renderer/features`, the shared surfaces under `src/shared/surface`, the main-process dialog wording, and the browser extension. A board is a design, not shipped behaviour. "Stage" means a value of the board's stage Tweak.

Totals: 128 entries, 126 with a board, 2 without (reasons at the end). 51 boards on 10 pages, all 51 built in the app as of 2026-12-02; the named exceptions where a built page departs from its board are listed in `HANDOFF.md` under "Built status, 2026-12-02". The docked workspace uses the MIT dockview core from the clean public fork `Ding-Ding-Projects/dockview-material` (see `HANDOFF.md`, "Docking component source").

## Navigation destinations

| Entry | Board |
| --- | --- |
| Home (All drives) | `Home` |
| Drive, Files | `Main` |
| Drive, locked | `Main` (pick the locked drive), `UnlockMoment` |
| Available offline | `Offline` |
| History | `History` |
| Recycle Bin | `RecycleBin` |
| Docker Hub backup | `Backup` (empty, running, done, failed) |
| Docker Hub storage, Advanced | `BackupAdvanced` |
| Split storage | `SplitStorage` (map), `SplitSetup` (form) |
| Shared files | `Share` |
| Local tools | `Tools` |
| Settings | `Settings` (quick add look), `SettingsAll` (every category) |
| Personalization | `Personalization` |
| Local access | `LocalAccess` |
| Updates | `Updates`, `UpdateComing` |
| Help, How it works | `Help` (how it works) |
| Documentation | `Help` (documentation) |
| What is new, Changelog | `Help` (what is new) |
| Setup guide | `Onboarding` |
| Connection (shown only on a paired surface) | no board, see the end |
| Narrow window: files, drawer, details | `Narrow`; every other board was also checked at 360 px and opens its drawer as a sheet |

## Shell, title bar and overlays

| Entry | Board |
| --- | --- |
| Navigation drawer with drive search and regex strip | every board with a drawer; behaviour described on `Main` |
| Drive tabs, window buttons, footer status | every board |
| Search all drives, results | `Search` (search results) |
| Command palette | `Search` (command palette) |
| New tab catalog | `Search` (new tab catalog) |
| Notification centre | `Search` (notifications) |
| Workspace tabs and tab groups manager | `Search` (tab groups) |
| Page tabs of a drive in a tab strip, pin, lock, overflow | `DockWorkspace` (default) |
| Split panes and the lines between them | `DockWorkspace` (split) |
| Dragging a tab, five drop targets, keyboard pick up and place | `DockWorkspace` (dragging) |
| Floating and maximised groups | `DockWorkspace` (floating; maximise on every wide stage) |
| Saved layouts, Reset layout, undo | `DockWorkspace` (layouts) |
| Narrow window: one group and the tab switcher sheet | `DockWorkspace` (phone; every stage under 600 px of room) |
| Tab menu with shortcuts, named coloured groups, tab search with regex, New tab | `DockWorkspace` (every stage), `Search` (tab groups, new tab catalog) |
| Regex builder: Create, Analyze, Debug, Replace, Split, Grep, Use, Flavors, Library | `RegexBuilder` |
| Row context menu with filter and Customize | `FileDetails` (row menu) |
| Bulk actions bar | `FileDetails` (bulk actions), `Offline`, `RecycleBin` |
| Tray notice, still running in the tray | `Dialogs` (quit) |
| Browser-request prompts from the main process | no board, see the end |

## Drives and files

| Entry | Board |
| --- | --- |
| Create a drive: Where, Sign in, Repository, Details, Create | `DriveWizard`, `CreateMoment` |
| Open a drive from Docker Hub: Drive, Snapshot, Restore, Unlock | `DriveWizard` (open from Docker Hub), `RestoreMoment` |
| Unlock dialog, key file | `Dialogs` (unlock), `UnlockMoment` |
| Lock, Force lock | `Dialogs` (force lock), `LockMoment` |
| Delete confirmation | `Dialogs` (delete), `DeleteMoment` |
| Delete for good, two-key confirmation with emergency exit | `Dialogs` (delete for good) |
| File conflict | `Dialogs` (conflict), `BackupAdvanced` (conflicts) |
| Drive icon and banner | `Dialogs` (icon and banner) |
| Copy to encrypted drive (import) | `Dialogs` (import file) |
| Quit with work running | `Dialogs` (quit) |
| Executable trust review | `Dialogs` (trust) |
| File details | `FileDetails` (details), `Main` details pane |
| All versions | `FileDetails` (all versions), `RestoreMoment` |
| Open folder split button: Encrypted storage, Encrypted cache, Encrypted parts, with a disabled reason | `OpenFolder` (requested); folder button on `Home` cards |
| Data folders: profile and save folder | `DataFolders` |

## Protect

| Entry | Board |
| --- | --- |
| Backup stages: empty, running, done, failed | `Backup`, `BackupMoment` |
| Docker Hub guided sign-in with temporary code | `BackupAdvanced` (sign in), `DriveWizard` (sign in) |
| Destination and visibility | `BackupAdvanced` (sign in) |
| Automatic synchronization schedule | `BackupAdvanced` (schedule) |
| One-off backup to separate repositories | `BackupAdvanced` (one-off backup) |
| Restore | `DriveWizard` (open from Docker Hub), `RestoreMoment` |
| Storage maintenance, packing, part size | `BackupAdvanced` (maintenance) |
| Encrypted vault image | `BackupAdvanced` (vault image) |
| Review synchronization conflicts | `BackupAdvanced` (conflicts) |
| Split storage map, shares, real-time mirror | `SplitStorage`, `SplitMoment` |
| Split storage setup: locations, weights, caps, copies, rules, Safety backup | `SplitSetup` (setup) |
| Plan preview | `SplitSetup` (preview) |
| Split job running, held | `SplitSetup` (running, held) |
| Mirrors | `SplitSetup` |
| Cheap LFS location with GitHub command-line assisted sign-in: not installed, signed out, code shown, waiting, signed in as, failed | `CheapLfs` (requested) |
| Protect alarms: sync failed, disk missing, damaged part | `AlarmMoment` |
| Share via Docker Hub | `Share` (share a file) |
| Receive a shared file | `Share` (receive) |
| Shared files list, revoke | `Share` (shared files, nothing shared) |
| File hosting instances | `FileHosting` (instances, none yet) |
| File hosting setup: Where to host, Port and cache, Public address, Deploy | `FileHosting` (set up, deploying) |
| Create a download link with QR code | `FileHosting` (create a link) |

## Settings

| Entry | Board |
| --- | --- |
| Startup and unlocking | `SettingsAll` |
| Encrypted storage | `SettingsAll` |
| Appearance and language | `SettingsAll` |
| Transfer responsiveness | `SettingsAll` |
| A little personality | `SettingsAll` |
| Sound effects | `SettingsAll` |
| Your vocabulary (wording file) | `SettingsAll` |
| Backup | `SettingsAll` |
| Folders | `DataFolders` |
| Reminders | `SettingsAll`, `CleanMess` |
| Settings quick add | `Settings` |
| Personalization, Appearance (colour, density, type, name and logo, images) | `Personalization` (appearance) |
| Personalization, Language and voice | `Personalization` (language and voice) |
| Personalization, Attention | `Personalization` (attention) |
| Personalization, Schedules | `Personalization` (schedules) |
| Personalization, Private local history | `Personalization` (private local history) |
| Animation and transition editor, motion profiles | `MotionEditor`, `Motion` |
| Local access, Profile | `LocalAccess` (profile) |
| Local access, Locks | `LocalAccess` (locks) |
| Local access, Authenticator and QR | `LocalAccess` (authenticator) |
| Local access, Waiting and question | `LocalAccess` (waiting) |
| Local access, Support tickets | `LocalAccess` (support) |
| Local access, History | `LocalAccess` (history) |
| Updates: up to date, checking, available, downloading, ready, failed, unavailable | `Updates` |
| Update coming soon: building, published, failed | `UpdateComing` |

## Tools

| Entry | Board |
| --- | --- |
| Tool catalogue, groups, pins | `Tools` |
| Converter: Source, Formats, Review, Jobs | `Converter` |
| Documents and downloads | `CareTools` (documents and downloads) |
| Type generator | `TextTools` (type generator) |
| Base64 toolkit | `TextTools` (base64 toolkit) |
| Sketch board | `MediaTools` (sketch board) |
| Screen recording | `MediaTools` (screen recording, recording) |
| Local models: not installed, models, chat | `LocalModels` |
| Virtual disks: attached, details, create, detach | `VirtualDisks` |
| Server preparation: servers, create | `Servers` (servers, create server) |
| World generation | `Servers` (world generator, generating) |
| Pair a browser: code, approval, paired, expired | `PairBrowser` |
| Browser extension popup | `Extension` (popup, not paired) |
| Browser extension options, ten sections | `Extension` (options) |
| Live charts | `CareTools` (live charts) |
| Status | `CareTools` (status) |
| Dim sum | `CareTools` (dim sum) |

## Reminders, moments and foundations

| Entry | Board |
| --- | --- |
| Did you clean the mess yet reminder | `CleanMess` |
| Unlock, Lock, Create, Backup, Split, Restore, Delete, Alarm moments | the eight boards on the Dramatic moments page |
| Motion tokens, shapes, profiles | `Motion` |
| Drawn scenes: loading, empty, offline, no match, nothing to back up, error | `States` |
| Empty lists | `Offline` (nothing here), `Share` (nothing shared), `FileHosting` (none yet), `Backup` (empty) |
| Locked | `Main`, `Dialogs` (unlock), `LocalAccess` (profile) |
| Offline and disconnected | `SplitStorage` (offline), `OpenFolder` (disk not connected), `States` |
| Failure | `Backup` (failed), `CheapLfs` (failed), `Updates` (failed), `SplitSetup` (held), `AlarmMoment` |
| Loading | `States`, the running stages of `Backup`, `FileHosting`, `Servers`, `Updates` |

## Entries without a board, and why

1. Connection. This destination appears only on a paired surface that is not the desktop app; its content is the pairing state, which is drawn on `PairBrowser` and `Extension` (Connection section). It has no page of its own in the desktop window.
2. Browser-request prompts shown by the main process (authenticator, progress note, profile summary, editor and conversion requests from the browser). They share one small confirmation shape, which is drawn on `PairBrowser` (waiting for approval) and `Dialogs`; the individual wordings are not each drawn.

## Counted loosely, so read the totals that way

Several entries are groups (for example "Appearance and language" holds five controls). The boards draw the controls the source names, but a row in this file is a page, tool, dialog or state, not a single control. Personalization inspectors for typography, keyframes, transition properties, image transforms and logo authoring are deep panels inside Personalization; they are represented by the Type, Images and Name and logo cards and by the Animation and transition editor, not drawn panel by panel.
