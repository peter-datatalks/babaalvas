import type { AppSettings, Baby, Nap, Night, NightEvent } from '../domain/types';

export const BACKUP_FORMAT = 'babaalvas-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  babies: Baby[];
  naps: Nap[];
  nights: Night[];
  nightEvents: NightEvent[];
  settings?: AppSettings;
}

export function makeBackup(parts: Omit<BackupFile, 'format' | 'version' | 'exportedAt'>, now: number): BackupFile {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), ...parts };
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);

/** Parse and validate a backup file. Throws an Error with a Hungarian message. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new Error('A fájl nem érvényes JSON.');
  }
  const b = raw as Partial<BackupFile>;
  if (!b || b.format !== BACKUP_FORMAT) throw new Error('Ez nem a Babaalvás alkalmazás mentése.');
  if (!isNum(b.version) || b.version > BACKUP_VERSION) throw new Error('A mentés újabb alkalmazásverzióból származik.');
  if (!Array.isArray(b.babies) || !Array.isArray(b.naps) || !Array.isArray(b.nights) || !Array.isArray(b.nightEvents)) {
    throw new Error('A mentés hiányos.');
  }
  for (const x of b.babies) if (!isStr(x.id) || !isStr(x.name) || !isStr(x.birthDate)) throw new Error('Hibás babaprofil a mentésben.');
  for (const x of b.naps) if (!isStr(x.id) || !isStr(x.babyId) || !isNum(x.start) || !isNumOrNull(x.end) || !isStr(x.dayKey)) throw new Error('Hibás alvásrekord a mentésben.');
  for (const x of b.nights) if (!isStr(x.id) || !isStr(x.babyId) || !isStr(x.nightKey) || !isNumOrNull(x.bedtime) || !isNumOrNull(x.wakeTime)) throw new Error('Hibás éjszakai rekord a mentésben.');
  for (const x of b.nightEvents) if (!isStr(x.id) || !isStr(x.nightId) || !isNum(x.start) || !isNumOrNull(x.end) || (x.type !== 'waking' && x.type !== 'feeding')) throw new Error('Hibás éjszakai esemény a mentésben.');
  return b as BackupFile;
}
