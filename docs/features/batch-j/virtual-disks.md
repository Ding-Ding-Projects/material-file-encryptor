# Virtual disk manager

## What it does

The virtual disk manager works with VHD, VHDX and ISO files on Windows: see which virtual disks are attached, create new ones, attach and detach them, mount ISO images, and resize, compact or convert existing disks.

## Operations

| Operation | What happens |
| --- | --- |
| List and inspect | Shows attached virtual disks and the details Windows reports for a chosen file. |
| Create | Creates a fixed or dynamically expanding VHD or VHDX of a validated size. |
| Initialize | Initializes a new disk so Windows can partition it. |
| Attach, detach, mount ISO | Attaches a disk or ISO image and detaches it again. |
| Resize, compact | Grows or shrinks a disk, or reclaims unused space in a dynamic disk. |
| Convert | Converts between VHD and VHDX, or between fixed and dynamic. |

Each operation runs through Hyper-V PowerShell cmdlets when they are available, and through diskpart otherwise. The page shows the equivalent script before it runs.

## Safety

- Every file path comes from a native file picker in the same session, or from the list Windows reports as attached, so the page can never point an operation at an arbitrary path.
- Operations that need administrator rights ask through the standard Windows prompt. Cancelling the prompt leaves everything as it was and is reported as cancelled, never as success.
- Destructive operations ask for confirmation first, and sizes are validated before anything runs.

## Current state

Built: everything above.

In progress: differencing disks and merging them, VHD Set checkpoints, identity and metadata editing, change tracking, Dev Drive, native boot and a Quick pack action.

## Verification

`test/virtual-disks.test.js` covers size parsing and limits, path and format validation, script generation and encoding, route choice between Hyper-V and diskpart, the picker-only path rule and the cancelled elevation path. No disk was created or attached in these tests.

## Suggested articles

- [Quick pack on a GitHub-hosted runner](remote-quick-pack.md)
- [Virtual machine manager](vm-manager.md)
- [Encrypted folder images](../drive/encrypted-folder-images.md)
- [Split storage](../storage/split-storage.md)
