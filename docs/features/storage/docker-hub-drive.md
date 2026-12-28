# Docker Hub drives without choosing a folder

A Docker Hub drive keeps its encrypted files in a folder the app creates for you and backs them up to a Docker Hub repository. You never choose a storage or cache folder. Both flows start from the same repository picker.

- **Create a drive** asks whether the drive lives **On this computer** (the original flow, unchanged) or on **Docker Hub**.
- **Open a drive from Docker Hub** finds drives this app has already backed up, restores the one you pick, then unlocks it.

Both are also in the command palette as **New Docker Hub drive** and **Open a drive from Docker Hub**, so the New tab catalog lists them. The create and unlock dialogs carry a **Use Docker Hub, no folders** or **Open from Docker Hub** button.

## Create a Docker Hub drive

1. Choose **Create a drive**, then **Docker Hub**. No folder picker appears.
2. Sign in to Docker Hub if you are not already. The guided sign-in shows a one-time code and opens the official page. Your password is only typed on `login.docker.com`, and the code is never saved.
3. Pick a repository from the picker. The account's own `material-file-encryptor-storage` is proposed first, and the picker says when it already holds drives. A missing repository is created as a public repository.
4. Enter a drive name, a drive letter and a password, or choose a key file. The dialog repeats the public warning: anyone can download the encrypted files, and `vault.json` allows offline password guessing, so use a long passphrase or a key file.
5. Choose **Create drive**. The steps run in order and each one is shown: creating the folders, creating and mounting the drive, preparing the repository, saving the destination without enabling a separate hourly schedule, and the first encrypted sync. The background task stays off until you turn it on.

If the drive itself cannot be created, the unused folders are removed and nothing is kept. If a later step fails, the drive stays mounted, the dialog names the reason and **Retry** repeats only the failed step.

## Open a drive from Docker Hub

1. Choose **Open a drive from Docker Hub**, or **Open from Docker Hub** in the unlock dialog.
2. Pick a drive. Each drive found in your repositories is a card; one click picks it together with its latest snapshot.
3. Review the snapshot list. The latest one is already selected, and restoring never changes Docker Hub.
4. Choose **Restore**. The snapshot is downloaded, every part is verified, and `vault.json` is written last. The first restore creates a folder in the app's own data area. A later attempt to open the same completed repository snapshot reuses that local drive folder, checks its vault identity, and skips the download. **Advanced: choose folder** always creates a folder inside the parent you select.
   While it runs, the screen shows the four steps (read the file list, download and verify, check the drive, write the folder), the files and bytes done out of the total, average speed, files per second, estimated download time left, time so far, the object being received, a count for each kind of object and the folder being written. The estimate counts each file as a request of its own, so it stays useful when a snapshot holds many small files. The check step reports no count.
   The **Pause restore** and **Cancel restore** controls stay pinned at the bottom while the progress details scroll. **Pause restore** stops the running transfer while keeping the files already downloaded and verified. **Resume restore** continues from those files instead of downloading them again. A paused restore can be resumed after closing and reopening the dialog, or after restarting the app: reopen the same repository snapshot and choose Restore. Only one paused restore is kept at a time; finish or cancel it before starting a different snapshot. **Cancel restore** removes the incomplete staging folder and any empty drive folder created for that restore.
5. Enter the password or key file and choose **Unlock and mount**. A visible progress state stays up while the drive opens, duplicate clicks are ignored, and Escape or the dialog close button cannot dismiss it during restore or mount. The app checks every known vault session for the same mounted local copy and selects that session instead of unlocking it again. If it cannot safely select the session, it stops without issuing another unlock. A retry after an unsuccessful unlock returns to the original session, and a link retry stops if the drive is no longer mounted. It also checks live drive state after an interrupted response. The repository is linked to the drive with the schedule switched off. If the drive unlocks but the repository link cannot be saved, the dialog says the drive is mounted, names the link problem and offers **Try linking again**, so the password is never asked for a second time.

Closing the main window while restore or mount is in progress keeps the window open and shows a short status message. When no drive action or managed server is running, closing the main window hides it in the tray. After the mounted result appears, hiding the window leaves the drive mounted in the tray; choosing **Quit** locks it. The mounted screen names the drive letter so it is clear that the drive is already available.

The dialog draws its own opaque themed surface and backdrop scrim, so a glass theme cannot let Settings controls or the sidebar show through it. At narrow widths the four-step list wraps into a compact grid without a horizontal scrollbar, and the header stays within the dialog.

## The repository picker

- **Search** with the shared search control, which has its own regex builder beside it. Repository names, drive names and drive ids are searched.
- **Filters**: All, Has drives, Empty, Public and Private, each with a count.
- **Each row** shows the repository name, a public or private label, when it was last pushed, its size when Docker Hub reports one, and how many drives were found.
- **Drive cards** under a repository show the drive name when the snapshot carries one, a short drive id, the last backup time, the number of snapshots and the size.
- **Keyboard**: arrow keys, Home and End move through repository names and drive cards.
- **Progress**: results appear while the scan runs, **Refresh** scans again, and a repository that cannot be read shows its own message without blocking the list.

The list covers your account and the organizations Docker Hub lets you read. If organizations cannot be listed, the picker says so and shows only your account.

## How drives are detected

The app reads the repository's tags and groups the snapshot tags (`mfe-<device id>-<revision>`) by device. The newest snapshot of each device is fetched and verified, and its authenticated configuration names the drive. The scan is bounded in pages, repositories, tags, devices, concurrency and time, and finished results are kept for the session. New snapshots also carry the drive name as the optional manifest annotation `io.material-file-encryptor.drive-name`. The name is user text: anyone who can read a public repository can read it, so keep anything private out of it.

## Where the files live

The local encrypted copy sits in a per-drive folder below the application data area, in `Drives\<drive id>\storage` and `Drives\<drive id>\cache`. It is local storage, and only ciphertext leaves the computer. **Show folder** opens it. A first restore creates a fresh folder, never follows a link and restricts access to your account where the platform allows it. Later automatic attempts reuse only a completed app-owned restore whose local vault identity still matches; a folder chosen through **Advanced** is always new. The same destination rules as every other folder apply.

## Failure modes

- **Signed out or offline**: the picker says which and offers the guided sign-in.
- **Repository the account may not create or write**: the dialog names the reason before anything else changes.
- **Interrupted or failed restore**: the incomplete folder from that attempt is removed. A paused restore keeps its verified downloaded files until it is resumed or cancelled. A completed local copy is kept and can be reused on the next attempt.
- **The app closes during restore or mount**: the main window remains open until the operation finishes or the person cancels restore in its progress view. If the restore is paused first, the app can close and the same snapshot resumes from its kept files next time. One paused restore is kept at a time.
- **Wrong password at unlock**: the restored folder is kept and only the unlock is retried. Unlock also fails while another drive is still open, so the message names that as the other thing to check.
- **Docker Hub link could not be saved after a successful unlock**: the drive stays mounted, the mounted screen shows the link warning, and **Try linking again** repeats that step alone. A background schedule that the Task Scheduler refuses is reported on the saved destination and never blocks the drive itself.

## Verification

Isolated verification profiles cannot use the real Docker Hub sign-in or drive catalog, even when a loopback registry is configured for other storage tests. Those account and drive workflows are unavailable in verification until a dedicated isolated transport is provided. Automatic backup, sharing and file hosting are also unavailable there. Loopback synchronization does not use live-provider authorization or retention callbacks, and the verification profile blocks live-provider methods even through indirect services.


The host side, the picker, pause and resume state and both flows have source tests with a fake registry. Real Docker Hub listing, upload and restore are not covered by source tests and remain unverified until run against a real account.
