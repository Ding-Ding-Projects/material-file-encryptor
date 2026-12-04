# Browser-style tabs

## What it does

Pages open as tabs across the top of the workspace, like a web browser. Tabs can be moved, split side by side, grouped and closed, and the layout is remembered.

## How tabs behave

- **Close buttons** show on the active tab and on any tab you hover or focus.
- **New tab** (the + button) opens a catalogue of every page, tool, settings page and menu option, with its own search and regular expression builder.
- **Docking.** Drag a tab to split the workspace or to float it; the layout is saved per person and **Reset layout** restores the default.
- **Drive tabs** stay one per drive.
- In a narrow window the tab strip collapses to a single group with a switcher.

## Current state

Built: the tab strip, New tab catalogue, docking and saved layouts on the desktop application, using the bundled dockview core.

In progress: opening every page as a tab on a fresh install (today a first set of tabs opens), opening only never-offered tabs after an update, an **Open every tab** action, a tab strip in the browser extension, and the same open-all default on the website workspace.

## Verification

`test/new-tab-catalog.test.js`, `test/dock-workspace.test.js` and `test/workspace-dock.test.js` cover the catalogue, seeding and docking logic. They do not drive a built application.

## Suggested articles

- [Workspace panes](../interface/workspace-panes.md)
- [Command palette](command-palette.md)
- [Take a tour](take-a-tour.md)
