import { SurfaceElement, element, localized, register } from '../../../shared/surface/registry.js';
import '../../../shared/surface/search.js';
import { SPLIT_COPY } from './copy.js';
import { fill } from './model.js';

const STYLE = `
:host{display:block;min-width:0}
.browser{display:grid;gap:14px;min-width:0}
.browser-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.browser-tools mfe-search{flex:1 1 220px;min-width:min(100%,180px)}
.lists{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;min-width:0}
.list-pane{display:grid;align-content:start;gap:8px;min-width:0}
.list{display:grid;gap:6px;margin:0;padding:0;list-style:none;max-height:280px;overflow:auto}
.option{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;align-items:center;width:100%;min-height:52px;padding:9px 12px;border:0;border-radius:var(--shape-corner-large,16px);background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface);text-align:start;font:inherit;cursor:pointer}
.option:hover{background:var(--md-sys-color-surface-container-highest)}
.option[aria-pressed=true]{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);box-shadow:inset 0 0 0 2px var(--md-sys-color-primary)}
.option:focus-visible{outline:3px solid var(--md-sys-color-primary);outline-offset:2px}
.option[disabled]{opacity:.58;cursor:not-allowed}
.option b,.option span{min-width:0;overflow-wrap:anywhere}
.option .meta{grid-column:1/-1;font-size:12px;color:var(--md-sys-color-on-surface-variant)}
.visibility{justify-self:end;padding:4px 8px;border-radius:var(--shape-corner-full,999px);background:var(--md-sys-color-surface-container);font-size:12px}
.create{display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,.45fr) auto;gap:8px;align-items:end}
.create label{display:grid;gap:5px;min-width:0}
.create input,.create select{box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:8px 12px;border:1px solid var(--md-sys-color-outline);border-radius:var(--shape-corner-medium,12px);background:var(--md-sys-color-surface);color:var(--md-sys-color-on-surface);font:inherit}
.create input:focus-visible,.create select:focus-visible{outline:3px solid var(--md-sys-color-primary);outline-offset:2px}
.status{min-height:18px;margin:0;color:var(--md-sys-color-on-surface-variant);font-size:13px;line-height:19px}
.status[role=alert]{color:var(--md-sys-color-error)}
.account{margin:0;color:var(--md-sys-color-on-surface-variant);font-size:13px}
.toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.toolbar md-outlined-button{min-height:40px}
@media(max-width:520px){.create{grid-template-columns:minmax(0,1fr)}.create md-filled-button{justify-self:start}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
:host-context([data-motion=off]) *, :host-context([data-motion=reduced]) *, :host-context([data-low-stimulation=true]) *{animation:none!important;transition:none!important}
`;

/** In-app GitHub owner and repository browser for Cheap LFS. The signed-in credential stays in the main process. */
export class GithubRepositoryBrowser extends SurfaceElement {
  constructor() {
    super();
    this.services = {}; this.account = null; this.owner = ''; this.owners = []; this.repositories = []; this.selected = '';
    this.translateText = value => value; this.language = 'en'; this.busy = false; this.disposed = false;
    this.style(STYLE);
    this.ownerSearch = element('mfe-search', { label: this.t('githubOwnerSearch'), scope: 'cheap-lfs-organization-search' });
    this.ownerSearch.addEventListener('search-change', () => void this.renderOwners());
    this.repositorySearch = element('mfe-search', { label: this.t('githubRepositorySearch'), scope: 'cheap-lfs-repository-search' });
    this.repositorySearch.addEventListener('search-change', () => void this.renderRepositories());
    this.ownerList = element('ul', { class: 'list', 'aria-label': this.t('githubOwners') });
    this.repositoryList = element('ul', { class: 'list', 'aria-label': this.t('githubRepositories') });
    this.ownerStatus = element('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
    this.repositoryStatus = element('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
    this.moreOwners = element('md-outlined-button', { type: 'button', text: this.t('githubMoreOrganizations'), hidden: true });
    this.moreOwners.addEventListener('click', () => void this.loadMoreOwners());
    this.moreRepositories = element('md-outlined-button', { type: 'button', text: this.t('githubMoreRepositories'), hidden: true });
    this.moreRepositories.addEventListener('click', () => void this.loadMoreRepositories());
    this.accountLabel = element('p', { class: 'account', role: 'status', 'aria-live': 'polite' });
    this.createName = element('input', { type: 'text', autocomplete: 'off', spellcheck: false, maxLength: 100 });
    this.createVisibility = element('select', {}, [
      element('option', { value: 'private', text: this.t('githubPrivate') }),
      element('option', { value: 'public', text: this.t('githubPublic') }),
    ]);
    this.ownerHeading = element('h4', { text: this.t('githubOwners') });
    this.repositoryHeading = element('h4', { text: this.t('githubRepositories') });
    this.createHeading = element('h4', { text: this.t('githubCreateRepository') });
    this.createHelp = element('p', { class: 'account', text: this.t('githubCreateHelp') });
    this.createNameLabel = element('label', { text: this.t('githubRepositoryName') }, [this.createName]);
    this.visibilityLabel = element('label', { text: this.t('githubVisibility') }, [this.createVisibility]);
    this.createButton = element('md-filled-button', { type: 'button', text: this.t('githubCreateRepository') });
    this.createButton.addEventListener('click', () => void this.createRepository());
    this.createName.addEventListener('input', () => this.updateButtons());
    this.createName.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); void this.createRepository(); } });
    this.createStatus = element('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
    this.visibilityNotice = element('p', { class: 'status', role: 'note', 'aria-live': 'polite', hidden: true });
    this.createVisibility.addEventListener('change', () => this.updateVisibilityNotice());
    this.refreshButton = element('md-outlined-button', { type: 'button', text: this.t('githubRefresh') });
    this.refreshButton.addEventListener('click', () => void this.loadOwners());
    this.accountLabel.textContent = this.t('githubNeedsSignIn');
    this.shadowRoot.append(element('section', { class: 'browser', 'aria-label': this.t('githubRepositoryBrowser') }, [
      this.accountLabel,
      element('div', { class: 'toolbar' }, [this.refreshButton]),
      element('div', { class: 'lists' }, [
        element('section', { class: 'list-pane', 'aria-label': this.t('githubOwners') }, [this.ownerHeading, this.ownerSearch, this.ownerStatus, this.ownerList, this.moreOwners]),
        element('section', { class: 'list-pane', 'aria-label': this.t('githubRepositories') }, [this.repositoryHeading, this.repositorySearch, this.repositoryStatus, this.repositoryList, this.moreRepositories]),
      ]),
      element('section', { class: 'list-pane', 'aria-label': this.t('githubCreateRepository') }, [
        this.createHeading, this.createHelp,
        element('div', { class: 'create' }, [
          this.createNameLabel,
          this.visibilityLabel,
          this.createButton,
        ]), this.visibilityNotice, this.createStatus,
      ]),
    ]));
  }

  t(key, values) {
    const [en, yue] = SPLIT_COPY[key] || [key, key], translated = this.translateText(en);
    const base = translated !== en ? translated : localized({ en, yue }, this.language === 'zh-HK' ? 'yue' : this.language);
    return values ? fill(base, values) : base;
  }

  configure({ services = {}, account = null, language = 'en', translate = value => value, selectedRepository = '', visibility = 'private', mirror = false, onSelect = null } = {}) {
    const changedAccount = (this.account ?? '').toLowerCase() !== (account ?? '').toLowerCase();
    const changedLanguage = this.language !== language;
    this.services = services; this.account = typeof account === 'string' ? account : null; this.language = language;
    this.translateText = translate;
    this.selected = typeof selectedRepository === 'string' ? selectedRepository : '';
    this.mirror = mirror === true;
    this.createVisibility.value = visibility === 'public' ? 'public' : 'private'; this.onSelect = onSelect;
    this.ownerSearch.language = language; this.repositorySearch.language = language;
    if (this.account) this.accountLabel.textContent = this.t('githubSignedInAs', { account: this.account });
    else this.accountLabel.textContent = this.t('githubNeedsSignIn');
    this.updateVisibilityNotice();
    if (changedAccount) {
      this.accountEpoch = (this.accountEpoch ?? 0) + 1; this.busy = false;
      this.owners = []; this.repositories = []; this.ownerNextPage = null; this.repositoryNextPage = null; this.owner = this.account ?? '';
      if (this.account) void this.loadOwners();
      else { this.ownerList.replaceChildren(); this.repositoryList.replaceChildren(); this.ownerStatus.textContent = ''; this.repositoryStatus.textContent = ''; }
    }
    if (changedLanguage) this.setLanguage(language);
    this.updateButtons();
    return this;
  }

  setLanguage(language) {
    this.language = language; this.ownerSearch.language = language; this.repositorySearch.language = language;
    this.refreshButton.textContent = this.t('githubRefresh'); this.createButton.textContent = this.t('githubCreateRepository');
    this.moreOwners.textContent = this.t('githubMoreOrganizations'); this.moreRepositories.textContent = this.t('githubMoreRepositories');
    this.ownerSearch.setAttribute('label', this.t('githubOwnerSearch')); this.ownerSearch.setLanguage?.(language);
    this.repositorySearch.setAttribute('label', this.t('githubRepositorySearch')); this.repositorySearch.setLanguage?.(language);
    this.ownerSearch.setAttribute('aria-label', this.t('githubOwnerSearch')); this.repositorySearch.setAttribute('aria-label', this.t('githubRepositorySearch'));
    this.ownerHeading.textContent = this.t('githubOwners'); this.repositoryHeading.textContent = this.t('githubRepositories');
    this.createHeading.textContent = this.t('githubCreateRepository'); this.createHelp.textContent = this.t('githubCreateHelp');
    this.createNameLabel.firstChild.textContent = this.t('githubRepositoryName'); this.visibilityLabel.firstChild.textContent = this.t('githubVisibility');
    this.ownerList.setAttribute('aria-label', this.t('githubOwners')); this.repositoryList.setAttribute('aria-label', this.t('githubRepositories'));
    this.accountLabel.textContent = this.account ? this.t('githubSignedInAs', { account: this.account }) : this.t('githubNeedsSignIn');
    const visibilityOptions = this.createVisibility.options;
    if (visibilityOptions?.length === 2) { visibilityOptions[0].textContent = this.t('githubPrivate'); visibilityOptions[1].textContent = this.t('githubPublic'); }
    this.updateVisibilityNotice();
    this.renderOwners(); this.renderRepositories();
  }

  resetSelection() {
    this.selected = ''; this.createName.value = ''; this.createVisibility.value = 'private';
    this.createStatus.textContent = ''; this.createStatus.setAttribute('role', 'status'); this.updateButtons();
    void this.renderRepositories();
  }

  async loadOwners() {
    if (!this.account || this.busy || this.disposed) return;
    const epoch = this.accountEpoch, account = this.account;
    this.busy = true; this.ownerStatus.textContent = this.t('githubLoading'); this.updateButtons();
    try {
      const orgResult = await this.services.githubRepositoryOrganizations?.();
      if (this.disposed || this.accountEpoch !== epoch) return;
      this.orgsAvailable = orgResult?.available === true;
      this.orgReason = orgResult?.reason ?? null;
      this.ownerNextPage = Number.isInteger(orgResult?.nextPage) ? orgResult.nextPage : null;
      this.ownerTruncated = this.ownerNextPage !== null;
      const organizations = Array.isArray(orgResult?.organizations) ? orgResult.organizations.map(row => ({ login: row.login, type: 'organization', description: row.description || '' })) : [];
      this.owners = [{ login: account, type: 'user', description: this.t('githubPersonalAccount') }, ...organizations];
      if (!this.owners.some(row => row.login.toLowerCase() === this.owner.toLowerCase())) this.owner = account;
      await this.loadRepositories(this.owner, epoch);
      if (this.disposed || this.accountEpoch !== epoch) return;
      await this.renderOwners();
    } catch {
      if (this.accountEpoch === epoch) this.ownerStatus.textContent = this.t('githubLoadFailed');
    } finally { if (this.accountEpoch === epoch) { this.busy = false; this.updateButtons(); await this.renderOwners(); await this.renderRepositories(); } }
  }

  async loadRepositories(owner, epoch = this.accountEpoch) {
    if (!owner || !this.account || this.disposed) return;
    const account = this.account;
    this.busy = true; this.repositoryStatus.textContent = this.t('githubLoading'); this.updateButtons();
    try {
      const result = owner.toLowerCase() === account.toLowerCase()
        ? await this.services.githubRepositoryPersonal?.()
        : await this.services.githubRepositoryOwner?.({ owner });
      if (this.disposed || this.accountEpoch !== epoch || this.owner !== owner) return;
      this.repositoriesTruncated = result?.truncated === true;
      this.repositoryNextPage = Number.isInteger(result?.nextPage) ? result.nextPage : null;
      this.repositories = Array.isArray(result?.items) ? result.items : [];
      this.repositoryStatus.textContent = this.repositoriesTruncated ? this.t('githubRepositoryResultsTruncated', { count: this.repositories.length })
        : this.repositories.length ? this.t('githubRepositoryCount', { count: this.repositories.length }) : this.t('githubNoRepositories');
      await this.renderRepositories();
    } catch { if (this.accountEpoch === epoch && this.owner === owner) { this.repositories = []; this.repositoryStatus.textContent = this.t('githubLoadFailed'); this.repositoryList.replaceChildren(); } }
    finally { if (this.accountEpoch === epoch && this.owner === owner) { this.busy = false; this.updateButtons(); await this.renderRepositories(); } }
  }

  async filter(search, items, text) {
    const query = typeof search?.query === 'string' ? search.query : search?.query?.query ?? '';
    if (!query) return items;
    try {
      if (typeof search.filter === 'function') return (await search.filter(items.map(item => ({ id: item.login ?? item.fullName, text: text(item) }))))
        ?.map(row => items.find(item => (item.login ?? item.fullName) === row.id)).filter(Boolean) ?? [];
    } catch { return []; }
    const needle = query.toLocaleLowerCase(); return items.filter(item => text(item).toLocaleLowerCase().includes(needle));
  }

  async renderOwners() {
    const sequence = this.ownerSequence = (this.ownerSequence ?? 0) + 1;
    const rows = await this.filter(this.ownerSearch, this.owners, item => `${item.login} ${item.description}`);
    if (sequence !== this.ownerSequence || this.disposed) return;
    const controls = rows.map(item => {
      const selected = item.login.toLowerCase() === this.owner.toLowerCase();
      const button = element('button', { type: 'button', class: 'option', 'aria-pressed': String(selected), disabled: this.busy }, [
        element('b', { text: item.login }), element('span', { class: 'visibility', text: this.t(item.type === 'organization' ? 'githubOrganization' : 'githubPersonal') }),
        ...(item.description ? [element('span', { class: 'meta', text: item.description })] : []),
      ]);
      button.addEventListener('click', () => { if (!this.busy) void this.selectOwner(item.login); });
      return button;
    });
    this.ownerList.replaceChildren(...controls);
    if (this.orgReason === 'read-org-scope-required') this.ownerStatus.textContent = this.t('githubOrganizationScopeRequired');
    else if (this.orgReason) this.ownerStatus.textContent = this.t('githubOrganizationsUnavailable');
    else if (this.ownerTruncated) this.ownerStatus.textContent = this.t('githubOwnerResultsTruncated', { count: this.owners.length - 1 });
    else if (this.owners.length <= 1) this.ownerStatus.textContent = this.t('githubNoOrganizations');
    else if (!rows.length) this.ownerStatus.textContent = this.t('githubNoSearchMatches');
    else this.ownerStatus.textContent = this.t('githubOwnerCount', { count: rows.length });
  }

  async selectOwner(owner) {
    if (this.busy || typeof owner !== 'string' || !this.owners.some(item => item.login === owner)) return;
    this.owner = owner; this.repositories = []; this.repositoryNextPage = null; this.repositoryList.replaceChildren();
    this.ownerStatus.textContent = this.t('githubOwnerSelected', { owner });
    await this.renderOwners(); await this.loadRepositories(owner); this.updateButtons();
  }

  async renderRepositories() {
    const sequence = this.repositorySequence = (this.repositorySequence ?? 0) + 1;
    const rows = await this.filter(this.repositorySearch, this.repositories, item => `${item.fullName} ${item.description} ${item.language ?? ''} ${item.visibility}`);
    if (sequence !== this.repositorySequence || this.disposed) return;
    this.repositoryList.replaceChildren(...rows.map(repository => {
      const writable = repository.writable === true;
      const button = element('button', { type: 'button', class: 'option', 'aria-pressed': String(repository.fullName === this.selected), disabled: this.busy || !writable }, [
        element('b', { text: repository.fullName }), element('span', { class: 'visibility', text: this.t(repository.visibility === 'public' ? 'githubPublic' : 'githubPrivate') }),
        element('span', { class: 'meta', text: repository.description || (writable ? this.t('githubWritable') : this.t('githubReadOnly')) }),
      ]);
      button.addEventListener('click', () => { if (!button.disabled) this.choose(repository); });
      return button;
    }));
    if (!rows.length) this.repositoryStatus.textContent = this.repositories.length ? this.t('githubNoSearchMatches') : this.t('githubNoRepositories');
    else if (this.repositoriesTruncated) this.repositoryStatus.textContent = this.t('githubRepositoryResultsTruncated', { count: this.repositories.length });
  }

  choose(repository) {
    this.selected = repository.fullName;
    this.createVisibility.value = repository.visibility;
    this.updateVisibilityNotice(repository.visibility);
    this.onSelect?.(repository);
    this.dispatchEvent(new CustomEvent('github-repository-select', { bubbles: true, composed: true, detail: repository }));
    void this.renderRepositories(); this.updateButtons();
  }

  async createRepository() {
    if (this.busy || !this.account || !this.owner || !this.services.githubRepositoryCreate) return;
    const name = this.createName.value.trim(), visibility = this.createVisibility.value, epoch = this.accountEpoch, owner = this.owner;
    this.busy = true; this.createStatus.textContent = this.t('githubCreating'); this.createStatus.removeAttribute('role'); this.updateButtons();
    try {
      const result = await this.services.githubRepositoryCreate({ owner, name, visibility });
      if (this.disposed || this.accountEpoch !== epoch || this.owner !== owner) return;
      const repository = result?.repository;
      if (!repository || repository.writable !== true || repository.visibility !== visibility) throw new Error('unverified');
      this.repositories = [repository, ...this.repositories.filter(item => item.fullName.toLowerCase() !== repository.fullName.toLowerCase())];
      this.createStatus.textContent = this.t(result.created ? 'githubCreated' : 'githubAlreadyExists', { repository: repository.fullName });
      this.createStatus.setAttribute('role', 'status'); this.choose(repository); this.createName.value = '';
    } catch {
      if (this.accountEpoch === epoch && this.owner === owner) { this.createStatus.textContent = this.t('githubCreateFailed'); this.createStatus.setAttribute('role', 'alert'); }
    } finally { if (this.accountEpoch === epoch && this.owner === owner) { this.busy = false; this.updateButtons(); await this.renderRepositories(); await this.renderOwners(); } }
  }

  updateButtons() {
    this.refreshButton.disabled = this.busy || !this.account;
    this.createButton.disabled = this.busy || !this.account || !this.owner || !this.createName.value.trim();
    this.createName.disabled = this.busy || !this.account;
    this.createVisibility.disabled = this.busy || !this.account;
    this.moreOwners.hidden = this.ownerNextPage === null || this.ownerNextPage === undefined;
    this.moreOwners.disabled = this.busy || !this.account;
    this.moreRepositories.hidden = this.repositoryNextPage === null || this.repositoryNextPage === undefined;
    this.moreRepositories.disabled = this.busy || !this.account;
  }

  async loadMoreOwners() {
    if (this.busy || !this.account || !this.ownerNextPage) return;
    const page = this.ownerNextPage, epoch = this.accountEpoch; this.busy = true; this.updateButtons();
    try {
      const result = await this.services.githubRepositoryOrganizations({ page });
      if (this.disposed || this.accountEpoch !== epoch) return;
      if (!result?.available) { this.orgReason = result?.reason ?? 'organization-list-failed'; return; }
      const known = new Set(this.owners.map(item => item.login.toLowerCase()));
      for (const row of result.organizations ?? []) if (!known.has(row.login.toLowerCase())) { this.owners.push({ login: row.login, type: 'organization', description: row.description || '' }); known.add(row.login.toLowerCase()); }
      this.ownerNextPage = Number.isInteger(result.nextPage) ? result.nextPage : null; this.ownerTruncated = this.ownerNextPage !== null;
    } catch { if (this.accountEpoch === epoch) this.orgReason = 'organization-list-failed'; }
    finally { if (this.accountEpoch === epoch) { this.busy = false; this.updateButtons(); await this.renderOwners(); } }
  }

  async loadMoreRepositories() {
    if (this.busy || !this.account || !this.owner || !this.repositoryNextPage) return;
    const page = this.repositoryNextPage, owner = this.owner, account = this.account, epoch = this.accountEpoch; this.busy = true; this.updateButtons();
    try {
      const result = owner.toLowerCase() === account.toLowerCase() ? await this.services.githubRepositoryPersonal({ page }) : await this.services.githubRepositoryOwner({ owner, page });
      if (this.disposed || this.accountEpoch !== epoch || this.owner !== owner) return;
      const known = new Set(this.repositories.map(item => item.id));
      for (const row of result.items ?? []) if (!known.has(row.id)) { this.repositories.push(row); known.add(row.id); }
      this.repositoryNextPage = Number.isInteger(result.nextPage) ? result.nextPage : null; this.repositoriesTruncated = this.repositoryNextPage !== null;
      this.repositoryStatus.textContent = this.t('githubRepositoryCount', { count: this.repositories.length });
    } catch { if (this.accountEpoch === epoch && this.owner === owner) this.repositoryStatus.textContent = this.t('githubLoadFailed'); }
    finally { if (this.accountEpoch === epoch && this.owner === owner) { this.busy = false; this.updateButtons(); await this.renderRepositories(); } }
  }

  updateVisibilityNotice(selectedVisibility = null) {
    if (!this.visibilityNotice) return;
    const actual = this.repositories.find(item => item.fullName === this.selected)?.visibility;
    const visibility = selectedVisibility ?? actual ?? this.createVisibility?.value;
    const warning = this.mirror && visibility === 'public' ? this.t('githubPublicMirrorWarning') : '';
    this.visibilityNotice.textContent = warning; this.visibilityNotice.hidden = !warning;
  }

  destroy() { this.disposed = true; this.ownerSequence++; this.repositorySequence++; this.remove(); }
}

register('mfe-github-repository-browser', GithubRepositoryBrowser);
