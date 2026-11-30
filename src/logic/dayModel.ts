import type { BabyData, Nap, Night, NightEvent } from '../domain/types';
import { addDaysToKey } from '../lib/time';

/**
 * How records map onto calendar days (this is what keeps day and night apart
 * and prevents double counting):
 *  - A nap belongs to the day it STARTED on (nap.dayKey).
 *  - A night belongs to the evening it started on (night.nightKey).
 *  - Day D starts with the morning wake of night D-1 and ends with bedtime of night D.
 */
export interface DayView {
  dayKey: string;
  /** Night that ended this morning (nightKey = D-1). */
  morningNight: Night | null;
  /** Night that starts this evening (nightKey = D). */
  eveningNight: Night | null;
  wakeTime: number | null;
  bedtime: number | null;
  /** Live (not deleted) naps, sorted by start. */
  naps: Nap[];
}

export interface DataIndex {
  napsByDay: Map<string, Nap[]>;
  nightByKey: Map<string, Night>;
  eventsByNight: Map<string, NightEvent[]>;
  openNap: Nap | null;
  openNight: Night | null;
}

export const isLive = <T extends { deletedAt: number | null }>(x: T) => x.deletedAt == null;

function nightScore(n: Night): number {
  return (n.bedtime != null ? 2 : 0) + (n.wakeTime != null ? 1 : 0);
}

export function indexData(data: BabyData): DataIndex {
  const napsByDay = new Map<string, Nap[]>();
  let openNap: Nap | null = null;
  for (const nap of data.naps) {
    if (!isLive(nap)) continue;
    const list = napsByDay.get(nap.dayKey) ?? [];
    list.push(nap);
    napsByDay.set(nap.dayKey, list);
    if (nap.end == null && (!openNap || nap.start > openNap.start)) openNap = nap;
  }
  for (const list of napsByDay.values()) list.sort((a, b) => a.start - b.start);

  const nightByKey = new Map<string, Night>();
  let openNight: Night | null = null;
  for (const n of data.nights) {
    if (!isLive(n)) continue;
    const existing = nightByKey.get(n.nightKey);
    if (!existing || nightScore(n) > nightScore(existing) || (nightScore(n) === nightScore(existing) && n.updatedAt > existing.updatedAt)) {
      nightByKey.set(n.nightKey, n);
    }
  }
  for (const n of nightByKey.values()) {
    if (n.bedtime != null && n.wakeTime == null && (!openNight || n.bedtime > (openNight.bedtime ?? 0))) openNight = n;
  }

  const eventsByNight = new Map<string, NightEvent[]>();
  for (const e of data.nightEvents) {
    if (!isLive(e)) continue;
    const list = eventsByNight.get(e.nightId) ?? [];
    list.push(e);
    eventsByNight.set(e.nightId, list);
  }
  for (const list of eventsByNight.values()) list.sort((a, b) => a.start - b.start);

  return { napsByDay, nightByKey, eventsByNight, openNap, openNight };
}

export function buildDay(index: DataIndex, key: string): DayView {
  const morningNight = index.nightByKey.get(addDaysToKey(key, -1)) ?? null;
  const eveningNight = index.nightByKey.get(key) ?? null;
  return {
    dayKey: key,
    morningNight,
    eveningNight,
    wakeTime: morningNight?.wakeTime ?? null,
    bedtime: eveningNight?.bedtime ?? null,
    naps: index.napsByDay.get(key) ?? [],
  };
}

export function napMinutes(nap: Nap, now?: number): number {
  const end = nap.end ?? now;
  if (end == null) return 0;
  return Math.max(0, (end - nap.start) / 60_000);
}
