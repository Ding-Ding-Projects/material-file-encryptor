# Reclaiming leftover encrypted parts: design

Status: stage 1 is implemented as **Clear unfinished copies** in the storage maintenance panel, with native and panel checks; it has not been observed in an installed build. Stage 2 is not planned: history-only parts are left in place. Nothing is deleted without a preview and an explicit confirmation.

## The two kinds of leftovers

Measured on one affected drive on 2026-11-28 by listing file names, sizes and times. No part was decrypted, so which parts are referenced is inferred, and the feature itself has to prove it.

| Kind | Where | Observed | Cause |
|---|---|---|---|
| Abandoned copies | local cache only | about 2,400 parts, about 187 GB | an earlier version repacked, failed to save its journal, and started again |
| History-only small parts | storage folder (and cache copies) | up to 6,951 parts of 1,025 KB, 6.8 GB | one part per write call; they stay referenced by saved history after repacking |

The abandoned copies are far larger and are the safe ones to remove.

## What removing history-only parts would break

Tried on a synthetic drive: write a file, publish, repack, publish, then delete the five parts only history used.

| Check | Result |
|---|---|
| Current files on the same computer | readable |
| Saved version that used the parts | unavailable |
| Encrypted snapshot (used by Docker Hub backup) | fails with a missing file |
| Opening the storage folder with an empty cache, as a new computer or a restore would | 0 files, 2 history entries reported incomplete |

History entries are immutable and every later entry depends on its parents. Deleting a part that any entry uses therefore damages the drive. These parts must not be deleted on their own.

## Stage 1: clear abandoned copies

A storage maintenance action, **Clear unfinished copies**.

A cache part is abandoned only when all of these hold:

1. No current file, last published state, open deleted handle or pending version uses it.
2. No history entry uses it, read from every entry file in both the cache and the storage folder, applied or not. If any entry or the journal cannot be read, the action stops and deletes nothing.
3. No running export, snapshot, publication, hydration or import holds it, and it is not an open part.
4. No copy of it exists in the storage folder or a split storage location. Such a file is an ordinary cache copy, handled by the existing cache release.
5. It was written before the drive was opened this time, so work in progress is never a candidate. Temporary files follow the same rule.

The action holds the packing and publication locks while it works.

Flow: a preview shows the count and size without changing anything. A destructive confirmation names that count and size and says the deletion is permanent. Only the previewed files are deleted, each one re-checked first. Cancelling or losing power part way leaves a valid drive, because every candidate is unused; running it again finishes the rest.

History lost: none. Remaining risk: a mistake in collecting references would delete a part that is needed and exists nowhere else, so the checks below cover every kind of reference one by one.

Also in this stage, with no deletion: packing stops after a failed attempt and waits for the Pack action or the next unlock. A backup or the unlock migration asking on its own does not restart it, so a failure cannot fill the disk again.

Limits: parts written since the drive was opened are never candidates, so the output of a failure in this session can be cleared after locking and unlocking. The check for each kind of reference is not complete: split storage copies, unapplied history entries, open parts and running snapshots have no dedicated case yet.

## Stage 2: history-only parts

| Option | How | Gains | Costs |
|---|---|---|---|
| A. Compact copy | Copy current files into a new drive with full-size parts and no history. The application deletes nothing; the owner removes the old drive after checking the new one. | No change to the drive format; the old drive is untouched; reuses the verified drive upgrade copy | Loses saved versions, the recycle bin and conflict recovery; new drive identity, so a new backup destination, saved unlock and split storage setup; needs room for the current files |
| B. Retirement record | An authenticated record marks parts as removed on purpose; history stays and affected versions show as unavailable | Same drive and identity | New drive format that earlier versions cannot open; publication, snapshots, restore, split storage and backup merge all have to understand it; an older backup merged later can bring the parts back |
| C. Rewrite history | Replace all history with one new starting entry and delete the rest | Same folder, smallest result | Other computers and earlier backups no longer fit the drive; highest chance of loss |

Decision on 2026-11-28: leave history-only parts. None of these options is being built.

## Without new code

For a drive created recently whose files still exist elsewhere: after updating, create a new drive, copy the files in, check them, and remove the old drive folder yourself. This reclaims both kinds of leftovers.

## Checks required before release

- One native check per reference kind, each proving the part survives: current, published, open handle, pending version, applied entry, unapplied entry, snapshot, export, publication, open part, import, storage copy, split storage copy, written this session.
- An unreadable entry deletes nothing.
- Interruption in the middle, then reopening with an empty cache and an unchanged storage folder, returns every file and version.
- A failed packing attempt does not start again by itself.
- Desktop checks for the preview, the confirmation and refusal while locked or busy.
- Synthetic drives only.
