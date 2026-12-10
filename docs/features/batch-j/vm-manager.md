# Virtual machine manager

> **Status: in progress.** This feature is being built. Nothing on this page is available in a released build yet; this article describes what is being built and will be updated when it ships.

## What it will do

A guided creator and manager for virtual machines on Windows, so a person can create, start, stop and remove test machines without learning each hypervisor's tools.

- **Providers.** VMware Workstation and VirtualBox.
- **Guests.** Windows Server (Core and Desktop Experience), Windows 11, and Ubuntu and Debian in desktop and server editions.
- **Domain controller.** One guided workflow that provisions a Windows Server domain controller and checks that it is healthy.
- **Prerequisites.** Missing tools and installation media are found, downloaded from their official sources and verified before use, while respecting existing licences, consent and data.

## Keeping a long list manageable

This part is available in the current source.

- **Search** filters the list by machine name, guest, provider or domain.
- **Groups** have a name and a label colour. Create, rename, recolour, reorder and delete them from **Groups…** above the list. Deleting a group never touches its machines; they show under **No group**. Each machine has a **Group** menu to move it.
- **Pins** keep a machine at the top of the list under **Pinned**, newest pin first.
- **Colour codes** mark single machines with one of nine named colours. The colour's name is always written next to it.
- **Show** limits the list to one group, the pinned machines or the machines in no group. Each section folds open and closed.

Groups, pins and colours only change how this list looks. They are kept in `virtual-machines/organizer.json` in the app's data folder, separate from the machine records, and an entry for a removed machine is dropped automatically.

## Safety boundaries

- Existing virtual machines, snapshots and settings are never replaced without a confirmation.
- Credentials typed for a guest are kept in the Windows credential store, never in logs or exports.
- Cancelling at any step leaves the previous state usable and is reported as cancelled.
- On a computer that is not running Windows, the page says that Windows is required instead of offering controls that cannot work.

## Suggested articles

- [Virtual disk manager](virtual-disks.md)
- [Onboarding wizard](onboarding-wizard.md)
- [Destructive actions](../interface/destructive-actions.md)
