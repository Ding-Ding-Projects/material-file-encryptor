# Restore and Cheap LFS continuation

Repository: `Ding-Ding-Projects/material-file-encryptor`. Work is on `main`, based on `affe03e71268f2a32a1a1b21c12a029f403522b6`.

The source changes add restore and unlock progress, duplicate prevention, safe close handling, and reuse of completed automatic restores. Cheap LFS gains a GitHub CLI assisted account and organization browser, independent searches, repository creation and visibility selection. The data and user workflow still require built-application verification.

Focused checks: a 101-check run passed 100 with one platform skip. A later 45-check run passed, and 21 focused browser and dialog checks passed. The actual GitHub CLI service read 31 personal repositories and two organizations without creating a repository. The staged publication-language scan passed before this handoff was updated.

Commit `164596d4adf3da62a8912da2cb0a022ecb3e1b52` reached the remote default branch and produced normal release `v1.1124.1`. Its root build completed, and a packaged baseline opened on a hidden desktop with owned process teardown. Three targeted wizard attempts did not reach the controls. The installed application is still running version `1.1003.1`; update application is unverified.

The follow-up fixes the 200-repository browser limit with Load more controls and prevents a delayed response from an old account replacing the current account's list. The real CLI read 200 organization repositories and 43 more without overlap; 40 focused checks passed. Preserve and push the follow-up, build the resulting candidate with `build.bat /s`, and verify real restore/unlock interaction, repeated actions, close behavior, reopening a local copy and the GitHub browser using an isolated supported desktop route. Record real GitHub creation only when an authorized disposable destination is available. Current screenshots and design-board review remain pending; existing captures predate these changes.

The follow-up commit `4fdf852724036c30573f063f29fb04e61a9c5c2c` reached the default branch and built successfully. Its hidden-desktop screenshot showed the wizard still placing sign-in actions below the initially visible dialog. The next source change compacts the card, but is not yet verified in a built application. The owned test processes were stopped and their hidden desktop was closed. Rebuild and inspect this change, then verify the remaining restore, sign-in, repository-creation and installed-update workflows.
