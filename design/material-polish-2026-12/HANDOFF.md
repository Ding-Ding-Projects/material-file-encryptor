# Material 3 polish (December 2026)

This design pass redesigns the desktop app on a design canvas. It covers pure Material 3 Expressive styling,
Material Symbols icons, context menus with live quick toggles, the toolbar dropdowns, a new Alt menu bar, a
redesigned tray menu and stronger motion. Some of this design is now built into the app, and the sections below
say which parts. Nothing here is verified on Windows.

## Canvas

`project/canvas.json` declares five pages, one category each. The first page opens by default.

| Page | Boards |
| --- | --- |
| App window | `Main.dc.html` (unlocked drive), `Unlock.dc.html` (locked, unlocking, unlocked) |
| Material 3 icons | `Icons.dc.html` |
| Context menus with quick toggles | `ContextFile.dc.html`, `ContextWorkspace.dc.html`, `ContextTab.dc.html` |
| Alt menus, dropdowns and the tray | `AltMenuBar.dc.html`, `Dropdowns.dc.html`, `TrayMenu.dc.html` |
| Dramatic motion | `Motion.dc.html` |

The hosted canvas keeps its own board names. In this public copy, the board titles, page names and notes have been
translated into plain English.

### Tweaks

Every board has the same four shared Tweaks, with the same defaults:

- `accent` (default `#455c46`)
- `motion` (default on; turning it off stills every animation and transition)
- `dark` (default on)
- `density` (default comfortable)

Some boards also have their own Tweaks:

- `Main`: `inspector`
- `Unlock`: `stage` (locked, unlocking or unlocked)
- `Icons`: `fill` and `size`
- `AltMenuBar`: `open` (none, file or view)
- `Motion`: `speed`

### Notes

Every board has its own sticky note, placed below the board. The note says what the board shows, what to try, the
real behaviour it stands for and what is not built or verified.

### Motion per board

- **Main.** Normal: the panels rise in order, file rows stagger 30 ms apart, the rail indicator springs, the
  inspector slides in and the parts grid pops. The sync icon spins and upload progress shimmers.
- **Unlock.** Dramatic: the lock glyph turns into an open lock, a 900 ms ring closes around the badge, a ripple
  bursts and the result rows stagger in. Normal: tonal shapes drift slowly behind the card and the badge breathes.
- **Icons.** Normal: the tiles pop in and the glyphs spring on hover.
- **ContextFile, ContextWorkspace, ContextTab.** Dramatic: the menu grows from the corner where the pointer was.
  Normal: rows stagger, switch thumbs spring, segment checks pop and fold-outs slide.
- **AltMenuBar.** Dramatic: the bar slides down and menus grow from their titles. Normal: items stagger and settings
  apply live.
- **Dropdowns.** Dramatic: each menu grows from its button and the storage rings draw in. Normal: chevrons rotate
  and checks pop.
- **TrayMenu.** Dramatic: the card rises from the taskbar corner on a spring. Normal: the quick toggles change
  shape and the backup ring fills.
- **Motion.** The specification for all of the above, with live tiles. These timings are proposals and have not
  been measured in the app.

## What the app now carries from these boards

- **Icons.**
  - `src/renderer/material-symbols.js` is generated from `@material-symbols/svg-400` 0.50.0 (Material Symbols
    Rounded, Apache-2.0) by `scripts/build-material-symbols.mjs`.
  - `icons.js`, the navigation tree and the docked workspace icons now all draw from this one map. Earlier outline
    styles cannot hollow the glyphs.
- **Context menus.**
  - `src/shared/surface/context-menu.js` now uses the Material 3 Expressive menu surface, with a tonal header and
    shortcut chips.
  - It grows from the corner it opened from, with a slight overshoot, and staggers its rows.
  - `src/shared/surface/menu-controls.js` adds the live controls required by the ui-contract rule "Context menus
    carry live interactive controls": switch, segmented choice and slider rows. The menu stays open while you use
    them, Left and Right change a value, and each row has the right role and state for screen readers.
- **Quick toggles.**
  - The file row menu shows Keep offline as a switch.
  - Right-clicking empty workspace space opens Quick settings: theme, row density, text size, high contrast,
    sound effects, sound volume and help mode.
  - `src/renderer/features/shell/quick-toggles.js` drives the real Settings controls and fires their own events,
    so these toggles save through the same code path as the Settings page.
- **Alt menu bar.**
  - `src/renderer/features/shell/menu-bar.js` adds the bar. Pressing and releasing Alt shows it, Alt plus a letter
    opens a menu, arrow keys move between menus and Escape closes the bar.
  - It has six menus: File, Edit, View, Drive, Tools and Help.
  - Each menu is the shared Material menu. Commands click the app's own controls and are disabled when those
    controls cannot be used.
  - The View menu carries quick toggles.
- **Tray menu.**
  - `src/main/tray-card.js`, `tray-card-preload.cjs` and `src/renderer/tray-card.{html,css,js}` replace the native
    tray menu with a Material card when you right-click the tray icon.
  - The card has a status header, transfer progress, a Start with Windows toggle and the tray commands.
  - The page reads a bounded view and requests actions by id with a one-time nonce.
  - If the card window cannot be created, the native menu is shown instead.
- **Motion and surfaces.**
  - `src/renderer/features/shell/expressive.css` loads last. It sets fully rounded buttons and large-corner surfaces.
  - It adds these animations:
    - the view rises in
    - the file list staggers in
    - shapes drift behind the locked drive and the unlock card rises in on a spring
    - the inspector slides in
    - the operation strip shimmers
    - buttons press in
  - Reduced motion, motion off and low stimulation stop all of it.

## Not done, not verified

- **Rendered frames.** Rendering the boards and the app to frames in this environment was refused, so no frames
  were captured, `frames/` is empty and the fresh-eye review from frames did not run. The boards were written and
  checked as source only.
- **Windows.** Nothing ran on Windows. The tray card's position, focus-loss hiding and multi-monitor placement are
  unverified. So are Alt key handling against Electron's own Alt behaviour and the Material Symbols rendering in
  the packaged app.
- **Quick toggles.** The canvas shows Pin to Quick access and tab dock-edge quick toggles, which are not built. The
  Motion quick toggle in the workspace menu is also not built, because motion settings live in Personalization.
- **Dropdowns.** The New, Sort and Filter dropdowns use the existing app menus. They now pick up the new menu
  surface and motion, but their own layouts were not rebuilt to match `Dropdowns.dc.html`.

## Stageshow

Installing a fresh copy of Stageshow was refused in this environment, so the pinned cache at commit `299140f` was
used. The plan and the restraint, framing and icon rules from `references/craft.md` and `references/framing.md` were
applied to app screens. The marketing-only rules did not apply: cursor choreography, bleed crops and the phone
column. The rehearse and review steps did not run, because no frames could be rendered (see `REHEARSAL.md`).

## Second pass: every page and dialog

This pass adds 71 boards on 10 new category pages. All boards and notes are listed in `project/canvas.json`.

| Page | What it covers | Boards |
| --- | --- | --- |
| Drive pages | Home, Available offline, History, Recycle Bin, Shared files, File details, drive list | 7 |
| Drive dialogs | Create a drive wizard, Unlock existing drive, Share via Docker Hub, drive appearance, export and delete confirmation | 5 |
| Moments, onboarding and reminders | Moments, installation takeover, setup guide, clean-up reminder | 4 |
| Protect and storage | Docker Hub storage and backup stage, split storage and setup, Docker Hub drive picker and dialog, file hosting and its deploy dialog, local access (profile and authenticator, element locks, waiting ladder, support tickets) | 12 |
| System | Data folders, updates, update coming soon, status, pair a browser, protect dialog, conflicts dialog | 7 |
| Settings, Personalization and Help | Settings, Personalization page, appearance editor, motion editor, keyframe editor, colour picker, How it works, documentation, changelog | 9 |
| Local tools | The hub and every tool page, including the world generator | 12 |
| Shell overlays and docked workspace | Command palette, New tab catalog, layouts, tab groups, docked workspace, notifications, regex builder | 7 |
| Browser extension | Popup, options home, connection, personalization, status | 5 |
| Project website | Home page (desktop and phone) and a feature article | 3 |

Every board has the shared Tweaks (`accent`, `motion`, `dark`, `density`) and a `stage` enum for the states of its surface. Each board has a sticky note that states what is not built or verified.

The app code was updated in the same pass:
- shell frame and drive pages (commit `85c4f7a`)
- settings, tools and shared overlays (commit `2887f1c`)
- protect and storage, the browser extension and the project website, which follow in later commits

Known gaps:
- **Proposed panels.** The console and logs on Update coming soon and the three conflict resolution choices are proposals; the real surfaces lack them.
- **Options sections without boards.** Some browser extension options sections have no board of their own: changelog, notes, documentation, support, dim sum, models, progress and publication, and servers.
- **Rendering.** Nothing has been rendered in the real canvas runtime or on Windows.

## Third pass: required features and filtered menus (2026-12-04)

- Revised: Dropdowns, AltMenuBar, TrayMenu, ContextWorkspace and ContextTab. Every dropdown, menu and the tray card now opens with a filter field and an anchored pattern builder; live switch, segmented, slider and colour rows keep their info icons.
- New page "Required features": UhVmManager, UhVmCreateWizard, UhExtensions, UhWhitelist, UhTour, UhVdiskQuickPack, UhVdiskChains, UhLockWizard, UhA11yMenu, UhUpdateSoon and UhDrawesome.
- These are design boards. Each board's note says what is and is not built in the app.
