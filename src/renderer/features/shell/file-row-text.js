/**
 * Text for a file row as the Files board draws it: the file's own name on the first line, the folder it sits in on
 * a quieter second line, and a short "Today 13:42" style time. Pure functions so the rules can be tested alone.
 */

/** Splits a relative path into its name and its folder ('' at the top level). Both slashes count as separators. */
export function splitFilePath(path) {
  const text = String(path ?? '');
  const cut = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'));
  if (cut < 0) return {name: text, folder: ''};
  const name = text.slice(cut + 1);
  return name ? {name, folder: text.slice(0, cut)} : {name: text, folder: ''};
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const pad = value => String(value).padStart(2, '0');

/**
 * A short time for a list: "Today 13:42", "Yesterday 16:20", "28 Nov 10:15", and the year only when it is not this
 * year. 24-hour clock in both languages. Returns '' for a date that cannot be read.
 */
export function shortWhen(value, {now = new Date(), language = 'en'} = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const yue = language === 'yue';
  if (sameDay(date, now)) return `${yue ? '今日' : 'Today'} ${clock}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(date, yesterday)) return `${yue ? '昨日' : 'Yesterday'} ${clock}`;
  const thisYear = date.getFullYear() === now.getFullYear();
  if (yue) return `${thisYear ? '' : date.getFullYear() + '年'}${date.getMonth() + 1}月${date.getDate()}日 ${clock}`;
  const month = new Intl.DateTimeFormat('en', {month: 'short'}).format(date);
  return `${date.getDate()} ${month}${thisYear ? '' : ' ' + date.getFullYear()} ${clock}`;
}

/**
 * The Modified column and the version list, as the app window design writes them: "Today, 09:14" and
 * "Yesterday, 16:20" for recent changes, otherwise the date with its year ("28 Nov 2026"), and with `withTime` the
 * time as well ("2 Dec 2026, 18:40"). 24-hour clock. Returns '' for a date that cannot be read.
 */
export function listWhen(value, {now = new Date(), language = 'en', withTime = false} = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const yue = language === 'yue';
  if (sameDay(date, now)) return yue ? `今日 ${clock}` : `Today, ${clock}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(date, yesterday)) return yue ? `昨日 ${clock}` : `Yesterday, ${clock}`;
  if (yue) return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日${withTime ? ' ' + clock : ''}`;
  const month = new Intl.DateTimeFormat('en', {month: 'short'}).format(date);
  return `${date.getDate()} ${month} ${date.getFullYear()}${withTime ? ', ' + clock : ''}`;
}

const KIND_BY_EXTENSION = Object.freeze({
  movie: ['mp4', 'mov', 'mkv', 'avi', 'webm', 'm4v', 'wmv'],
  pdf: ['pdf'],
  archive: ['zip', '7z', 'rar', 'tar', 'gz', 'tgz', 'xz', 'bz2', 'cab'],
  table: ['xlsx', 'xls', 'csv', 'ods', 'tsv'],
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'tif', 'tiff', 'heic', 'svg']
});
/** The icon name for a file row, chosen by its extension; anything else is a plain document. */
export function fileKindIcon(name) {
  const extension = /\.([^.\/]+)$/.exec(String(name ?? ''))?.[1]?.toLowerCase() ?? '';
  return Object.keys(KIND_BY_EXTENSION).find(kind => KIND_BY_EXTENSION[kind].includes(extension)) ?? 'file';
}
