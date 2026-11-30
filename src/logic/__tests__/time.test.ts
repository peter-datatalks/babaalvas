import {
  addDaysToKey, babyAge, dayKey, formatAge, formatCountdown, formatDuration, formatDurationLong,
  nightKeyForBedtime, nightKeyForMorningWake, parseDateInput, parseHHMM, minutesToHHMM, daysBetweenKeys,
} from '../../lib/time';
import { t } from '../../test/helpers';

describe('time helpers', () => {
  test('dayKey uses local time and handles midnight', () => {
    expect(dayKey(t('2026-11-30 23:59'))).toBe('2026-11-30');
    expect(dayKey(t('2026-12-01 00:00'))).toBe('2026-12-01');
  });

  test('addDaysToKey crosses months, years and DST', () => {
    expect(addDaysToKey('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToKey('2026-03-29', 1)).toBe('2026-03-30'); // DST start in Europe
    expect(addDaysToKey('2026-10-25', -1)).toBe('2026-10-24'); // DST end
    expect(daysBetweenKeys('2026-03-28', '2026-03-31')).toBe(3);
  });

  test('night keys never mix up neighbouring days', () => {
    expect(nightKeyForBedtime(t('2026-11-30 19:30'))).toBe('2026-11-30');
    expect(nightKeyForBedtime(t('2026-12-01 00:40'))).toBe('2026-11-30'); // after midnight → previous evening
    expect(nightKeyForMorningWake(t('2026-12-01 06:40'))).toBe('2026-11-30');
  });

  test('baby age in weeks and months', () => {
    const a = babyAge('2026-08-17', t('2026-11-30 10:00'));
    expect(a.weeks).toBe(15);
    expect(a.months).toBe(3);
    expect(formatAge(a)).toBe('15 hetes (3 hónapos)');
    expect(babyAge('2026-01-31', t('2026-03-01 10:00')).months).toBe(1);
    expect(formatAge(babyAge('2025-05-30', t('2026-11-30 10:00')))).toBe('18 hónapos');
    expect(formatAge(babyAge('2024-05-30', t('2026-11-30 10:00')))).toBe('2 éves 6 hónapos');
  });

  test('parsing and formatting', () => {
    expect(parseHHMM('7:05')).toBe(425);
    expect(parseHHMM('24:00')).toBeNull();
    expect(minutesToHHMM(1500)).toBe('01:00');
    expect(parseDateInput('2026.8.17.')).toBe('2026-08-17');
    expect(parseDateInput('2026.02.30')).toBeNull();
    expect(formatDuration(95 * 60000)).toBe('1 ó 35 p');
    expect(formatDurationLong(35, true)).toBe('35 percet');
    expect(formatDurationLong(60, true)).toBe('1 órát');
    expect(formatDurationLong(80)).toBe('1 óra 20 perc');
    expect(formatCountdown(65 * 60000 + 9000)).toBe('1:05:09');
  });
});
