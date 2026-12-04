# Drive creation and Cheap LFS provisioning, 2026-12-03

```text
Repository: Ding-Ding-Projects/material-file-encryptor. Integration target: main.
Create & mount now uses a separate session beside a different unlocked drive. A session switch during the create request keeps the active wizard available for validation feedback and clears old file state.
A new real-time Cheap LFS mirror queues the first sync. When the release inventory returns not found, the bundled GitHub CLI creates the named repository privately with an initial commit. The first upload waits for a readback of the exact name, private visibility and write permission.
Focused checks exercised request routing, wizard state and retry with a fake GitHub endpoint. Verify the installed application with two disposable vaults and an authorized private backup destination. Use Update mirrors now on a previously configured mirror to exercise missing-destination recovery.
```
