# Encrypted registry backup, restore and synchronization

Open **Docker Hub storage** directly from the main navigation. Sign-in, destination setup, synchronization, schedules and restore are at the top of this view. Enter an existing Docker Hub repository as `namespace/repository` and select its expected public or private visibility. Authentication stays in the main process and uses the supported Docker Desktop credential store. The renderer never receives credentials. Saving configuration does not upload data. Packing and image export remain available below the backup controls.

## Back up and synchronize

**Run encrypted sync now** discovers the repository's immutable snapshot references, verifies downloaded manifests and encrypted objects, and appends missing objects without replacing existing bytes. Native root admission occurs before incoming objects are written. The native engine replays encrypted transaction ancestry and preserves concurrent file versions through its existing deterministic conflict-copy behavior.

The outgoing snapshot is taken at a native transaction boundary. An unlocked or mounted vault can continue receiving later writes while its frozen encrypted object closure is staged. Each lease protects the selected parts against reclamation until staging finishes. Locked storage uses the existing source reservation. Registry backups include encrypted configuration, transaction history and referenced encrypted parts. They exclude the activity diary, live journal and credentials.

Cache-only parts are not discarded merely because storage has fewer part files. Opening the drive publishes pending encrypted cache changes into storage, and a snapshot includes every part referenced by that synchronized history, whether it arrived from cache or was already in storage. Unreferenced leftovers are not uploaded as though they were current data.

Every publication has a unique reference and a verified content digest. The implementation does not overwrite a shared latest tag. Two computers retain their independent local sources and caches. Concurrent edits are reconciled through immutable transaction history, rather than one computer's clock deciding which copy survives. This does not provide live coauthoring in arbitrary editors.

Docker Hub can redirect encrypted blob downloads to its documented HTTPS content-delivery host. Blob reads follow at most three redirects on the exact digest-bound path, with one shared timeout and no authorization or cookies sent across origins. Manifest and upload requests retain their stricter original-origin boundary, and downloaded bytes still require the exact declared length and SHA-256. An interrupted verification may leave a valid immutable publication at the destination; inspect and resume it rather than deleting history or blindly publishing another snapshot. See the [official Docker host list](https://docs.docker.com/desktop/enterprise/allow-list/) and [OCI redirect requirements](https://github.com/opencontainers/distribution-spec/blob/main/spec.md).

## Configure a schedule

Scheduling is disabled until explicitly enabled. Choose an interval from 5 minutes to 7 days, or selected weekdays and local `HH:mm` times in an IANA time zone. Configure missed-run behavior and retry delay. The calendar skips nonexistent clock-change times; a consumed repeated local occurrence is not scheduled twice.

The installed application can register an optional per-user Windows task that checks due work every five minutes while the user is signed in. The task uses the exact installed executable with `--registry-sync`, least privilege and an interactive logon token. It does not store a login password, wake the computer or sign in. Normal background startup does not automatically unlock or mount a vault. Active application instances receive the due-work request without bringing their window forward.

Startup reconciles an enabled background schedule with its owned task and checks due work promptly. An owned task must retain its enabled five-minute trigger as well as the expected executable and principal. Calendar retries retain the original scheduled occurrence. A background operation on another vault keeps that vault as its owner; select the named vault to review progress or cancel that operation.

Task replacement or removal requires the recorded task identity, executable, principal and arguments to match. Task Scheduler saves only settings that differ from its defaults, so an absent `RunLevel`, `WakeToRun` or `Enabled` is read as its default instead of as an unowned task; a task that genuinely asks for elevation, a wake, another command or another principal is still preserved untouched. A modified or ownership-uncertain task is preserved. Unavailable registration remains an explicit incomplete result on the saved destination, with manual synchronization still available, and never fails the destination itself. Native installed task execution requires separate runtime verification.

## Restore on another computer

A local vault is not required to configure a destination, list snapshots or restore. Select an immutable digest and choose a parent folder through the native folder chooser. The application creates a new uniquely named destination, verifies the encrypted inventory and publishes its configuration last. Existing vaults remain selected and unchanged. The result shows the exact restored location; choose that folder in the normal unlock workflow. Unlock still authenticates the vault key and encrypted metadata.

Restoration is a ciphertext copy, not an automatic unlock or in-place rollback. If an interrupted restoration leaves an incomplete destination, retain it for inspection and retry into another fresh destination. Never replace a usable vault merely to retry.

The application retains the exact restore destination and whether copying completed across restarts. A partial copy is labelled incomplete. Storage progress reports completed encrypted files and bytes; upload preparation counts describe prepared data, not confirmation that every network byte has arrived. Synchronizing locked storage reports deferred native replay and requires a later explicit unlock to review merged file changes.

## Progress, pausing and incremental snapshots

The page names the step that is running: checking the destination, waiting for the drive, downloading changes from other devices, applying downloaded history, preparing the encrypted snapshot, uploading and verifying. Each step shows its own counts (parts, files and bytes) with a determinate bar whenever a total is known, average speed, the time the step has taken, the total time, and an estimated time left with hour, minute and second units. When the current upload is smaller than the whole snapshot, the panel also shows the full snapshot's file count and bytes. Native staging totals include every referenced part, including storage-resident and cache-only parts, not just the suffix that still needs copying. Stored times such as the next scheduled run are shown as local dates and times.

Synchronization is incremental. Revisions already merged on this computer are not downloaded again, and an object the drive already holds is skipped even inside a new revision. Encrypted objects are immutable and the drive never deletes them from its storage folder, so an object that a snapshot in the repository already references is linked by its digest instead of being read, copied or uploaded again. The current native host pins sealed cache-only parts until upload finishes and reads storage parts in place. Older hosts can still stage copies. A large layer that an interrupted run already uploaded is detected with a registry `HEAD` request and not sent twice. Every new object is still read and checked against its hash before it is sent.

A drive that is still writing a large change answers "busy" for a while. The page shows this as **Waiting for the drive to be ready (the drive is finishing other work first)** for up to fifteen minutes and switches to preparing the snapshot as soon as the drive starts. While the drive prepares or holds a snapshot, other drive requests may be refused for a moment; the status bar then reads **Backing up…**, the file list keeps its last known listing and refreshes shortly after, and no error banner is shown.

Locking, unlocking, mounting and unmounting the drive always work during a backup. The backup stops at a safe point, releases its snapshot lease, keeps every object it already downloaded or uploaded only if it was verified, and shows **Backup paused while you used the drive; it will resume.** It resumes by itself about a minute later, even when the schedule is off, and the pause survives a restart. Listing and restoring snapshots never hold the drive.

A person can also choose **Pause backup** while a synchronization is uploading. The active transfer stops at its next safe upload boundary and the uploaded encrypted layers stay on Docker Hub; the pause record and last progress are saved in `registry-sync.json`, so it survives a restart. In the same running app, **Resume backup** continues the original prepared snapshot and publish operation instead of staging or packing it again. After a restart it starts a fresh synchronization that reuses verified parts already on the registry. Automatic schedules and close-time backups skip a person-paused drive until it is resumed. **Cancel** aborts the operation and clears the pause record without deleting already uploaded layers. Before packing, native diagnostics are checked and a drive already at 80 MiB with an empty packing queue is left alone.

## Cancellation and failure recovery

Choose **Cancel** to stop this run. The overview keeps the last reported counts and offers **Continue backup** for the affected drive. You can also start a new backup for that drive. The app checks the current files again because you may have changed them since cancelling. Preparation and upload are separate steps, so the percentage may change. A cancelled run does not count as a verified backup.

On retry the app checks for completed encrypted objects of every size, even before a snapshot has been published. For unfinished objects it asks the registry to confirm the last acknowledged byte range before continuing. Upload locations can contain private authorization data. They are stored separately under operating system protection, never in the progress report. If protection is unavailable, the session expires or the saved range is invalid, that object may need to start again. An in-flight request without an acknowledgement may also need to repeat. Keep the drive and destination unchanged for the best chance of reuse.

Cancel does not switch off future schedules. Use **Pause backup** to hold the current prepared plan while the app remains open.

Cancel ends the operation within seconds; it no longer waits for a native request to finish. A snapshot lease that the drive grants after Cancel is released as soon as it arrives. Snapshot staging that stops making progress for ten minutes is stopped with a plain reason, and a release the drive never confirms times out after thirty seconds. A failed lease release retains ownership and blocks new synchronization or safe shutdown until explicit cancellation/release recovery succeeds. Interrupted uploads may leave unreferenced blobs; they never become a complete snapshot without a verified manifest. Retries discover existing publications before sending another revision. Local data and the previous complete publication remain retained.

There is no fixed total byte or object-count quota for registry uploads. A single bounded encrypted object, the metadata reader and the destination have their own constraints. The client reads a maximum of 32 MiB per manifest or configuration and bounds retained catalogue metadata to 64 MiB. It refuses a configuration it could not read back. These are data validation boundaries, not an upload allowance.

## Continue after 1,000 tags

The next changed backup uses a numbered repository such as `vault-continue-2` under the same account. It keeps the original visibility, checks ownership and write access, and saves the verified destination before uploading. If the name is occupied by an unrelated repository or creation cannot be confirmed, the backup stops. An unchanged snapshot needs no new tag. The original remains accessible from the snapshot list. Retention on the new destination does not delete old repositories.

The transition reuses the prepared inventory. The new repository needs a complete snapshot, so encrypted parts may need to be sent again. After an interruption, preparation can reuse local checks for unchanged parts. Changed parts are checked again, and bytes are verified before upload. Reopening the drive, checking history and any required packing can still take time. A backup made before this feature cannot supply a saved retry record.

## Copy files during a backup

Keep copying into the unlocked drive. A backup records a fixed set of encrypted parts. Later writes stay queued for the next automatic backup after the drive goes idle. With automatic backup off, run the next backup yourself. An active transfer can continue beyond an hour. A full hour without progress ends the operation, and individual network requests have shorter timeouts.

On ordinary local folder drives, large reads use storage directly. Each open session keeps up to 512 MiB of eligible new duplicate data. The limit excludes older cache contents, pending writes, pins, open files and snapshots. Split storage, optional local history and private transport have separate retention needs. Packing can still need space for old and replacement parts, and previous versions remain in history. Never delete the cache to make room during a move. After the drive finishes writing, use its cache controls to release only verified duplicates.

A restore verifies the download in place, releases consumed temporary objects after successful destination writes and publishes the configuration last. Leave enough room for the restored data. An incomplete restore is not a usable backup.

## Release duplicate cache data

When the drive is unlocked and quiet, open storage maintenance and choose **Review duplicate cache**. Wait for the comparison to finish. The preview checks encrypted parts against storage without making another full copy. Large reviews can take time. Inspect the count and bytes before confirming. The drive checks again before releasing a cache copy. Changing drives or writing new data may require a new review. A matching file name alone is insufficient. Protected, missing or changed copies stay in place. This action does not delete stored parts or shorten history.

## Back up while the window is closed

In the installed Windows application, sign in and review the backup notice first. Enable automatic backup, then turn on **Keep backing up when the app is closed**. The switch starts off. Check registration status before relying on it. The scheduled task runs as the signed-in user. It checks eligible drives at the saved interval without unlocking them or opening the workspace. Keep the computer awake and storage accessible. Paused drives, unresolved failures, opt-outs, private destinations and drives already handled by a manual schedule do not start a second automatic backup. Turning the switch off leaves independent manual schedules intact.

The retention controls apply separately to each drive. Review the newest, daily and weekly values and the combined maximum before saving.

## Inspect backup progress

Open **For the curious** below the backup progress card in Docker Hub storage. Verify the drive shown or choose a drive if prompted. You can also open the selected drive's one-off backup controls. Under **Backup progress report**, choose **Save Dockerfile** or **Save Compose YAML** and select a new filename. Both files describe the transfer at save time and identify the last verified snapshot separately when available. A missing reference means this destination has no matching verification record. The reports contain no encrypted files or login details, but the repository name and digest can identify a backup. Review them before sharing. These files are for inspection only and cannot run or restore the drive.

## Verification boundaries

Focused tests exercise the actual local OCI registry protocol, independent publication, digest verification, schedule calculations, fresh-folder restoration, source admission and release recovery. Native fixtures separately test authenticated encrypted snapshots and conflict preservation. Tests use synthetic data in an isolated Ubuntu WSL distribution before any production upload.

Packaged GUI interaction, mounted-drive behavior, installed task execution, production Docker Hub behavior, release downloads and installed updates each require their own source-bound evidence. Source checks or WSL protocol success do not imply those results. Current evidence and remaining work are recorded in the project handoff.

This category exposes no product HTTP API. A Postman collection is not applicable.

## Guided sign-in and explicit visibility

The storage panel provides guided sign-in through the official Docker CLI device flow. It first verifies the existing protected sign-in. When no sign-in is stored, it displays a temporary device code and explicit Copy code and Open authorization page controls. The application opens only `https://login.docker.com/activate`; passwords and access tokens are never entered in the application. Checking, authorization, verification, cancellation, expiry and unavailable states remain distinct. A successful CLI exit is followed by verification of the stored sign-in before success is displayed. Existing stale or unavailable credentials are preserved rather than silently replaced.

New empty destination forms explicitly default to public. Existing saved settings without a visibility field remain private. Public destinations require authenticated metadata with matching namespace and name, public visibility and write permission; private destinations require the corresponding private visibility. The expectation is rechecked before publication. Changing the form does not change provider visibility or begin synchronization.

Public encrypted objects and snapshot metadata are downloadable by others. Encryption does not hide object sizes, identifiers or publication timing. The provider's free public-repository allowance remains subject to its current limits and fair-use rules. Do not enable paid upgrades or use real data for a synthetic verification run.

The sign-in state machine, renderer controls and physical packaged-resource resolution have focused source-test coverage. The downloaded `v1.845.1` relay passed native compilation, actual ConPTY initialization, owned-child cancellation and natural-exit checks with a fixed synthetic child. See [the source-bound relay receipt](../../evidence/registry-login-native-81cb8ca5.json). Those results do not establish actual device authorization, installed behavior or the subsequently changed navigation. Built GUI acceptance is recorded separately in the handoff.

## Delivery and verification state

Normal release v1.851.1 is bound to source `015bfac74d10fe49fbf785f2ba99616be19b460f`. Its downloaded installer, full package and release index match published SHA-256, SHA-1 and length records. The existing installation still needs a safe normal exit before the supported update can be applied. Download verification is not installed-update proof.

The exact root build at that source passed with unchanged source, current native fixtures and zero rejected entries in the package privacy scan. See [the build receipt](../../evidence/registry-build-015bfac7.json). The GUI verification driver now follows the direct storage entry and opens the real navigation drawer at narrow widths before activating storage. Focused checks cover visibility, disabled controls and bounded waits; they do not establish pointer or keyboard delivery.

The [public synthetic provider receipt](../../evidence/registry-public-6bf655f9.json) separately records synchronization, independent-device convergence and fresh restore. The full 33-state, 48-configuration GUI matrix, physical display-scale evidence and installed scheduled execution remain incomplete. Existing package diagnostics have zero accepted matrix rows.

## Version-bound conflict review

The desktop bridge exposes `listRegistryConflicts` and `resolveRegistryConflict` only through the selected vault session. Paging is bounded; conflict identifiers and version identifiers use fixed hexadecimal forms. Resolution freezes the reviewed identifiers, opens a main-owned localized confirmation with Cancel selected, and checks session, shutdown and registry admission again before the native request. Native replay must compare the exact versions atomically. A changed review requires refresh and reselection.

Deletion intent is a separate transaction identifier, with a null preserved live version. It is never represented as an existing file. Historical divergence recovery must return two distinct actual paths; missing or malformed results stay unverified. Confirmation cancellation sends no native mutation. Current source checks do not establish packaged or mounted acceptance.
