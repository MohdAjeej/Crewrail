import { describe, expect, it, vi } from 'vitest';
import { futureStart, orderedTimes, recipientError, validJobs, validLocalTime } from './formValidation';
import { isoToLocalInput, localInputToIso } from './format';

vi.mock('./env', () => ({ env: { timezone: 'America/Toronto' } }));

describe('operational dates', () => {
  it('uses the configured zone in winter and summer', () => {
    expect(localInputToIso('2027-01-08T09:00')).toBe('2027-01-08T14:00:00.000Z');
    expect(isoToLocalInput('2027-07-08T13:00:00Z')).toBe('2027-07-08T09:00');
  });
  it('rejects invalid and skipped times', () => {
    for (const time of ['', 'invalid', '2027-02-30T00:00', '2027-03-14T02:30']) expect(validLocalTime(time)).toBe(false);
  });
  it('rejects both former grace periods', () => {
    const now = Date.now();
    for (const minutes of [-720, -10, 10]) {
      expect(futureStart(isoToLocalInput(new Date(now + minutes * 60000).toISOString()))).toBe(minutes > 0);
    }
  });
  it('requires both dates and a positive interval', () => {
    const start = '2027-01-10T12:00';
    expect(orderedTimes('', start)).toBe(false);
    expect(orderedTimes(start, '')).toBe(false);
    expect(orderedTimes(start, start)).toBe(false);
    expect(orderedTimes(start, '2027-01-10T11:00')).toBe(false);
    expect(orderedTimes(start, '2027-01-10T12:01')).toBe(true);
  });
});

it('rejects blank and repeated job IDs', () => {
  for (const ids of [[], [' '], ['one', ' one ']]) expect(validJobs(ids)).toBe(false);
  expect(validJobs(['one', 'two'])).toBe(true);
});

it('accepts distinct recipients and flags empty, invalid and duplicate entries', () => {
  expect(recipientError([' a@example.org', 'b@example.org '])).toBeUndefined();
  for (const values of [[], [' '], ['bad'], ['a@example.org', ''], ['a@example.org', ' A@example.org']]) {
    expect(recipientError(values)).toBeTruthy();
  }
});
