# Quick pack on a GitHub-hosted runner

> **Status: in progress.** The source is complete and tested against a simulated GitHub, but it has not yet packed a real job on GitHub. Treat it as unverified until it has.

Quick pack can pack on a GitHub-hosted Windows runner instead of this PC, for when this PC cannot or should not pack: no administrator rights, little free space, or a slow disk. The result is the same as packing locally: one new VHDX beside the items you dropped, sized automatically, every file checked by SHA-256, and nothing overwritten, moved or deleted.

## How to use it

1. In **Virtual disks**, drop files or folders into **Quick pack**.
2. Set **Where to pack** to **On a GitHub-hosted runner**.
3. Sign in to GitHub if asked. The app shows a one-time code to copy and a link to `https://github.com/login/device`; you type your password and approve only on GitHub's own page. It asks only for `repo` (create the temporary repository and move the encrypted parts), `workflow` (add the packing workflow) and `delete_repo` (delete the repository as soon as the VHDX is back). If you are already signed in for another feature, only the missing permissions are added.
4. Confirm the account, check the limits table, and choose **Pack on GitHub…**. The app asks you to confirm twice, because the temporary repository is public until it is deleted.

## What happens

| Stage | What it does |
| --- | --- |
| Encrypt | Zips the files and encrypts them on this PC with a password made from this PC's own key. |
| Cut into parts | Cuts the encrypted file into parts of at most 1.5 GB, each with its size and SHA-256. |
| Create repository | Creates a public repository with a random neutral name under your account, with the packing workflow and the password as an Actions secret. |
| Upload | Uploads the parts as release files and checks each arrived with the right size. |
| Pack on runner | The runner checks its free space, checks and decrypts the parts, makes the VHDX, copies the files, reads every file back by SHA-256, then encrypts the VHDX and uploads it in parts. |
| Download, rejoin, decrypt | The app checks every part's size and SHA-256 before rejoining, then decrypts. |
| Check every file | Each file's SHA-256 read back on the runner must match the one taken on this PC. |
| Place | The VHDX goes beside the items under a free name. An existing file is never overwritten. |
| Delete repository | The repository, its releases, runs and secret are deleted, and the app checks that it is gone. |

## Safety

- **Encrypted both ways.** Files are encrypted before they leave this PC (AES-256-GCM in 1 MiB chunks, the HUISRC1 format), and the VHDX is encrypted on the runner before it is uploaded. A changed, missing, short or reordered part, or a wrong password, stops the job before anything is placed.
- **The password.** Each job's password is made from a random seed kept only in Windows protected storage. It is never shown, logged, written to disk in the clear or put on a command line. It reaches GitHub only as a secret on the temporary repository, which is deleted with it.
- **Public logs stay bare.** The run's logs print only counts, sizes, stages and timings: never a file name, folder name, path or the password. Repository names and descriptions are neutral.
- **Only its own repositories.** The app deletes only repositories it created and recorded. If it cannot delete one (for example without `delete_repo`), it shows the repository's settings page so you can delete it yourself.
- **Limits first.** Before anything leaves this PC, the plan compares what the job needs with the runner's work drive, release file limits and this PC's free space, and refuses with the exact limit. The runner measures its real free space first and stops early with the numbers.

## Cancel, failure and restart

- **Cancel** stops the run, deletes the temporary repository and removes the job's working files. Nothing is placed.
- A **failure** names the stage. **Retry from this stage** carries on from the last finished stage; **Clean up** deletes the repository and the working files.
- If the app closes during a job, the job waits for **Retry** the next time it opens.

## Suggested articles

- [Virtual disk manager](virtual-disks.md)
