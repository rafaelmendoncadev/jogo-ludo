import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.js';

export type AppDatabase = BetterSQLite3Database<typeof schema>;

let sqliteInstance: Database.Database | null = null;
let drizzleInstance: AppDatabase | null = null;
let activeDbPath: string | null = null;

export function getDbPath(): string {
  const configured = process.env.LUDO_DB_PATH?.trim();
  if (configured) {
    return configured === ':memory:' ? ':memory:' : path.resolve(configured);
  }
  return path.resolve(process.cwd(), 'data', 'ludo.sqlite');
}

export function getBackupsDir(): string {
  const dbPath = getDbPath();
  if (dbPath === ':memory:') {
    return path.resolve(process.cwd(), 'data', 'backups');
  }
  return path.join(path.dirname(dbPath), 'backups');
}

function ensureDirectoryForFile(filePath: string): void {
  if (filePath === ':memory:') return;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function configurePragmas(sqlite: Database.Database): void {
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('busy_timeout = 5000');
}

export function getSqlite(): Database.Database {
  const targetPath = getDbPath();
  if (sqliteInstance && activeDbPath === targetPath) {
    return sqliteInstance;
  }

  if (sqliteInstance) {
    closeDatabase();
  }

  ensureDirectoryForFile(targetPath);
  const sqlite = new Database(targetPath);
  configurePragmas(sqlite);

  sqliteInstance = sqlite;
  drizzleInstance = drizzle(sqlite, { schema });
  activeDbPath = targetPath;
  return sqliteInstance;
}

export function getDb(): AppDatabase {
  getSqlite();
  if (!drizzleInstance) {
    throw new Error('Failed to initialize Drizzle database instance.');
  }
  return drizzleInstance;
}

export function checkpointDatabase(): void {
  if (!sqliteInstance) return;
  try {
    sqliteInstance.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore checkpoint errors for in-memory or already closed handles.
  }
}

export function closeDatabase(): void {
  if (!sqliteInstance) return;
  checkpointDatabase();
  sqliteInstance.close();
  sqliteInstance = null;
  drizzleInstance = null;
  activeDbPath = null;
}

export function reopenDatabase(): AppDatabase {
  closeDatabase();
  return getDb();
}
