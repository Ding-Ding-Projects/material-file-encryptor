# Publish a release from a local build

Running `build-installer.bat` on a Windows computer ends with a normal GitHub release, the same shape the Windows workflow publishes: a version tag, the setup, the `RELEASES` index and the packages, release notes with SHA-256 hashes and the line count for that exact commit.

## Before anything is uploaded

The release is refused, and nothing is uploaded, when:

- the working tree has uncommitted changes;
- HEAD is not on the remote yet;
- the version tag or a release with that name already exists;
- the setup, `RELEASES` or the full package is missing;
- a package does not match the size or SHA-1 that `RELEASES` records;
- the setup reports a signature (this project ships unsigned setups only);
- the GitHub CLI is not signed in.

Run `node scripts/publish-local-release.mjs --check` to see whether a build is ready without uploading.

## After the upload

The release is bound to HEAD. It is read back before the build reports it as published: every asset must be present with the right size, the tag must point at HEAD, and every asset is downloaded again and compared by SHA-256. A receipt is written to `out/local-release/publication-receipt.json`.

## Turning it off

Set `MFE_LOCAL_RELEASE=0` to build without publishing. Inside GitHub Actions the step is skipped, because the workflow publishes there.
