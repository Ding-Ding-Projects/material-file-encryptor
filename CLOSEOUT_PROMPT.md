# Closeout, 2026-12-02 (unfinished work, preserved)

Copy the block below to continue this work.

```text
Repository: Ding-Ding-Projects/material-file-encryptor (public).
State: UNFINISHED. Nothing from this redesign is on main yet. main is at 7d40d36f (release v1.1001.1).
All work is pushed on the integration branch ai/feature/20261201-living-vault (tip a14ec608 when this was written)
and, for the packaged-build proof lane, on ai/feature/20261201-proof. Every other ai/feature/20261201-* branch is an
ancestor of the integration branch.

Done on the integration branch:
- Living vault redesign of every page, built to design/living-vault-2026-12 (51 boards, INVENTORY.md, HANDOFF.md).
- Drive search in the navigation drawer; buttons that open each drive's storage, cache and parts folders.
- Guided GitHub sign-in for Cheap LFS at the top of Split storage.
- "New drive with Cheap LFS": menu entry, command, and a step in the five-step Create a drive wizard.
- Docked workspace (dockview-core 8.9.1 from the public dockview-material branch material, pinned SHA 02097473).
- Fix for Home painting blank under the dock; History/Recycle Bin timeline rows; locked-drive page; Share and File
  hosting as docked pages; board motion curves; clean-up reminder card.
- Unlock/restore password repair (plain wrong-password message; already-open drive is mounted instead of re-unlocked).

Still to do, in order:
1. Packaged Proof lane (branch ai/feature/20261201-proof): packaged build driven on a hidden desktop with a throwaway
   drive; real screenshots saved under docs/images/captures/packaged-20261202/. Merge its branch into the integration branch.
2. Replace every README capture with current genuine screenshots; archive the old ones in design/superseded-captures.md;
   keep contracts/current-presentation-images.json and its guard test green.
3. Update ROADMAP.md, CHANGELOG.md, HANDOFF.md (append at the end), design handoff and inventory.
4. Merge the integration branch into main with --no-ff, push main, prove with git ls-remote, read back the release
   (isDraft false, isPrerelease false).
5. Then clean up the task-owned branches and worktrees only: archive first, prove ancestry,
   remove only proven task-owned items.

Known exceptions (named, with reasons): no per-file sync status chips (no such data); no Documents/Downloads controls
(no such feature); moments never block the page, so no Replay/Skip demo buttons; force-lock, conflict, quit and trust
dialogs are separate windows and are not captured.
Known red on the base commit too: feature-delivery-surfaces, desktop-home Quit, browser-native-access-context,
documentation-translations, destructive-actions-audit real tree, ui-history, ui-archive-localization, Chromium fixtures,
registry-sync-prune, managed-export, startup-verification, quicktype-studio (needs npm ci in the primary checkout).
Not verified yet: the Cheap LFS create flow and real GitHub release upload in a running app; the restore-password flow
against a real Docker Hub restore; installed copy on the owner's PC (1.971.1) was not updated.
Rules: never touch main until the gate in step 1 to 3 is met; ordinary professional English in the repository.
```
