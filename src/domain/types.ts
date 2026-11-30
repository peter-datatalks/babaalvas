/**
 * Domain model. All timestamps are epoch milliseconds (UTC instants);
 * calendar "keys" (YYYY-MM-DD) are always computed in the device's local time.
 *
 * Every record has a UUID id, updatedAt and a soft-delete marker (deletedAt),
 * so a later cloud sync can merge records by id + updatedAt (last-write-wins).
 */

export type FeedingType = 'breast' | 'formula' | 'mixed';

export interface Baby {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  birthDate: string;
  feedingType: FeedingType;
  /** HH:MM */
  usualWakeTime: string;
  /** HH:MM */
  usualBedtime: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type SleepMethod = 'nursing' | 'rocking' | 'stroller' | 'carrier' | 'crib' | 'other';
export type Difficulty = 'easy' | 'normal' | 'hard';

/** A daytime sleep (nap). `end === null` means the baby is currently asleep. */
export interface Nap {
  id: string;
  babyId: string;
  start: number;
  end: number | null;
  method: SleepMethod | null;
  difficulty: Difficulty | null;
  note: string;
  /** Local calendar day the nap belongs to (day of its start). */
  dayKey: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

/**
 * A night: from evening bedtime to the next morning's wake-up.
 * `nightKey` is the local date of the EVENING the night starts on, so a night
 * spanning 2026-11-30 19:30 → 2026-12-01 06:40 has nightKey "2026-11-30".
 * The morning wake (wakeTime) is what starts the next day (2026-12-01).
 */
export interface Night {
  id: string;
  babyId: string;
  nightKey: string;
  /** null if only the morning wake was logged (bedtime unknown). */
  bedtime: number | null;
  /** null while the night is ongoing. */
  wakeTime: number | null;
  method: SleepMethod | null;
  difficulty: Difficulty | null;
  note: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type NightEventType = 'waking' | 'feeding';
export type FeedingKind = 'active' | 'comfort';

/**
 * Something that happens during a night.
 *  - waking: start = woke up, end = fell back asleep
 *  - feeding: start/end of a (breast/bottle) feed, kind = active eating or comfort sucking
 */
export interface NightEvent {
  id: string;
  babyId: string;
  nightId: string;
  type: NightEventType;
  start: number;
  end: number | null;
  feedingKind: FeedingKind | null;
  backToSleepMethod: SleepMethod | null;
  note: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type Period = 'morning' | 'lateMorning' | 'earlyAfternoon' | 'lateAfternoon' | 'evening';

export interface MinuteRange {
  min: number;
  max: number;
}

export interface NotificationSettings {
  enabled: boolean;
  /** Remind N minutes before the recommended window opens. */
  beforeWindow: boolean;
  beforeWindowMinutes: number;
  /** Notify when the recommended window opens. */
  windowStart: boolean;
  /** Evening routine reminder before the recommended bedtime. */
  eveningRoutine: boolean;
  eveningRoutineMinutes: number;
}

export interface CalculatorSettings {
  /** Global shift applied to every wake window (minutes, may be negative). */
  offsetMinutes: number;
  /** Optional parent-defined wake windows per period, overriding the age default. */
  customWindows: Partial<Record<Period, MinuteRange>>;
  /** Learn from the last 14 days of logged sleep. */
  useHistory: boolean;
}

export interface AppSettings {
  activeBabyId: string | null;
  notifications: NotificationSettings;
  calculator: CalculatorSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeBabyId: null,
  notifications: {
    enabled: false,
    beforeWindow: true,
    beforeWindowMinutes: 15,
    windowStart: true,
    eveningRoutine: true,
    eveningRoutineMinutes: 30,
  },
  calculator: {
    offsetMinutes: 0,
    customWindows: {},
    useHistory: true,
  },
};

/** Everything stored for one baby; what the store keeps in memory. */
export interface BabyData {
  naps: Nap[];
  nights: Night[];
  nightEvents: NightEvent[];
}
