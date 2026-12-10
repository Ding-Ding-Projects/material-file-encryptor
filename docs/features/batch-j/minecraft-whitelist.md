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

## What works today

The server manager has a **Whitelist** section for each managed server:

- Turn the server's own whitelist on or off in `server.properties`. It takes effect at the next start, or after a restart if the server is running.
- Turn visitor approval on or off and choose the code life (1 to 15 minutes), tries per code, codes per player per hour and the approval page port. Turning visitor approval off cancels every open code.
- See the players on the server's real `whitelist.json`, remove a player, and cancel every open code.
- The approval page runs on its own port and serves only the approval route. The console, RCON and the rest of the manager stay unreachable through it. Each address is limited to 30 requests a minute.

The flow today is different from steps 1 to 3 above. The player types their player name on the page and gets the code there. They then try to join once while the code is open. On an online-mode server the join is checked with Mojang before it is refused, so that refused join proves the player owns the name, and the name is then added to `whitelist.json` and read back. Banned players, operators and reserved names are refused. Offline-mode servers are refused, because their names are not verified.

Not built yet:

- Showing the code in the server's disconnect message. This needs a server plugin.
- A tunnel option for the approval page.

Nothing here has been run against a real server yet.

## Suggested articles

- [Server manager](../server-manager/README.md)
- [Server preparation](../server-manager/preparation.md)
- [Unlock ladder](unlock-ladder.md)
