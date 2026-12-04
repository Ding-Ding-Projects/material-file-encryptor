# Virtual machine manager

> **Status: in progress.** This feature is being built. Nothing on this page is available in a released build yet; this article describes what is being built and will be updated when it ships.

## What it will do

A guided creator and manager for virtual machines on Windows, so a person can create, start, stop and remove test machines without learning each hypervisor's tools.

- **Providers.** VMware Workstation and VirtualBox.
- **Guests.** Windows Server (Core and Desktop Experience), Windows 11, and Ubuntu and Debian in desktop and server editions.
- **Domain controller.** One guided workflow that provisions a Windows Server domain controller and checks that it is healthy.
- **Prerequisites.** Missing tools and installation media are found, downloaded from their official sources and verified before use, while respecting existing licences, consent and data.

## Safety boundaries

- Existing virtual machines, snapshots and settings are never replaced without a confirmation.
- Credentials typed for a guest are kept in the Windows credential store, never in logs or exports.
- Cancelling at any step leaves the previous state usable and is reported as cancelled.
- On a computer that is not running Windows, the page says that Windows is required instead of offering controls that cannot work.

## Suggested articles

- [Virtual disk manager](virtual-disks.md)
- [Onboarding wizard](onboarding-wizard.md)
- [Destructive actions](../interface/destructive-actions.md)
