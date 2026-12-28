# Dramatic moments

Dramatic moments are short animations that play when a real action finishes: unlocking, locking, creating a drive, backing up, restoring, deleting and undoing a delete. A separate alarm dialog appears for failures that a caller reports explicitly. The animations decorate results. They never delay, block or change the action, and the plain results (notices, toasts, status text) are always still there.

## When each moment plays

| Moment | Plays after |
| --- | --- |
| `unlock` | A drive unlock succeeds. It replaces the older ring burst while it plays. |
| `unlock-refused` | An unlock is refused. It replaces the older form shake while it plays. |
| `lock` | The Lock command succeeds. |
| `create` | The create-drive dialog finishes successfully. |
| `backup-start` | An automatic or manual backup call for a drive starts. |
| `backup-done` | That backup call succeeds. A failed backup never plays it. |
| `split-done` | A new part size is saved. |
| `restore` | A history version is restored. |
| `undo` | Deleted entries are restored from the Recycle Bin. |
| `delete` | Files are moved to the Recycle Bin, or removed without new Recycle Bin entries after the separately confirmed Skip Recycle Bin action. |
| `alarm` | A caller passes a failure with its exact reason text. Routine failures keep their existing notices. |

Each moment draws the drive's own picture (from its identifier) with parts that fly out, assemble, seal or crumple. Only transform, opacity, clip-path and stroke-dashoffset are animated, on at most 60 nodes, and everything is removed when the moment ends.

## Behaviour

- The overlay is hidden from assistive technology, takes no pointer events and no focus. Any key press or click skips it. A newer moment replaces an older one, and everything is removed when the page is hidden.
- Reduced motion (system or app setting), low stimulation, the master motion switch, a disabled kind or the Dramatic moments switch all mean nothing animates. The existing plain result is shown instead.
- The alarm is a real modal dialog (`alertdialog`). It stays until dismissed, traps focus, closes with Escape or its Dismiss button, returns focus to where it was and shows the exact reason and next actions that were passed in. Alarms queue. Under reduced motion the dialog still appears without animation.

## Settings

Settings, then Appearance, then Animation and transitions has a **Dramatic moments** switch (on by default, stored locally and validated). The same editor lists seven new kinds in the `moments` group, which are tunable like every other kind: Unlock stage, Lock stage, Create stage, Backup stage, Restore stage, Delete stage and Alarm stage. Saved motion profiles from before these kinds existed load normally and receive the defaults.

## Failure modes and security

- A failure inside the stage is swallowed and returns no moment, so the action it follows is unaffected.
- The page policy forbids inline styles. The stage sets positions through the CSSOM and animates through the Web Animations API; styles live in `moments.css`.
- No value is invented. A drive name or reason is shown only when it is known.

## Verification

`test/dramatic-moments.test.js` covers synchronous return, never throwing, replacement, skipping, reduced motion and the switches, the node cap, the alarm dialog (focus trap, Escape, focus return, queue), the preference, profile migration and the wiring points. A real built-app capture of each moment has not been taken yet.
