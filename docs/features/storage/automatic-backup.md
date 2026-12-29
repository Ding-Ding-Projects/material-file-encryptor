# Automatic Docker Hub backup and snapshot retention

Once you are signed in to Docker Hub and have read the public repository notice once, every drive backs up on its own. You do not pick repository names or schedules, and old snapshots are removed so a repository never fills up.

## Turn it on

1. Open **Docker Hub backup** and sign in.
2. Read the notice: backups go to a **public** repository. Only encrypted data is uploaded, but anyone can see that the repository exists, how many drives and snapshots it holds, their sizes, backup times and drive labels. File names and contents are never visible.
3. Choose **Turn on automatic backup**.

Nothing is uploaded automatically before step 3. To keep one drive on this PC only, turn off its switch in the drive table or choose **Stop backing up** in its row menu.

## When a drive backs up

- **After changes:** about 1 minute after the drive goes quiet. Each new change restarts the wait. The drive keeps settling its file history for up to a minute after a write, so in practice a backup starts two to three minutes after the last change.
- **Periodic check:** every hour, which also catches anything missed, such as changes made while offline.
- **On lock:** a drive with changes waiting backs up when it locks.
- **On app close:** drives with changes waiting get up to 2 minutes to back up; anything still running then is cancelled and runs at the next start.
- **On reconnect:** drives that were waiting for the network back up as soon as it returns.

One drive backs up at a time. Using the drive always comes first: a running backup pauses at a safe point and resumes on its own. After a failure the app retries after 1, 5 and 15 minutes, then every hour.

**Pause and resume an upload:** while a backup is uploading, choose **Pause backup** in the backup panel or the drive's expanded row (also in its right-click menu). Parts already confirmed by Docker Hub stay there, and the pause survives a restart. In the same running app, **Resume backup** continues the original prepared snapshot and publish operation without staging or packing it again. After a restart it starts a fresh synchronization that reuses verified parts already on the registry. Automatic schedules and close-time backups skip a paused drive until you resume it. **Cancel** aborts the operation and clears the pause instead of resuming it.

The progress panel shows the files and bytes in the current upload, its average speed, elapsed time and an estimated time left with hour, minute and second units. When the upload is smaller than the whole snapshot, it also shows the full snapshot's file count and bytes so the incremental transfer is not mistaken for a partial backup. Native staging counts every referenced part, including parts already in storage and cache-only parts. Before packing, the app checks native diagnostics and skips the operation when the target is already 80 MiB with an empty packing queue.

**Keep backing up when the app is closed** is off by default. Turn it on in the installed app after signing in and acknowledging the backup notice. Check the registration result before relying on the scheduled task.

## Where backups go

New drives go to one shared repository, `<account>/material-file-encryptor-storage`, created as public if it does not exist. Several drives share it safely: each snapshot names its drive's vault id, tags are `mfe-<device id>-<random>`, and encrypted layers are content addressed. **Settings > Backup > Repository layout** applies to new drives only; it does not move a drive that already has a destination. **Move to its own repository** in a drive row's right-click menu points that drive at its own derived repository (`<account>/mfe-<drive>`). Snapshots already in the old repository stay there.

To point a drive at a specific repository, such as its original one, expand the drive row and choose **Change repository…**. Enter `namespace/repository` in **Docker Hub repository (namespace/repository)** under **Choose a backup destination**, then choose **Save destination and schedule** (also available as **Save destination** beside the field). Changing the destination does not upload anything by itself; use **Back up now** or leave automatic backup enabled.

A drive that already backs up to a repository you chose keeps it. A drive set up with a private repository is not backed up automatically; its own schedule still works.

## Keep snapshots for each drive

After every verified backup, the drive keeps:

- the latest **10** snapshots,
- one per day for **7** days that have snapshots,
- one per week for **8** weeks that have snapshots,

so at most **25** per drive. Change the three numbers in **Settings > Backup**. **Prune old snapshots now** in a row menu applies them without a new backup.

Pruning is deliberately narrow:

- Only snapshots **this PC** published **for this drive** are candidates. Other drives in the same repository, and this drive's snapshots from other computers, are never touched.
- The newest verified snapshot is always kept, and so is any snapshot a restore on this PC is reading.
- Each snapshot is removed by manifest digest with a delete-scoped Docker Hub token. The app then checks that both the digest and the tag answer "not found"; a tag that stays behind is removed through the Docker Hub API and checked again.
- A removal that cannot be confirmed never fails the backup. It is counted, shown on the page, and tried again after the next backup.
- Encrypted layers are left to Docker Hub; layers shared with other snapshots or drives stay usable.

Snapshots made before this update carry no creation time. The app dates them from the Docker Hub tag list; if that is unavailable they count as the oldest and are kept only by the "latest" rule.

## Continue after 1,000 tags

The meter counts the tags shared by all drives in a repository. At 1,000 tags, a new snapshot continues in a verified numbered repository. Earlier repositories remain available for restore. [Read about continuation and retries](registry-sync.md#continue-after-1000-tags).

## Docker Hub pull limits

Docker Hub counts every manifest read as a pull, and a personal account gets a limited number per hour (200 when this was written). Before each backup the app checks each snapshot with a request Docker Hub does not count and reads a snapshot only the first time it sees it while the app is running, so after the first backup of a session a backup costs at most one pull however many snapshots the repository holds. If the account runs out anyway, for example because other tools pull at the same time, backups fail with a retry and continue once the hour has passed.

## What the page shows

- A summary line: backed up some minutes ago, backing up with a percentage, waiting for connection, or needs attention.
- The drive table grouped by repository: visibility, drive count and the tag meter, then each drive with its last backup, snapshot count, state and switch.
- The row menu: Back up now, Restore…, Prune old snapshots now, Move to its own repository, Stop or Start backing up, Open this drive, and Remove this drive's backups…, which lists the exact tags this PC uploaded for the drive, offers Copy list, and removes only after you confirm. The drive's switch is turned off afterwards.

## Verification state

- Unit and service tests cover retention selection, drive isolation, failure safety, retry timing, triggers and request validation.
- Pruning was run against real Docker Hub through the production sync service and transport with two synthetic drives in one repository: only the first drive's old snapshots were removed, the second drive's stayed, the deleted digest answered "not found", and the newest snapshot restored with its data intact.
- The packaged app was run with real drives against a test repository on Docker Hub: after the notice the first automatic backup started within seconds, a change was backed up automatically about two and a half minutes after the write, pruning removed the older snapshot, the row menu removed exactly the drive's own two snapshots while 13 other tags stayed, and a drive pointed at a repository the account cannot create showed Needs attention without uploading anything.
- Not yet proven: a drive from another computer shown read-only in the table, renaming a drive label, a size column, the tag meter turning amber near 1,000 tags, and background backup while the app is closed. See ROADMAP.md.
