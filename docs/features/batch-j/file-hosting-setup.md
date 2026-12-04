# File hosting setup command

## What it does

The file hosting server serves download links for shared files. The desktop application normally sets it up for you. To set it up without the application, for example on a home server, one command asks every question, writes the files, starts the server and prints the address that answered.

```
cd file-hosting
node setup.mjs
```

It needs Node.js 20 or later and Docker with the compose plugin.

## The questions

| Step | Default | Checked |
| --- | --- | --- |
| Instance name | `file-hosting` | 3 to 32 lowercase letters, digits and hyphens |
| Port | `8790` | 1024 to 65535 |
| Cache size (GB) | `10` | 1 to 2000 |
| How people reach it | Local network only | local network, a temporary trycloudflare.com address, or your own Cloudflare tunnel |
| Public address | none | a plain `https://` address (own tunnel only) |
| Tunnel token | none | the shape Cloudflare uses; typing is hidden (own tunnel only) |
| Server image | the published image | a valid image name |

Press Enter to keep the value shown, type **b** to go back one step, and finish on a review screen where Enter confirms, a step number changes that answer and **q** quits without changing anything.

## What it writes and runs

- `.env` with the settings, `hosting.env` with the administrator token and, for your own tunnel, `tunnel.env` with the tunnel token. The two secret files are written owner-only, and `file-hosting/.gitignore` keeps all three out of Git.
- The administrator token is generated (32 random bytes) the first time and kept on every re-run. It is never printed unless you ask with `--print-admin-token`.
- It then runs `docker compose up -d` with the right profile, waits for the server's health check and prints the address that answered, plus the temporary public address for the trycloudflare.com option.

## Other ways to run it

- `node setup.mjs --plain` asks the same questions as plain prompts, and can read answers piped in.
- `node setup.mjs --yes --name home-files --port 9300 --tunnel quick` asks nothing: flags first, then existing values, then defaults. The tunnel token comes from `--tunnel-token-file` or the `FILE_HOSTING_TUNNEL_TOKEN` environment variable, never from a command-line value.
- `--no-start` writes the files without starting anything.

## Verification

`test/file-hosting-setup.test.js` covers reading existing values, every field check, token generation, the written files, the Back, review, change and quit paths, hidden secrets, and real runs of the command in a temporary folder with flags, a re-run that keeps values and piped plain answers. Docker itself is not started in the tests, and a run on a fresh host has not been recorded yet.

## Suggested articles

- [File hosting for shared files](../storage/file-hosting.md)
- [Share a file through Docker Hub](../storage/share-via-docker-hub.md)
- [Release line counts](release-line-counts.md)
