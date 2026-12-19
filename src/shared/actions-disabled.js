// Recognises GitHub's answer that GitHub Actions is turned off for an account, an organization or a repository.
// Only this meaning counts: an ordinary 422 for a bad workflow input or a failed run is not it.
const PATTERN = /Actions (?:has been|is|are) disabled for this (user|organization|repository|enterprise)/i;

/** Returns {scope, message, status} when the text says Actions is disabled, otherwise null. */
export function parseActionsDisabled(text, status = null) {
  const source = String(text ?? '');
  const match = PATTERN.exec(source);
  if (!match) return null;
  const http = Number(status) || Number(/HTTP (\d{3})/.exec(source)?.[1]) || null;
  if (http !== null && http !== 422) return null;
  const line = source.split(/\r?\n/).find(row => PATTERN.test(row)) || match[0];
  const message = line.replace(/^.*?(Actions)/i, '$1').replace(/\s*\(HTTP \d{3}\)\s*$/, '').trim().slice(0, 200);
  return {scope: match[1].toLowerCase() === 'repository' ? 'repository' : match[1].toLowerCase(), message, status: 422};
}

/** A stable key for one disabled state, so the same unchanged state does not play the drumroll twice. */
export const disabledStateKey = info => info ? `${info.scope}|${info.account || ''}|${info.message}` : '';
