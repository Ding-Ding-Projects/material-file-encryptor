# Update coming soon

## What it shows

While a newer build is being made but is not published yet, Settings, Updates shows an Update coming soon block above the ordinary update panel. It lists the coming build number, every stage as its own row (waiting, running, done, failed or skipped), when the build started in 24-hour time and how long it has run, a time estimate that is labelled as an estimate, and a plain list of what the build will contain. When no build is in flight the block is absent, not empty. It has no buttons: it never installs, downloads or restarts anything and never changes an automatic-update choice.

## Where the data comes from

`src/main/update-progress.js` reads the public build record of the owning repository (the "Windows release delivery" runs on `main`, and the jobs of the newest run in flight) through anonymous HTTPS reads of the GitHub API. No credential, account or user data is sent. Stages are the real job steps; a job that has not started shows as one waiting row under its own name. Bookkeeping steps (set up, complete, post) are hidden. The contents are the commit subjects between the installed build and the coming build when the installed source commit is known, otherwise the head commit subject, otherwise the block says the list is not available.

## Honest states

- **No estimate unless earlier builds exist.** The estimate is the median of up to five earlier successful runs, minus the time already run. If the build has run longer than that it says it is taking longer, never a zero or negative time.
- **Stalled.** A build whose stages have not changed for 30 minutes is called stalled.
- **Replaced.** A newer build that takes over from the one being tracked is flagged.
- **Failed.** The newest build failed and is not the installed one: the block says no update will be offered from it.
- **Offline and unknown.** Network failure and rate limiting each have their own wording. A progress bar only moves when a stage really changes, and only with stage rows behind it.
- **Published.** When the tracked run finishes successfully the main process runs the ordinary update check, and the block gives way to the ordinary update offer.

## Polling and limits

The main process caches a read for 3 minutes, so the polling cost stays well under the anonymous API limit; the panel asks once a minute and the cache answers. Responses are size limited and the request times out. Compare results are cached per build so a build costs one compare request.

## Security and privacy

Only anonymous reads are made. Nothing is installed, and the private-repository case is not supported here: this repository is public, and a private owner would use the update feed route instead.

## Not yet verified

The block has not been watched against a real build from waiting to published in the built application. The stage announcement for assistive technology and the narrow-window layout are source-level only.

## Verification

`test/update-coming-soon.test.js` runs the reader against a fake GitHub API and tests the model and view: stage mapping, step filtering, estimate and overrun, stall window, bounded polling, absence when idle, the failed, published, replaced, offline and rate limited states, anonymous GET-only requests, 24-hour times, Cantonese wording and the absence of any button.
