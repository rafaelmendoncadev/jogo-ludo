import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createBackup,
  createGame,
  createPlayer,
  executeBotMove,
  executeMove,
  getActiveGame,
  getGame,
  getHealth,
  getSettings,
  getStatsSummary,
  listBackups,
  listGames,
  listPlayers,
  pauseGame,
  resetAdapterInitialization,
  restoreBackupByFilename,
  resumeGame,
  rollDice,
  updateSettings,
  type AndroidSqliteBridge,
} from '../src/api/localSqliteAdapter.ts';

function createBetterSqliteBridge(dbFile: string): AndroidSqliteBridge {
  const backupsDir = path.join(path.dirname(dbFile), 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });
  let sqlite = new Database(dbFile);
  sqlite.pragma('foreign_keys = ON');

  return {
    query(sql: string, paramsJson: string): string {
      try {
        const params = JSON.parse(paramsJson) as unknown[];
        const rows = sqlite.prepare(sql).all(...params);
        return JSON.stringify({ ok: true, rows });
      } catch (err) {
        return JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },
    exec(sql: string, paramsJson: string): string {
      try {
        const params = JSON.parse(paramsJson) as unknown[];
        const info = sqlite.prepare(sql).run(...params);
        return JSON.stringify({ ok: true, data: { changes: info.changes } });
      } catch (err) {
        return JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },
    runTransaction(operationsJson: string): string {
      try {
        const ops = JSON.parse(operationsJson) as Array<{
          sql: string;
          params: unknown[];
        }>;
        const tx = sqlite.transaction(() => {
          for (const op of ops) {
            if (op.params && op.params.length > 0) {
              sqlite.prepare(op.sql).run(...op.params);
            } else {
              sqlite.exec(op.sql);
            }
          }
        });
        tx();
        return JSON.stringify({ ok: true, data: true });
      } catch (err) {
        return JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },
    getDbPath(): string {
      return dbFile;
    },
    createBackup(): string {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `ludo-android-backup-${stamp}.sqlite`;
      const dest = path.join(backupsDir, filename);
      sqlite.pragma('wal_checkpoint(TRUNCATE)');
      fs.copyFileSync(dbFile, dest);
      const stat = fs.statSync(dest);
      return JSON.stringify({
        ok: true,
        data: {
          filename,
          path: dest,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        },
      });
    },
    listBackups(): string {
      const files = fs
        .readdirSync(backupsDir)
        .filter((f) => f.endsWith('.sqlite'))
        .map((filename) => {
          const full = path.join(backupsDir, filename);
          const stat = fs.statSync(full);
          return {
            filename,
            path: full,
            sizeBytes: stat.size,
            createdAt: stat.mtime.toISOString(),
          };
        });
      return JSON.stringify({ ok: true, data: files });
    },
    restoreBackup(filename: string): string {
      const src = path.join(backupsDir, filename);
      sqlite.close();
      fs.copyFileSync(src, dbFile);
      sqlite = new Database(dbFile);
      sqlite.pragma('foreign_keys = ON');
      return JSON.stringify({
        ok: true,
        data: {
          safetyBackup: null,
          restoredAt: new Date().toISOString(),
          restoredFilename: filename,
        },
      });
    },
    restoreBackupBase64(base64: string): string {
      const buf = Buffer.from(base64, 'base64');
      sqlite.close();
      fs.writeFileSync(dbFile, buf);
      sqlite = new Database(dbFile);
      sqlite.pragma('foreign_keys = ON');
      return JSON.stringify({
        ok: true,
        data: {
          safetyBackup: null,
          restoredAt: new Date().toISOString(),
        },
      });
    },
    exportBackupBase64(filename: string): string {
      const target = filename ? path.join(backupsDir, filename) : dbFile;
      const buf = fs.readFileSync(target);
      return JSON.stringify({
        ok: true,
        data: {
          filename: filename || 'jogo-ludo.sqlite',
          base64: buf.toString('base64'),
        },
      });
    },
  };
}

describe('Android SQLite local adapter', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ludo-android-test-'));
    dbPath = path.join(tmpDir, 'ludo.sqlite');
    const bridge = createBetterSqliteBridge(dbPath);
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      __LUDO_ANDROID_SQLITE__: bridge,
    };
    resetAdapterInitialization();
  });

  afterAll(() => {
    resetAdapterInitialization();
    delete (globalThis as unknown as { window?: unknown }).window;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('seeds initial players, historical games, and settings on first access', async () => {
    const health = await getHealth();
    expect(health.status).toBe('ok');
    expect(health.dbPath).toBe(dbPath);

    const players = await listPlayers();
    expect(players.length).toBeGreaterThanOrEqual(4);

    const games = await listGames('finished');
    expect(games.length).toBe(2);

    const stats = await getStatsSummary();
    expect(stats.finishedGames).toBe(2);
    expect(stats.leaderboard.length).toBeGreaterThanOrEqual(4);
  });

  it('creates custom player, plays vs AI turns, pauses, resumes, and restores backup', async () => {
    const custom = await createPlayer({
      name: 'Android Tester',
      avatar: 'phoenix',
      preferredColor: 'red',
    });
    expect(custom.name).toBe('Android Tester');

    const snapshot = await createGame({
      mode: 'vs_ai',
      players: [
        { playerId: custom.id, name: custom.name, color: 'red', isAi: false },
        { name: 'Bot Médio', color: 'yellow', isAi: true, aiDifficulty: 'medium' },
      ],
    });
    expect(snapshot.game.status).toBe('in_progress');
    expect(snapshot.pieces).toHaveLength(8);

    const backup = await createBackup();
    const backups = await listBackups();
    expect(backups.some((b) => b.filename === backup.filename)).toBe(true);

    const roll6 = await rollDice(snapshot.game.id, 6);
    expect(roll6.validMoves).toHaveLength(4);

    const moveOut = await executeMove(snapshot.game.id, 0);
    expect(moveOut.grantsExtraTurn).toBe(true);

    const roll2 = await rollDice(snapshot.game.id, 2);
    expect(roll2.validMoves).toHaveLength(1);
    const move2 = await executeMove(snapshot.game.id, 0);
    expect(move2.state.game.currentTurnColor).toBe('yellow');

    const botRoll6 = await rollDice(snapshot.game.id, 6);
    expect(botRoll6.validMoves).toHaveLength(4);
    const botMoved = await executeBotMove(snapshot.game.id);
    expect(botMoved.move.playerColor).toBe('yellow');

    const paused = await pauseGame(snapshot.game.id, 35);
    expect(paused.game.status).toBe('paused');
    expect(paused.game.durationSeconds).toBe(35);

    const active = await getActiveGame();
    expect(active?.id).toBe(snapshot.game.id);

    const resumed = await resumeGame(snapshot.game.id);
    expect(resumed.game.status).toBe('in_progress');

    const updatedSettings = await updateSettings({ aiSpeed: 'fast', soundVolume: 0.5 });
    expect(updatedSettings.aiSpeed).toBe('fast');
    expect(updatedSettings.soundVolume).toBe(0.5);
    expect((await getSettings()).aiSpeed).toBe('fast');

    await restoreBackupByFilename(backup.filename);
    const restoredGame = await getGame(snapshot.game.id);
    expect(restoredGame.game.turnNumber).toBe(1);
  });
});
