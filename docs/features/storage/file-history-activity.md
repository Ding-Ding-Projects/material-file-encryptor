# Selected-file versions and activity

The file-details component keeps the selected entry's stable identity, so a rename does not switch history to another file that later occupies the old path. Versions are supplied by `ListVersions(entryId)`. The existing whole-vault history remains available.

## Activity storage

`RecordActivity(entryId, action, path, versionId, detail)` records successful operations explicitly. Supported actions are import, edit, rename, restore, cancel, sync, delete, create, export, and label. Callers must supply only vault-relative paths and concise non-sensitive details, never host paths or credentials. No events are inferred from absent files or fabricated for previous operations.

Each immutable activity object is authenticated and encrypted with the vault key and an activity-specific associated-data domain. The storage and cache folders contain ciphertext `.mfe` objects; names are opaque random identifiers. `SynchronizeActivity()` verifies objects before copying between storage and cache and rejects conflicting identities. Call it from the successful synchronization path. A missing source leaves the local record available for subsequent synchronization. Authentication errors propagate rather than displaying untrusted activity.

`LabelVersion` records a bounded printable label against the immutable version identifier. `ListVersionLabels` returns the most recent label, including an empty label used to clear a previous value. `PreviewVersion` decrypts at most 256 KiB, accepts strict UTF-8 text, rejects binary control characters, and clears its temporary byte buffer. The returned text is intentional in-memory presentation data and must not be logged or persisted unencrypted.

`ListActivity` supports entry, action, inclusive UTC date, and timeout-bounded regular-expression filters. Pages contain at most 500 records. The cursor is the last returned event identifier in timestamp/identifier order. It remains anchored when newer events arrive; an unknown cursor is rejected. Deleting the cache and rebuilding requires calling `SynchronizeActivity` before querying. Activity cannot be listed while the vault is locked.

Encrypted snapshots include the authenticated activity inventory. Vault upgrades copy event identities and timestamps while re-encrypting each object using the destination vault's key and associated-data domain; they read back both destination copies before returning. Labels survive through the same activity records.

## Renderer integration

Import `mountFileDetails` from `src/renderer/features/file-details/index.js`, load its adjacent CSS, and pass a root plus `services` and `translate`. The returned object exposes `selectEntry(entry)`, `refresh()`, and `destroy()`. Services use lower-camel-case JSON and provide `listVersions(entryId)` and `listActivity(query)`. Optional `previewVersion(id)`, `restoreVersion(id)`, `exportVersion(id)`, and `labelVersion(id,label)` enable their corresponding controls. Their arguments are immutable version identifiers, not row indexes or current paths.

The Versions and Activity tabs expose date and regular-expression filters, activity type filtering, selection of visible versions, bulk export/restore, and version labels when the service supports labels. Preview accepts text or `{text}` and compares two selections line by line with additions and removals. It caps comparisons at 5,000 lines and renders text using DOM text nodes; binary or larger content must be exported. The host must apply its existing confirmation and destination workflow to restore/export services. Translation is supplied by the owning application. No network or persistent browser storage is used by this component.

Version expressions run exclusively in a disposable worker with a 1000 ms deadline. A new query, selection change, or destruction terminates the previous worker. Expressions are limited to 256 characters, 10,000 candidate versions, 32,767 characters per searchable row and 4 MiB total searchable text. A timeout or invalid expression displays an error instead of leaving stale matching rows actionable. The native activity query has its own bounded expression timeout. The deadline counts the match work only; worker start-up is measured separately and a finished worker is reused for the next search.

## Verification and remaining integration

`test/file-details.test.js` checks date boundaries, regex errors, stable selection, empty results, safe text comparison, catastrophic-expression termination, stale-query cancellation, and input bounds. `ActivityTests.Run()` checks encrypted persistence, filtering, paging, identity after rename, complete snapshot inventory, cross-key upgrade preservation and tamper refusal; the owning test entrypoint must invoke it. The backend mutation and synchronization hooks, controller routing, renderer mount, localized copy, and real built-interface verification are integration responsibilities and are not claimed by the standalone component.

## Turning file history off

A drive created for Docker Hub backup starts with file history off: no automatic saved versions, no versions kept by repacking and no activity records. The Recycle Bin, versions saved on request and version labels still work. Storage maintenance turns it on or off; turning it off deletes nothing. The choice is kept in this computer’s journal, so a drive restored on another computer starts with it on.

Docker Hub backups leave activity records and version labels out. They stay in the drive’s own folders.
