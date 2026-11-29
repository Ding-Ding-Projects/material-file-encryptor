const endpoint = document.querySelector('#endpoint');
const authentication = document.querySelector('#authentication');
const list = document.querySelector('#repositories');
const status = document.querySelector('#status');
const search = document.querySelector('#search');
const refresh = document.querySelector('#refresh');
let repositories = [];

async function json(path) {
  const response = await fetch(path, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('The registry did not answer.');
  return response.json();
}

function render() {
  const filter = search.value.toLowerCase();
  const rows = repositories.filter(name => name.includes(filter)).map(name => {
    const row = document.createElement('li');
    const item = document.createElement('details');
    const label = document.createElement('summary');
    const content = document.createElement('p');
    label.textContent = name;
    item.append(label, content);
    item.addEventListener('toggle', async () => {
      if (!item.open) return;
      content.textContent = 'Checking tags…';
      try {
        const tags = await json(`/v2/${name.split('/').map(encodeURIComponent).join('/')}/tags/list?n=100`);
        content.textContent = tags.tags?.join(', ') || 'No tags yet.';
      } catch { content.textContent = 'Tags unavailable.'; }
    });
    row.append(item);
    return row;
  });
  list.replaceChildren(...rows);
  status.textContent = filter ? `Showing ${rows.length} matching repositories.` : `Showing the first ${rows.length} repositories.`;
}

async function reload() {
  refresh.disabled = true;
  try {
    const info = await json('/registry.json');
    endpoint.textContent = info.repository || location.origin;
    if (info.target === 'ecr') {
      authentication.textContent = 'Image access uses your AWS identity. The password here protects this dashboard.';
      const link = document.createElement('a');
      link.href = `https://${info.region}.console.aws.amazon.com/ecr/repositories?region=${info.region}`;
      link.textContent = 'Manage repositories in Amazon ECR';
      status.replaceChildren(link);
      search.hidden = true;
      search.labels[0].hidden = true;
      return;
    }
    authentication.textContent = 'Use the username registry and the password chosen during setup.';
    const result = await json('/v2/_catalog?n=100');
    repositories = Array.isArray(result.repositories) ? result.repositories.filter(name => typeof name === 'string' && name.length <= 255).slice(0, 100) : [];
    render();
  } catch (error) { status.textContent = error.message; }
  finally { refresh.disabled = false; }
}

search.addEventListener('input', render);
refresh.addEventListener('click', reload);
void reload();
