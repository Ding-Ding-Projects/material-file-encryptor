# Status page and Status Hub

## What it does

The **Status** page shows whether this installation reports its state to a Status Hub service, and what that connection looks like right now. A Status Hub is an optional service that collects the state of several applications in one dashboard.

## How it works

- The page shows **configured** when a hub address and credentials are set up, and **unavailable** when they are not or the hub cannot be reached. **Refresh status** asks again.
- The client mirrors the hub's own request rules, so a request it builds is never rejected for its shape.
- Every call returns a typed result and never throws. If the hub is down, the client quietly switches to a do-nothing mode instead of blocking the application.
- No password, token or path is shown on the page.

## Current state

Built: the client and the configured or unavailable status page.

In progress: showing what the hub actually sees for this installation (repository, default branch, release channel, latest checks and their evidence), and the same status on the website. Live registration with a real hub is not verified.

## Suggested articles

- [Offline documentation, changelog, status and delivery inventory](../platform/documentation-and-status.md)
- [Update coming soon](../release/update-coming-soon.md)
- [Current integration status](../platform/current-integration.md)
