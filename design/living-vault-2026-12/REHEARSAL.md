# Rehearsal: Living vault boards

## What was read
Stageshow `SKILL.md`, `references/craft.md`, `references/rehearse.md` and `references/review.md`, in full. The boards are working app screens, not marketing scenes, so no gold example was copied or filmed and the Stageshow `film.mjs --gate` was not run (it needs a Stageshow stage). Used: restraint, one icon weight, nested insets, causes for every motion, the still frame that reads alone, filming before polish, a ranked review. Not used: framing and crops, kit parts, cursors, loop seams.

## How it was filmed
A scratch stand-in for the canvas runtime in headless Chromium. It is not the real canvas viewer.

- Stills with motion off: all 20 boards and every stage, dark at 1280x840, 960x640, 600x720 and 360x640, light at 1280x840. The narrow board at 360x780 and 600x780.
- Motion on: every board at 150 ms, 600 ms and 2000 ms after load. The narrow board's frames were filmed but not put on a contact sheet.
- Seven moments, after pressing Replay: 150, 600, 1200, 2000, 3000, 4200 and 6500 ms. The alarm was filmed on load.
- Extra states by hand: the locked drive, the split-button menu with a toast, card to header at 250 ms and settled, both languages, a typed drive name.

## What was found and fixed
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

## Checks
- No sideways overflow, clipped text, unlabelled icon button or text under 4.5:1 on solid backgrounds, default accent.
- No running animation with motion off or under reduced motion, on every board and stage.
- Every button was clicked on every stage with no script error.

## Not checked
- The real canvas viewer, other browsers, real frame rate, touch, a screen reader.
- The other three accents with the contrast check; text over drawn art (none is intended).
- Dragging: lift is drawn on press only. A fresh-eye review by a second person: the builder reviewed the frames.
