/**
 * @jest-environment node
 *
 * Runs the real repository SQL against Node's built-in SQLite engine.
 */
import { DatabaseSync } from 'node:sqlite';
import { Repository, SqlDb } from '../repository';
import type { Baby } from '../../domain/types';
import { DEFAULT_SETTINGS } from '../../domain/types';
import { makeBackup } from '../../logic/backup';
import { nap, night, ev } from '../../test/helpers';

type P = string | number | null;

function nodeDb(file = ':memory:'): SqlDb & { raw: DatabaseSync } {
  const raw = new DatabaseSync(file);
  let depth = 0;
  return {
    raw,
    async execAsync(sql) { raw.exec(sql); },
    async runAsync(sql, params: P[]) { return raw.prepare(sql).run(...params); },
    async getAllAsync<T>(sql: string, params: P[]) { return raw.prepare(sql).all(...params) as T[]; },
    async withTransactionAsync(fn) {
      const sp = `sp${depth++}`;
      raw.exec(`SAVEPOINT ${sp}`);
      try { await fn(); raw.exec(`RELEASE ${sp}`); } catch (e) { raw.exec(`ROLLBACK TO ${sp}`); raw.exec(`RELEASE ${sp}`); throw e; } finally { depth--; }
    },
  };
}

const baby: Baby = {
  id: 'b1', name: 'Bence', birthDate: '2026-08-17', feedingType: 'mixed', usualWakeTime: '06:45', usualBedtime: '19:15',
  notes: 'Fehér zajjal alszik jól', createdAt: 1, updatedAt: 1, deletedAt: null,
};

describe('Repository (SQLite)', () => {
  test('migrates, saves and loads everything', async () => {
    const repo = new Repository(nodeDb());
    await repo.migrate();
    await repo.migrate(); // idempotent
    await repo.saveBaby(baby);
    const n = nap('2026-11-30 09:00', null, { method: 'carrier' });
    await repo.saveNap(n);
    await repo.saveNap({ ...n, end: n.start + 40 * 60000, updatedAt: 5 });
    const nt = night('2026-11-30', '2026-11-30 19:30', null);
    await repo.saveMany({ nights: [nt], events: [ev(nt.id, 'feeding', '2026-11-30 23:00', null, { feedingKind: 'comfort' })] });

    expect(await repo.listBabies()).toEqual([baby]);
    const data = await repo.loadBabyData('b1');
    expect(data.naps).toHaveLength(1);
    expect(data.naps[0].end).toBe(n.start + 40 * 60000);
    expect(data.naps[0].method).toBe('carrier');
    expect(data.nights[0]).toEqual(nt);
    expect(data.nightEvents[0].feedingKind).toBe('comfort');

    await repo.saveNap({ ...data.naps[0], deletedAt: 10, updatedAt: 10 });
    expect((await repo.loadBabyData('b1')).naps).toHaveLength(0);
  });

  test('data survives reopening the database file', async () => {
    const file = `${require('os').tmpdir()}/babaalvas-test-${Date.now()}.db`;
    const db1 = nodeDb(file);
    const r1 = new Repository(db1);
    await r1.migrate();
    await r1.saveBaby(baby);
    await r1.saveSettings({ ...DEFAULT_SETTINGS, activeBabyId: 'b1' });
    db1.raw.close();

    const r2 = new Repository(nodeDb(file));
    await r2.migrate();
    expect(await r2.listBabies()).toHaveLength(1);
    expect((await r2.loadSettings()).activeBabyId).toBe('b1');
    require('fs').rmSync(file, { force: true });
  });

  test('settings default and merge', async () => {
    const repo = new Repository(nodeDb());
    await repo.migrate();
    expect(await repo.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  test('backup import keeps newer local edits', async () => {
    const repo = new Repository(nodeDb());
    await repo.migrate();
    const n = nap('2026-11-30 09:00', '2026-11-30 10:00', { updatedAt: 100, note: 'helyi' });
    await repo.saveNap(n);
    const backup = makeBackup({
      babies: [baby],
      naps: [{ ...n, note: 'régi', updatedAt: 50 }, nap('2026-11-30 13:00', '2026-11-30 14:00', { updatedAt: 60 })],
      nights: [], nightEvents: [],
    }, 0);
    const res = await repo.importBackup(backup);
    expect(res).toEqual({ written: 2, skipped: 1 });
    const data = await repo.loadBabyData('b1');
    expect(data.naps).toHaveLength(2);
    expect(data.naps.find((x) => x.id === n.id)?.note).toBe('helyi');
  });

  test('purgeBaby removes all rows', async () => {
    const repo = new Repository(nodeDb());
    await repo.migrate();
    await repo.saveBaby(baby);
    await repo.saveNap(nap('2026-11-30 09:00', '2026-11-30 10:00'));
    await repo.purgeBaby('b1');
    expect(await repo.listBabies()).toHaveLength(0);
    expect((await repo.loadBabyData('b1')).naps).toHaveLength(0);
  });
});
