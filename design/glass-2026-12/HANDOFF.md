# Glass app window, December 2026: design handoff

Checked-in copy of the design canvas. A board is a design, not shipped behaviour.

- `Main.dc.html` and `Unlock.dc.html` are the current app window and unlock screen from `material-polish-2026-12`, with the same layout, components, icons, motion and copy. Only their surfaces change to frosted glass over a soft field of the accent.
- `Current.dc.html` is today's window, untouched, for comparison.

Tweaks: the shared accent, motion, dark and density, plus glass (on or off) and frost (blur strength).

Built into the app after review: `src/renderer/features/shell/glass-surfaces.css` makes the same surface tokens translucent over the same accent wash and frosts the main panels, with no layout change. Settings › Appearance › Glass surfaces turns it off; reduced transparency, high contrast, forced colours and Low stimulation keep solid panels. Not yet captured in the built app.
