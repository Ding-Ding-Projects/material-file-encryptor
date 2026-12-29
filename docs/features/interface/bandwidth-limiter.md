# Internet bandwidth limiter

The **KB/s** button in the title bar is available on every workspace page. It opens a menu named exactly **My brother is mad**. The button shows a filled state when either direction is limited, and the command palette opens the same menu.

## Controls

- **Upload limit (KB/s)** and **Download limit (KB/s)** accept whole numbers from `0` through `1048576`.
- `0` means unlimited. The presets set both directions to `64`, `256` or `1024` KB/s; **No limit** sets both to `0`.
- **Save speed limits** validates both fields and writes `{ "version": 1, "uploadKbps": N, "downloadKbps": N }` to the profile's `bandwidth.json` file. The file is read at startup. A damaged saved file reports a readable warning and starts with unlimited speed rather than preventing startup.
- Changing a limit resets the scheduler and wakes old waits, so a running transfer does not remain asleep under a previous limit.

The units are kibibytes per second: `1 KB/s = 1024 bytes/second`. Upload and download budgets are independent.

## Network scope

The desktop main process wraps its own `fetch` implementation. This includes Docker Hub backup and restore, registry sharing, updates, public catalogues, local-model downloads and server preparation. The workflow download loop and the schedule-source response loop also consume the download budget. Renderer pages do not open their own network connections; the main process mediates them.

This is application-level throttling. It does not change Windows QoS, another application's traffic, Git or Docker CLI child processes, the host firewall, proxy settings, DNS, adapters or credentials. No administrator rights are requested. Existing backup Pause and Resume behavior is unchanged: Resume continues the original prepared snapshot and publish operation.

The limiter is not an instantaneous throughput meter. It reserves bytes against the selected average rate. The backup stage separately labels its displayed speed as an average.

## Verification

`node --test test/bandwidth-limiter.test.js test/bandwidth-limiter-ui.test.js test/schedule-source.test.js` covers bounded validation, independent scheduling, live configuration changes, byte-identical payloads, persistence, damaged saved settings, one-time global fetch installation, exact title and button identity, and bounded bridge wiring. The packaged verification opens the real titlebar menu, saves `64 KB/s`, reads the same values back through `window.drive.setBandwidth` and inspects the rendered menu. No live service is contacted for these checks.
