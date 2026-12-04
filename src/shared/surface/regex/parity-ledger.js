// Checks the hand-written RegexBuddy parity ledger (parity-ledger.json) against coverage.json. Every problem it
// returns is a broken binding: a missing topic, a row without its official source, an unknown engine, a missing
// implementation file or test, or a status that disagrees with coverage. An empty list means the ledger is sound,
// not that parity is complete; completion needs every row implemented with captured built evidence.

export const LEDGER_STATUSES = Object.freeze(['implemented', 'partial', 'unsupported']);
export const MANUAL_PREFIX = 'https://www.regexbuddy.com/manual';

export function ledgerProblems(ledger, coverage, { fileExists = () => true, testTitles = null } = {}) {
  const found = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ledger?.reviewedOn || ''))) found.push('ledger has no review date');
  if (!String(ledger?.manual?.url || '').startsWith(MANUAL_PREFIX)) found.push('ledger has no official manual source');
  if (!ledger?.manual?.version) found.push('ledger does not state the manual version or that it is unavailable');
  const engines = new Set((ledger?.engines || []).map(engine => engine.id));
  if (!engines.size) found.push('ledger binds no engine');
  for (const engine of ledger?.engines || []) if (!engine.runtime || !engine.limits) found.push(`engine ${engine.id} lacks runtime or limits`);
  const rows = new Map();
  for (const row of ledger?.topics || []) {
    if (rows.has(row.id)) found.push(`duplicate ledger row: ${row.id}`);
    rows.set(row.id, row);
    if (!LEDGER_STATUSES.includes(row.status)) found.push(`bad status: ${row.id}`);
    if (!String(row.source || '').startsWith(MANUAL_PREFIX)) found.push(`no official source: ${row.id}`);
    if (!engines.has(row.engine)) found.push(`unknown engine binding: ${row.id}`);
    if (!row.builtEvidence) found.push(`no built-evidence statement: ${row.id}`);
    if (!row.nextAction) found.push(`no next action: ${row.id}`);
    if (row.status !== 'implemented' && !(String(row.gap || '').length > 20)) found.push(`open row without its gap: ${row.id}`);
    if (row.status === 'implemented' && !(row.implementation?.length && row.tests?.length)) found.push(`implemented row without implementation and tests: ${row.id}`);
    for (const file of row.implementation || []) if (!fileExists(file)) found.push(`missing file ${file}: ${row.id}`);
    if (testTitles) for (const title of row.tests || []) if (!testTitles.has(title)) found.push(`unknown test "${title}": ${row.id}`);
  }
  for (const topic of coverage?.topics || []) {
    const row = rows.get(topic.id);
    if (!row) { found.push(`coverage topic missing from ledger: ${topic.id}`); continue; }
    if (row.status !== topic.status) found.push(`status differs from coverage: ${topic.id}`);
  }
  for (const family of coverage?.families || []) if (![...rows.values()].some(row => row.family === family)) found.push(`family missing from ledger: ${family}`);
  return found;
}

/** Counts per status, and how many rows are complete (implemented with captured built evidence). */
export function ledgerSummary(ledger) {
  const summary = { implemented: 0, partial: 0, unsupported: 0, complete: 0, total: 0 };
  for (const row of ledger?.topics || []) {
    summary.total++;
    if (row.status in summary) summary[row.status]++;
    if (row.status === 'implemented' && !/^not captured/i.test(String(row.builtEvidence || ''))) summary.complete++;
  }
  return summary;
}
