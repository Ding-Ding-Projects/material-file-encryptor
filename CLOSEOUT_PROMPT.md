# Drive creation, Cheap LFS provisioning and large copies, 2026-12-03

```text
Repository: Ding-Ding-Projects/material-file-encryptor. Integration target: main.
Create & mount now uses a separate session beside a different unlocked drive. A session switch during the create request keeps the active wizard available for validation feedback and clears old file state.
A new real-time Cheap LFS mirror queues the first sync. When the release inventory returns not found, the bundled GitHub CLI creates the named repository privately with an initial commit. The first upload waits for a readback of the exact name, private visibility and write permission.
Focused checks exercised request routing, wizard state and retry with a fake GitHub endpoint. Verify the installed application with two disposable vaults and an authorized private backup destination. Use Update mirrors now on a previously configured mirror to exercise missing-destination recovery.
Large Explorer copies now prepare only the requested encrypted records and skip part counting in routine filesystem metadata. Keep the hydration version check and durable journal appends in place. Compare append allocations before and after file growth and verify stored bytes after reopening. Installed sustained throughput needs a separate measurement.
```
