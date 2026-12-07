# Sync speed, history defaults and drive list buttons, 2026-12-06

```text
Repository: Ding-Ding-Projects/material-file-encryptor. Integration target: main.
Landed on main: 365f78e5 (remove button on drive rows and navigation, Open drive folder button), e8a005b4 (open parts publish after two minutes, parsed change cache), 521dca49 (New tab dialog search field no longer wider than the dialog), a3a90630 (repeated sync skips replay, local snapshot history opt in, new drives start with file history off).
Goal still open: sync can take very long and can pause before new parts appear. Three causes were found and changed: the ten minute open part hold, re-reading and replaying every change on each sync, and git hash-object over every encrypted part after each change. None of this has been run in a packaged build against a large real drive, and the original report of a sync with no progress at all has no single confirmed cause.
Checks run: core tests 83/83, controller tests 11/11, new tab catalog tests 13/13. The lifecycle check "First edit repacked entire legacy file" fails before and after these changes and needs its own investigation. The Windows self test and mounted lifecycle tests were not run.
Building tests needs SDK 8.0.425; only 8.0.428 is installed here, so global.json was changed to latestPatch for the run and restored before each commit.
Next: build the app with build.bat, open a large drive, time a first sync and a repeat sync, and watch whether parts keep arriving. Existing drives keep their file history setting; decide whether they should be switched off too.
```
