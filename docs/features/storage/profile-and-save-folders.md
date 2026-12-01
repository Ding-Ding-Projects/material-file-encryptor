# Profile folder and save folder

Settings has a Folders category with two choices. Both use the native folder picker, show the current and default folder, and can be reset.

- **Profile folder**: where the application keeps its settings and its own data (the user-data folder, `%APPDATA%\material-file-encryptor` by default).
- **Save folder**: the folder that save windows open in first for files the application exports. Choosing it never moves files you already saved, and the default (your Documents folder) is never copied or offered for removal.

Encrypted drive storage keeps its own folders; this feature does not move or touch them.

## Validation

`src/main/data-folders/folder-rules.js` decides, in the main process, whether a folder is acceptable. The first broken rule is reported with a stable code that the page turns into a localized sentence: not an absolute path, the top of a drive, a system folder, inside the install folder, inside an encrypted drive storage or cache folder, on a mounted encrypted drive, the same as or inside the other chosen folder, inside or containing the current folder, not a folder, not empty, a link, not writable, or not enough free space. A refused choice changes nothing.

## Moving data

`mover.js` copies then verifies (path, size and SHA-256 for every file) and never deletes the source. A copy that fails part-way, or does not verify, removes only the paths that run created and leaves the old folder complete and live. Lock files are skipped; links are refused.

- **Save folder**: copied and switched at once. The old folder is kept; removing it is a separate, later action.
- **Profile folder**: the choice is saved as a pending change and applied at the next start by `bootstrap.js`, before anything opens a file in the folder and before `app.setPath('userData', ...)`. The choice is stored in a small bootstrap file in its own folder beside the profile (never inside it), so removing an old profile folder can never remove the pointer to the new one. A move that fails keeps the old folder live and records why; a chosen folder that has become unreachable is reported, the default is used for that run, and the choice is kept so it can be pointed at again.
- **Old folder removal** (`removeVerifiedSource`) is offered only after a move, only when the old folder is no longer the live profile, and only after the new folder is re-checked to hold every file and, when the old folder was a Git repository, its latest history.

Verification and desktop-check runs keep their own explicit profile and never read the folder choice.

## Local history

The profile folder (and a chosen save folder) is a local Git repository. `profile-history.js` initialises one when missing (reusing an existing one without touching its history), writes a managed block into `.gitignore` that excludes caches, locks, logs, crash dumps, temporary files and the encrypted `Drives/` data while keeping every other line in that file, and records settled changes: a saved setting, a saved export. Recording is debounced, runs in the background through the bundled Git resolver, and a failure is shown as a status in Settings; it never fails the save the person asked for. Git hooks and signing are disabled for these repositories. There is no remote and nothing is sent anywhere.

## Not included

Optionally pushing the history to a remote (including the GitHub CLI sign-in, private-by-default repository creation and the local GitLab suggestion for repositories that hold credentials) is not implemented in this change. The Settings page offers Quit now rather than an automatic restart, because the application has no general restart route.

## Verification

`test/data-folders.test.js` and `test/data-folders-ui.test.js` use temporary folders, fakes and, for history, the Git installed on the machine running the tests. Results are not evidence for a packaged or installed build: a real restart that finds the moved profile, the native folder picker and the history panel have not been observed in the built application.

## Single-instance safety

A pending profile move runs only in the instance that holds the single-instance lock on the live profile (`data-folders/startup.js`). The lock is taken with the user-data path set to the folder that is live now. A second launch that cannot take it copies nothing, leaves the pending change as it is, and continues on the old folder so the normal second-instance path runs. After a move the lock is released before the application's own lock request runs against the final folder. Installer lifecycle runs never apply a move. Verification and desktop-check runs never read the folder choice.
