import { useEffect, useMemo, useState } from 'react';
import { Alert } from '../ui/dialog';
import { calculateNextSleep, HistoryDay, Recommendation } from '../logic/calculator';
import { buildDay } from '../logic/dayModel';
import { CommandError, currentState, BabyState } from '../logic/commands';
import { summarizeNight, NightSummary } from '../logic/night';
import { addDaysToKey, dayKey } from '../lib/time';
import { useStore } from './store';

/** Current time, re-rendering every `ms`. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export interface TodayModel {
  state: BabyState;
  todayKey: string;
  recommendation: Recommendation | null;
  lastNight: NightSummary | null;
}

/** Everything the home screen and notifications need, derived from the store. */
export function useToday(now: number): TodayModel {
  const { baby, index, settings } = useStore();
  // Recompute heavy parts at most once a minute; countdowns use `now` directly.
  const minute = Math.floor(now / 60000);
  return useMemo(() => {
    const t = minute * 60000;
    const state = currentState(index, t);
    const todayKey = dayKey(t);
    const today = buildDay(index, todayKey);
    const lastNight = today.morningNight
      ? summarizeNight(today.morningNight, index.eventsByNight.get(today.morningNight.id) ?? [], t)
      : null;
    let recommendation: Recommendation | null = null;
    if (baby && state.kind === 'awake') {
      const history: HistoryDay[] = [];
      for (let i = 1; i <= 14; i++) {
        const d = buildDay(index, addDaysToKey(todayKey, -i));
        history.push({ dayKey: d.dayKey, wakeTime: d.wakeTime, naps: d.naps, bedtime: d.bedtime });
      }
      recommendation = calculateNextSleep({
        birthDate: baby.birthDate, now: t, wakeTime: state.wakeTime, naps: today.naps,
        usualBedtime: baby.usualBedtime, history, settings: settings.calculator,
      });
    }
    return { state, todayKey, recommendation, lastNight };
  }, [baby, index, settings.calculator, minute]);
}

/** Run a store action and show errors (validation or storage) to the parent. */
export async function guarded(fn: () => Promise<void> | void): Promise<boolean> {
  try {
    await fn();
    return true;
  } catch (e) {
    const msg = e instanceof CommandError ? e.message : `Nem sikerült menteni: ${e instanceof Error ? e.message : String(e)}`;
    Alert.alert('Figyelem', msg);
    return false;
  }
}
