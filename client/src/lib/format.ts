const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
const numberFormat = new Intl.NumberFormat('en-GB');

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
/** "9 Dec" this year, "9 Dec 2025" otherwise. For tight table columns. */
export function formatCompactDate(iso: string): string {
  const date = new Date(iso);
  return date.getFullYear() === new Date().getFullYear() ? dayMonth.format(date) : dateFormat.format(date);
}

/** Woonpact-style dotted date: 09.12.2026 */
export const formatDotDate = (iso: string) => shortDate.format(new Date(iso)).replace(/\//g, '.');

export const formatNumber = (value: number) => numberFormat.format(value);

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}

export function pagesLabel(pageCount: number | null): string | null {
  return pageCount ? plural(pageCount, 'page') : null;
}

/** Relative time for recent items, falling back to a date. */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  return formatDate(iso);
}
