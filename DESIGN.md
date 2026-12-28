# Material File Encryptor interface

The product is a Windows file manager for a real WinFsp drive. Files open through the mounted drive in ordinary applications. The backing folder and local offline cache hold encrypted data. There is no decrypted working folder.

## Visual direction

Use Google's Material Design 3 with a little glass. Someone who knows Google's own apps should recognise it at once with every glass effect turned off.

- **Colour:** every surface, text and outline colour is a Material role from one green seed, `#146c2e`. The light and dark schemes are the token blocks at the top of `src/renderer/features/shell/google-material.css`. A chosen accent replaces the primary and secondary roles only. There is no gradient wallpaper, no coloured light and no neon.
- **Depth:** tone first. The window and the navigation are `surface-container`; the workspace and the drive list are `surface` cards with 28px corners; cards inside them are container roles. Shadows are only for what floats.
- **Glass:** a container role made slightly see-through over a soft blur, only on what floats for a while: context menus, the greyed-out explainer, the action queue and the drumroll card. Pages, navigation, cards, lists, tables, forms, fields, chips, buttons and dialogs that hold forms are solid. Glass off, reduced transparency, high contrast, forced colours and Low stimulation give the same solid role. `test/google-material.test.js` keeps this list.
- **Plain mode** stays as a choice and replaces the whole look with the system's own.

Page titles are 28px, section titles 16 to 22px, body text 14px and supporting text 12px. Icons are Material Symbols Rounded, filled when selected.

## Window and navigation

The frameless titlebar has genuine minimize, maximize/restore and close controls connected to Electron. The clear titlebar is draggable; controls are explicitly non-draggable. Paths never appear in the window title.

The rail holds nine Areas: Home, Drives, Keep safe, Tools, Build, Machines, the chick, Learn and You. Every page belongs to one Area (`features/shell/areas.js`) and the tab strip shows only the pages of the open Area, so no strip lists every page at once. An Area reopens at the page last used in it. The menu button opens the full drawer with every page, Search tabs lists every open tab, and two settings bring back the old arrangement: every tab in the strip, and drives as title bar tabs.

Drives have one list. In a wide window it is a pane beside the files with each drive's name, state and folders; with the drawer open or in a narrow window the same list sits in the drawer. The title bar carries the app name, one centred search, help, notifications, accessibility, the open drive and the window controls.

The page header is the only title of a page. Details sits beside the files as a quiet card. Filenames and paths are inserted as text and never interpreted as HTML.

A continuous table, restrained dividers and compact metadata keep the file list central. Name, availability, size and modified time are shown in 56px rows (44px when compact). Selection works with the keyboard; Enter opens a selected file. Double-click opens the file through the mounted drive. Name and selection are retained at narrower widths; Modified gives way first. Long paths truncate with a full tooltip rather than causing horizontal page overflow.

At 780px the drawer becomes an icon rail. At 480px controls wrap and the rail narrows. The interface remains operable at a short viewport and 200% scale. Modal content scrolls independently while actions stay visible.

## Initial state and setup

Show no sample files or invented mounted status. The empty state introduces a private drive with Create a drive and Unlock existing drive. A driver notice displays the backend's actual availability and reason. Creating encrypted storage must not imply the mount succeeded.

Setup asks for encrypted storage, an encrypted local cache prefilled from backend defaults, an available drive letter, and a credential choice. Password and Key file are mutually exclusive. A password is masked with an explicit Show/Hide control and confirmation on creation. Key-file mode provides native choose and generate actions; generation appears only on creation. Key material is never shown. Password and key-file input values are cleared when the dialog closes.

The default maximum encrypted part size is 10 MB. KB, MB and GB are IEC multiples of 1024. Valid limits range from 1 KiB to 1 GiB and include physical encryption overhead. The numeric input rejects invalid values without coercion. Changing the limit applies to new and edited files only. Re-split existing files is separate, explicitly confirmed and accompanied by real operation progress.

## File behavior and state

The status model distinguishes locked, mounting, mounted, unlocked/unmounted and unmount blocked by open files. The mounted root reflects the backend's drive letter. Open in Explorer opens that real root. A mount retry remains available when unlocked but unmounted.

Import uses native file selection. Open uses an ordinary path on the native mounted drive. Export copy clearly warns that the chosen destination receives a decrypted file. Keep offline pins encrypted cached data. Remove offline copy releases unneeded encrypted cache while preserving backing storage. Neither action creates a plaintext directory.

Sync reports encrypted storage updates and backend errors. It does not claim cloud uploads completed. Busy operations prevent duplicate mutation requests, have visible text and use indeterminate progress unless the backend supplies actual totals. Errors remain visible, adjacent to the dialog or at the top of the active pane, until dismissed or retried. Success uses a short snackbar.

Lock unmounts before releasing keys. Blocked unmount preserves the working state and reports that open files need closing. The interface must not claim files were removed or a mount completed without a backend result.

## Settings

Start with Windows defaults on and is independently configurable. Automatic unlock defaults off. Enabling it requires an explicit explanation and confirmation: a protected drive key is saved for the current Windows user, which allows that account to unlock without a password or key file. Both credential types are supported. Forget saved credential disables and removes that remembered access. Interface preferences and logs never store the password or key-file contents.

English, Cantonese and bilingual labels are available. Emoji in dialogs is optional. Celebration budget changes success wording; Waiting room energy changes progress wording. Both sliders are functional and persist with appearance and language. Personal vocabulary JSON accepts a versioned, bounded list of label substitutions, stored locally and applied to labels only. No private vocabulary ships in the repository; file paths and names are never rewritten.

## Interaction and access

Controls have distinct hover, focus, pressed, disabled and busy states. Material easing is `cubic-bezier(.2,0,0,1)`, with 150ms state transitions, 220ms view entrances and 240ms dialog entrances. Motion stays subtle and does not stagger table data. `prefers-reduced-motion` removes travel and spinning; progress text remains visible. No operation depends on animation completion.

Use semantic controls, labels, table headers, modal dialogs, live progress and persistent alert text. Dialogs trap focus through the native HTML dialog element, begin at the first useful field and restore focus on close. Escape cancels an idle dialog. Confirmation starts with Cancel focused. Busy setup cannot be dismissed until the request completes. Focus rings use primary color with a visible offset. Availability always includes text, not color alone.

## Evidence

Rendered browser interaction tests may use an explicitly isolated test bridge to validate interface behavior; these cannot prove WinFsp operation and their fixture images must not be published as runtime screenshots. Actual Electron captures and real Windows Explorer behavior are required for product evidence. Inspect light and dark views at 390px, 768px and 1440px, short-height setup, keyboard selection, long filenames and 200% scale. A successful Linux UI test does not establish a working Windows mount.
