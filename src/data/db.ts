import * as SQLite from 'expo-sqlite';
import { Repository, SqlDb } from './repository';

export const DATABASE_NAME = 'babaalvas.db';

let repoPromise: Promise<Repository> | null = null;

/** Opens (once) the on-device SQLite database and runs migrations. */
export function getRepository(): Promise<Repository> {
  if (!repoPromise) {
    repoPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      const adapter: SqlDb = {
        execAsync: (sql) => db.execAsync(sql),
        runAsync: (sql, params) => db.runAsync(sql, params),
        getAllAsync: <T,>(sql: string, params: (string | number | null)[]) => db.getAllAsync<T>(sql, params),
        withTransactionAsync: (fn) => db.withTransactionAsync(fn),
      };
      const repo = new Repository(adapter);
      await repo.migrate();
      return repo;
    })().catch((e) => {
      repoPromise = null;
      throw e;
    });
  }
  return repoPromise;
}

export function databaseLocation(): string {
  return `${SQLite.defaultDatabaseDirectory}/${DATABASE_NAME}`;
}
