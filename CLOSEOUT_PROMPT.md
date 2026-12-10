# Restore and Cheap LFS continuation

Repository: `Ding-Ding-Projects/material-file-encryptor`. Work is on `main`. The latest verified remote base before this change is `a2753d02e5ebd4b8b7ee02c81d46f9e4c5abf978`; its build passed and a hidden-desktop capture showed the compact sign-in and retry controls within the wizard. Real GitHub CLI sign-in and repository creation were not verified; the isolated profile reported the CLI unavailable. The owned desktop and processes were closed.

A focused reproduction found a second unlock could be attempted when the restored local copy was mounted in a different vault session. The current source selects the matching session, validates readback, and stops on unknown state or failed selection. Thirty-nine focused restore and request tests passed. Build this candidate and verify the real mounted-session, close/reopen, restore and sign-in workflows; no real Docker Hub restore or repository creation has been verified.

The existing installed app was running version `1.1003.1`; do not interrupt its work or mounts. The accepted installed update is unverified. Check the current release and documentation deployment, preserve unrelated data and work, and prove the default-branch remote ref after pushing.

The `4859576af86be9f94e548775ce2cd78a4fc65b77` source was pushed to main. Its local package build failed during finalization on a missing file in the temporary package tree; the source file exists in node_modules. The current follow-up keeps unlock retries in the original vault session and stops link retries if the drive is no longer mounted. Forty-two focused checks passed. An isolated native fixture mounted a task-owned drive, selected its existing session without another unlock, retained its drive letter, and locked it after the check. Its restore response was simulated. Build this follow-up and still verify real registry restore, desktop interaction, login and creation.

Commit `d7f0714d3976255b853925a85e3454ed834315c6` reached main and built successfully. Its packaged model bytes matched the source, and isolated native fixtures verified selecting an already mounted copy without a second unlock and retrying a failed unlock in the original session. The fixture drives were locked and the packaged host processes exited. Registry responses were simulated. The release run was still active when checked; real registry restore, desktop interaction, sign-in, repository creation and the existing installed update remain unverified.

The built restore dialog was exercised with a simulated provider: duplicate activation made one unlock request, progress remained visible to the DOM, close and Escape were blocked while pending, and the dialog reached its mounted state after the simulated response. Captures were taken during transitions and are not accepted as visual proof. Two close-handler tests passed for pending work and an unavailable busy check; actual main-window close during a real restore remains unverified. The d7f0714d release run failed on a GitHub API timeout, and the subsequent be8c3d3f release run was still in progress when checked.

A packaged browser fixture with synthetic accounts and services verified organization and repository search, selection, and passing public visibility to create; no real repository was created. Its recorded processes were absent and the hidden desktop closed. The packaged GitHub CLI resolver independently reported signed-in and release-write capability; the read-only service returned 31 personal repositories and two organizations. The later be8c3d3f release run succeeded after the d7f0714d timeout. Release v1.1130.1 was normal with five assets and targeted ebe6a216; its workflow remained in progress at readback.

A real encrypted registry snapshot was restored into an owner-restricted task fixture without mounting. A fresh service and a separate new process each reused the local copy without provider access; the source snapshot was unchanged. Full desktop restart and unlock remain unverified.

The current change adds Remove from list to each Home drive card through the existing confirmation and safe removal flow. Verify the built control for locked and mounted drives, check the correct session is targeted and stored files remain, and check the supported minimum layout and language modes. The source tests pass; built interaction remains pending.

Commit `6618cbc62015dee8f8f27eff8facc4a51ffc20f9` reached main and built successfully. A built component fixture with synthetic drives exercised the correct removal hook, disabled mounted and busy states, Cantonese wording, and a 360 by 480 viewport without horizontal overflow. It did not remove a real drive or exercise the final confirmation. Its recorded processes were confirmed absent and the hidden desktop closed. Full integrated interaction and design review remain open.

A follow-up corrects removal routing to check the requested drive rather than the currently selected drive. Focused checks passed for a locked target while another drive is mounted, rejection of a mounted target, and global busy state. Build and verify the updated integrated Home-card interaction.

Commit `fc04856299103652a247a109fa3e091d398503a7` built successfully; its release workflow passed and normal release v1.1135.1 targets that commit. In the built app, a task-owned locked test drive was removed through the visible Home card and actual confirmation, while its sentinel file remained. The fixture processes and desktop closed. A separate earlier confirmation-inspection desktop was empty and its recorded processes absent, but closure could not be confirmed through the supported transports; retain its private lifecycle evidence. Integrated removal of a non-selected locked drive while another drive is mounted is still covered by focused routing tests rather than an end-to-end desktop check.

A built-app two-drive fixture verified removing the locked non-selected drive through its Home card and real confirmation while the selected test drive stayed mounted. Both fixture vault files remained; the first was locked afterward, the recorded processes exited, and the hidden desktop closed. The existing user installation was not touched.

The current source fixes idle title-bar close being counted as its own foreground drive action. Validated close requests bypass only that counter; true restore, session switching and foreground work still keep the window open. Nineteen focused close and session tests passed. A prior isolated renderer-close test was inconclusive, and its owned fixture mount was released, vault file retained, processes absent and hidden desktop closed. Build and verify the actual title-bar control when idle and during work.

Commit `01a5a4a61d1991858300557a8bfd6d2dbd7a2106` built successfully. Isolated built-app checks invoked the real close route: during a native fixture mount it showed the keep-open prompt and the mount completed; after a separate settled idle state the window changed from visible to hidden. Both fixture desktops were confirmed closed and the fixture vault was retained. A literal title-bar click and full desktop restart after registry restore remain unverified. The wiki was pushed and read back at `5cd393caf7e53c401d94afddf016ff465defac6d`; its checked-in site copies match. Verify the deployed site after pushing the source update.

The Cheap LFS Cantonese article keeps the exact identifier template and its translation hash has been refreshed. The broader documentation translation inventory has pre-existing gaps and remains unverified.

The current change blocks real Docker Hub account and drive-catalog methods in isolated verification and test modes, including when another loopback registry transport is configured. Normal profiles retain their existing path. Focused dispatch checks passed; a dedicated isolated catalog transport and packaged verification remain pending.

Commit `162a42d43a73848613e2748bc3d22c3e61dab9ff` built successfully. The packaged isolated-profile check with a loopback option rejected account status, account recheck and drive-catalog calls before provider access. Its recorded processes exited and hidden desktop closed. The dedicated isolated catalog transport remains unimplemented.

The packaged application at `162a42d43a73848613e2748bc3d22c3e61dab9ff` passed actual title-bar close checks in isolated fixtures: idle close hid the owned window, while close during a native fixture mount showed the keep-open prompt and the mount completed. The fixture was locked, its vault retained, and the recorded processes and hidden desktop closed. Full desktop restart after a real registry restore remains unverified.

The current isolation follow-up also guards the shared live-provider object, blocks automatic backup, sharing and file hosting in verification profiles, and removes live authorization and retention callbacks from loopback synchronization. The focused verification, registry, pruning, sharing and automatic-backup suite passed 56 checks with one real-loopback-server skip. A stale pruning fixture was updated to model completed native packing. Build and verify the new packaged boundary.


The root `build.bat /s` completed for source `845307c9b639b81a8273932d4d51520555c36418`; the package privacy check passed. A packaged isolated-profile check rejected seven live-provider routes while retaining loopback status. The recorded fixture processes exited and its hidden desktop closed. Dedicated isolated catalog, automatic backup, sharing and hosting transports remain unimplemented. Full desktop restore after restart and real in-app repository creation remain unverified.

## Verification still needed for the features added through 65e5279

Every item below is built and covered by scripted tests in the repository. None has run in the built Windows app or against real services yet. Run them on a Windows 10 or 11 PC from a checkout of current main, record the evidence, and update the matching rows in `contracts/feature-delivery.json`. Do not mark a row verified without a real run.

1. **Setup command (`interactive-setup`).** On a fresh Windows PC, run `setup.bat`. Then run it with `--plain`, then with `--yes --build installer`, and re-run once to show the saved answers are kept. Record the printed running path and process id.
2. **Website builder (`website-builder`).** In the built app, create a project from each starter. Edit at all three widths, save versions, compare and restore, and import an HTML page. Deploy to this PC and check the health check and rollback. If Docker Desktop is running, deploy to Docker as well. On the published documentation site, check the Website builder tab, version history and ZIP download.
3. **API machine (`api-running-machine`).** In the built app:
   - Send a request, run the example collection against its mock, and run once in a container and once on an SSH host.
   - Make a unary gRPC call, a server-stream call and a client-stream call, then open a two-way stream and type messages one at a time.
   - On the published site, pair with the app and repeat a send and a run from the API machine tab.
4. **Whitelist approval (`minecraft-whitelist-approval`).** In the built app, create a local Paper server and turn on the whitelist and visitor approval.
   - Choose codes in the disconnect message. Confirm the plugin and its settings file are written, then restart the server.
   - Join with an account that is not on the whitelist and record the disconnect message. It must show a code and its expiry, with no address or link.
   - Enter the code on the approval page. Confirm the account appears in `whitelist.json` and rejoin normally.
   - Repeat with a wrong code, an expired code, a reused code, a banned account and an operator account.
   - Start a quick tunnel and open its address from another network. Confirm only the approval page answers.
5. **Installer builder (`installer-builder`).** Build every available format from one project and run the install test for each.
