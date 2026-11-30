import { DEFAULT_SETTINGS } from '../../domain/types';
import { calculateNextSleep, CalcInput, classifyNap, historySamples, periodFor } from '../calculator';
import { profileForWeeks } from '../ageProfiles';
import { nap, t } from '../../test/helpers';

const BIRTH_15W = '2026-08-17'; // 15 weeks old on 2026-11-30

function input(over: Partial<CalcInput>): CalcInput {
  return {
    birthDate: BIRTH_15W, now: t('2026-11-30 07:30'), wakeTime: t('2026-11-30 07:00'), naps: [],
    usualBedtime: '19:30', history: [], settings: DEFAULT_SETTINGS.calculator, ...over,
  };
}

describe('calculator', () => {
  test('15-week-old: first window of the day is the morning window 75–90 min', () => {
    const r = calculateNextSleep(input({}));
    expect(r.profile.id).toBe('12-16w');
    expect(r.period).toBe('morning');
    expect(r.kind).toBe('nap');
    expect(r.window).toEqual({ min: 75, max: 90 });
    expect(r.earliest).toBe(t('2026-11-30 08:15'));
    expect(r.latest).toBe(t('2026-11-30 08:30'));
    expect(r.status).toBe('early');
  });

  test('periods follow the time of day', () => {
    expect(periodFor(t('2026-11-30 10:00'), false, false)).toBe('lateMorning');
    expect(periodFor(t('2026-11-30 13:00'), false, false)).toBe('earlyAfternoon');
    expect(periodFor(t('2026-11-30 16:00'), false, false)).toBe('lateAfternoon');
    expect(periodFor(t('2026-11-30 18:00'), false, false)).toBe('evening');
    expect(periodFor(t('2026-11-30 10:00'), true, false)).toBe('morning');
    expect(periodFor(t('2026-11-30 10:00'), false, true)).toBe('evening');
  });

  test('normal nap → delayed window for late morning', () => {
    const r = calculateNextSleep(input({ now: t('2026-11-30 10:00'), naps: [nap('2026-11-30 08:20', '2026-11-30 09:35')] }));
    expect(r.period).toBe('lateMorning');
    expect(r.lastNap?.quality).toBe('normal');
    expect(r.window).toEqual({ min: 85, max: 100 });
    expect(r.awakeSince).toBe(t('2026-11-30 09:35'));
    expect(r.earliest).toBe(t('2026-11-30 11:00'));
  });

  test('short nap (35 min) shortens the next wake window', () => {
    const r = calculateNextSleep(input({ now: t('2026-11-30 09:00'), naps: [nap('2026-11-30 08:15', '2026-11-30 08:50')] }));
    expect(r.lastNap).toMatchObject({ durationMinutes: 35, quality: 'short' });
    expect(r.window.min).toBeLessThan(85);
    expect(r.window.max).toBeLessThan(100);
    expect(r.adjustments.map((a) => a.label)).toContain('Rövid volt az előző alvás');
  });

  test('long nap lengthens the next window slightly', () => {
    const r = calculateNextSleep(input({ now: t('2026-11-30 11:00'), naps: [nap('2026-11-30 08:20', '2026-11-30 10:20')] }));
    expect(r.lastNap?.quality).toBe('long');
    expect(r.window.min).toBeGreaterThan(85);
  });

  test('late afternoon nap → next sleep is bedtime (evening window)', () => {
    const naps = [
      nap('2026-11-30 08:15', '2026-11-30 09:30'),
      nap('2026-11-30 11:05', '2026-11-30 12:30'),
      nap('2026-11-30 14:10', '2026-11-30 15:20'),
      nap('2026-11-30 16:55', '2026-11-30 17:30'),
    ];
    const r = calculateNextSleep(input({ now: t('2026-11-30 17:45'), naps }));
    expect(r.kind).toBe('bedtime');
    expect(r.period).toBe('evening');
  });

  test('earlier in the afternoon a catnap is still suggested', () => {
    const naps = [
      nap('2026-11-30 08:15', '2026-11-30 09:30'),
      nap('2026-11-30 11:05', '2026-11-30 12:30'),
      nap('2026-11-30 14:10', '2026-11-30 15:40'),
    ];
    const r = calculateNextSleep(input({ now: t('2026-11-30 16:00'), naps }));
    expect(r.kind).toBe('nap');
    expect(r.period).toBe('lateAfternoon');
  });

  test('status: soon, in window, overdue', () => {
    expect(calculateNextSleep(input({ now: t('2026-11-30 08:05') })).status).toBe('soon');
    expect(calculateNextSleep(input({ now: t('2026-11-30 08:20') })).status).toBe('inWindow');
    expect(calculateNextSleep(input({ now: t('2026-11-30 08:45') })).status).toBe('overdue');
  });

  test('recommendation changes as the baby gets older', () => {
    const young = calculateNextSleep(input({ birthDate: '2026-11-02' })); // 4 weeks
    const older = calculateNextSleep(input({ birthDate: '2026-04-20' })); // ~7 months
    expect(young.window.max).toBeLessThan(75);
    expect(older.window.min).toBeGreaterThanOrEqual(120);
  });

  test('parent custom window and offset are applied', () => {
    const r = calculateNextSleep(input({
      settings: { ...DEFAULT_SETTINGS.calculator, offsetMinutes: -10, customWindows: { morning: { min: 60, max: 70 } } },
    }));
    expect(r.window).toEqual({ min: 50, max: 60 });
  });

  test('history personalises the window, clamped to ±20%', () => {
    // Five previous days where the baby happily slept after ~65 min in the morning.
    const history = ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'].map((d) => ({
      dayKey: d, wakeTime: t(`${d} 07:00`), naps: [nap(`${d} 08:05`, `${d} 09:20`)], bedtime: null,
    }));
    const samples = historySamples(history, BIRTH_15W, '12-16w');
    expect(samples.morning).toHaveLength(5);
    const r = calculateNextSleep(input({ history }));
    expect(r.historySamples).toBe(5);
    expect(r.window.min).toBeLessThan(75);
    expect(r.window.min).toBeGreaterThanOrEqual(75 - Math.round(82.5 * 0.2));
    const off = calculateNextSleep(input({ history, settings: { ...DEFAULT_SETTINGS.calculator, useHistory: false } }));
    expect(off.window).toEqual({ min: 75, max: 90 });
  });

  test('nap that crosses midnight from a previous day is ignored for today', () => {
    const r = calculateNextSleep(input({ naps: [nap('2026-11-29 23:30', '2026-11-30 00:15')] }));
    expect(r.napsToday).toBe(0);
    expect(r.period).toBe('morning');
  });

  test('classifyNap thresholds per age', () => {
    const p = profileForWeeks(15);
    expect(classifyNap(35, p)).toBe('short');
    expect(classifyNap(60, p)).toBe('normal');
    expect(classifyNap(120, p)).toBe('long');
  });
});
