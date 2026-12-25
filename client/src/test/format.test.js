import { describe, it, expect } from 'vitest';
import { dueLabel, toInputDate } from '../lib/format';

const inDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString();
};

describe('format helpers', () => {
  it('labels deadlines relative to today', () => {
    expect(dueLabel(inDays(0))).toBe('Today');
    expect(dueLabel(inDays(1))).toBe('Tomorrow');
    expect(dueLabel(inDays(4))).toBe('In 4 days');
    expect(dueLabel(inDays(-2))).toBe('Overdue');
  });

  it('turns a server date into the value a date input expects', () => {
    expect(toInputDate('2026-12-26T00:00:00.000Z')).toBe('2026-12-26');
    expect(toInputDate(null)).toBe('');
  });
});
