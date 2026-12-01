# Living vault, December 2026: design handoff

The full redesign. Checked-in copy of the design canvas, twenty boards on eight pages. A board is a design, not shipped behaviour. It replaces the first pass in `../clear-layouts-2026-12`, which stays as it was.

- `project/canvas.json` and `project/*.dc.html`: the boards, each with its own sticky note and the Tweaks accent, motion and dark.
- `frames/`: local renders of the main stages, filmed with a stand-in runtime in headless Chromium, not in the canvas viewer.
- `REHEARSAL.md`: what was read, filmed, found, fixed and not checked.

## Pages

| Page | Boards |
| --- | --- |
| Workspace | Files, All drives |
| Protect | Docker Hub backup, Split storage |
| Settings | Settings, Data folders |
| Tools | Tools |
| Reminders and updates | Reminders, Update coming soon |
| Narrow window | Files, drawer and details at 360 px |
| Dramatic moments | Unlock, Lock, Create, Backup, Split, Restore, Delete, Alarm |
| Language and foundations | Motion and shape, Drawn scenes |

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

Added to the Files and Narrow boards: a search with its regex builder above the drives, a match count, a no-match scene, the open drive always in view, and a scroll area when the list is long. The app has it in `src/renderer/features/shell/drive-search.js`; its rows fade in when the filter changes, while the boards also animate them out. The other boards still draw the three-drive drawer.
