import { summarizeNight, mergeIntervals } from '../night';
import { ev, night, t } from '../../test/helpers';

describe('night summary', () => {
  test('counts wakings, feedings, stretches and total sleep across midnight', () => {
    const n = night('2026-11-30', '2026-11-30 19:30', '2026-12-01 06:30');
    const events = [
      ev(n.id, 'waking', '2026-11-30 23:10', '2026-11-30 23:30'),
      ev(n.id, 'feeding', '2026-11-30 23:12', '2026-11-30 23:25', { feedingKind: 'active' }),
      ev(n.id, 'waking', '2026-12-01 03:00', '2026-12-01 03:40'),
      ev(n.id, 'feeding', '2026-12-01 03:05', '2026-12-01 03:35', { feedingKind: 'comfort' }),
    ];
    const s = summarizeNight(n, events, t('2026-12-01 08:00'));
    expect(s.wakings).toBe(2);
    expect(s.feedings).toBe(2);
    expect(s.activeFeedings).toBe(1);
    expect(s.comfortFeedings).toBe(1);
    expect(s.inBedMinutes).toBe(11 * 60);
    expect(s.awakeMinutes).toBe(60);
    expect(s.totalSleepMinutes).toBe(10 * 60);
    expect(s.stretches.map((x) => (x.end - x.start) / 60000)).toEqual([220, 210, 170]);
    expect(s.longestStretchMinutes).toBe(220);
  });

  test('ongoing night uses now and open waking', () => {
    const n = night('2026-11-30', '2026-11-30 19:30', null);
    const s = summarizeNight(n, [ev(n.id, 'waking', '2026-11-30 22:00', null)], t('2026-11-30 22:30'));
    expect(s.ongoing).toBe(true);
    expect(s.awakeMinutes).toBe(30);
    expect(s.totalSleepMinutes).toBe(150);
  });

  test('unknown bedtime gives no total', () => {
    const n = night('2026-11-29', null, '2026-11-30 06:30');
    const s = summarizeNight(n, [], t('2026-11-30 08:00'));
    expect(s.totalSleepMinutes).toBeNull();
  });

  test('overlapping wakings are not double counted', () => {
    expect(mergeIntervals([{ start: 0, end: 10 }, { start: 5, end: 20 }, { start: 30, end: 40 }])).toEqual([
      { start: 0, end: 20 }, { start: 30, end: 40 },
    ]);
  });
});
