import { MAX_SECONDARY_VAULTS, sanitizeSecondaryVaultPreferences, sanitizeSecondaryVaultSessions } from './vault-session-settings.js';

/** Desktop session inventory. Native controllers remain the authority for mount ownership. */
export class VaultSessions {
  constructor({ initialState, initialPreferences, cacheRoot }) {
    this.selectedId = 'main';
    this.rows = new Map([['main', { state: initialState, preferences: initialPreferences }]]);
    this.cacheRoot = cacheRoot;
    this.client = null;
    this.foreground = 0;
    this.switching = false;
    this.savedSettingsLoaded = false;
    this.pendingSettings = [];
    this.stale = false;
  }
  get selected() { return this.rows.get(this.selectedId); }
  remember(state, preferences) { Object.assign(this.selected, { state, preferences }); }
  accept(sessionId, state) {
    const row = this.rows.get(sessionId);
    if (row) row.state = state;
    return sessionId === this.selectedId;
  }
  inventory() {
    return [...this.rows].map(([sessionId, { state, preferences }]) => ({
      sessionId, locked: state.locked, mounted: state.mounted,
      driveLetter: state.locked ? preferences.driveLetter || state.driveLetter : state.driveLetter,
      driveName: state.locked ? preferences.driveName || state.driveName : state.driveName,
      storageDir: state.storageDir || preferences.storageDir, cacheDir: state.cacheDir || preferences.cacheDir,
      recoveryRequired: state.recoveryRequired || state.lockVerified === false,
      operation: state.operation ?? null,
      activeTransfers: (state.operations || []).filter(activeOperation).length,
    }));
  }
  async run(task, expectedSessionId) {
    if (this.switching) throw new Error('Wait for vault selection to finish.');
    if (expectedSessionId !== undefined && expectedSessionId !== this.selectedId)
      throw new Error('The selected vault changed. Review the current vault and try again.');
    this.foreground++;
    try { return await task(); } finally { this.foreground--; }
  }
  async change(task) {
    if (this.switching || this.foreground) throw new Error('Wait for the current action before switching vaults.');
    this.switching = true;
    try { return await task(); } finally { this.switching = false; }
  }
  request(method, params = {}, sessionId = this.selectedId) {
    if (!this.client) throw new Error('The mounted drive is available on Windows.');
    const global = method.startsWith('server.') || method.startsWith('managedOllama.');
    return this.client.request(method, global ? params : { ...params, sessionId });
  }
  setSavedSessions(sessions) {
    if (this.savedSettingsLoaded) throw new Error('Saved vault sessions have already been staged.');
    this.pendingSettings = sanitizeSecondaryVaultSessions(sessions);
    this.savedSettingsLoaded = true;
  }
  savedSessions() {
    return sanitizeSecondaryVaultSessions([
      ...[...this.rows].filter(([id]) => id !== 'main').map(([, row]) => row.preferences),
      ...this.pendingSettings,
    ]);
  }
  async restore(defaults) {
    const failures = [];
    for (const settings of [...this.pendingSettings]) {
      try {
        await this.add(defaults, settings, { select: false });
        this.pendingSettings.splice(this.pendingSettings.indexOf(settings), 1);
      } catch (error) { failures.push(error); }
    }
    if (failures.length) throw new AggregateError(failures, `${failures.length} secondary vault session(s) could not be restored. Their saved storage and cache locations were preserved. Restart to retry; no vault was unlocked.`);
  }
  async add(defaults, savedPreferences = null, { select = true } = {}) {
    if (!this.client) throw new Error('The mounted drive is available on Windows.');
    if (!savedPreferences && this.rows.size - 1 + this.pendingSettings.length >= MAX_SECONDARY_VAULTS)
      throw new Error('Close an unused vault session before adding another. Saved sessions awaiting recovery also count toward this limit.');
    const restored = savedPreferences && sanitizeSecondaryVaultPreferences(savedPreferences);
    const result = await this.client.request('createSession');
    if (!result || typeof result.sessionId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(result.sessionId) || this.rows.has(result.sessionId) || result.status?.locked !== true || result.status.mounted !== false)
      throw new Error('The native session identity is invalid.');
    const sessionId = result.sessionId;
    this.rows.set(sessionId, { state: result.status, preferences: sanitizeSecondaryVaultPreferences({
      ...defaults, autoUnlock: false, storageDir: undefined, remoteRepository: undefined,
      cacheDir: restored ? restored.cacheDir : this.cacheRoot(sessionId), transport: 'folder',
      driveLetter: result.status.availableDriveLetters?.[0] || 'M:',
      ...restored,
    }) });
    if (select) this.selectedId = sessionId;
  }
  select(sessionId) {
    if (!this.rows.has(sessionId)) throw new Error('The vault session no longer exists.');
    this.selectedId = sessionId;
  }
  /**
   * After the native helper stops, its sessions are gone: the restarted helper knows only the primary session. Every
   * secondary row gets a fresh native session with its saved choices, and every row takes the new helper's state, so
   * the drives can be unlocked or removed without reopening the application. No file is moved or deleted.
   */
  async reattach(map = value => value) {
    if (!this.stale || !this.client) return false;
    const rows = [...this.rows];
    this.rows = new Map();
    for (const [sessionId, row] of rows) {
      if (sessionId === 'main') {
        const status = await this.client.request('statusSummary', { sessionId: 'main' }).catch(() => null);
        this.rows.set('main', { preferences: row.preferences, state: status ? map(status) : row.state });
        continue;
      }
      try {
        const result = await this.client.request('createSession');
        if (!result || typeof result.sessionId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(result.sessionId) || this.rows.has(result.sessionId)) throw new Error('invalid');
        this.rows.set(result.sessionId, { preferences: row.preferences, state: map(result.status) });
        if (this.selectedId === sessionId) this.selectedId = result.sessionId;
      } catch { this.rows.set(sessionId, row); }
    }
    if (!this.rows.has(this.selectedId)) this.selectedId = 'main';
    this.stale = [...this.rows.values()].some(row => row.state.recoveryRequired && row.state.lockVerified === false);
    return true;
  }
  async remove(sessionId) {
    const row = this.rows.get(sessionId);
    if (!row) throw new Error('The vault session no longer exists.');
    // Removing a drive from the list never deletes its files, so it is always allowed: an unlocked drive is locked
    // first, and a drive whose helper stopped is forgotten without asking the helper about a session it lost.
    const lost = row.state.recoveryRequired && row.state.lockVerified === false;
    if (!lost && (!row.state.locked || row.state.mounted)) {
      await this.client.request('lock', { sessionId });
      const status = await this.client.request('statusSummary', { sessionId });
      if (!status?.locked || status.mounted) throw new Error('The drive could not be locked, so it was kept in the list. Close the files open on it and try again.');
      row.state = status;
    }
    if (lost && sessionId !== 'main') { this.rows.delete(sessionId); if (this.selectedId === sessionId) this.selectedId = 'main'; return; }
    if (sessionId === 'main') {
      // The first session stays and forgets its drive. No file is moved or deleted.
      const { storageDir, cacheDir } = row.preferences;
      if (row.preferences.autoUnlock) await this.client.request('forgetSavedCredential', { sessionId, storageDir, cacheDir }).catch(() => {});
      await this.client.request('forgetDrive', { sessionId });
      row.preferences = { ...row.preferences, storageDir: undefined, cacheDir: undefined, remoteRepository: undefined, driveName: undefined, transport: 'folder', autoUnlock: false };
      row.state = { ...row.state, storageDir: undefined, cacheDir: undefined, driveName: undefined, files: [] };
      return;
    }
    await this.client.request('removeSession', { sessionId });
    this.rows.delete(sessionId);
    if (this.selectedId === sessionId) this.selectedId = 'main';
  }
  async operations() {
    if (!this.client) return [];
    const rows = await Promise.all([...this.rows.keys()].map(async sessionId =>
      (await this.request('operations', {}, sessionId)).map(operation => ({ ...operation, sessionId }))));
    return rows.flat();
  }
  async each(method, params = {}) {
    if (!this.client) return [];
    // Attempt every session even if one cannot detach. Never let one busy mount
    // prevent the others from committing their journals or releasing keys.
    const results = await Promise.allSettled([...this.rows.keys()].map(async sessionId => {
      const result = await this.request(method, params, sessionId);
      const state = await this.request('statusSummary', {}, sessionId);
      this.accept(sessionId, state);
      return result;
    }));
    const failed = results.find(result => result.status === 'rejected');
    if (failed) throw failed.reason;
    return results.map(result => result.value);
  }
  get safelyLocked() {
    return [...this.rows.values()].every(({ state }) => state.locked && !state.mounted && state.lockVerified !== false);
  }
  failAll() {
    this.stale = true;
    for (const row of this.rows.values()) row.state = {
      ...row.state, mounted: false, lockVerified: false, recoveryRequired: true, files: [],
      sync: { ...row.state.sync, error: 'The native helper stopped. Drive teardown is unverified. Reopen the application for locked recovery.' },
    };
  }
}
function activeOperation(item) { return ['queued', 'running', 'cancelling'].includes(item.state); }
