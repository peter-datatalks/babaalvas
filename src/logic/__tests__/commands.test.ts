import type { BabyData } from '../../domain/types';
import {
  applyChanges, backToSleep, CommandError, currentState, deleteNap, endNap, feedingEnd, feedingStart,
  morningWake, nightWaking, overlappingNaps, startNap, startNight, updateNap, updateNight,
} from '../commands';
import { indexData } from '../dayModel';
import { dayStats } from '../stats';
import { t } from '../../test/helpers';

const empty: BabyData = { naps: [], nights: [], nightEvents: [] };

function run(data: BabyData, fn: (d: BabyData) => ReturnType<typeof startNap>) {
  return applyChanges(data, fn(data));
}

describe('a full day and night', () => {
  test('morning wake → naps → bedtime → night events → next morning', () => {
    let d = empty;
    expect(currentState(indexData(d), t('2026-11-30 07:00')).kind).toBe('needsMorningWake');

    d = run(d, (x) => morningWake(x, 'b1', t('2026-11-30 06:50')));
    let s = currentState(indexData(d), t('2026-11-30 07:00'));
    expect(s).toMatchObject({ kind: 'awake', wakeTime: t('2026-11-30 06:50') });
    expect(d.nights[0].nightKey).toBe('2026-11-29');
    expect(d.nights[0].bedtime).toBeNull();

    d = run(d, (x) => startNap(x, 'b1', t('2026-11-30 08:10')));
    s = currentState(indexData(d), t('2026-11-30 08:30'));
    expect(s.kind).toBe('napping');
    expect(() => startNap(d, 'b1', t('2026-11-30 08:31'))).toThrow(CommandError);
    expect(() => startNight(d, 'b1', t('2026-11-30 08:31'))).toThrow(CommandError);

    const open = d.naps[0];
    d = applyChanges(d, endNap(open, t('2026-11-30 08:45')));
    s = currentState(indexData(d), t('2026-11-30 09:00'));
    expect(s).toMatchObject({ kind: 'awake', since: t('2026-11-30 08:45') });

    d = run(d, (x) => startNight(x, 'b1', t('2026-11-30 19:20')));
    const nightRec = d.nights.find((n) => n.nightKey === '2026-11-30')!;
    expect(nightRec.bedtime).toBe(t('2026-11-30 19:20'));

    let idx = indexData(d);
    d = applyChanges(d, nightWaking(idx, nightRec, t('2026-12-01 01:10')));
    idx = indexData(d);
    expect(() => nightWaking(idx, nightRec, t('2026-12-01 01:11'))).toThrow(CommandError);
    d = applyChanges(d, feedingStart(idx, nightRec, t('2026-12-01 01:12'), 'active'));
    idx = indexData(d);
    expect(d.nightEvents.filter((e) => e.type === 'waking')).toHaveLength(1); // no duplicate waking
    d = applyChanges(d, feedingEnd(idx, nightRec, t('2026-12-01 01:30'), 'comfort'));
    idx = indexData(d);
    d = applyChanges(d, backToSleep(idx, nightRec, t('2026-12-01 01:40'), 'nursing'));

    // a feeding without an explicit waking opens one automatically
    idx = indexData(d);
    d = applyChanges(d, feedingStart(idx, nightRec, t('2026-12-01 04:00'), 'active'));
    expect(currentState(indexData(d), t('2026-12-01 04:05'))).toMatchObject({ kind: 'nightSleep' });

    // Morning wake closes the night and any open event.
    d = run(d, (x) => morningWake(x, 'b1', t('2026-12-01 06:30')));
    const closed = d.nights.find((n) => n.nightKey === '2026-11-30')!;
    expect(closed.wakeTime).toBe(t('2026-12-01 06:30'));
    expect(d.nightEvents.every((e) => e.end != null)).toBe(true);
    expect(currentState(indexData(d), t('2026-12-01 06:40'))).toMatchObject({ kind: 'awake' });

    // Day stats: the night belongs to Nov 30 only, the nap to Nov 30 only.
    const s30 = dayStats(indexData(d), '2026-11-30', t('2026-12-01 07:00'));
    const s01 = dayStats(indexData(d), '2026-12-01', t('2026-12-01 07:00'));
    expect(s30.napCount).toBe(1);
    expect(s30.napMinutes).toBe(35);
    expect(s30.nightWakings).toBe(2);
    expect(s30.nightFeedings).toBe(2);
    expect(s01.napCount).toBe(0);
    expect(s01.night).toBeNull();
    expect(s01.wakeTime).toBe(t('2026-12-01 06:30'));
  });

  test('bedtime after midnight belongs to the previous evening', () => {
    const d = run(empty, (x) => startNight(x, 'b1', t('2026-12-01 00:20')));
    expect(d.nights[0].nightKey).toBe('2026-11-30');
  });

  test('nap across midnight keeps its start day and full duration', () => {
    let d = run(empty, (x) => startNap(x, 'b1', t('2026-11-30 23:40')));
    d = applyChanges(d, endNap(d.naps[0], t('2026-12-01 00:25')));
    const st = dayStats(indexData(d), '2026-11-30', t('2026-12-01 01:00'));
    expect(st.napMinutes).toBe(45);
    expect(dayStats(indexData(d), '2026-12-01', t('2026-12-01 01:00')).napCount).toBe(0);
  });

  test('editing and deleting naps', () => {
    let d = run(empty, (x) => startNap(x, 'b1', t('2026-11-30 09:00')));
    d = applyChanges(d, endNap(d.naps[0], t('2026-11-30 09:40')));
    expect(() => updateNap(d.naps[0], { end: t('2026-11-30 08:00') }, 0)).toThrow(CommandError);
    d = applyChanges(d, updateNap(d.naps[0], { start: t('2026-11-29 22:00'), end: t('2026-11-29 23:00'), method: 'rocking' }, 1));
    expect(d.naps[0].dayKey).toBe('2026-11-29');
    expect(d.naps[0].method).toBe('rocking');
    d = applyChanges(d, deleteNap(d.naps[0], 2));
    expect(d.naps).toHaveLength(0);
  });

  test('overlap detection', () => {
    let d = run(empty, (x) => startNap(x, 'b1', t('2026-11-30 09:00')));
    d = applyChanges(d, endNap(d.naps[0], t('2026-11-30 10:00')));
    expect(overlappingNaps(d.naps, t('2026-11-30 09:30'), t('2026-11-30 10:30'))).toHaveLength(1);
    expect(overlappingNaps(d.naps, t('2026-11-30 10:00'), t('2026-11-30 10:30'))).toHaveLength(0);
  });

  test('a forgotten open nap does not block the app forever', () => {
    const d = run(empty, (x) => startNap(x, 'b1', t('2026-11-30 09:00')));
    expect(currentState(indexData(d), t('2026-11-30 17:00')).kind).not.toBe('napping');
  });

  test('night edits keep the right night key and validate order', () => {
    const d = run(empty, (x) => startNight(x, 'b1', t('2026-11-30 19:30')));
    expect(() => updateNight(d.nights[0], { wakeTime: t('2026-11-30 19:00') }, 1)).toThrow(CommandError);
    const cs = updateNight(d.nights[0], { bedtime: t('2026-12-01 00:10'), wakeTime: t('2026-12-01 07:00') }, 1);
    expect(cs.nights![0].nightKey).toBe('2026-11-30');
  });
});
