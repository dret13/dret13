// Everything calculated from the raw data: streaks, language shares, dates and sample data.
import { createHash } from 'node:crypto';
import { rng } from './draw.mjs';

export const format = n => n.toLocaleString('en-US');
export const shortHash = text => createHash('sha1').update(text).digest('hex').slice(0, 7);
export const monthDay = date => new Date(`${date}T12:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const today = (timezone, now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: timezone });

/** "2026-12-29" becomes "2 days ago"; "2023" and written labels stay as they are. */
export function whenLabel({ when, date }, todayDate) {
  if (when) return when;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const days = Math.round((Date.parse(todayDate) - Date.parse(date)) / 86_400_000);
  const [y, m] = date.split('-').map(Number), [ty, tm] = todayDate.split('-').map(Number), months = (ty - y) * 12 + tm - m;
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (months === 0 || days < 28) return `${Math.floor(days / 7)} weeks ago`;
  if (months === 1) return 'last month';
  return months < 12 ? `${months} months ago` : String(y);
}

/** The last day can still be zero without ending the current streak: the day isn't over yet. */
export function streaks(days) {
  let longest = [], run = [];
  days.forEach((day, i) => {
    if (day.count > 0) {
      run.push(day);
      if (run.length > longest.length) longest = [...run];
    } else if (i !== days.length - 1) run = [];
  });
  return { current: run, longest };
}

/** Whole percentages that always add up to 100 (largest remainder). */
export function languageShares(languages, keep = 4) {
  const entries = Object.entries(languages).sort((a, b) => b[1] - a[1]), total = entries.reduce((s, e) => s + e[1], 0);
  if (!total) return [];
  const rest = entries.slice(keep).reduce((s, e) => s + e[1], 0);
  const shares = [...entries.slice(0, keep), ...(rest ? [['Other', rest]] : [])].map(([name, size]) => ({ name, exact: size / total * 100, percent: Math.floor(size / total * 100) }));
  const missing = 100 - shares.reduce((s, l) => s + l.percent, 0);
  [...shares].sort((a, b) => b.exact % 1 - a.exact % 1).slice(0, missing).forEach(l => l.percent++);
  return shares;
}

/** Blocks per tower on a log scale: zero stays zero, anything above it gets at least one. */
export function towerHeights(values, rows) {
  const top = Math.log10(Math.max(1, ...values) + 1);
  return values.map(v => v ? Math.max(1, Math.round(Math.log10(v + 1) / top * rows)) : 0);
}

/** Used only when nothing has been fetched. Cards that show it carry a "Sample data" label. */
export function sampleData(todayDate) {
  const random = rng(2045), end = Date.parse(todayDate), start = end - (364 + new Date(end).getUTCDay()) * 86_400_000, days = [];
  for (let t = start, i = 0; t <= end; t += 86_400_000, i++) {
    const level = random() < .35 ? 0 : 1 + Math.floor(random() * 4);
    days.push({ date: new Date(t).toISOString().slice(0, 10), week: Math.floor(i / 7), weekday: i % 7, count: level * 2, level });
  }
  return { sample: true, commits: 420, pullRequests: 36, issues: 12, stars: 8, repos: 10, followers: 5, languages: { TypeScript: 45, Swift: 30, JavaScript: 15, CSS: 6, Shell: 4 }, contributions: days.reduce((s, d) => s + d.count, 0), days };
}
