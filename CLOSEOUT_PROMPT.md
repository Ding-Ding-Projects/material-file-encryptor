# Restore and Cheap LFS continuation

Repository: `Ding-Ding-Projects/material-file-encryptor`. Work is on `main`. The latest verified remote base before this change is `a2753d02e5ebd4b8b7ee02c81d46f9e4c5abf978`; its build passed and a hidden-desktop capture showed the compact sign-in and retry controls within the wizard. Real GitHub CLI sign-in and repository creation were not verified; the isolated profile reported the CLI unavailable. The owned desktop and processes were closed.

A focused reproduction found a second unlock could be attempted when the restored local copy was mounted in a different vault session. The current source selects the matching session, validates readback, and stops on unknown state or failed selection. Thirty-nine focused restore and request tests passed. Build this candidate and verify the real mounted-session, close/reopen, restore and sign-in workflows; no real Docker Hub restore or repository creation has been verified.

The existing installed app was running version `1.1003.1`; do not interrupt its work or mounts. The accepted installed update is unverified. Check the current release and documentation deployment, preserve unrelated data and work, and prove the default-branch remote ref after pushing.
