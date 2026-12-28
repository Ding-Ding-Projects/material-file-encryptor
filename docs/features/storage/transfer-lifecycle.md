# Managed transfers and safe drive lifecycle

The native helper provides additive asynchronous transfer controls. Existing synchronous methods remain available for older callers.

## Protocol

- `startImport` accepts `paths`, an array of one to 1000 absolute source paths outside the vault folders, and returns `operationId` immediately.
- `operations` returns at most 128 retained operation records. Each contains `operationId`, `state`, `bytesCompleted`, `totalBytes`, `completedFiles`, `totalFiles`, and a safe `error` when applicable.
- `cancelOperation` accepts `operationId`. Cancellation is independent of the controller and encryption locks. `accepted: false` means the operation is already terminal. Completed files stay installed; the unfinished staged file is discarded.
- `forceLock` returns `locked`, `busy`, `code`, `activeOperations`, `queuedOperations`, and `releasedHandles`. It first blocks new admission, cancels running transfers and synchronization, and waits up to `timeoutMs` (default 15 seconds) for them, and for any momentary hold of the encryption lock, to clear. It then releases the file and folder descriptors that other programs still hold, commits the journal, dismounts, and clears the owned key. Success is returned only after engine disposal clears the key. A busy result remains only when work that cannot be cancelled, such as a queued command, outlasts the deadline, and it leaves the drive mounted.
- `listFiles` accepts numeric `cursor`, `limit` (1 to 1000), and optional `revision`. It returns `items`, `nextCursor`, `revision`, and `resetRequired`. A changed revision restarts paging at zero.

Commands share one bounded consumer. Control messages continue to be read while commands execute. Admitted request metadata is byte bounded below 64 MiB; managed file bodies are never queued and use one 64 KiB plaintext buffer. Transfer requests are limited to 64 outstanding operations. Terminal records are evicted from the bounded retained history.

## Storage and durability

New vaults use format 3. Independently authenticated content blocks are at most 64 KiB, and blocks are packed into immutable ciphertext parts within the configured physical cap. Authentication binds a block to its part identifier and offset. Existing format 1 and format 2 vaults remain readable. Editing a large legacy record writes bounded overlays instead of repacking the complete file. Truncation records a base-data ceiling, preventing later growth from exposing truncated bytes.

Managed imports create ciphertext and an encrypted staging journal without adding an incomplete file to the live namespace. The final install occurs under the engine lock. A conflicting destination is not overwritten. Cancellation before install removes staging metadata; completed files in a batch remain. A cancellation racing after installation cannot turn a completed result into a cancelled result. Immutable ciphertext left by a discarded stage contains no plaintext and is not made visible as a file.

Docker Hub backup uploads are pauseable. Pausing holds the active transfer at its next safe upload boundary, records the pause and its progress in `registry-sync.json`, and keeps already confirmed encrypted layers on the registry. In the same running app, Resume continues the original prepared snapshot and publish operation instead of staging or packing it again. After a restart, Resume starts a fresh synchronization that lists existing snapshots, skips objects already local or present on the registry, and uploads only the remaining missing parts; a multi-chunk blob that was not confirmed is uploaded again. Person-paused backups stay paused across restarts, automatic schedules and close-time flushing until explicitly resumed, while cancelling a paused backup aborts it and clears its pause record. Already uploaded layers remain immutable on Docker Hub either way.

Filesystem callbacks persist local encrypted state. Storage publication runs from synchronization outside the filesystem callback lock. Status reuses file and historical counters while their revisions are unchanged.

## Verification and limits

`native/MaterialFileEncryptor.Lifecycle.Tests` exercises queue admission, cancellation, force-lock busy results, atomic managed import, late-cancel semantics, and revision paging using disposable synthetic vaults. Root production builds use `build.bat /s`. Windows Explorer interaction and installer behavior require separate runtime verification; these native protocol checks do not establish those results.

An orderly parent EOF waits for admitted requests and refuses to dispose an engine while managed transfers remain active. Normal lock refuses while programs hold drive handles and names the kind of holder; force lock cancels, drains and releases them. Once the helper's parent has gone, the helper waits 30 seconds for handles to close and then force locks, because nothing is left to lock the drive later.

## Incremental journal and activity

Accepted filesystem mutations append sequence-numbered encrypted records to a local journal. Each record authenticates its length, sequence, and predecessor digest. Acknowledgement follows a durable flush. Regular synchronization compacts these records into a checkpoint and immutable publication commits; the durable checkpoint records its high-water mark before old log data is retired. Startup ignores only an incomplete terminal record and rejects complete-record authentication or chain failures. `journal` status counters report appended bytes and frames separately from checkpoint bytes and count. `journal.pendingFrames` and `sync.pendingLocalFrames` report accepted local mutations awaiting checkpoint/publication work.

Status requests return an immutable cached snapshot directly from the input loop. Snapshot refresh occurs outside that reader, so a large encryption operation cannot prevent a later cancellation request from being read. Invalid requests also cannot force a blocking status refresh.

The helper records encrypted import, edit, rename, restore, cancel, export, and synchronization activity. Activity publication is explicit in the synchronization worker. Creating an event does not rescan the existing activity inventory. `listActivity`, `previewVersion`, `listVersionLabels`, `labelVersion`, and `exportVersion` expose the selected file history workflow. `startExport` adds cancellable export through the operation registry; the synchronous method remains compatible. User-selected export destinations are outside vault storage and cache folders. Atomic destination replacement keeps a previous exported file intact if preparation, decryption, or cancellation fails before installation.

Random immutable part identifiers allow a part to contain several independently authenticated blocks. Integrity comes from each block's authentication and its bound part identifier and offset, not from treating the filename as a digest. Regression checks reject byte tampering, equal-sized block substitution, and truncation, and separately read an independently constructed format 2 ciphertext fixture.

## Source-bound ordinary mounted verification

The [native lifecycle evidence](../performance/native-lifecycle-performance.md) records ten passing ordinary checks at source `7e6877556da7aae8426d76d817c95c23fd33e719`, helper SHA-256 `7ba9bb0c3ba575d32c7bd2688998d8f1f3270ff86dc0dd2a089e1f5b5c73d8a4`. The checks cover idle-handle force lock/reunlock, temporary-save rename, mapped write/flush/reopen, ordinary close semantics, deletion, progress-copy cancel/stop comparison and managed batch cancellation. No GUI was used. Successful fixture teardown is recorded separately from operation correctness.

A separate forced detach with a concurrent mapped writer produced a native fatal exception. Its expected-detach classification is unknown and remains unresolved. Do not infer full force-lock safety or erase the adverse probe from the ten ordinary passes.

## Current-file export source addition

Source `6086ff30c532c6a59a2ddc0869a28651e9a20dc1` adds current-file export to `startExport`: supply exactly one of `path` or `versionId`, plus `destination`. A current `path` is exported from an immutable read snapshot whose referenced ciphertext remains protected from cache eviction until disposal. The worker streams at most 65,536 plaintext bytes per block to a same-directory temporary file, checks cancellation between preparation and writes, flushes it durably and replaces the destination atomically.

Cancellation before installation preserves a prior destination and removes the temporary output. Installation wins a late cancellation and is reported as completed. The plaintext buffer is cleared and the snapshot disposed in the finalization path. Exporting the current file does not manufacture a history version.

This paragraph records implemented source behavior only. At the reviewed parent baseline `8ec5ef37e593fe4ef8ba88e9e4205bc67c4c36c3`, this export addition was not yet integrated. The ordinary mounted receipt predates it and does not verify it. Final parent integration, packaged execution and mounted current-export acceptance remain unverified.
## Legacy authentication memory and cost

On Windows, legacy format 1 and 2 records use the Microsoft CNG `BCryptDecrypt` authenticated chaining API. A first pass verifies the complete record into a cleared, bounded discard buffer. Only after the final tag succeeds does a second pass over the same write-excluding file handle decrypt the requested range. Format 1 retains its record-offset associated data; format 2 retains both its associated data and whole-object SHA-256 identity. No plaintext staging file is created.

Legacy records have one authentication tag for the entire record. A small read or edit therefore still requires authentication work proportional to that legacy record, and decryption may scan the prefix leading to the requested range. Bounded overlays avoid rewriting the entire legacy file, but do not make old authentication independently seekable. Modern format 3 records retain independent authentication at no more than 64 KiB per block.

Owned transfer buffers share a process-wide 64 MiB admission budget across current reads/writes, staged imports, managed imports/exports, synchronization, ciphertext copying and legacy authentication. Reservations conservatively include the bounded stream buffers used by those operations. Exhaustion produces a retryable failure instead of waiting while holding an engine lock. This is a transfer-buffer bound, not a process working-set limit: caller-provided output, metadata/object graphs, runtime overhead and the operating system cryptographic provider's internal allocations are separate. `transferBuffers` exposes active/peak reserved bytes and the limit; `VaultEngine.LegacyReadBuffers` separately reports the legacy reader's accounted workspaces.

Focused tests include independent 90,000,000-byte format 1 and 2 records, one-byte overlay edits, block-boundary and empty records, invalid associated data/tags/ciphertext/truncation, shared-budget exhaustion, concurrent readers, and cancellation during both passes. The provider contract is documented in [Microsoft's authenticated cipher mode information reference](https://learn.microsoft.com/en-us/windows/win32/api/bcrypt/ns-bcrypt-bcrypt_authenticated_cipher_mode_info).

## Background scheduling preference

The helper defaults to `responsive` performance mode. Synchronous managed-import staging, export, timer maintenance and synchronization run at below-normal thread priority on Windows. Each scope restores the calling thread's prior priority in `finally`; asynchronous reads occur outside the import scopes. Process priority, the control reader and foreground filesystem callbacks are unchanged.

`setPerformanceMode` accepts `{ "mode": "responsive" }` or `{ "mode": "throughput" }`. Throughput mode leaves the existing thread priority unchanged. `status` and `statusSummary` report `performanceMode`. Settings exposes this choice under Transfer responsiveness, persists it locally, and reapplies it when starting the helper. Scheduling priority is a responsiveness hint, not a throughput or latency guarantee.

Managed import failures expose an optional `errorPhase` alongside the redacted
`errorCode`. Its fixed values are `metadata`, `source-open`, `source-read`,
`staging-begin`, `staging-write`, `install`, and `activity`. Exception text, paths,
and stack traces are not included. A failure recording activity after installation
retains the completed file and its completed-file counter. The phase identifies
the operation in progress, including disposal during unwinding, rather than
claiming a lower-level operating-system cause.

The optional lifecycle test modes `--large-import-only`, `--large-managed-only`,
and `--large-background-only` exercise synthetic 512 MiB imports with a 10 MiB
part cap. They distinguish core staging, managed source reads, and periodic
controller work. They do not substitute for a packaged mounted-drive run.

For trusted storage exceptions, operation diagnostics also include `storageStage`:
`part-create`, `part-write`, `part-flush`, `part-finish-rename`, `part-cleanup`,
`metadata-temp-create`, `metadata-write`, `metadata-flush`, `metadata-replace`, or
`metadata-cleanup`. These fixed values identify the storage action; they do not
expose a path or the operating-system message. A cleanup failure after a failed
atomic metadata write preserves the original write exception and leaves the
existing destination unchanged.

Atomic metadata replacement retries only a confirmed Windows sharing conflict.
Sharing/lock violations qualify directly; access denied qualifies only when a
separate delete-access probe reports sharing/lock violation on the old or new
file. Read-only attributes and permanent access denial do not qualify. The
replacement keeps the same durably flushed temporary file, with at most ten
15 ms waits. Exhaustion retains the first exception and the prior destination.
The control reader remains independent while the current block settles.

Unfinished managed imports now keep one append-only progress journal open for
their lifetime. Encrypted data is buffered and every 16 MiB batch durably
flushes the encrypted part and then the authenticated progress frames, rather
than forcing a disk flush after every 64 KiB block. Frames use independent
AES-GCM encryption, sequence numbers, a predecessor hash and an authenticated
header; each encrypted plaintext frame is bounded below 64 KiB. The pending
tail remains encrypted. Validation rejects complete corrupt frames and
tolerates only an incomplete terminal frame. This journal is progress evidence,
not an instruction to install content: startup does not publish unfinished
imports, including after abrupt process exit. Completed installation flushes
the final part and continues through the existing atomic namespace transaction.
