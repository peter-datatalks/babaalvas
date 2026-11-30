/**
 * Persistent storage on SQLite. The repository only depends on the small
 * `SqlDb` interface (which expo-sqlite's SQLiteDatabase satisfies), so it can
 * be tested in Node against a real SQLite engine.
 *
 * Sync-readiness: UUID primary keys, updated_at on every row and soft deletes
 * (deleted_at) – a future cloud sync can exchange rows changed since a cursor.
 */
import type { AppSettings, Baby, BabyData, Nap, Night, NightEvent } from '../domain/types';
import { DEFAULT_SETTINGS } from '../domain/types';
import type { BackupFile } from '../logic/backup';

type Param = string | number | null;

export interface SqlDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: Param[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: Param[]): Promise<T[]>;
  withTransactionAsync(fn: () => Promise<void>): Promise<void>;
}

type Row = Record<string, Param>;

interface TableSpec<T> {
  table: string;
  /** [property, column] */
  fields: [keyof T & string, string][];
}

const BABY: TableSpec<Baby> = {
  table: 'babies',
  fields: [
    ['id', 'id'], ['name', 'name'], ['birthDate', 'birth_date'], ['feedingType', 'feeding_type'],
    ['usualWakeTime', 'usual_wake_time'], ['usualBedtime', 'usual_bedtime'], ['notes', 'notes'],
    ['createdAt', 'created_at'], ['updatedAt', 'updated_at'], ['deletedAt', 'deleted_at'],
  ],
};
const NAP: TableSpec<Nap> = {
  table: 'naps',
  fields: [
    ['id', 'id'], ['babyId', 'baby_id'], ['start', 'start_at'], ['end', 'end_at'], ['method', 'method'],
    ['difficulty', 'difficulty'], ['note', 'note'], ['dayKey', 'day_key'],
    ['createdAt', 'created_at'], ['updatedAt', 'updated_at'], ['deletedAt', 'deleted_at'],
  ],
};
const NIGHT: TableSpec<Night> = {
  table: 'nights',
  fields: [
    ['id', 'id'], ['babyId', 'baby_id'], ['nightKey', 'night_key'], ['bedtime', 'bedtime'], ['wakeTime', 'wake_time'],
    ['method', 'method'], ['difficulty', 'difficulty'], ['note', 'note'],
    ['createdAt', 'created_at'], ['updatedAt', 'updated_at'], ['deletedAt', 'deleted_at'],
  ],
};
const EVENT: TableSpec<NightEvent> = {
  table: 'night_events',
  fields: [
    ['id', 'id'], ['babyId', 'baby_id'], ['nightId', 'night_id'], ['type', 'type'], ['start', 'start_at'], ['end', 'end_at'],
    ['feedingKind', 'feeding_kind'], ['backToSleepMethod', 'back_to_sleep_method'], ['note', 'note'],
    ['createdAt', 'created_at'], ['updatedAt', 'updated_at'], ['deletedAt', 'deleted_at'],
  ],
};

const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS babies (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    birth_date TEXT NOT NULL,
    feeding_type TEXT NOT NULL,
    usual_wake_time TEXT NOT NULL,
    usual_bedtime TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS naps (
    id TEXT PRIMARY KEY NOT NULL,
    baby_id TEXT NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER,
    method TEXT,
    difficulty TEXT,
    note TEXT NOT NULL DEFAULT '',
    day_key TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_naps_baby_day ON naps (baby_id, day_key);
  CREATE TABLE IF NOT EXISTS nights (
    id TEXT PRIMARY KEY NOT NULL,
    baby_id TEXT NOT NULL,
    night_key TEXT NOT NULL,
    bedtime INTEGER,
    wake_time INTEGER,
    method TEXT,
    difficulty TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_nights_baby_key ON nights (baby_id, night_key);
  CREATE TABLE IF NOT EXISTS night_events (
    id TEXT PRIMARY KEY NOT NULL,
    baby_id TEXT NOT NULL,
    night_id TEXT NOT NULL,
    type TEXT NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER,
    feeding_kind TEXT,
    back_to_sleep_method TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_events_night ON night_events (night_id);
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

function toRow<T>(spec: TableSpec<T>, obj: T): Param[] {
  return spec.fields.map(([prop]) => {
    const v = (obj as Record<string, unknown>)[prop];
    return v === undefined ? null : (v as Param);
  });
}

function fromRow<T>(spec: TableSpec<T>, row: Row): T {
  const out: Record<string, unknown> = {};
  for (const [prop, col] of spec.fields) out[prop] = row[col];
  return out as T;
}

export class Repository {
  constructor(private db: SqlDb) {}

  async migrate(): Promise<void> {
    await this.db.execAsync('PRAGMA journal_mode = WAL;');
    const [{ user_version }] = await this.db.getAllAsync<{ user_version: number }>('PRAGMA user_version', []);
    for (let v = user_version; v < MIGRATIONS.length; v++) {
      await this.db.withTransactionAsync(async () => {
        await this.db.execAsync(MIGRATIONS[v]);
        await this.db.execAsync(`PRAGMA user_version = ${v + 1}`);
      });
    }
  }

  private async upsert<T>(spec: TableSpec<T>, obj: T): Promise<void> {
    const cols = spec.fields.map(([, c]) => c);
    const sql = `INSERT OR REPLACE INTO ${spec.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    await this.db.runAsync(sql, toRow(spec, obj));
  }

  private async selectWhere<T>(spec: TableSpec<T>, where: string, params: Param[]): Promise<T[]> {
    const rows = await this.db.getAllAsync<Row>(`SELECT * FROM ${spec.table} WHERE ${where}`, params);
    return rows.map((r) => fromRow(spec, r));
  }

  // --- babies
  listBabies(): Promise<Baby[]> {
    return this.selectWhere(BABY, 'deleted_at IS NULL ORDER BY created_at', []);
  }
  saveBaby(b: Baby) {
    return this.upsert(BABY, b);
  }

  // --- sleep data
  async loadBabyData(babyId: string): Promise<BabyData> {
    const [naps, nights, nightEvents] = await Promise.all([
      this.selectWhere(NAP, 'baby_id = ? AND deleted_at IS NULL ORDER BY start_at', [babyId]),
      this.selectWhere(NIGHT, 'baby_id = ? AND deleted_at IS NULL ORDER BY night_key', [babyId]),
      this.selectWhere(EVENT, 'baby_id = ? AND deleted_at IS NULL ORDER BY start_at', [babyId]),
    ]);
    return { naps, nights, nightEvents };
  }
  saveNap(n: Nap) {
    return this.upsert(NAP, n);
  }
  saveNight(n: Night) {
    return this.upsert(NIGHT, n);
  }
  saveNightEvent(e: NightEvent) {
    return this.upsert(EVENT, e);
  }
  /** Save several records atomically. */
  async saveMany(items: { naps?: Nap[]; nights?: Night[]; events?: NightEvent[] }): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      for (const n of items.naps ?? []) await this.upsert(NAP, n);
      for (const n of items.nights ?? []) await this.upsert(NIGHT, n);
      for (const e of items.events ?? []) await this.upsert(EVENT, e);
    });
  }

  // --- settings
  async loadSettings(): Promise<AppSettings> {
    const rows = await this.db.getAllAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', ['app']);
    if (!rows.length) return structuredCloneSettings(DEFAULT_SETTINGS);
    try {
      const parsed = JSON.parse(rows[0].value) as Partial<AppSettings>;
      return {
        activeBabyId: parsed.activeBabyId ?? null,
        notifications: { ...DEFAULT_SETTINGS.notifications, ...parsed.notifications },
        calculator: { ...DEFAULT_SETTINGS.calculator, ...parsed.calculator, customWindows: { ...parsed.calculator?.customWindows } },
      };
    } catch {
      return structuredCloneSettings(DEFAULT_SETTINGS);
    }
  }
  async saveSettings(s: AppSettings): Promise<void> {
    await this.db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['app', JSON.stringify(s)]);
  }

  // --- backup
  async exportAll(): Promise<Omit<BackupFile, 'format' | 'version' | 'exportedAt'>> {
    const [babies, naps, nights, nightEvents, settings] = await Promise.all([
      this.selectWhere(BABY, '1 = 1', []),
      this.selectWhere(NAP, '1 = 1', []),
      this.selectWhere(NIGHT, '1 = 1', []),
      this.selectWhere(EVENT, '1 = 1', []),
      this.loadSettings(),
    ]);
    return { babies, naps, nights, nightEvents, settings };
  }

  /**
   * Merge a backup: a record is written when it is new, or when the backup's
   * copy is at least as recent (updatedAt) as the local one. Never loses newer local edits.
   */
  async importBackup(backup: BackupFile): Promise<{ written: number; skipped: number }> {
    let written = 0;
    let skipped = 0;
    await this.db.withTransactionAsync(async () => {
      const merge = async <T extends { id: string; updatedAt: number }>(spec: TableSpec<T>, items: T[]) => {
        for (const item of items) {
          const existing = await this.db.getAllAsync<{ updated_at: number }>(`SELECT updated_at FROM ${spec.table} WHERE id = ?`, [item.id]);
          if (existing.length && existing[0].updated_at > item.updatedAt) {
            skipped++;
            continue;
          }
          await this.upsert(spec, item);
          written++;
        }
      };
      await merge(BABY, backup.babies);
      await merge(NAP, backup.naps);
      await merge(NIGHT, backup.nights);
      await merge(EVENT, backup.nightEvents);
    });
    return { written, skipped };
  }

  /** Permanently remove a baby and all its records. */
  async purgeBaby(babyId: string): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync('DELETE FROM night_events WHERE baby_id = ?', [babyId]);
      await this.db.runAsync('DELETE FROM nights WHERE baby_id = ?', [babyId]);
      await this.db.runAsync('DELETE FROM naps WHERE baby_id = ?', [babyId]);
      await this.db.runAsync('DELETE FROM babies WHERE id = ?', [babyId]);
    });
  }
}

function structuredCloneSettings(s: AppSettings): AppSettings {
  return JSON.parse(JSON.stringify(s)) as AppSettings;
}
