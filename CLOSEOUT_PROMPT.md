# Current continuation handoff

Repository: `Ding-Ding-Projects/material-file-encryptor`. Work is on the primary working tree and `main`.

## Objective and latest user steering

Prioritize the current bugs first. The user needs the large amount of data currently in cache to publish correctly. Backup Pause and Resume must not repack or stage the same work again, progress must show the whole snapshot, average speed, elapsed time and an explicit ETA, and the app needs an internet bandwidth limiter with a global button named **My brother is mad**.

## Recent commits and remote proof

- `c5076a581206856cd1ab0dda255d05d9e0beb972`: large-drive journal compaction and refresh-in-place fix.
- `5457ddd2d0767fc26d898fbe2e4a43b2b2d74a18`: safe-boundary Resume, full snapshot progress, cache publication regression and close-path guard.
- `0559624bcfdf25d31e2c55abdd7fcefc98a28c99`: packaged backup evidence handoff.
- `651a40d2e95714621086cff01c1228883556628b`: internet bandwidth limiter implementation.
- `a1924355bda277f755226420532a8620308dafb1`: limiter article catalogue registration.
- `79f30c098629969a2364d9cd604fbd0010e2531f`: catalogue ordering kept scoped.
- `a893e82b7e4b0bc4c01fdd498b1b3eea44bddc57`: packaged limiter evidence handoff.

`git ls-remote origin refs/heads/main` returned `a893e82b7e4b0bc4c01fdd498b1b3eea44bddc57` after that push. The required no-op push of the shared instructions repository also completed without changing its unrelated dirty work.

## Implemented and verified

- Large-drive journal checkpoints omit a matching duplicate baseline and allow up to 1 GiB of metadata. The interrupted-session startup path no longer creates a recovery-required state or blocks automatic unlock. Backup overview refreshes patch existing controls instead of rebuilding them.
- A cache-publication regression creates 20 pending cache-only files, reopens the drive, confirms every new part reaches storage, and reads all 20 files back intact. The full native suite passes 90/90.
- Person-paused uploads stop at a safe upload boundary and resume the original publish call instead of staging, packing and publishing again. Native diagnostics skip packing when the target is already 80 MiB with an empty queue. Lock and close still yield and release a paused lease.
- Backup progress includes storage-resident and cache-only parts, full snapshot totals, average speed, elapsed time and an hour/minute/second ETA. Packaged backup evidence passed with inspected screenshots and no clipping; the focused backup suite passed 87 checks with the intentional live-registry test skipped.
- The global **KB/s** button opens **My brother is mad** on every workspace page. Independent upload and download limits persist in `bandwidth.json`, with validation, presets and an active indicator. Main-process `fetch`, workflow downloads and schedule-source responses are throttled without changing Windows QoS, other apps, Git or Docker CLI child processes.
- Packaged limiter verification at source `79f30c09` saved `64 KB/s` in both directions, worked on Settings, read the same values through the real preload bridge and settings file, and showed the same values after restart. Both screenshots were inspected with no clipping and zero renderer errors.
- Limiter and schedule tests pass 20/20. Package privacy checks pass with no rejected entries.

## Evidence

- `out/evidence/task-unlock-refresh-ui/receipt.json`: packaged backup startup, refresh and Pause/Resume proof.
- `out/evidence/task-bandwidth-limiter-ui/receipt.json`: packaged limiter save, Settings access, readback and restart proof.
- Limiter artifact hashes: executable `abb15cc97a8ea052ba7bacd400d0b9c3e8a4f99ce0177addc901eb4c3bf3bdc0`, app archive `4dfeac77302073728ccefe90a36c62b701aa7e705d919d631a8af81d386281cd`, native host `a2e62e37cb3b98311f781579118740bcd90ea0e0a8159085d48008b5d6fd64d2`.

## Remaining work and blockers

- The real 62 GB drive has not been opened because its password was not available to the agent. Actual user-data repair is not claimed. Use the normal unlock flow after installing a normal update and verify that pending cache parts publish to storage and the complete backup follows.
- No live Docker Hub upload or restore was performed for these checks. The live-registry test remains intentionally skipped.
- The pre-existing documentation inventory failure remains separate from this work. One session UI test remains unverified because its Playwright browser binary is absent on this host; 26 other session checks passed.
- The existing user installation was not force-closed or force-updated. Installed-update acceptance is separate from source and packaged verification.

## Next safe steps

Install a normal update, unlock the real drive through the normal flow, inspect pending cache publication to storage, then run a complete backup and inspect the full snapshot count and byte total. If live-network acceptance is wanted, use a dedicated synthetic destination and record it separately. Read back the release workflows before calling them green.
