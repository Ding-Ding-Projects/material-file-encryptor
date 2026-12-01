# Closeout, 2026-11-30

Copy the block below to continue this work.

```text
Repository: Ding-Ding-Projects/material-file-encryptor, branch main, pushed at 4903518c.

Done: fixed the report that a correct password looked rejected after restoring a drive from Docker Hub. The drive had
already unlocked; the failing step was linking it back to the repository, and the dialog printed that under the
password field. A link failure now stays on the mounted screen with Try linking again and the password is not asked
for twice.

Root cause, proven from this computer's data: Task Scheduler stores only values that differ from its defaults, so the
task the app had created came back without RunLevel, WakeToRun or Enabled, and the ownership guard refused it as a
foreign task for ever. Absent now means the default; explicit elevation, wake, another command or another principal
is still refused. A background registration failure is recorded on the saved destination instead of failing it.

Verified: registry background, registry sync service, hub drive flow, hub drive dialog and storage panel tests pass
(one real-registry test skipped). The fixed function was run against this computer's real task XML: it verifies the
task, rewrites the ownership marker without pending, and reuses the task on the next call.

Not verified: a real restore and link in an installed build, and execution of the scheduled task. The installed
1.980.1 build still carries the old verification until it is updated.

Known earlier failures, unchanged and reproduced at d2052dbe: registry-sync-progress, registry-sync-prune and
registry-sync-yield (their fake host has no packing request) and desktop-home (a stale rail.configure assertion).
Next safe steps: build and install this source, restore a drive from Docker Hub onto a spare drive letter and confirm
the mounted screen, then enable the background schedule and confirm the task is verified and runs.
```
