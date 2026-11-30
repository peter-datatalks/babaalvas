/**
 * Next-sleep calculator. Pure functions only – no React, no storage – so it is
 * fully unit-testable.
 *
 * The output is always a TIME RANGE (estimate), never a single mandatory time.
 * Sleepy cues should take priority over the calculated window.
 */
import type { CalculatorSettings, MinuteRange, Nap, Period } from '../domain/types';
import { PERIOD_LABELS } from '../domain/labels';
import { babyAge, dayKey, MINUTE, parseHHMM, startOfDayKey } from '../lib/time';
import { AgeProfile, profileForWeeks } from './ageProfiles';

export type NapQuality = 'short' | 'normal' | 'long';
export type WindowStatus = 'early' | 'soon' | 'inWindow' | 'overdue';

export interface HistoryDay {
  dayKey: string;
  wakeTime: number | null;
  naps: Nap[];
  bedtime: number | null;
}

export interface CalcInput {
  birthDate: string;
  now: number;
  /** Morning wake time of the current day. */
  wakeTime: number;
  /** Naps of the current day (any order; open naps are ignored). */
  naps: Nap[];
  /** Parent's usual bedtime "HH:MM". */
  usualBedtime: string;
  /** Previous days (used for personalisation). */
  history: HistoryDay[];
  settings: CalculatorSettings;
}

export interface Adjustment {
  label: string;
  minutes: number;
}

export interface Recommendation {
  kind: 'nap' | 'bedtime';
  period: Period;
  periodLabel: string;
  awakeSince: number;
  awakeMinutes: number;
  /** Final wake window (minutes after awakeSince). */
  window: MinuteRange;
  /** Age-based (or custom) window before adjustments. */
  baseWindow: MinuteRange;
  earliest: number;
  latest: number;
  status: WindowStatus;
  lastNap: { durationMinutes: number; quality: NapQuality; difficulty: Nap['difficulty']; method: Nap['method'] } | null;
  napsToday: number;
  napMinutesToday: number;
  profile: AgeProfile;
  adjustments: Adjustment[];
  /** Number of history samples used for personalisation in this period. */
  historySamples: number;
}

const round5 = (n: number) => Math.round(n / 5) * 5;

export function classifyNap(minutes: number, profile: AgeProfile): NapQuality {
  if (minutes < profile.shortNapMinutes) return 'short';
  if (minutes >= profile.longNapMinutes) return 'long';
  return 'normal';
}

/**
 * Period of a wake window, decided by when the window STARTS.
 * The first window after the morning wake is always "morning";
 * the last window before bedtime is always "evening".
 */
export function periodFor(windowStart: number, isFirstWindow: boolean, isBedtimeNext: boolean): Period {
  if (isBedtimeNext) return 'evening';
  if (isFirstWindow) return 'morning';
  const d = new Date(windowStart);
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 12) return 'lateMorning';
  if (h < 15) return 'earlyAfternoon';
  if (h < 17.5) return 'lateAfternoon';
  return 'evening';
}

export function profileAt(birthDate: string, ts: number): AgeProfile {
  return profileForWeeks(babyAge(birthDate, ts).weeks);
}

function completedSorted(naps: Nap[]): Nap[] {
  return naps.filter((n) => n.end != null && n.deletedAt == null).sort((a, b) => a.start - b.start);
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Wake windows that were followed by a good sleep, grouped by period. */
export function historySamples(
  history: HistoryDay[],
  birthDate: string,
  profileId: string,
): Record<Period, number[]> {
  const out: Record<Period, number[]> = { morning: [], lateMorning: [], earlyAfternoon: [], lateAfternoon: [], evening: [] };
  for (const day of history) {
    if (day.wakeTime == null) continue;
    const profile = profileAt(birthDate, startOfDayKey(day.dayKey) + 12 * 60 * MINUTE);
    if (profile.id !== profileId) continue; // the baby was in a different age band
    const naps = completedSorted(day.naps);
    let prevEnd = day.wakeTime;
    let first = true;
    const accept = (period: Period, minutes: number) => {
      const base = profile.windows[period];
      if (minutes >= base.min * 0.6 && minutes <= base.max * 1.5) out[period].push(minutes);
    };
    for (const nap of naps) {
      if (nap.start < prevEnd) continue; // overlapping / inconsistent data – skip
      const windowMin = (nap.start - prevEnd) / MINUTE;
      const duration = ((nap.end as number) - nap.start) / MINUTE;
      const good = duration >= profile.shortNapMinutes && nap.difficulty !== 'hard';
      if (good) accept(periodFor(prevEnd, first, false), windowMin);
      prevEnd = nap.end as number;
      first = false;
    }
    if (day.bedtime != null && day.bedtime > prevEnd) {
      accept('evening', (day.bedtime - prevEnd) / MINUTE);
    }
  }
  return out;
}

export function statusFor(now: number, earliest: number, latest: number): WindowStatus {
  if (now > latest) return 'overdue';
  if (now >= earliest) return 'inWindow';
  if (earliest - now <= 15 * MINUTE) return 'soon';
  return 'early';
}

export function calculateNextSleep(input: CalcInput): Recommendation {
  const { birthDate, now, wakeTime, usualBedtime, settings } = input;
  const profile = profileAt(birthDate, now);
  const naps = completedSorted(input.naps).filter((n) => n.start >= wakeTime);
  const lastNap = naps.length ? naps[naps.length - 1] : null;
  const awakeSince = lastNap ? Math.max(lastNap.end as number, wakeTime) : wakeTime;
  const napMinutesToday = naps.reduce((s, n) => s + ((n.end as number) - n.start) / MINUTE, 0);
  const isFirst = naps.length === 0;

  // Usual bedtime as an instant on the current day.
  const dayStart = startOfDayKey(dayKey(wakeTime));
  const bedMins = parseHHMM(usualBedtime) ?? 19 * 60 + 30;
  const usualBed = dayStart + bedMins * MINUTE;

  const windowFor = (period: Period): MinuteRange => settings.customWindows[period] ?? profile.windows[period];

  // Is the next sleep the night sleep?
  let isBedtimeNext = false;
  if (naps.length >= profile.napsPerDay.max) {
    isBedtimeNext = true;
  } else {
    const evening = windowFor('evening');
    if (awakeSince + evening.min * MINUTE >= usualBed - 60 * MINUTE) {
      isBedtimeNext = true; // a normal evening window from now already lands near bedtime
    } else if (naps.length >= profile.napsPerDay.min) {
      const candidate = windowFor(periodFor(awakeSince, isFirst, false));
      const napEnd = awakeSince + (candidate.min + profile.typicalNapMinutes) * MINUTE;
      if (napEnd + evening.min * MINUTE > usualBed + 45 * MINUTE) isBedtimeNext = true;
    }
  }

  const period = periodFor(awakeSince, isFirst, isBedtimeNext);
  const baseWindow = windowFor(period);
  const adjustments: Adjustment[] = [];
  if (settings.customWindows[period]) adjustments.push({ label: 'Egyéni ébrenléti ablak a beállításokból', minutes: 0 });

  let shift = 0;

  // 1) Personalisation from previous days (only when no explicit custom window).
  let samplesUsed = 0;
  if (settings.useHistory && !settings.customWindows[period]) {
    const samples = historySamples(input.history, birthDate, profile.id)[period];
    if (samples.length >= 3) {
      samplesUsed = samples.length;
      const baseCenter = (baseWindow.min + baseWindow.max) / 2;
      const w = Math.min(0.5, samples.length / 20);
      const target = baseCenter * (1 - w) + median(samples) * w;
      const limit = baseCenter * 0.2;
      const histShift = Math.round(Math.max(-limit, Math.min(limit, target - baseCenter)));
      if (Math.abs(histShift) >= 3) {
        shift += histShift;
        adjustments.push({ label: 'Az elmúlt napok mintázata alapján', minutes: histShift });
      }
    }
  }

  // 2) Last nap length.
  let lastNapInfo: Recommendation['lastNap'] = null;
  if (lastNap) {
    const duration = ((lastNap.end as number) - lastNap.start) / MINUTE;
    const quality = classifyNap(duration, profile);
    lastNapInfo = { durationMinutes: Math.round(duration), quality, difficulty: lastNap.difficulty, method: lastNap.method };
    if (quality === 'short') {
      const m = -Math.max(5, round5(baseWindow.min * 0.12));
      shift += m;
      adjustments.push({ label: 'Rövid volt az előző alvás', minutes: m });
    } else if (quality === 'long') {
      const m = Math.max(5, round5(baseWindow.max * 0.05));
      shift += m;
      adjustments.push({ label: 'Hosszú, pihentető alvás volt', minutes: m });
    }
  }

  // 3) Little daytime sleep → slightly earlier bedtime.
  if (period === 'evening' && isBedtimeNext && napMinutesToday < profile.dayNapMinutes.min * 0.75) {
    const m = -Math.max(5, round5(baseWindow.min * 0.1));
    shift += m;
    adjustments.push({ label: 'Kevés nappali alvás – a korábbi lefekvés segíthet', minutes: m });
  }

  // 4) Parent's global experience-based offset.
  if (settings.offsetMinutes) {
    shift += settings.offsetMinutes;
    adjustments.push({ label: 'Egyéni korrekció a beállításokból', minutes: settings.offsetMinutes });
  }

  let min = Math.max(15, Math.round(baseWindow.min + shift));
  let max = Math.round(baseWindow.max + shift);
  if (max < min + 10) max = min + 10;

  const earliest = awakeSince + min * MINUTE;
  const latest = awakeSince + max * MINUTE;

  return {
    kind: isBedtimeNext ? 'bedtime' : 'nap',
    period,
    periodLabel: PERIOD_LABELS[period],
    awakeSince,
    awakeMinutes: Math.max(0, Math.round((now - awakeSince) / MINUTE)),
    window: { min, max },
    baseWindow,
    earliest,
    latest,
    status: statusFor(now, earliest, latest),
    lastNap: lastNapInfo,
    napsToday: naps.length,
    napMinutesToday: Math.round(napMinutesToday),
    profile,
    adjustments,
    historySamples: samplesUsed,
  };
}
