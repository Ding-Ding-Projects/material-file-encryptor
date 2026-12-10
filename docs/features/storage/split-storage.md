# Split storage and mirrors

Split storage spreads the encrypted parts of a drive across several places: for example half in the main storage folder, a quarter on a USB drive and a quarter in Docker Hub. Mirrors keep complete, independently openable copies of the whole storage folder. Open **Split storage** from **Local tools**, from the link at the top of **Docker Hub storage**, or by searching for **Mirrors** in the command palette or the New tab catalog.

Every location holds only ciphertext: exactly the bytes already in `parts/`. The unit is one whole encrypted part, so the **Part size** setting in Storage maintenance decides how fine the split can be.

## What stays where

- The **main storage folder** always keeps `vault.json`, `commits/` and `activity/`. Metadata never leaves it for a share location.
- Each share location receives whole parts. Folders are written to `<folder>/MaterialFileEncryptor-Split/<drive id>/parts/`, with a copy of `placement.json` so the folder describes itself. Docker Hub receives its share as its own snapshot tag.
- `placement.json` in the main storage folder lists part ids, sizes, location ids, your labels and the settings. Part ids and sizes are already visible in `parts/`, so it adds no plaintext leakage. **Labels are visible to anyone who can read the storage folder**, so do not put secrets in them.

## Set up a USB share

1. Open **Split storage** and choose **Add a drive or USB location**.
2. Choose **Choose folder…** and pick a folder on the USB drive. A folder inside the main storage folder, the cache folder or the mounted drive letter is refused.
3. Give it a label such as `USB backup (E:)`, then set its **Share weight**. A weight of 1 next to a main weight of 2 gives the USB drive a third of the parts. The percentage next to each location and the bar update as you type.
4. Optionally set a **Capacity cap**. The planner never assigns more than the cap.
5. Choose **Preview**. The plan shows how many parts and bytes would move and which files would be unavailable if one location were disconnected.
6. Choose **Save settings**, then **Apply split**. Nothing moves until you apply.

## Add Docker Hub

Choose **Add Docker Hub** and enter a repository as `owner/name` in lowercase. Sign in on the Docker Hub storage view first. Only ciphertext is uploaded, each part as one content-addressed layer. A public repository is allowed because only ciphertext moves. As the [registry backup article](registry-sync.md) explains, a public repository holding `vault.json` would allow offline password guessing. This feature never uploads `vault.json` to a share location, so a split share does not add that exposure. Mirrors on Docker Hub do contain `vault.json`; use a key file or a long passphrase for those.

## Add Cheap LFS (GitHub releases)

Cheap LFS stores encrypted files as GitHub release files. Choose **Add Cheap LFS** to use it as a share, or **Add a Cheap LFS mirror (real-time)** to keep a complete copy there.

1. Choose **Sign in with GitHub** in the GitHub account card at the top of the Split storage page. It is there even when every drive is locked. Copy the one-time code, choose **Open GitHub**, paste the code and approve; the page continues by itself and names the account. Cancel stops it and changes nothing. Cheap LFS uses the signed-in account of the GitHub CLI that ships with the app; the access token stays in the main process and is never shown or logged.
2. Use the in-app repository browser. **Search accounts and organizations** chooses your personal account or an organization, and **Search repositories** filters its repositories; each search has its own regex builder and state. Searches cover loaded results. If more results are available, choose **Load more organizations** or **Load more repositories** to extend the list and search it. Select a repository to see its actual visibility and whether the signed-in account can upload release files.
3. To create a repository, enter a name and choose **Private** or **Public**. New repositories default to private, are initialized by the app, then read back to verify the exact owner and name, visibility, write access and default branch. Organization creation appears only when the signed-in account can list and create there. An existing repository must have at least one commit because a release needs a tag, and the account needs release write access.
4. Optionally enter a **Release name**. Without one, releases are named `mfe-<first 12 characters of the drive id>-<location id>-v1`, `-v2` and so on, so two drives never share files.

**Limits.** One file is at most **1.5 GB** (1,500,000,000 bytes). The app refuses a larger file before sending anything, and the planner never assigns a larger part to Cheap LFS, so such a part stays in another location. The default part size is well below this limit. One release holds at most 900 files; the next file opens a new numbered release. Releases are created as normal releases that are never marked as the repository's latest.

**Verification.** Every upload is checked: GitHub must report the same size and, where it reports one, the same SHA-256. When it reports no digest, the file is downloaded again and hashed. A file that does not verify is deleted and the step fails, so it is never recorded as a copy.

**Real-time sync.** A Cheap LFS mirror is synced a few seconds after the drive stops writing, instead of after the two idle minutes other mirrors wait. Turn **Real-time sync** off on the mirror to use the two-minute delay. Parts are uploaded first, then the `commits/` and `activity/` objects, then `vault.json`, which is uploaded under a temporary name and swapped in last. Files the drive no longer has are then removed; files this app did not write are never touched. While a sync runs, the mirror shows how many files and bytes have been uploaded. If GitHub cannot be reached, the mirror shows **Not connected** and **Out of date**, and catches up at the next change or **Update mirrors now**.

When a backup destination is missing, the first sync attempt creates it with its saved visibility (private by default), using the signed-in GitHub account. It checks the exact destination and write access before uploading. If the account lacks permission, the local drive remains usable. Sign in with an account that can create the destination or choose a repository you can write to, then select **Update mirrors now**.

**Privacy.** Only ciphertext is uploaded. File names in the release are part and object ids, never your file names. A public repository is allowed for shares, which never contain `vault.json`. A Cheap LFS **mirror** contains `vault.json`, so anyone who can read a public repository could try passwords offline: use a private repository, a key file or a long passphrase.

## Copies and split

**Copies of each part** decides how many different locations hold each part.

- **1 copy** is a pure split. **Every location that holds a share is needed to open the files stored on it.** If a USB drive is unplugged, the files stored there are unavailable until it is connected again.
- **2 or more copies** store extra copies in different locations. Redundancy costs space: two copies need roughly twice the total space.

## Rules

Rules pin files that match a pattern to one location, for example `Projects/**` to the main folder or `*.mp4` to the USB drive. The first matching rule wins. A part shared by several files follows the first file in path order. Everything unmatched is spread by share. A rule can target a share location, never a mirror.

## Safety backup

**Safety backup: keep everything on the main disk until the split finishes** is on by default, also for a configuration that has no such setting.

With it on, an apply job has phases you can follow in the job progress:

1. **Copying parts:** every part stays in the main folder while its new copies are written, flushed and checked against their SHA-256. Nothing is deleted anywhere.
2. **Verifying copies:** a final pass reads every target copy again.
3. **Releasing space on the main disk:** only if every planned copy verified, the main-disk copies of parts that no longer belong there are removed, each after re-checking that its new copies still exist and verify.

If a copy fails, a location disconnects or you cancel during the first two phases, the release phase never runs. The page then shows **Split not finished, your files are still all on the main disk**, the reason and a **Retry** button. Retrying continues from the copies that already verified. While a job is held, reads prefer the main copy.

Turning Safety backup off asks you to confirm in a dialog. Without it, each part is removed from the main disk as soon as its own new copy verifies, so the main disk no longer holds a full copy during the split. A USB drive that fails midway can then leave files unavailable until it is connected again. Target locations always need room for their full share, which is checked before the copy phase starts.

## What happens when a drive is unplugged

Nothing is deleted anywhere. The location shows **Not connected**, and the files stored only there are listed in the plan as unavailable until you reconnect it. Opening such a file shows a message that names the location, for example "This file is stored on USB backup (E:), which is not connected." Reconnect the drive and open the file again. A disconnected location never causes a removal.

## Mirrors

A **mirror** keeps a complete copy of the drive's encrypted storage folder: every part plus `vault.json`, `commits/` and `activity/`, laid out exactly like a storage folder at `<folder>/MaterialFileEncryptor-Mirror/<drive id>/`. Mirrors do not take part in weights, copies or rules, are not counted as a split copy, and keep working when splitting is turned off.

1. Choose **Add a mirror folder** or **Add a Docker Hub mirror** and pick the destination. A mirror folder may be on the same disk in a different folder.
2. Choose **Save settings**, then **Update mirrors now**.

A mirror on the same disk as the main storage shows this note: "This is on the same disk as your main storage, so it protects against mistakes but not against that disk failing." Use a different disk or Docker Hub to protect against hardware failure.

Each mirror shows its label, path, connected state, when it was last updated, and either **Up to date** or **Out of date since** a time with how many parts and bytes it is behind. Mirrors update after each successful apply, when the drive becomes idle after changes (after a short delay), and when you choose **Update mirrors now**. A disconnected mirror is skipped and catches up when it is connected again. Updates copy and verify new parts first, then metadata with `vault.json` last, then prune parts the drive no longer references, so a mirror never receives a partial metadata state. **Verify** on a mirror re-reads its copies and reports damaged or missing parts.

## Restore from a mirror

If the main disk is lost, open the mirror as a drive on its own:

1. Connect the disk or reach the Docker Hub repository that holds the mirror. For a Docker Hub mirror, restore it first through **Docker Hub storage**.
2. Choose **Open a drive from a mirror…** on this page, or **Unlock existing drive** in the main window.
3. Select the `MaterialFileEncryptor-Mirror/<drive id>` folder as the storage folder and unlock with your usual password or key file.

The mirror is read as a normal storage folder. Choose a new cache folder. Unlocking authenticates the drive key and the encrypted metadata exactly as before.

## Bring everything back

**Bring everything back** moves every part into the main storage folder, using the same verify-then-delete order. It ends the split but keeps your settings and mirrors.

## Security notes

- Only ciphertext leaves the main storage folder. Metadata files never move to a share location.
- Labels and the part ids in `placement.json` are visible to anyone who can read the storage folder.
- A part is removed from a location only after its replacement exists, is flushed to disk and verifies byte for byte. The last verified copy of any part is never deleted, and an interrupted move can be resumed.
- Rebalancing runs only while the engine is idle on the source.

## Verification state

The page is a front end for host methods named `splitStorageStatus`, `saveSplitStorage`, `previewSplitStorage`, `applySplitStorage`, `cancelSplitStorage`, `disableSplitStorage`, `verifySplitStorage`, `updateMirrors` and `verifyMirror`. When a build does not provide them, the page says Split storage is not available in this build and shows no data. Rendering and interaction are covered by `test/split-storage-panel.test.js` against fake status objects. Cheap LFS uploads, verification, release spill-over, the 1.5 GB limit and real-time mirror sync are covered by `test/split-storage-cheap-lfs.test.js` against an in-memory GitHub releases API. Real transfers to a USB drive, Docker Hub or GitHub need separate runtime verification on a built and installed application.
