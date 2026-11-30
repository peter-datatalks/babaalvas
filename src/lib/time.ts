/**
 * Time helpers. Instants are epoch ms; day keys are local-time "YYYY-MM-DD".
 * Using local Date arithmetic (setDate etc.) keeps DST transitions correct.
 */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(ts: number | Date): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight at the start of the given day key. */
export function startOfDayKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + days, 12, 0, 0, 0));
}

export function isValidDayKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** Whole days between two day keys (b - a). */
export function daysBetweenKeys(a: string, b: string): number {
  return Math.round((startOfDayKey(b) - startOfDayKey(a)) / (24 * HOUR));
}

/**
 * Which night does a bedtime belong to? Bedtimes before 06:00 belong to the
 * previous evening (e.g. 00:30 on Dec 1 → night "Nov 30").
 */
export function nightKeyForBedtime(bedtime: number): string {
  const d = new Date(bedtime);
  if (d.getHours() < 6) return addDaysToKey(dayKey(d), -1);
  return dayKey(d);
}

/** A morning wake on day D ends the night that started on D-1. */
export function nightKeyForMorningWake(wake: number): string {
  return addDaysToKey(dayKey(wake), -1);
}

/** Parse "HH:MM" → minutes after midnight, or null if invalid. */
export function parseHHMM(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function minutesToHHMM(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Instant at HH:MM on the given day key. */
export function atTimeOnDay(key: string, hhmm: string): number {
  const mins = parseHHMM(hhmm) ?? 0;
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(mins / 60), mins % 60, 0, 0).getTime();
}

export function minutesOfDay(ts: number): number {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

export function formatTime(ts: number | null | undefined): string {
  if (ts == null) return '–';
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "1 ó 25 p", "35 p", "0 p" */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / MINUTE));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} p`;
  if (m === 0) return `${h} ó`;
  return `${h} ó ${m} p`;
}

/** Countdown "1:05:09" / "12:04" (h:mm:ss or mm:ss). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

const HU_MONTHS = [
  'január', 'február', 'március', 'április', 'május', 'június',
  'július', 'augusztus', 'szeptember', 'október', 'november', 'december',
];
const HU_MONTHS_SHORT = ['jan', 'febr', 'márc', 'ápr', 'máj', 'jún', 'júl', 'aug', 'szept', 'okt', 'nov', 'dec'];
const HU_DAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
const HU_DAYS_SHORT = ['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo'];

/** "2026. november 30., hétfő" */
export function formatLongDate(key: string): string {
  const d = new Date(startOfDayKey(key));
  return `${d.getFullYear()}. ${HU_MONTHS[d.getMonth()]} ${d.getDate()}., ${HU_DAYS[d.getDay()]}`;
}

/** "nov 30." */
export function formatShortDate(key: string): string {
  const d = new Date(startOfDayKey(key));
  return `${HU_MONTHS_SHORT[d.getMonth()]} ${d.getDate()}.`;
}

export function weekdayShort(key: string): string {
  return HU_DAYS_SHORT[new Date(startOfDayKey(key)).getDay()];
}

/** "2026.11.30." */
export function formatDotDate(key: string): string {
  return `${key.replace(/-/g, '.')}.`;
}

/** Parse "2026.11.30", "2026-11-30" or "2026.11.30." to a day key. */
export function parseDateInput(s: string): string | null {
  const m = /^(\d{4})[.\-/ ]\s*(\d{1,2})[.\-/ ]\s*(\d{1,2})\.?$/.exec(s.trim());
  if (!m) return null;
  const key = `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}`;
  return isValidDayKey(key) ? key : null;
}

export interface BabyAge {
  days: number;
  weeks: number;
  /** Whole calendar months. */
  months: number;
  /** Remaining days after whole months. */
  monthDays: number;
}

export function babyAge(birthDate: string, now: number): BabyAge {
  const today = dayKey(now);
  const days = Math.max(0, daysBetweenKeys(birthDate, today));
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months -= 1;
  months = Math.max(0, months);
  const monthAnchor = dayKey(new Date(by, bm - 1 + months, bd, 12));
  const monthDays = Math.max(0, daysBetweenKeys(monthAnchor, today));
  return { days, weeks: Math.floor(days / 7), months, monthDays };
}

export function formatAge(age: BabyAge): string {
  if (age.days < 7) return `${age.days} napos`;
  if (age.months < 1) return `${age.weeks} hetes`;
  if (age.months < 24) {
    const w = age.weeks;
    return age.months < 6 ? `${w} hetes (${age.months} hónapos)` : `${age.months} hónapos`;
  }
  const years = Math.floor(age.months / 12);
  const rest = age.months % 12;
  return rest ? `${years} éves ${rest} hónapos` : `${years} éves`;
}

/** Round to the minute (drop seconds) – used when saving button presses. */
export function floorToMinute(ts: number): number {
  return Math.floor(ts / MINUTE) * MINUTE;
}

export function overlapMs(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

/**
 * Long Hungarian duration. accusative=true → "35 percet", "1 órát", "1 óra 20 percet";
 * otherwise "35 perc", "1 óra", "1 óra 20 perc".
 */
export function formatDurationLong(minutes: number, accusative = false): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} perc${accusative ? 'et' : ''}`;
  if (m === 0) return `${h} ór${accusative ? 'át' : 'a'}`;
  return `${h} óra ${m} perc${accusative ? 'et' : ''}`;
}
