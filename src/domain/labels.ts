import type { Difficulty, FeedingKind, FeedingType, Period, SleepMethod } from './types';

export const FEEDING_TYPE_LABELS: Record<FeedingType, string> = {
  breast: 'Anyatej',
  formula: 'Tápszer',
  mixed: 'Vegyes',
};

export const SLEEP_METHOD_LABELS: Record<SleepMethod, string> = {
  nursing: 'Szoptatás közben',
  rocking: 'Ringatással',
  stroller: 'Babakocsiban',
  carrier: 'Hordozóban',
  crib: 'Kiságyban',
  other: 'Egyéb',
};

export const SLEEP_METHODS: SleepMethod[] = ['nursing', 'rocking', 'stroller', 'carrier', 'crib', 'other'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Könnyen elaludt',
  normal: 'Átlagos',
  hard: 'Nehezen aludt el',
};

export const FEEDING_KIND_LABELS: Record<FeedingKind, string> = {
  active: 'Aktív evés',
  comfort: 'Komfortszopizás',
};

export const PERIOD_LABELS: Record<Period, string> = {
  morning: 'Reggel',
  lateMorning: 'Délelőtt',
  earlyAfternoon: 'Kora délután',
  lateAfternoon: 'Késő délután',
  evening: 'Este',
};

export const PERIODS: Period[] = ['morning', 'lateMorning', 'earlyAfternoon', 'lateAfternoon', 'evening'];
