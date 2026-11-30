import type { Nap, Night, NightEvent } from '../domain/types';
import { dayKey } from '../lib/time';

/** Local time helper: t('2026-11-30 07:15') */
export function t(s: string): number {
  const [d, hm] = s.split(' ');
  const [y, m, day] = d.split('-').map(Number);
  const [h, min] = hm.split(':').map(Number);
  return new Date(y, m - 1, day, h, min, 0, 0).getTime();
}

let seq = 0;
export function nap(start: string, end: string | null, extra: Partial<Nap> = {}): Nap {
  const s = t(start);
  return {
    id: `nap-${++seq}`, babyId: 'b1', start: s, end: end ? t(end) : null, method: null, difficulty: null, note: '',
    dayKey: dayKey(s), createdAt: 0, updatedAt: 0, deletedAt: null, ...extra,
  };
}

export function night(nightKey: string, bedtime: string | null, wake: string | null, extra: Partial<Night> = {}): Night {
  return {
    id: `night-${++seq}`, babyId: 'b1', nightKey, bedtime: bedtime ? t(bedtime) : null, wakeTime: wake ? t(wake) : null,
    method: null, difficulty: null, note: '', createdAt: 0, updatedAt: 0, deletedAt: null, ...extra,
  };
}

export function ev(nightId: string, type: NightEvent['type'], start: string, end: string | null, extra: Partial<NightEvent> = {}): NightEvent {
  return {
    id: `ev-${++seq}`, babyId: 'b1', nightId, type, start: t(start), end: end ? t(end) : null, feedingKind: null,
    backToSleepMethod: null, note: '', createdAt: 0, updatedAt: 0, deletedAt: null, ...extra,
  };
}
