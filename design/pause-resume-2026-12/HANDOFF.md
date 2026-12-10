# Pause and resume transfers, December 2026: design handoff

Checked-in copy of the design canvas. A board is a design, not proof of shipped behaviour.

- `project/canvas.json` and `project/*.dc.html`: two boards on two pages (Transfer bar, Notifications). Every board has its own sticky note.

Tweaks on every board: accent, motion and dark, with the same names and defaults as earlier canvases, plus stage (running, pausing, paused, cancelled). The transfer bar also has kind (import, export, packing).

Motion: the bar rises in, the sync mark turns and the fill shimmers while running, the Resume button pulses while paused, and the notification card slides in. The motion Tweak and reduced motion stop all of it. The app gets the same Resume pulse and the existing turning mark.

## Decisions

1. Pause is the main control while work runs. It keeps the remaining list.
2. Cancel stays, as a secondary control. Its label says that finished files are kept.
3. A file being written when Pause lands is written again from its start on Resume. Files already in the drive are never touched.
4. Packing pauses through its own saved queue, so it also survives a restart. Paused import and export lists are held in memory until the drive locks or the app quits.

## Review

The Stageshow skill (version 1.1.1) was installed fresh for this pass. Only the opening of its guide was read; no gold example was copied, nothing was filmed and no rehearsal gate was run. The boards were not opened in the canvas viewer. Check both boards at 1280 and 390 px before relying on them.
