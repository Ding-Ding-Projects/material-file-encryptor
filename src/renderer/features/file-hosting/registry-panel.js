import { element, localized } from '../../../shared/surface/registry.js';

const copy = {
  title: ['Registry hosting', '映像登錄託管'],
  target: ['Host target', '託管目標'], local: ['This computer', '呢部電腦'], ssh: ['SSH host', 'SSH 主機'], ecr: ['Amazon ECR', 'Amazon ECR'],
  port: ['Dashboard HTTPS port', '管理介面 HTTPS 連接埠'], host: ['SSH host private IPv4', 'SSH 主機私人 IPv4 位址'], user: ['SSH username', 'SSH 用戶名稱'],
  profile: ['AWS CLI profile', 'AWS CLI 設定檔'], region: ['AWS region', 'AWS 區域'], repository: ['ECR repository name', 'ECR 儲存庫名稱'],
  password: ['Create a registry password', '設定登錄服務密碼'], confirm: ['Confirm the password', '確認密碼'],
  help: ['The username is registry. Use 12–72 printable ASCII characters. The dashboard uses HTTPS with its own certificate authority.', '用戶名稱係 registry。密碼須有 12–72 個可列印 ASCII 字元。管理介面使用自己憑證授權機構嘅 HTTPS。'],
  amazon: ['ECR creates or reuses a private repository with your selected AWS identity. Its storage and service charges may apply. The dashboard password protects this computer’s management page.', 'ECR 會用你選擇嘅 AWS 身份建立或重用私人儲存庫，可能會有儲存同服務費用。密碼會保護呢部電腦嘅管理介面。'],
  start: ['Start registry', '啟動登錄服務'], starting: ['Starting and checking the registry…', '正在啟動同檢查登錄服務…'], mismatch: ['Enter the same password in both fields.', '請喺兩個欄位輸入同一個密碼。'],
  ready: ['HTTPS and password authentication verified from this computer.', '已由呢部電腦確認 HTTPS 同密碼驗證。'], instances: ['Configured instances', '已設定實例'],
  stop: ['Stop', '停止'], stopped: ['Stopped. Registry storage was kept.', '已停止，登錄資料已保留。'], cert: ['Show certificate', '顯示憑證'], back: ['Back to file hosting', '返回檔案託管'],
  unavailable: ['Could not list configured instances.', '未能列出已設定嘅實例。'], trust: ['Verify this fingerprint before trusting the registry certificate on a client:', '喺用戶端信任登錄憑證前，請核對以下指紋：'],
};

export function registryLabel(dialog, key) {
  const [en, yue] = copy[key];
  const translated = dialog.translateText(en);
  return translated !== en ? translated : localized({ en, yue }, dialog.language === 'zh-HK' ? 'yue' : dialog.language);
}

export function renderRegistryPanel(dialog) {
  const t = key => registryLabel(dialog, key);
  const api = dialog.api;
  const select = element('select', { id: 'registry-target', name: 'target', label: t('target'), 'aria-label': t('target') }, ['local', 'ssh', 'ecr'].map(value => element('option', { value, selected: value === 'local', text: t(value) })));
  const status = element('p', { role: 'status', class: 'note' });
  const instances = element('ul');
  function field(name, label, type = 'text', options = {}) {
    const id = `registry-host-${name}`;
    const input = element('input', { id, name, type, label, 'aria-label': label, required: true, ...options });
    return { input, row: element('div', {}, [input]) };
  }
  const port = field('port', t('port'), 'number', { min: '1024', max: '65535', value: '8793' });
  const host = field('sshHost', t('host'), 'text', { maxlength: '15' });
  const user = field('sshUser', t('user'), 'text', { maxlength: '64', autocomplete: 'username' });
  const profile = field('profile', t('profile'), 'text', { maxlength: '64', value: 'default' });
  const region = field('region', t('region'), 'text', { maxlength: '32', placeholder: 'us-east-1' });
  const repository = field('repository', t('repository'), 'text', { maxlength: '128' });
  const password = field('password', t('password'), 'password', { minlength: '12', maxlength: '72', autocomplete: 'new-password' });
  const confirmation = field('confirm', t('confirm'), 'password', { minlength: '12', maxlength: '72', autocomplete: 'new-password' });
  const amazon = element('p', { class: 'note', text: t('amazon') });
  const start = element('button', { type: 'submit', text: t('start') });
  const form = element('form', { class: 'registry-form' }, [select,
    port.row, host.row, user.row, profile.row, region.row, repository.row, amazon, element('p', { text: t('help') }), password.row, confirmation.row, start]);

  function adjust() {
    for (const [target, list] of [['ssh', [host, user]], ['ecr', [profile, region, repository]]]) {
      for (const { row, input } of list) { row.hidden = (select.value || 'local') !== target; input.disabled = row.hidden; }
    }
    amazon.hidden = select.value !== 'ecr';
  }

  async function load() {
    try {
      const items = await api.registryHostList();
      instances.replaceChildren(...items.map(item => {
        const link = element('button', { type: 'button', text: item.url });
        link.disabled = !item.caFingerprint;
        link.addEventListener('click', () => void api.openExternal(item.url));
        const stop = element('button', { type: 'button', text: t('stop') });
        stop.addEventListener('click', async () => {
          stop.disabled = true;
          try { await api.registryHostStop(item.id); status.textContent = t('stopped'); }
          catch (error) { status.textContent = error.message; }
          finally { stop.disabled = false; }
        });
        const row = element('li', {}, [element('span', { text: t(item.target) }), link, stop]);
        if (item.caFingerprint) {
          const cert = element('button', { type: 'button', text: t('cert') });
          cert.addEventListener('click', () => void api.registryHostShowCertificate(item.id).catch(error => { status.textContent = error.message; }));
          row.append(cert, element('p', { text: `${t('trust')} ${item.caFingerprint}` }));
        }
        return row;
      }));
    } catch { status.textContent = t('unavailable'); }
  }

  select.addEventListener('change', adjust);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (start.disabled) return;
    if (password.input.value !== confirmation.input.value) {
      status.textContent = t('mismatch');
      confirmation.input.focus();
      return;
    }
    const target = select.value || 'local';
    const settings = { target, port: Number(port.input.value), password: password.input.value };
    if (target === 'ssh') Object.assign(settings, { sshHost: host.input.value.trim(), sshUser: user.input.value.trim() });
    if (target === 'ecr') Object.assign(settings, { profile: profile.input.value.trim(), region: region.input.value.trim(), repository: repository.input.value.trim() });
    password.input.value = confirmation.input.value = '';
    start.disabled = true;
    status.textContent = t('starting');
    try {
      const result = await api.registryHostStart(settings);
      status.textContent = [t('ready'), result.url, result.registry].filter(Boolean).join(' ');
    } catch (error) { status.textContent = error.message; }
    finally { start.disabled = false; await load(); }
  });
  adjust();
  void load();
  const back = element('button', { type: 'button', text: t('back') });
  back.addEventListener('click', () => void dialog.openManage());
  return [back, form, status, element('h3', { text: t('instances') }), instances];
}
