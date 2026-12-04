# Minecraft whitelist approval

> **Status: in progress.** This feature is being built. Nothing on this page is available in a released build yet; this article describes what is being built and will be updated when it ships.

## What it will do

Server operators get per-server controls for the server's real whitelist, and players get a small approval page they can open without signing in to the manager.

1. A player who is not on the whitelist tries to join and is disconnected with a message that contains a one-time code.
2. The operator shares the approval page link separately (for example in a chat).
3. The player opens the page, enters the code and their player name, and is added to that server's whitelist.
4. The approval counts as complete only after the server's own whitelist is read back and the player reconnects normally.

## Safety boundaries

- Codes are short-lived, single-use and bound to one server and one player profile; a code for another server or profile is refused.
- Attempts are rate-limited and replays are refused.
- Banned players stay banned, and operator and other privileged identities can never be granted through the page.
- Operators can turn the page off at any time and recover from a mistaken approval from the server manager.

## Suggested articles

- [Server manager](../server-manager/README.md)
- [Server preparation](../server-manager/preparation.md)
- [Unlock ladder](unlock-ladder.md)
