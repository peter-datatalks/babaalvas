/**
 * State transitions (what each button does), as pure functions that return
 * the records to persist. Keeping them pure makes the sleep logic testable and
 * guarantees the UI and the tests use exactly the same rules.
 */
import type { BabyData, Difficulty, FeedingKind, Nap, Night, NightEvent, SleepMethod } from '../domain/types';
import { newId } from '../lib/id';
import { dayKey, HOUR, nightKeyForBedtime, nightKeyForMorningWake } from '../lib/time';
import { DataIndex, indexData } from './dayModel';

export class CommandError extends Error {}

export interface ChangeSet {
  naps?: Nap[];
  nights?: Night[];
  events?: NightEvent[];
}

/** An open night older than this is treated as forgotten (not "sleeping now"). */
export const STALE_NIGHT_MS = 18 * HOUR;
/** An open nap older than this is treated as forgotten. */
export const STALE_NAP_MS = 6 * HOUR;

export type BabyState =
  | { kind: 'napping'; nap: Nap }
  | { kind: 'nightSleep'; night: Night; openWaking: NightEvent | null; openFeeding: NightEvent | null }
  | { kind: 'awake'; wakeTime: number; since: number }
  | { kind: 'needsMorningWake' };

export interface StaleInfo {
  staleNap: Nap | null;
  staleNight: Night | null;
}

export function staleRecords(index: DataIndex, now: number): StaleInfo {
  const staleNap = index.openNap && now - index.openNap.start > STALE_NAP_MS ? index.openNap : null;
  const n = index.openNight;
  const staleNight = n && n.bedtime != null && now - n.bedtime > STALE_NIGHT_MS ? n : null;
  return { staleNap, staleNight };
}

export function openEvents(index: DataIndex, nightId: string) {
  const events = index.eventsByNight.get(nightId) ?? [];
  const openWaking = [...events].reverse().find((e) => e.type === 'waking' && e.end == null) ?? null;
  const openFeeding = [...events].reverse().find((e) => e.type === 'feeding' && e.end == null) ?? null;
  return { openWaking, openFeeding };
}

/** Current state of the baby, derived only from stored records. */
export function currentState(index: DataIndex, now: number): BabyState {
  const stale = staleRecords(index, now);
  if (index.openNap && !stale.staleNap) return { kind: 'napping', nap: index.openNap };
  if (index.openNight && !stale.staleNight) {
    return { kind: 'nightSleep', night: index.openNight, ...openEvents(index, index.openNight.id) };
  }
  const todayKey = dayKey(now);
  const morningNight = index.nightByKey.get(nightKeyForMorningWake(now));
  const wakeTime = morningNight?.wakeTime ?? null;
  if (wakeTime == null || dayKey(wakeTime) !== todayKey) return { kind: 'needsMorningWake' };
  const naps = (index.napsByDay.get(todayKey) ?? []).filter((n) => n.end != null && n.start >= wakeTime);
  const lastEnd = naps.length ? Math.max(...naps.map((n) => n.end as number)) : wakeTime;
  return { kind: 'awake', wakeTime, since: Math.max(wakeTime, lastEnd) };
}

const stamp = <T extends { updatedAt: number }>(x: T, now: number): T => ({ ...x, updatedAt: now });

function baseRecord(now: number) {
  return { id: newId(), createdAt: now, updatedAt: now, deletedAt: null };
}

// ---------------------------------------------------------------- naps

export function startNap(data: BabyData, babyId: string, at: number, now = at): ChangeSet {
  const idx = indexData(data);
  const state = currentState(idx, now);
  if (state.kind === 'napping') throw new CommandError('Már folyamatban van egy alvás.');
  if (state.kind === 'nightSleep') throw new CommandError('Az éjszakai alvás még folyamatban van. Előbb rögzítsd a reggeli kelést.');
  const nap: Nap = {
    ...baseRecord(now), babyId, start: at, end: null, method: null, difficulty: null, note: '', dayKey: dayKey(at),
  };
  return { naps: [nap] };
}

export function endNap(nap: Nap, at: number, now = at): ChangeSet {
  if (at <= nap.start) throw new CommandError('Az ébredés nem lehet korábban, mint az elalvás.');
  return { naps: [stamp({ ...nap, end: at }, now)] };
}

export interface NapPatch {
  start?: number;
  end?: number | null;
  method?: SleepMethod | null;
  difficulty?: Difficulty | null;
  note?: string;
}

export function validateNapTimes(start: number, end: number | null): void {
  if (end != null && end <= start) throw new CommandError('Az ébredésnek az elalvás után kell lennie.');
  if (end != null && end - start > 8 * HOUR) throw new CommandError('Egy nappali alvás nem tarthat 8 óránál tovább. Éjszakai alvást az Éjszaka fülön rögzíts.');
}

export function updateNap(nap: Nap, patch: NapPatch, now: number): ChangeSet {
  const next: Nap = { ...nap, ...patch };
  validateNapTimes(next.start, next.end);
  next.dayKey = dayKey(next.start);
  return { naps: [stamp(next, now)] };
}

export function addManualNap(babyId: string, start: number, end: number, extra: Omit<NapPatch, 'start' | 'end'>, now: number): ChangeSet {
  validateNapTimes(start, end);
  const nap: Nap = {
    ...baseRecord(now), babyId, start, end, method: extra.method ?? null, difficulty: extra.difficulty ?? null,
    note: extra.note ?? '', dayKey: dayKey(start),
  };
  return { naps: [nap] };
}

export function deleteNap(nap: Nap, now: number): ChangeSet {
  return { naps: [stamp({ ...nap, deletedAt: now }, now)] };
}

/** Naps (other than `selfId`) that overlap the given interval. */
export function overlappingNaps(naps: Nap[], start: number, end: number | null, selfId?: string, now = Date.now()): Nap[] {
  const e = end ?? now;
  return naps.filter((n) => n.deletedAt == null && n.id !== selfId && n.start < e && (n.end ?? now) > start);
}

// ---------------------------------------------------------------- nights

export function startNight(data: BabyData, babyId: string, at: number, now = at): ChangeSet {
  const idx = indexData(data);
  const state = currentState(idx, now);
  if (state.kind === 'napping') throw new CommandError('Egy nappali alvás folyamatban van. Előbb jelöld az ébredést.');
  if (state.kind === 'nightSleep') throw new CommandError('Az éjszakai alvás már el van indítva.');
  const key = nightKeyForBedtime(at);
  const existing = idx.nightByKey.get(key);
  if (existing) {
    if (existing.bedtime == null) return { nights: [stamp({ ...existing, bedtime: at }, now)] };
    if (existing.wakeTime != null) throw new CommandError('Erre az estére már van lezárt éjszaka. Szerkeszd az Éjszaka fülön.');
  }
  const night: Night = {
    ...baseRecord(now), babyId, nightKey: key, bedtime: at, wakeTime: null, method: null, difficulty: null, note: '',
  };
  return { nights: [night] };
}

/** Morning wake: ends the night and starts the day. */
export function morningWake(data: BabyData, babyId: string, at: number, now = at): ChangeSet {
  const idx = indexData(data);
  const open = idx.openNight;
  if (open && open.bedtime != null && at > open.bedtime && at - open.bedtime <= STALE_NIGHT_MS) {
    const events = (idx.eventsByNight.get(open.id) ?? [])
      .filter((e) => e.end == null)
      .map((e) => stamp({ ...e, end: Math.max(at, e.start) }, now));
    return { nights: [stamp({ ...open, wakeTime: at }, now)], events };
  }
  const key = nightKeyForMorningWake(at);
  const existing = idx.nightByKey.get(key);
  if (existing) {
    if (existing.bedtime != null && at <= existing.bedtime) throw new CommandError('A reggeli kelés nem lehet korábban, mint az esti elalvás.');
    return { nights: [stamp({ ...existing, wakeTime: at }, now)] };
  }
  const night: Night = {
    ...baseRecord(now), babyId, nightKey: key, bedtime: null, wakeTime: at, method: null, difficulty: null, note: '',
  };
  return { nights: [night] };
}

export interface NightPatch {
  bedtime?: number | null;
  wakeTime?: number | null;
  method?: SleepMethod | null;
  difficulty?: Difficulty | null;
  note?: string;
}

export function updateNight(night: Night, patch: NightPatch, now: number): ChangeSet {
  const next: Night = { ...night, ...patch };
  if (next.bedtime != null && next.wakeTime != null) {
    if (next.wakeTime <= next.bedtime) throw new CommandError('A reggeli kelésnek az esti elalvás után kell lennie.');
    if (next.wakeTime - next.bedtime > 18 * HOUR) throw new CommandError('Egy éjszaka nem tarthat 18 óránál tovább.');
  }
  if (next.bedtime != null) next.nightKey = nightKeyForBedtime(next.bedtime);
  else if (next.wakeTime != null) next.nightKey = nightKeyForMorningWake(next.wakeTime);
  return { nights: [stamp(next, now)] };
}

export function deleteNight(night: Night, events: NightEvent[], now: number): ChangeSet {
  return {
    nights: [stamp({ ...night, deletedAt: now }, now)],
    events: events.filter((e) => e.nightId === night.id).map((e) => stamp({ ...e, deletedAt: now }, now)),
  };
}

function newEvent(night: Night, type: NightEvent['type'], at: number, now: number, kind: FeedingKind | null = null): NightEvent {
  return {
    ...baseRecord(now), babyId: night.babyId, nightId: night.id, type, start: at, end: null,
    feedingKind: kind, backToSleepMethod: null, note: '',
  };
}

export function nightWaking(index: DataIndex, night: Night, at: number, now = at): ChangeSet {
  const { openWaking } = openEvents(index, night.id);
  if (openWaking) throw new CommandError('A baba már ébren van – jelöld a visszaalvást.');
  if (night.bedtime != null && at < night.bedtime) throw new CommandError('Az ébredés nem lehet az esti elalvás előtt.');
  return { events: [newEvent(night, 'waking', at, now)] };
}

export function backToSleep(index: DataIndex, night: Night, at: number, method: SleepMethod | null, now = at): ChangeSet {
  const { openWaking, openFeeding } = openEvents(index, night.id);
  if (!openWaking && !openFeeding) throw new CommandError('Nincs nyitott éjszakai ébredés.');
  const events: NightEvent[] = [];
  if (openFeeding) events.push(stamp({ ...openFeeding, end: Math.max(at, openFeeding.start) }, now));
  if (openWaking) {
    if (at < openWaking.start) throw new CommandError('A visszaalvás nem lehet korábban, mint az ébredés.');
    events.push(stamp({ ...openWaking, end: at, backToSleepMethod: method }, now));
  }
  return { events };
}

export function feedingStart(index: DataIndex, night: Night, at: number, kind: FeedingKind, now = at): ChangeSet {
  const { openWaking, openFeeding } = openEvents(index, night.id);
  if (openFeeding) throw new CommandError('Már folyamatban van egy etetés.');
  const events: NightEvent[] = [];
  // Feeding implies the baby is (at least partly) awake – open a waking if none.
  if (!openWaking) events.push(newEvent(night, 'waking', at, now));
  events.push(newEvent(night, 'feeding', at, now, kind));
  return { events };
}

export function feedingEnd(index: DataIndex, night: Night, at: number, kind: FeedingKind | null, now = at): ChangeSet {
  const { openFeeding } = openEvents(index, night.id);
  if (!openFeeding) throw new CommandError('Nincs folyamatban etetés.');
  if (at < openFeeding.start) throw new CommandError('Az etetés vége nem lehet a kezdete előtt.');
  return { events: [stamp({ ...openFeeding, end: at, feedingKind: kind ?? openFeeding.feedingKind }, now)] };
}

export interface EventPatch {
  start?: number;
  end?: number | null;
  feedingKind?: FeedingKind | null;
  backToSleepMethod?: SleepMethod | null;
  note?: string;
}

export function updateNightEvent(e: NightEvent, patch: EventPatch, now: number): ChangeSet {
  const next = { ...e, ...patch };
  if (next.end != null && next.end < next.start) throw new CommandError('A vége nem lehet a kezdete előtt.');
  return { events: [stamp(next, now)] };
}

export function deleteNightEvent(e: NightEvent, now: number): ChangeSet {
  return { events: [stamp({ ...e, deletedAt: now }, now)] };
}

/** Apply a change set to in-memory data (replace by id, drop deleted). */
export function applyChanges(data: BabyData, cs: ChangeSet): BabyData {
  const merge = <T extends { id: string; deletedAt: number | null }>(list: T[], changes?: T[]) => {
    if (!changes?.length) return list;
    const map = new Map(list.map((x) => [x.id, x]));
    for (const c of changes) {
      if (c.deletedAt != null) map.delete(c.id);
      else map.set(c.id, c);
    }
    return [...map.values()];
  };
  return {
    naps: merge(data.naps, cs.naps),
    nights: merge(data.nights, cs.nights),
    nightEvents: merge(data.nightEvents, cs.events),
  };
}

/** Manually add a past (or ongoing, wake = null) night. Merges into a wake-only night of the same evening. */
export function addManualNight(data: BabyData, babyId: string, bedtime: number, wake: number | null, now: number): ChangeSet {
  if (wake != null && wake <= bedtime) throw new CommandError('A reggeli kelésnek az esti elalvás után kell lennie.');
  if (wake != null && wake - bedtime > 18 * HOUR) throw new CommandError('Egy éjszaka nem tarthat 18 óránál tovább.');
  const idx = indexData(data);
  const key = nightKeyForBedtime(bedtime);
  const existing = idx.nightByKey.get(key);
  if (existing) {
    if (existing.bedtime != null) throw new CommandError('Erre az estére már van rögzített éjszaka.');
    return { nights: [stamp({ ...existing, bedtime, wakeTime: existing.wakeTime ?? wake }, now)] };
  }
  if (wake == null && idx.openNight) throw new CommandError('Már van folyamatban lévő éjszaka.');
  return {
    nights: [{ ...baseRecord(now), babyId, nightKey: key, bedtime, wakeTime: wake, method: null, difficulty: null, note: '' }],
  };
}

/** Manually add a night event (e.g. a forgotten waking or feeding). */
export function addManualNightEvent(night: Night, type: NightEvent['type'], start: number, end: number | null, kind: FeedingKind | null, now: number): ChangeSet {
  if (end != null && end < start) throw new CommandError('A vége nem lehet a kezdete előtt.');
  return { events: [{ ...newEvent(night, type, start, now, kind), end }] };
}
