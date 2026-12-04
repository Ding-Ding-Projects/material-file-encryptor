// The version and updated-at line on the website's first screen. The build writes the values bound to the source it
// built (package version and that commit's time) into the HTML the server sends, in UTC; the page then shows the same
// instant in the visitor's own time zone, with seconds and the zone's name. Missing values say so plainly.

export const FRONT_PROVENANCE_MARKER = '<!--front-provenance-->';
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/;
const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const COMMIT = /^[a-f0-9]{40}$/;

/** Keeps only well-formed provenance. Anything else becomes null and is shown as unavailable. */
export function normalizeFrontProvenance(value = {}) {
  const version = typeof value.version === 'string' && VERSION.test(value.version) ? value.version : null;
  const updatedAt = typeof value.updatedAt === 'string' && ISO.test(value.updatedAt) && Number.isFinite(Date.parse(value.updatedAt)) ? new Date(value.updatedAt).toISOString().replace('.000Z', 'Z') : null;
  const sourceCommit = typeof value.sourceCommit === 'string' && COMMIT.test(value.sourceCommit) ? value.sourceCommit : null;
  return {version, updatedAt, sourceCommit};
}

/** Formats an instant with seconds in a named time zone, 24-hour. */
export function formatUpdatedAt(iso, {language = 'en', timeZone = 'UTC'} = {}) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return null;
  const text = new Intl.DateTimeFormat(language === 'yue' ? 'zh-HK' : 'en-CA', {year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone}).format(new Date(iso));
  return `${text} (${timeZone})`;
}

/** The two visible lines in one language. */
export function frontProvenanceText(record, {language = 'en', timeZone = 'UTC'} = {}) {
  const yue = language === 'yue';
  const version = record.version ? (yue ? `版本 ${record.version}` : `Version ${record.version}`) : (yue ? '無法取得版本' : 'Version unavailable');
  const when = formatUpdatedAt(record.updatedAt, {language, timeZone});
  const updated = when ? (yue ? `更新於 ${when}` : `Updated ${when}`) : (yue ? '無法取得更新時間' : 'Update time unavailable');
  return {version, updated};
}

const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Server-rendered markup in UTC, so the line is present before any script runs. */
export function frontProvenanceMarkup(input) {
  const record = normalizeFrontProvenance(input);
  const {version, updated} = frontProvenanceText(record, {timeZone: 'UTC'});
  return `<p class="front-provenance" id="front-provenance" data-version="${escape(record.version || '')}" data-updated-at="${escape(record.updatedAt || '')}" data-source-commit="${escape(record.sourceCommit || '')}">`
    + `<span class="front-provenance-version">${escape(version)}</span><span aria-hidden="true"> · </span><span class="front-provenance-updated">${escape(updated)}</span></p>`;
}

/** Replaces the marker on the first screen. A template without the marker fails the build instead of losing the line. */
export function injectFrontProvenance(html, record) {
  if (!html.includes(FRONT_PROVENANCE_MARKER)) throw new Error('Home template is missing the front-screen version marker');
  return html.replace(FRONT_PROVENANCE_MARKER, () => frontProvenanceMarkup(record));
}

/** Re-renders the line in the visitor's language and time zone. */
export function mountFrontProvenance({doc = document, getLanguage = () => 'en', timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone} = {}) {
  const node = doc.getElementById('front-provenance');
  if (!node) return {refresh() {}};
  const record = normalizeFrontProvenance({version: node.dataset.version, updatedAt: node.dataset.updatedAt, sourceCommit: node.dataset.sourceCommit});
  function refresh() {
    const text = frontProvenanceText(record, {language: getLanguage() === 'yue' ? 'yue' : 'en', timeZone});
    node.querySelector('.front-provenance-version').textContent = text.version;
    node.querySelector('.front-provenance-updated').textContent = text.updated;
    if (record.sourceCommit) node.title = `Source ${record.sourceCommit.slice(0, 12)}`;
  }
  refresh();
  return {refresh, record};
}
