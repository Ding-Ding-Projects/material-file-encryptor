# Closeout: Docker Hub backup fix and file history, 2026-11-29

Copy the block below to continue this work.

```text
Repository: Ding-Ding-Projects/material-file-encryptor, branch main.
Landed with this closeout: Docker Hub backups leave activity records out, manifest publication allows ten minutes,
refused requests name their HTTP status, and new Docker Hub drives start with file history off.
Earlier: full-size parts during a copy (#51), Clear unfinished copies and backup progress.

Verified: native core checks 80/80, controller and retained handle checks, related desktop tests.
Not verified: a completed live backup on an installed build; the release workflow result for this push.

Next: after the release installs, run Back up now on the affected drive and read the result. If it fails, the message
now names the HTTP status. Known failures from before this work: publication language workflow, two native lifecycle
checks, registry synchronization tests whose fake host has no packing request, symbolic link tests.
Delete nothing in a drive folder without explicit confirmation.
```
