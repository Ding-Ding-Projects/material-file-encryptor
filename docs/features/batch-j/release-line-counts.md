# Release line counts

## What it does

Every release states how many lines the project has at that release's commit, and who wrote the lines that survive. The figure is produced by the release workflow running a script that is part of the repository, so nobody counts by hand and anyone can reproduce it.

## How it is counted

- **Command.** `node scripts/count-lines.mjs --rev <commit>`. The release notes record the exact command and commit.
- **What counts.** Every file tracked at the commit, classified with the same rules as the human-time estimate in the README. Vendored and bundled trees, fonts, lockfiles, minified files, images, JSON data, design reference prototypes and Markdown prose are left out and listed by reason.
- **Groups.** Source (application JavaScript, the native C# engine, and build, release and tooling scripts), tests, and styles and markup (CSS and HTML), each with total and non-blank lines.
- **Generated files.** A file whose first five lines say it is generated is reported on its own row and kept out of the project total. The grand total is the project total plus generated files.
- **Attribution.** `git blame` names the commit that last changed each non-blank line. A line counts as written by an agent when that commit has a bot author, or its author or a Co-Authored-By trailer names a coding agent; every other line counts as written by people. This attributes surviving lines, not effort.
- **Self-check.** The script refuses to publish a table whose groups, totals and attributed lines do not add up.

## In the release

The `select-runner` job of `.github/workflows/windows.yml` checks out the full history (blame needs it), runs the counter and uploads the table. The Windows job downloads it, checks that it was counted at the same commit, and the publisher appends it to the release notes. If the table is missing, the notes say the figure is unavailable instead of inventing one. When the checkout is shallow, attribution is reported as unavailable rather than guessed.

The README's figures are refreshed only from a published release and name that release.

## Verification

`test/release-line-counts.test.js` covers blame parsing, the attribution rule, totals that agree with their parts (and a broken total that is caught), generated files, the unavailable-attribution path, a real temporary Git repository counted end to end, and the workflow and publisher wiring.

## Suggested articles

- [Preview delivery](../release/preview-delivery.md)
- [Preview verification](../release/preview-verification.md)
- [Desktop packaging and verification](../desktop/README.md)
