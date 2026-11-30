import { addDaysToKey, MINUTE, minutesOfDay, startOfDayKey } from '../lib/time';
import { buildDay, DataIndex } from './dayModel';
import { summarizeNight, NightSummary } from './night';

/**
 * Per-day statistics. Day D = naps that started on D + the night that started
 * on the evening of D (nightKey = D). Each record is counted exactly once.
 */
export interface DayStats {
  dayKey: string;
  wakeTime: number | null;
  bedtime: number | null;
  napCount: number;
  napMinutes: number;
  longestNapMinutes: number;
  night: NightSummary | null;
  nightSleepMinutes: number | null;
  nightWakings: number | null;
  nightFeedings: number | null;
  /** Longest continuous sleep of the day/night (nap or night stretch). */
  longestStretchMinutes: number;
}

export function dayStats(index: DataIndex, key: string, now: number): DayStats {
  const day = buildDay(index, key);
  const completed = day.naps.filter((n) => n.end != null);
  const durations = completed.map((n) => ((n.end as number) - n.start) / MINUTE);
  const napMinutes = durations.reduce((a, b) => a + b, 0);
  const longestNap = durations.length ? Math.max(...durations) : 0;
  const night = day.eveningNight
    ? summarizeNight(day.eveningNight, index.eventsByNight.get(day.eveningNight.id) ?? [], now)
    : null;
  return {
    dayKey: key,
    wakeTime: day.wakeTime,
    bedtime: day.bedtime,
    napCount: completed.length,
    napMinutes: Math.round(napMinutes),
    longestNapMinutes: Math.round(longestNap),
    night,
    nightSleepMinutes: night?.totalSleepMinutes ?? null,
    nightWakings: night && night.bedtime != null ? night.wakings : null,
    nightFeedings: night && night.bedtime != null ? night.feedings : null,
    longestStretchMinutes: Math.round(Math.max(longestNap, night?.longestStretchMinutes ?? 0)),
  };
}

export interface PeriodStats {
  days: DayStats[];
  /** Days with any data. */
  activeDays: number;
  avgNapMinutesPerDay: number | null;
  avgNightSleepMinutes: number | null;
  avgNapLengthMinutes: number | null;
  avgNapCount: number | null;
  avgNightWakings: number | null;
  avgNightFeedings: number | null;
  longestStretchMinutes: number | null;
  /** Minutes after midnight. */
  avgWakeTime: number | null;
  /** Minutes after midnight (may exceed 1440 when past midnight). */
  avgBedtime: number | null;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function rangeKeys(endKey: string, days: number): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(addDaysToKey(endKey, -i));
  return out;
}

export function periodStats(index: DataIndex, keys: string[], now: number): PeriodStats {
  const days = keys.map((k) => dayStats(index, k, now));
  const withNaps = days.filter((d) => d.napCount > 0);
  const nights = days.filter((d) => d.nightSleepMinutes != null && d.night && !d.night.ongoing);
  const totalNaps = withNaps.reduce((s, d) => s + d.napCount, 0);
  const totalNapMin = withNaps.reduce((s, d) => s + d.napMinutes, 0);
  const wakes = days.filter((d) => d.wakeTime != null).map((d) => minutesOfDay(d.wakeTime as number));
  const beds = days
    .filter((d) => d.bedtime != null)
    .map((d) => {
      const m = minutesOfDay(d.bedtime as number);
      return m < 12 * 60 ? m + 1440 : m; // after midnight counts as "late evening"
    });
  const longest = days.map((d) => d.longestStretchMinutes).filter((m) => m > 0);
  return {
    days,
    activeDays: days.filter((d) => d.napCount > 0 || d.night || d.wakeTime != null).length,
    avgNapMinutesPerDay: avg(withNaps.map((d) => d.napMinutes)),
    avgNightSleepMinutes: avg(nights.map((d) => d.nightSleepMinutes as number)),
    avgNapLengthMinutes: totalNaps ? totalNapMin / totalNaps : null,
    avgNapCount: avg(withNaps.map((d) => d.napCount)),
    avgNightWakings: avg(nights.map((d) => d.nightWakings ?? 0)),
    avgNightFeedings: avg(nights.map((d) => d.nightFeedings ?? 0)),
    longestStretchMinutes: longest.length ? Math.max(...longest) : null,
    avgWakeTime: avg(wakes),
    avgBedtime: avg(beds),
  };
}

export interface Segment {
  start: number;
  end: number;
  kind: 'nap' | 'night';
}

/**
 * All sleep (naps + night stretches) that falls inside a calendar day,
 * clipped to [00:00, 24:00). Used for the daily pattern timeline.
 */
export function sleepSegments(index: DataIndex, key: string, now: number): Segment[] {
  const from = startOfDayKey(key);
  const to = startOfDayKey(addDaysToKey(key, 1));
  const out: Segment[] = [];
  const push = (s: number, e: number, kind: Segment['kind']) => {
    const a = Math.max(s, from);
    const b = Math.min(e, to, now);
    if (b > a) out.push({ start: a, end: b, kind });
  };
  for (const k of [addDaysToKey(key, -1), key]) {
    for (const nap of index.napsByDay.get(k) ?? []) push(nap.start, nap.end ?? now, 'nap');
    const night = index.nightByKey.get(k);
    if (night && night.bedtime != null) {
      const s = summarizeNight(night, index.eventsByNight.get(night.id) ?? [], now);
      for (const st of s.stretches) push(st.start, st.end, 'night');
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
