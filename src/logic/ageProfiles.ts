import type { MinuteRange, Period } from '../domain/types';

/**
 * Starting estimates of wake windows by age. These are NOT rules: every baby
 * is different, and sleepy cues matter more than the clock. The calculator
 * personalises them from logged history and the parent's own settings.
 *
 * Values are commonly cited ranges for wake windows; the 12–16 week band uses
 * exactly the starting values from the product brief (15-week-old baby).
 */
export interface AgeProfile {
  id: string;
  label: string;
  /** Inclusive lower bound in completed weeks. */
  fromWeeks: number;
  /** Exclusive upper bound in completed weeks. */
  toWeeks: number;
  windows: Record<Period, MinuteRange>;
  napsPerDay: MinuteRange;
  /** Naps shorter than this count as short (one sleep cycle or less). */
  shortNapMinutes: number;
  /** Naps at least this long count as long. */
  longNapMinutes: number;
  /** Typical nap length used when looking ahead to bedtime. */
  typicalNapMinutes: number;
  /** Rough total daytime sleep range (minutes), used only for gentle hints. */
  dayNapMinutes: MinuteRange;
}

const r = (min: number, max: number): MinuteRange => ({ min, max });

export const AGE_PROFILES: AgeProfile[] = [
  {
    id: '0-6w', label: '0–6 hét', fromWeeks: 0, toWeeks: 6,
    windows: { morning: r(35, 50), lateMorning: r(40, 60), earlyAfternoon: r(40, 60), lateAfternoon: r(45, 60), evening: r(45, 60) },
    napsPerDay: r(4, 7), shortNapMinutes: 30, longNapMinutes: 120, typicalNapMinutes: 50, dayNapMinutes: r(360, 480),
  },
  {
    id: '6-12w', label: '6–12 hét', fromWeeks: 6, toWeeks: 12,
    windows: { morning: r(50, 70), lateMorning: r(60, 80), earlyAfternoon: r(60, 80), lateAfternoon: r(60, 85), evening: r(60, 80) },
    napsPerDay: r(4, 6), shortNapMinutes: 35, longNapMinutes: 120, typicalNapMinutes: 45, dayNapMinutes: r(270, 390),
  },
  {
    id: '12-16w', label: '12–16 hét', fromWeeks: 12, toWeeks: 16,
    windows: { morning: r(75, 90), lateMorning: r(85, 100), earlyAfternoon: r(85, 100), lateAfternoon: r(90, 105), evening: r(75, 100) },
    napsPerDay: r(4, 5), shortNapMinutes: 40, longNapMinutes: 105, typicalNapMinutes: 45, dayNapMinutes: r(210, 300),
  },
  {
    id: '4-6m', label: '4–6 hónap', fromWeeks: 16, toWeeks: 26,
    windows: { morning: r(90, 120), lateMorning: r(105, 135), earlyAfternoon: r(110, 140), lateAfternoon: r(110, 150), evening: r(120, 150) },
    napsPerDay: r(3, 4), shortNapMinutes: 45, longNapMinutes: 105, typicalNapMinutes: 60, dayNapMinutes: r(180, 270),
  },
  {
    id: '6-8m', label: '6–8 hónap', fromWeeks: 26, toWeeks: 35,
    windows: { morning: r(120, 150), lateMorning: r(135, 165), earlyAfternoon: r(150, 180), lateAfternoon: r(150, 180), evening: r(165, 210) },
    napsPerDay: r(2, 3), shortNapMinutes: 45, longNapMinutes: 120, typicalNapMinutes: 70, dayNapMinutes: r(150, 210),
  },
  {
    id: '8-10m', label: '8–10 hónap', fromWeeks: 35, toWeeks: 44,
    windows: { morning: r(150, 180), lateMorning: r(165, 195), earlyAfternoon: r(180, 210), lateAfternoon: r(180, 225), evening: r(195, 240) },
    napsPerDay: r(2, 3), shortNapMinutes: 45, longNapMinutes: 120, typicalNapMinutes: 75, dayNapMinutes: r(120, 210),
  },
  {
    id: '10-15m', label: '10–15 hónap', fromWeeks: 44, toWeeks: 65,
    windows: { morning: r(180, 210), lateMorning: r(195, 225), earlyAfternoon: r(210, 240), lateAfternoon: r(225, 255), evening: r(240, 270) },
    napsPerDay: r(1, 2), shortNapMinutes: 45, longNapMinutes: 120, typicalNapMinutes: 80, dayNapMinutes: r(120, 180),
  },
  {
    id: '15-18m', label: '15–18 hónap', fromWeeks: 65, toWeeks: 78,
    windows: { morning: r(240, 300), lateMorning: r(255, 315), earlyAfternoon: r(270, 330), lateAfternoon: r(270, 330), evening: r(270, 330) },
    napsPerDay: r(1, 2), shortNapMinutes: 45, longNapMinutes: 150, typicalNapMinutes: 100, dayNapMinutes: r(90, 180),
  },
  {
    id: '18-36m', label: '1,5–3 év', fromWeeks: 78, toWeeks: 156,
    windows: { morning: r(300, 360), lateMorning: r(300, 360), earlyAfternoon: r(300, 360), lateAfternoon: r(300, 390), evening: r(300, 390) },
    napsPerDay: r(1, 1), shortNapMinutes: 45, longNapMinutes: 150, typicalNapMinutes: 100, dayNapMinutes: r(60, 150),
  },
  {
    id: '3y+', label: '3 év felett', fromWeeks: 156, toWeeks: Infinity,
    windows: { morning: r(330, 420), lateMorning: r(330, 420), earlyAfternoon: r(330, 420), lateAfternoon: r(360, 480), evening: r(360, 480) },
    napsPerDay: r(0, 1), shortNapMinutes: 40, longNapMinutes: 120, typicalNapMinutes: 75, dayNapMinutes: r(0, 120),
  },
];

export function profileForWeeks(weeks: number): AgeProfile {
  return AGE_PROFILES.find((p) => weeks >= p.fromWeeks && weeks < p.toWeeks) ?? AGE_PROFILES[AGE_PROFILES.length - 1];
}
