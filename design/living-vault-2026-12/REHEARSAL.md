# Rehearsal: Living vault boards

Second pass, 1 December 2026: the canvas grew from 20 boards on 8 pages to 50 boards on 10 pages, and the 20 older boards were polished. `INVENTORY.md` maps every page, tool, dialog and state in the source to its board. The notes from the first pass are kept at the end.

## What was read
The Stageshow skill from the copy already installed in this session's scratch folder (`SKILL.md`, `references/review.md`, and the craft and rehearse notes read in the first pass). It was not installed again from the network in this pass. As before, the boards are working app screens, not marketing scenes, so no gold example was copied and the Stageshow `film.mjs --gate` was not run. Used: restraint, one icon weight, nested insets, a cause for every motion, a still frame that reads alone, filming before polish, a ranked review. Not used: framing and crops, kit parts, cursors, loop seams.

Source read for wording and controls: the feature list in `src/renderer/app.js`, the navigation groups, the copy files of every feature folder, the shared surfaces (search, regex builder, command palette, notification centre, New tab catalog, tab groups, bulk actions, context menu), the main-process dialog wording and the browser extension.

## How it was filmed
A scratch stand-in for the canvas runtime in headless Chromium. It is not the real canvas viewer.

- Every board and every stage (180 board stages), motion off: dark and light at 1280x840, dark at 360x780; the first stage of every board also dark at 960x640 and 600x720. The narrow board at 360 and 600.
- Motion on: every board stage at 700 ms after load, with the blue accent.
- On every board stage: every button pressed once, in order; animations counted with motion on, with the motion Tweak off, and under reduced motion.
- By hand: the drawer opened as a sheet at 360 px on a new board (Cheap LFS) and on an older one (Tools, all 14 drive rows at 48 px).
- Contact sheets of every dark 1280 frame and every dark 360 frame from the first full run were looked at (15 sheets), with close-ups of the new boards while they were built and of the frames that changed after the fixes. The frames of the second run that did not change were not all looked at again.

## What was found and fixed in this pass
Ranked by how much of a board each spoiled.

1. Two giant buttons: an icon inside a drawn empty scene took the scene's size (Converter source, Local models not installed). The scene rule now sizes only its own drawing.
2. The title bar of every new board shrank to 14 px for a while because a chart class shared its name with the bar. Renamed; found on a contact sheet, not by the checks.
3. Tables in narrow columns broke file names in the middle of a word (Available offline, Recycle Bin, File details) and, at 360 px, stood names on end. The folder and date moved under the name, and under 700 px each row stacks.
4. The Split storage setup rows were wider than their card. Chip and sign-in moved under the title; two short fields and the switch stay on the row.
5. File hosting put a five-column table in a 400 px column. The links table now has the full width.
6. The row menu in File details ran off the bottom. It now takes the place of the details card.
7. Older boards: the drawer still drew three drives. Home, Docker Hub backup, Split storage, Settings, Data folders, Tools, Reminders and Update coming soon now have the fourteen-drive search with its regex strip, as on Files.
8. Older boards: Available offline, History, Recycle Bin and Help went nowhere or to a moment; Shared files was missing from the drawer; Search, Notifications and New drive were dead buttons; tool cards went nowhere. All now open the board that draws them.
9. Older boards and Files: under 840 px the menu button did nothing. It now opens the drawer as a sheet with 48 px rows, as on the new boards.
10. Small ones: the one-time code tiles wrapped to two lines; the drive tab text was 2 px too wide at 960 px; range sliders were 2 px wider than their labels; a header button pushed the page header past 360 px; list rows with three trailing buttons overflowed at 360 px; two placeholders were cut off (setup guide, article search).
11. Home: the Open folder button on each card is an icon button, so the page still fits 840 px; the full split button is on the Open folder board.

## Checks, second full run after the fixes
See `boardcheck/fable/full-check-2.txt` for the raw lines.

- No sideways overflow, no element past the window edge, no clipped text, no control without a name, no link without a target, no text under 4.5:1 on a solid background, in dark and light with the default accent and in dark with the blue accent.
- No running animation with the motion Tweak off or under reduced motion, on every board and stage.
- Every button pressed on every stage, 2,555 presses, with no script error. Every link between boards resolves to a file in the project.
- No template value left unfilled.
- The only lines the check prints are five for the Motion and shape board, where a wave drawing is wider than the strip that clips it. That is intended and was looked at.

## Known, and left as they are
- Ten board stages scroll at 1280x840: the four stages of Split storage setup (about 400 px, a long form), the Animation and transition editor (about 270 px), Personalization appearance (about 170 px), and four by 20 to 35 px (Settings every category, Share a file, two Extension stages). Every other default stage fits.
- The setup guide and a few short stages leave empty space under their card at 1280x840.
- Many new stages draw example rows that a search field on the same board does not filter. Each sticky says so.
- The three places of a drive (Available offline, History, Recycle Bin) are one design saved as three boards that open on different stages.
- The browser extension is drawn inside the app board so it can be compared; it is a separate product with no app drawer.

## Not checked
- The real canvas viewer, other browsers, real frame rate, touch, a screen reader, keyboard order.
- The orange and purple accents with the contrast check; text over drawn art (none is intended).
- Light theme at 360, 600 and 960 px (light was checked at 1280 only). Stages other than the first at 600 and 960 px.
- Motion as film: only one frame at 700 ms per stage was taken in this pass. The seven-frame films of the moments are from the first pass.
- Dragging, and anything that needs a real file, account, camera or network.
- A fresh-eye review by a second person: the builder reviewed the frames.

## First pass, for the record
1. Replay crashed the backup and split moments: the ready stage had no text. Fixed and filmed again.
2. Replay of backup, split, lock and delete showed the old end stage sliding backwards. The starting stage is now set with no transition.
3. The iris blades overlapped unevenly. Three wedges now repeat on top, so the closed iris is regular.
4. The broken drive art lost its waves on one half, and the alarm drawing overlapped its title at 360 px.
5. The toast covered the floating toolbar. It now sits in the drawer's empty space.
6. The card-to-header overlay left a strip of the page below it.
7. Both languages clipped the atom sentence and the reminder buttons.
8. Labels: Docker Hub clipped on the map, USB backup over an island.
9. Rays and clouds clipped by their drawings; Tools, States, Motion, Home and Split storage ran past 840 px.
10. The delete toast said moved while the file was still moving.

## Docked workspace board, added after the full run

Filmed with the same scratch stand-in, not the real canvas viewer. Only this board was run; the run above was not repeated. Frames and raw lines are in `boardcheck/dock`.

- Checked: six stages, motion off, dark and light at 1280x840, dark at 360x780; every stage dark at 960x640 and 600x720 (frames kept for the first stage only). Each stage at 700 ms with motion on and the blue accent. No animation left running with motion off or under reduced motion. 192 button presses, no script error. Contrast on solid backgrounds, names, links, sideways overflow.
- Worked by script with a real pointer and keyboard (45 checks, all passing at the end): a tab dropped right, left, top, bottom, into another group and along its strip; Escape during a drag; a locked tab refusing to move; the menu shortcuts except Close others (and not the routes to the previous group or the next and previous tab, or Search tabs); pick up and place by keyboard; the line between panes by key, drag and double-click; the floating group moved by pointer and key and resized by key; tab search, its regex and a pattern that is not valid; the named group picker; save, restore, reset and undo; a page reached on the phone stage.
- Found and fixed: Escape during a pointer drag still dropped the tab; the tab widths were guessed too wide, so Recycle Bin and the Keep safe chip were pushed out; the landing preview crossed the target labels; the hint covered the Bottom target; a floating group cut off its last row and hid a button colour; a 190 px group had no room for its buttons; dragging selected text; saved layouts were cramped at 360 px; the drag stage showed a loose tab with nowhere to go in a narrow window.
- Looked at: every dark and light 1280 stage, the dark 360 frames, 960 and 600 for the first stage, nine film frames (a split, a group floating up, a tab landing), the menu, the picker, the search and the phone menu. Other 600 and 960 stages were measured but not looked at.
- The check prints three lines for the phone stage. The card of notes beside the 360 px window is placed outside that window on purpose.
- Not checked: touch, a screen reader, full Tab order, orange and purple accents, other browsers, frame rate, resizing a floating group by its corner with the pointer, and real dockview. Nothing is saved after a reload.
- Not the library: the five targets at once are our own overlay, the example grid is columns of rows with at most six groups, and the Split down, Float, Pick up and Search tabs shortcuts are proposals.
