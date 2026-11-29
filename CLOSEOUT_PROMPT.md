# Closeout: full-size parts during a copy, 2026-11-28

Copy the block below to continue this work.

```text
Repository: Ding-Ding-Projects/material-file-encryptor, branch main.
Objective: a file copied into a drive must fill parts up to the 80 MiB part size, and an affected drive must be
able to repack and back up to Docker Hub.

Landed: pull request #51 (source 51c4d906, merge 6944b4e6). A writable handle keeps one open part; open parts are
never published and publication follows parent order; the metadata bound is 512 MiB; packing failures are named;
automatic startup unlock moves small part sizes to 80 MiB.

Verified: native core checks 73/73 and controller checks pass. build-installer.bat /s exited 0 on 51c4d906 and the
Squirrel extractor matched all 911 payload files. Lifecycle checks pass except two that fail identically on the
earlier main (legacy edit size, idle status events). Desktop tests touching the changed files show no failure that
the earlier main lacks.

Not verified: a mounted Explorer copy, an installed build, a live backup of an affected drive, and the release
workflow result for this merge.

Known failures from before this change: the publication language workflow (12 findings on every recent pull
request), registry synchronization tests whose fake host has no packing request, and symbolic link tests on this host.

Next: confirm the release is a normal release from this commit with its installer assets; confirm the installed app
updated; observe a large copy and a backup on that drive. Small parts that saved history uses stay in storage, and
removing them needs an explicit, confirmed feature that does not exist yet. Delete nothing in a drive folder.
```
