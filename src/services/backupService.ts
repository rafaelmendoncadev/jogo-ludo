import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  checkpointDatabase,
  closeDatabase,
  ensureDefaultSettings,
  getBackupsDir,
  getDbPath,
  getSqlite,
  migrateDatabase,
  reopenDatabase,
} from '../database/index.js';
import type { BackupInfo } from '../types/index.js';
import { HttpError } from './errors.js';

const SQLITE_MAGIC_HEADER = Buffer.from('SQLite format 3\0', 'ascii');
const REQUIRED_TABLES = [
  'players',
  'games',
  'game_players',
  'pieces',
  'moves',
  'statistics',
  'settings',
] as const;

function ensureBackupsDir(): string {
  const dir = getBackupsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function buildBackupFilename(prefix = 'ludo-backup'): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${prefix}-${stamp}.sqlite`;
}

export async function createBackup(prefix = 'ludo-backup'): Promise<BackupInfo> {
  const backupsDir = ensureBackupsDir();
  const filename = buildBackupFilename(prefix);
  const destPath = path.join(backupsDir, filename);

  const sqlite = getSqlite();
  checkpointDatabase();
  await sqlite.backup(destPath);

  const stat = fs.statSync(destPath);
  return {
    filename,
    path: destPath,
    sizeBytes: stat.size,
    createdAt: stat.birthtime.toISOString(),
  };
}

export function listBackups(): BackupInfo[] {
  const backupsDir = ensureBackupsDir();
  const entries = fs.readdirSync(backupsDir, { withFileTypes: true });
  const backups: BackupInfo[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.sqlite')) continue;
    const fullPath = path.join(backupsDir, entry.name);
    const stat = fs.statSync(fullPath);
    backups.push({
      filename: entry.name,
      path: fullPath,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    });
  }

  return backups.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getBackupFilePath(filename: string): string {
  if (!filename || path.basename(filename) !== filename || !filename.endsWith('.sqlite')) {
    throw new HttpError(400, 'Nome de arquivo de backup inválido.');
  }
  const backupsDir = ensureBackupsDir();
  const resolved = path.join(backupsDir, filename);
  if (!fs.existsSync(resolved)) {
    throw new HttpError(404, 'Arquivo de backup não encontrado.');
  }
  return resolved;
}

export async function createLiveSnapshotBuffer(): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const sqlite = getSqlite();
  checkpointDatabase();
  const tempPath = path.join(
    os.tmpdir(),
    `ludo-snapshot-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`
  );
  try {
    await sqlite.backup(tempPath);
    const buffer = fs.readFileSync(tempPath);
    return {
      filename: buildBackupFilename('ludo-clube'),
      buffer,
    };
  } finally {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  }
}

export function validateSqliteBackupBuffer(buffer: Buffer): void {
  if (!Buffer.isBuffer(buffer) || buffer.length < 100) {
    throw new HttpError(400, 'Arquivo inválido: tamanho insuficiente para banco SQLite.');
  }

  const header = buffer.subarray(0, SQLITE_MAGIC_HEADER.length);
  if (!header.equals(SQLITE_MAGIC_HEADER)) {
    throw new HttpError(
      400,
      'Arquivo inválido: assinatura SQLite ("SQLite format 3") não encontrada.'
    );
  }

  const tempPath = path.join(
    os.tmpdir(),
    `ludo-validate-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`
  );

  try {
    fs.writeFileSync(tempPath, buffer);
    const testDb = new Database(tempPath, { readonly: true, fileMustExist: true });
    try {
      const tableRows = testDb
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as Array<{ name: string }>;
      const existingTables = new Set(tableRows.map((row) => row.name));
      const missingTables = REQUIRED_TABLES.filter(
        (required) => !existingTables.has(required)
      );
      if (missingTables.length > 0) {
        throw new HttpError(
          400,
          `Banco SQLite incompatível. Tabelas ausentes: ${missingTables.join(', ')}.`
        );
      }
    } finally {
      testDb.close();
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'Não foi possível ler ou validar o arquivo SQLite enviado.');
  } finally {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  }
}

export async function restoreBackupFromBuffer(buffer: Buffer): Promise<{
  safetyBackup: BackupInfo | null;
  restoredAt: string;
}> {
  validateSqliteBackupBuffer(buffer);

  const dbPath = getDbPath();
  if (dbPath === ':memory:') {
    throw new HttpError(400, 'Restauração não suportada em banco em memória.');
  }

  let safetyBackup: BackupInfo | null = null;
  if (fs.existsSync(dbPath)) {
    safetyBackup = await createBackup('ludo-pre-restore');
  }

  closeDatabase();

  try {
    const walPath = `${dbPath}-wal`;
    const shmPath = `${dbPath}-shm`;
    if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
    if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);

    const tempWritePath = `${dbPath}.restore-tmp`;
    fs.writeFileSync(tempWritePath, buffer);
    fs.renameSync(tempWritePath, dbPath);

    reopenDatabase();
    migrateDatabase();
    ensureDefaultSettings();
  } catch (err) {
    reopenDatabase();
    throw err;
  }

  return {
    safetyBackup,
    restoredAt: new Date().toISOString(),
  };
}

export async function restoreBackupFromFile(filename: string): Promise<{
  safetyBackup: BackupInfo | null;
  restoredAt: string;
  restoredFilename: string;
}> {
  const filePath = getBackupFilePath(filename);
  const buffer = fs.readFileSync(filePath);
  const result = await restoreBackupFromBuffer(buffer);
  return {
    ...result,
    restoredFilename: filename,
  };
}
