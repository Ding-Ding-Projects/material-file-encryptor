// Includes retained encrypted history, not just the current visible files.
export const MAX_SNAPSHOT_BYTES = 1024 ** 4;
export const SNAPSHOT_TOO_LARGE = 'The encrypted snapshot exceeds the 1 TiB limit including history.';
export const SNAPSHOT_TOO_MANY = 'The encrypted snapshot exceeds the 100,000 object limit.';
export const TRANSFER_STALLED = 'No backup or restore progress was recorded for one hour. Retry the transfer.';
