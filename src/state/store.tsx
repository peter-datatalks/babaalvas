import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings, Baby, BabyData } from '../domain/types';
import { DEFAULT_SETTINGS } from '../domain/types';
import { getRepository } from '../data/db';
import type { Repository } from '../data/repository';
import { applyChanges, ChangeSet } from '../logic/commands';
import { DataIndex, indexData } from '../logic/dayModel';
import type { BackupFile } from '../logic/backup';

const EMPTY: BabyData = { naps: [], nights: [], nightEvents: [] };

interface StoreValue {
  ready: boolean;
  error: string | null;
  babies: Baby[];
  baby: Baby | null;
  settings: AppSettings;
  data: BabyData;
  index: DataIndex;
  /** Persist a change set, then update memory. Throws if saving fails. */
  apply: (cs: ChangeSet) => Promise<void>;
  saveBaby: (b: Baby, makeActive?: boolean) => Promise<void>;
  selectBaby: (id: string) => Promise<void>;
  updateSettings: (fn: (s: AppSettings) => AppSettings) => Promise<void>;
  purgeActiveBaby: () => Promise<void>;
  importBackup: (b: BackupFile) => Promise<{ written: number; skipped: number }>;
  exportAll: () => ReturnType<Repository['exportAll']>;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const repoRef = useRef<Repository | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [babies, setBabies] = useState<Baby[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [data, setData] = useState<BabyData>(EMPTY);

  const loadFor = useCallback(async (repo: Repository, s: AppSettings) => {
    const list = await repo.listBabies();
    setBabies(list);
    const activeId = list.find((b) => b.id === s.activeBabyId)?.id ?? list[0]?.id ?? null;
    if (activeId !== s.activeBabyId) {
      s = { ...s, activeBabyId: activeId };
      await repo.saveSettings(s);
    }
    setSettings(s);
    setData(activeId ? await repo.loadBabyData(activeId) : EMPTY);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const repo = await getRepository();
        repoRef.current = repo;
        await loadFor(repo, await repo.loadSettings());
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [loadFor]);

  const repo = () => {
    if (!repoRef.current) throw new Error('Az adatbázis még nem áll készen.');
    return repoRef.current;
  };

  const apply = useCallback(async (cs: ChangeSet) => {
    await repo().saveMany(cs);
    setData((d) => applyChanges(d, cs));
  }, []);

  const saveBaby = useCallback(async (b: Baby, makeActive = false) => {
    const r = repo();
    await r.saveBaby(b);
    const s = makeActive ? { ...settings, activeBabyId: b.id } : settings;
    if (makeActive) await r.saveSettings(s);
    await loadFor(r, s);
  }, [settings, loadFor]);

  const selectBaby = useCallback(async (id: string) => {
    const r = repo();
    const s = { ...settings, activeBabyId: id };
    await r.saveSettings(s);
    await loadFor(r, s);
  }, [settings, loadFor]);

  const updateSettings = useCallback(async (fn: (s: AppSettings) => AppSettings) => {
    const next = fn(settings);
    await repo().saveSettings(next);
    setSettings(next);
  }, [settings]);

  const purgeActiveBaby = useCallback(async () => {
    const r = repo();
    if (settings.activeBabyId) await r.purgeBaby(settings.activeBabyId);
    await loadFor(r, { ...settings, activeBabyId: null });
  }, [settings, loadFor]);

  const importBackup = useCallback(async (b: BackupFile) => {
    const r = repo();
    const res = await r.importBackup(b);
    await loadFor(r, settings);
    return res;
  }, [settings, loadFor]);

  const exportAll = useCallback(() => repo().exportAll(), []);

  const index = useMemo(() => indexData(data), [data]);
  const baby = babies.find((b) => b.id === settings.activeBabyId) ?? null;

  const value: StoreValue = {
    ready, error, babies, baby, settings, data, index, apply, saveBaby, selectBaby, updateSettings, purgeActiveBaby, importBackup, exportAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
