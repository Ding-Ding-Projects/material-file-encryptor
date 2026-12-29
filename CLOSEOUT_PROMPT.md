# Locked drive layout handoff

The requested change is to keep the locked drive form, list and actions reachable in short windows and split panes. The source is on the main branch of Ding-Ding-Projects/material-file-encryptor. Commits `ccd3311335a4c22b921831fc13808e330d00ed9e` and `40eec7abc066af4f1028f53080ca6947ba9388c8` were both confirmed on the remote. The second commit corrects the compact row and inline action wrapping. The wiki Home page was updated at `44b8a2c81e2ef2ebacd42899aba1e92099db0b6d`.

Changes are limited to drive layout, presentation of row actions, regression tests, public wording corrections, documentation and evidence. Encryption, mounting and stored data are unchanged. The build used `build.bat /s`. See [packaged geometry checks](docs/evidence/locked-drive-40eec7ab.json) for the source, executable and archive hashes, original image hash, scope and individual checks. The new renderer regression is in `test/workspace-shell-render.test.js`.

This is a source and local packaged layout fix. No installed update, physical DPI change, live vault unlock or broader product certification is implied. Preserve the existing work on other branches. For future changes, repeat the short-window and docked checks before publishing any new images. Exclude captures that show a local folder path.
