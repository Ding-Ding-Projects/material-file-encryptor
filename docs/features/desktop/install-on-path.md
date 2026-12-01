# Command on PATH at install

The installer puts a small command, `mfe`, on the signed-in person's own PATH, so typing `mfe` in a new terminal opens the application and passes every argument on. It needs no elevation and no extra step.

## What happens

- **Install and update** (the Squirrel `--squirrel-install` and `--squirrel-updated` events) write a launcher, `%LOCALAPPDATA%\MaterialFileEncryptor\bin\mfe.cmd`, that calls the current `MaterialFileEncryptor.exe`, and add that one folder to the per-user PATH. The folder is stable: it never contains a version number, so an update only rewrites the launcher and never adds a second PATH entry.
- **Uninstall** (`--squirrel-uninstall`) removes that PATH entry and the launcher, and removes the folder if it is then empty.
- The launcher forwards all arguments, restores the console code page it changed (it switches to UTF-8 so folders with non-English letters work), and returns the program's exit code.

## How PATH is edited

`src/main/path-command/` holds the code. `registry-adapter.js` is the only module that touches `HKCU\Environment`; everything else receives an adapter object, so tests use an in-memory fake and never reach the real registry.

- The value is read unexpanded with its registry type and written back with that same type. A missing PATH is created as `REG_EXPAND_SZ`. A type other than `REG_SZ` or `REG_EXPAND_SZ` writes nothing.
- Every other segment is kept byte for byte and in order, including empty segments and unexpanded variables. Our folder is appended last. `setx` is never used, because it cuts PATH at 1024 characters.
- The entry is matched after expanding variables and ignoring case and a trailing separator, so a stored `%LOCALAPPDATA%\...` entry counts as ours and is not added twice.
- Running programs are told about the change through a detached `WM_SETTINGCHANGE` broadcast; the install never waits for it.

## Failure behaviour

A PATH problem never fails the install. The installer hook records the result and carries on; the command is added again on the next update. A launcher called `mfe.cmd` that does not carry this application's marker line is left alone, nothing is written, and the reason is `FOREIGN_LAUNCHER`. When another program already provides a command with the same name earlier on PATH, our folder still goes last, so that program keeps working, and the result names it as `shadowedBy`.

## Scope

A portable build does not install, so it changes no PATH. Linux and macOS are not packaged by this repository.

## Verification

`test/path-command.test.js` covers a very long PATH, a missing PATH, an unexpected type, a failed read, a failed write, no duplicate after an update, exact restoration at uninstall, a foreign launcher, a shadowing command, and arguments plus exit code through a folder with spaces and non-English letters. These use fakes and temporary folders only. A real built installer on a real machine has not been exercised by these tests: the new-terminal check after install and update, and the removal after uninstall, remain to be observed.

## Lossless PATH only

`reg.exe` prints in the console code page, so a PATH value holding anything other than printable ASCII cannot be proved to round-trip. The adapter lists the whole environment key (so a missing Path value is recognised without depending on any message text), decodes it as Latin-1, and marks the value `safe` only when it is printable ASCII. Install and uninstall refuse an unsafe value with `PATH_NOT_LOSSLESS` and write nothing. Before every write the value is read again and the write is abandoned with `PATH_CHANGED` if it changed; after every write it is read once more and a mismatch is reported as `PATH_VERIFY_FAILED`. A lossless route for non-ASCII values (reading and writing through Windows PowerShell as UTF-16) is not implemented; such users keep their PATH unchanged and the command is not added.
