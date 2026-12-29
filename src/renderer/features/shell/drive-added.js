// Drive additions are recorded instants. Never infer one from a file's editable dates.
const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short'
});

export function addedInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(value)) return null;
  const stamp = Date.parse(value);
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 19) !== value.slice(0, 19)) return null;
  return stamp;
}

export function formatAdded(value) {
  const stamp = addedInstant(value);
  if (stamp === null) return null;
  const parts = Object.fromEntries(eastern.formatToParts(stamp).map(({type, value}) => [type, value]));
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute + ' ' + parts.timeZoneName;
}
