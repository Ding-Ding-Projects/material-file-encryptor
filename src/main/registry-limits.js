// Bound the untrusted JSON the client decodes, independently of the encrypted payload.
export const REVISION_METADATA_BYTES = 32 * 1024 ** 2;
export const METADATA_TOO_LARGE = 'The snapshot metadata cannot be read back safely. No new snapshot was published.';
export const TRANSFER_STALLED = 'No backup or restore progress was recorded for one hour. Retry the transfer.';
