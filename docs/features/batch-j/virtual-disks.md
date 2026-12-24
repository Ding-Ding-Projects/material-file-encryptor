# Virtual disk manager

## What it does

The virtual disk manager works with VHD, VHDX and ISO files on Windows. It lists the virtual disks that are attached, creates new disks, attaches and detaches them, mounts ISO images, grows and shrinks disks, compacts them, and converts them between formats and types. The same page also handles differencing chains, VHD Sets, Dev Drives and Quick pack.

Open it from the **Virtual disks** page in the desktop application.

## Windows requirement

The manager runs only in the desktop application on Windows. On any other system the page shows "The virtual disk manager needs Windows." and offers no operations. This website and the browser extension describe the manager but cannot run it.

When the page opens it checks which disk tools the computer has. Storage, Hyper-V and DiskPart are shown as found or missing chips, a chip appears when the application already has administrator rights, and a line names the routes available.

| Tool | Used for |
| --- | --- |
| Storage PowerShell module | Listing attached disks, attaching, detaching and mounting ISO images. |
| Hyper-V PowerShell module | Create, resize, compact and convert, and the full disk details. |
| VirtDisk API (`virtdisk.dll`) | Create, resize and convert when the Hyper-V module is missing. |
| DiskPart | Create, resize and compact when neither of the above is available. |

Each result names the route it took. Without the Hyper-V module the page says so, and detailed fields such as format, block size and fragmentation are not shown.

## Attached disks

The **Attached disks** list shows every virtual disk Windows reports as attached, with its file, disk number, size, drive letters and whether it is read-only or read-write. The list has its own search box. **Refresh** reads the list again, and **Refresh with administrator rights** also reads disks only an administrator can see. Choosing a file name in the list selects that disk.

## Creating a disk

Under **Create a new virtual disk**:

1. Choose **Choose where to save…**. The format follows the file extension, `.vhd` or `.vhdx`.
2. Enter a size. A disk must be at least 3 MB and a whole number of megabytes. A VHD can be up to 2,040 GB and a VHDX up to 64 TB.
3. Choose **Dynamic** (grows as needed) or **Fixed** (reserves the whole size).
4. For a VHDX, optionally choose a block size from 1 MB to 256 MB and a sector size of 512 or 4096 bytes.
5. Optionally turn on **Initialize, partition and format**, then choose NTFS, ReFS, exFAT or FAT32 and a volume label. The disk gets a GPT partition table.
6. Choose **Create**. Creating never replaces an existing file.

## Attaching and detaching

Choose **Choose a disk file…** to pick a `.vhd` or `.vhdx` file. Its details are read straight away.

- **Attach** connects the disk so Windows can give it a drive letter. Turn on **Attach read-only** first to prevent any writes.
- **Detach** disconnects it. Detaching always asks first and names the disk, because files open on it may lose unsaved changes. The same confirmed detach is offered for the selected file, on each row of the attached list and in the **Detach a disk** panel.
- **Inspect** reads the details again: attached or not, virtual size, size on disk, smallest safe size, format and type, block and sector sizes, disk number and partitions, drive letters, parent disk, fragmentation and disk identifier.

To mount an ISO image, choose **Choose an ISO…** and then **Mount the ISO**. ISO images are always mounted read-only.

## Growing and shrinking

Enter a **New size** and choose **Resize**.

- **Growing**: keep **Extend the last partition into new space** on to make the extra space usable straight away.
- **Shrinking**: the details show the smallest safe size. A shrink asks for confirmation first, because data past the new end is lost unless the partition was shrunk first.

## Compacting

Compacting gives unused space in a dynamic disk back to the drive the file lives on. Choose a **Compact mode** and then **Compact**. The file is rewritten in place, so compacting asks for confirmation first, and the result shows the file size before and after.

| Mode | What happens |
| --- | --- |
| Full | Rewrites every block and gives back the most space. Slowest. |
| Quick | Reclaims unused blocks without moving data. The disk is attached read-only while it runs. |
| Retrim | Sends the free space to the storage as unused. The disk is attached read-only while it runs. |
| Pretrimmed | The disk is already trimmed, so only the end of the file is cut. |
| Prezeroed | The free space is already zeroed, so it is dropped without rewriting. |

## Converting

Choose **Choose the converted file…**, pick **Dynamic** or **Fixed** as the converted type, and choose **Convert**. The extension of the new file decides VHD or VHDX. A converted copy is written to the new file and the original is left untouched. Converting needs the Hyper-V module or the VirtDisk API.

## Differencing chains, VHD Sets and Dev Drive

- **Differencing chains**: pick a disk and choose **Test chain** to see its parents as a tree and check that every parent identity matches. You can create a child disk on top of the newest disk, and merge a child into its parent or a higher ancestor after a confirmation. A parent with children is protected from writes so the chain stays whole.
- **VHD Sets**: create a `.vhds` set, take checkpoints and optimize the set. Each checkpoint can be attached read-only, applied or deleted; applying and deleting ask first.
- **Dev Drive**: create a ReFS volume tuned for code and builds, at least 50 GB, on a new VHD or VHDX, trusted or not. **Check requirements** says whether this computer can hold it. Antivirus on Dev Drives stays on; turning it off is not offered.

## Quick pack

Drop files and folders on the **Quick pack** panel to pack them into a new VHDX beside them, on this PC or on a GitHub-hosted runner. Nothing you drop is moved, changed or deleted, and an existing file is never overwritten. See [Quick pack on a GitHub-hosted runner](remote-quick-pack.md).

## Safety

- Every file path comes from a native file picker in the same session, or from the list Windows reports as attached, so the page can never point an operation at an arbitrary path.
- Steps that need administrator rights ask once through the standard Windows prompt. Cancelling the prompt leaves everything as it was and is reported as cancelled, never as success. An administrator step that ends without a result is reported as incomplete.
- Detach, shrink, compact, merge and the VHD Set apply and delete steps ask for confirmation first, and sizes are validated before anything runs.
- Only one operation runs at a time.
- After an operation the page shows the equivalent PowerShell or DiskPart script with a **Copy** button, so you can see or repeat exactly what ran.

## Current state

Built: everything above, in the desktop application on Windows.

Not yet recorded: these operations run against a real Windows host by the automated tests.

## Verification

`test/virtual-disks.test.js` covers size parsing and limits, path and format validation, script generation and encoding, route choice between Hyper-V, VirtDisk and DiskPart, the picker-only path rule and the cancelled elevation path. `test/virtual-disks-quick-pack-ui.test.js` covers the Quick pack panel. No disk was created or attached in these tests.

## Suggested articles

- [Quick pack on a GitHub-hosted runner](remote-quick-pack.md)
- [Virtual machine manager](vm-manager.md)
- [Encrypted folder images](../drive/encrypted-folder-images.md)
- [Split storage](../storage/split-storage.md)
