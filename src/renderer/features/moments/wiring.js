// Connects real outcomes to the stage. Every method is called only after the real result is known, and every one
// returns whether a moment played, so a caller can skip a plainer effect the moment replaces. Nothing here ever
// throws, delays or alters the action it follows.
export function createMomentWiring({stage, getDrive = () => ({})} = {}) {
  const fire = (kind, extra = {}) => {
    try {
      const drive = getDrive() || {};
      return Boolean(stage?.play(kind, {driveId: drive.driveId, driveName: drive.driveName, ...extra}));
    } catch { return false; }
  };
  return {
    fire,
    unlock: () => fire('unlock'),
    unlockRefused: () => fire('unlock-refused'),
    lock: () => fire('lock'),
    create: () => fire('create'),
    backupDone: () => fire('backup-done'),
    splitDone: () => fire('split-done'),
    restore: () => fire('restore'),
    undo: () => fire('undo'),
    remove: () => fire('delete'),
    /** A failure the caller reports explicitly. Without a reason nothing shows and the plain notice stays. */
    alarm: (reason, extra = {}) => fire('alarm', {reason, ...extra}),
    /** Wraps a backup call: the stage opens when it starts and celebrates only when it really succeeds. */
    async backup(task) {
      fire('backup-start');
      const result = await task();
      if (!result?.cancelled) fire('backup-done');
      return result;
    }
  };
}
