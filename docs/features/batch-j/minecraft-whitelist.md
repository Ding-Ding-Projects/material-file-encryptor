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

Visitors can get their code in one of two ways, chosen under **How visitors get a code**:

- **The server shows it when they are turned away** (Paper and Purpur servers running on this PC). Choosing it installs the approval plugin into the server's `plugins` folder with its own settings file, which is read back before the mode switches on; restart a running server to load it. This is steps 1 to 3 above: a player who is not on the whitelist tries to join, and the disconnect message shows a one-time code and when it expires, never an address or link. They type only the code on the approval page. The account and the server come from the code, so a visitor cannot choose either. A code works once, two requests cannot both use it, asking again replaces the earlier code, and after 10 wrong codes in a minute the page pauses. Eligibility is checked again when the code is used. The account is then added to `whitelist.json`, the list is read back, and a running server reloads it.
- **They type their name on the approval page** (any flavour). The player types their player name on the page and gets the code there, then tries to join once while the code is open. On an online-mode server the join is checked with Mojang before it is refused, so that refused join proves the player owns the name. The name is then added to `whitelist.json` and read back.

In both ways, banned players, operators and reserved names are refused, and offline-mode servers are refused because their names are not verified. The plugin talks to the manager only on 127.0.0.1, through a separate listener that accepts nothing but its own server's token.

**Reach the approval page from the internet** starts a Cloudflare tunnel for the approval page only, when you choose one. It needs Docker and runs the pinned `cloudflared` image:

- **Quick Cloudflare tunnel** gets a temporary trycloudflare.com address.
- **My own Cloudflare tunnel** uses your tunnel token and your https:// address. Point the tunnel's public hostname at `http://host.docker.internal` and the approval page port. The token is passed to the container through its environment and kept in memory only, so paste it again after restarting the app.

The address is shown only after it answers with the approval page; otherwise the tunnel is stopped and the reason is shown. Every tunnel stops when the app closes or visitor approval is turned off.

Nothing here has been run against a real server yet. The plugin is compiled against the Paper API 1.21.10 and its message is checked by a test, but it has not been loaded by a real server.

## Suggested articles

- [Server manager](../server-manager/README.md)
- [Server preparation](../server-manager/preparation.md)
- [Unlock ladder](unlock-ladder.md)
