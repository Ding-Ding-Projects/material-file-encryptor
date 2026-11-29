# Closeout: clearing unfinished copies and backup progress, 2026-11-28

Copy the block below to continue this work.

```text
Repository: Ding-Ding-Projects/material-file-encryptor, branch main.
Landed with this closeout: Clear unfinished copies; a failed packing attempt waits for the Pack action or the next
unlock; one edit activity record per written file; running backup progress above and below the Docker Hub list.
Earlier the same day: pull request #51 made a written file fill full-size parts (release v1.969.1).

Verified: native core checks 79/79, controller and retained handle checks, related desktop tests.
Not verified: any of it in an installed build, and the release workflow result for this push.

Known failures from before this work: publication language workflow, two native lifecycle checks, registry
synchronization tests whose fake host has no packing request, and symbolic link tests on this host.

Next: turn file history off by default for new Docker Hub drives once its meaning is decided (saved versions,
activity records, or both); the recycle bin should keep working. Delete nothing in a drive folder without an
explicit confirmation.
```
