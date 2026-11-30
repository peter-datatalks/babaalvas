import type { Night, NightEvent } from '../domain/types';
import { MINUTE } from '../lib/time';

export interface Interval {
  start: number;
  end: number;
}

export interface NightSummary {
  nightId: string;
  nightKey: string;
  bedtime: number | null;
  wakeTime: number | null;
  ongoing: boolean;
  wakings: number;
  feedings: number;
  activeFeedings: number;
  comfortFeedings: number;
  feedingMinutes: number;
  /** Minutes awake during the night (union of waking intervals). */
  awakeMinutes: number;
  /** Bedtime → wake (or now if ongoing). null when bedtime unknown. */
  inBedMinutes: number | null;
  /** inBed − awake. null when bedtime unknown. */
  totalSleepMinutes: number | null;
  /** Continuous sleep stretches between wakings. */
  stretches: Interval[];
  longestStretchMinutes: number | null;
}

/** Merge overlapping intervals (input need not be sorted). */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ ...i });
  }
  return out;
}

export function summarizeNight(night: Night, events: NightEvent[], now: number): NightSummary {
  const live = events.filter((e) => e.deletedAt == null && e.nightId === night.id);
  const ongoing = night.wakeTime == null;
  const end = night.wakeTime ?? now;
  const start = night.bedtime;

  const wakingEvents = live.filter((e) => e.type === 'waking');
  const feedingEvents = live.filter((e) => e.type === 'feeding');

  const clip = (i: Interval): Interval => ({
    start: Math.max(i.start, start ?? i.start),
    end: Math.min(i.end, end),
  });

  const awakeIntervals = mergeIntervals(
    wakingEvents.map((e) => clip({ start: e.start, end: e.end ?? end })),
  );
  const awakeMs = awakeIntervals.reduce((s, i) => s + (i.end - i.start), 0);

  const feedingMs = feedingEvents.reduce((s, e) => s + Math.max(0, (e.end ?? end) - e.start), 0);

  let inBed: number | null = null;
  let total: number | null = null;
  const stretches: Interval[] = [];
  if (start != null && end > start) {
    inBed = end - start;
    total = Math.max(0, inBed - awakeMs);
    let cursor = start;
    for (const a of awakeIntervals) {
      if (a.start > cursor) stretches.push({ start: cursor, end: a.start });
      cursor = Math.max(cursor, a.end);
    }
    if (end > cursor) stretches.push({ start: cursor, end });
  }

  const longest = stretches.length ? Math.max(...stretches.map((s) => s.end - s.start)) : null;

  return {
    nightId: night.id,
    nightKey: night.nightKey,
    bedtime: night.bedtime,
    wakeTime: night.wakeTime,
    ongoing,
    wakings: wakingEvents.length,
    feedings: feedingEvents.length,
    activeFeedings: feedingEvents.filter((e) => e.feedingKind === 'active').length,
    comfortFeedings: feedingEvents.filter((e) => e.feedingKind === 'comfort').length,
    feedingMinutes: Math.round(feedingMs / MINUTE),
    awakeMinutes: Math.round(awakeMs / MINUTE),
    inBedMinutes: inBed == null ? null : Math.round(inBed / MINUTE),
    totalSleepMinutes: total == null ? null : Math.round(total / MINUTE),
    stretches,
    longestStretchMinutes: longest == null ? null : Math.round(longest / MINUTE),
  };
}
