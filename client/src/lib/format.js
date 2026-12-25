// Kept in the same order as the server's list in server/src/models/Application.js
export const STATUSES = ['Wishlist', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

// "2026-12-26T00:00:00.000Z" -> "26 Dec 2026"
export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// A date from the server -> "2026-12-26" for an <input type="date">
export function toInputDate(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

// Whole days from today until a date: 0 = today, 1 = tomorrow, negative = past.
export function daysUntil(value) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const target = new Date(value);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - start) / (24 * 60 * 60 * 1000));
}

export function dueLabel(value) {
  const days = daysUntil(value);
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}
