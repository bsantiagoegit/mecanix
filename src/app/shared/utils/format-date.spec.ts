import { formatDate } from './format-date';

describe('formatDate', () => {
  it('writes the day, the short month and the year in Spanish, without dots', () => {
    expect(formatDate('2026-11-12T15:00:00Z')).toBe('12 nov 2026');
    expect(formatDate('2026-03-01T15:00:00Z')).toBe('1 mar 2026');
  });
});
