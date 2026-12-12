import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  closeDatabase,
  getDb,
  migrateDatabase,
  pieces,
  reopenDatabase,
  seedDatabase,
} from '../src/database/index.js';
import { and, eq } from 'drizzle-orm';
import { createApp } from '../src/api/server.js';
import type express from 'express';

describe('SQLite persistence & Express REST API', () => {
  let tempDir: string;
  let dbPath: string;
  let app: express.Express;

  beforeAll(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ludo-persistence-test-'));
    dbPath = path.join(tempDir, 'test-ludo.sqlite');
    process.env.LUDO_DB_PATH = dbPath;

    closeDatabase();
    migrateDatabase();
    const seedRes = seedDatabase();
    expect(seedRes.seeded).toBe(true);
    // Second call must be idempotent
    expect(seedDatabase().seeded).toBe(false);

    app = createApp();
  });

  afterAll(() => {
    closeDatabase();
    delete process.env.LUDO_DB_PATH;
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('GET /api/health reports ok with configured temp dbPath', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.dbPath).toBe(dbPath);
  });

  it('CRUD /api/players creates, updates, lists, and deletes players', async () => {
    const initialList = await request(app).get('/api/players').expect(200);
    expect(initialList.body.length).toBe(4);
    expect(initialList.body.map((p: { name: string }) => p.name)).toEqual([
      'Rafael',
      'Marina',
      'Lucas',
      'Beatriz',
    ]);

    await request(app).post('/api/players').send({ name: '   ' }).expect(400);

    const created = await request(app)
      .post('/api/players')
      .send({
        name: 'Camila',
        avatar: 'star',
        preferredColor: 'blue',
      })
      .expect(201);

    expect(created.body.name).toBe('Camila');
    expect(created.body.preferredColor).toBe('blue');
    expect(created.body.avatarColor).toBe('blue');
    expect(created.body.isHuman).toBe(true);

    const updated = await request(app)
      .put(`/api/players/${created.body.id}`)
      .send({ name: 'Camila S.', preferredColor: 'yellow' })
      .expect(200);

    expect(updated.body.name).toBe('Camila S.');
    expect(updated.body.preferredColor).toBe('yellow');
    expect(updated.body.avatarColor).toBe('yellow');

    await request(app).delete(`/api/players/${created.body.id}`).expect(200);
    await request(app).get(`/api/players/${created.body.id}`).expect(404);
  });

  it('persists game creation, roll, move, pause, DB reopen reload, resume, and moves history', async () => {
    const playersRes = await request(app).get('/api/players').expect(200);
    const rafael = playersRes.body[0];
    const marina = playersRes.body[1];

    const createdGame = await request(app)
      .post('/api/games')
      .send({
        mode: 'local_multiplayer',
        players: [
          {
            playerId: rafael.id,
            name: rafael.name,
            avatar: rafael.avatar,
            color: 'red',
            isAi: false,
          },
          {
            playerId: marina.id,
            name: marina.name,
            avatar: marina.avatar,
            color: 'yellow',
            isAi: false,
          },
        ],
      })
      .expect(201);

    const gameId = createdGame.body.game.id;
    expect(createdGame.body.game.status).toBe('in_progress');
    expect(createdGame.body.pieces).toHaveLength(8);

    const activeRes = await request(app).get('/api/games/active').expect(200);
    expect(activeRes.body.id).toBe(gameId);

    // Roll 6 for red -> can exit base
    const rollRes = await request(app)
      .post(`/api/games/${gameId}/roll`)
      .send({ diceValue: 6 })
      .expect(200);

    expect(rollRes.body.diceValue).toBe(6);
    expect(rollRes.body.turnPhase).toBe('waiting_move');
    expect(rollRes.body.validMoves).toHaveLength(4);

    // Move piece 0 out of base
    const moveRes = await request(app)
      .post(`/api/games/${gameId}/move`)
      .send({ pieceIndex: 0 })
      .expect(200);

    expect(moveRes.body.grantsExtraTurn).toBe(true);
    expect(moveRes.body.move.moveType).toBe('exit_base');
    const redPiece0 = moveRes.body.state.pieces.find(
      (p: { color: string; pieceIndex: number }) =>
        p.color === 'red' && p.pieceIndex === 0
    );
    expect(redPiece0.status).toBe('active');
    expect(redPiece0.position).toBe(0);

    // Pause match with elapsed duration
    const pauseRes = await request(app)
      .post(`/api/games/${gameId}/pause`)
      .send({ durationSeconds: 127 })
      .expect(200);
    expect(pauseRes.body.game.status).toBe('paused');
    expect(pauseRes.body.game.durationSeconds).toBe(127);

    // Reopen SQLite database completely to verify persistence across process restarts
    reopenDatabase();

    const reloaded = await request(app).get(`/api/games/${gameId}`).expect(200);
    expect(reloaded.body.game.status).toBe('paused');
    expect(reloaded.body.game.durationSeconds).toBe(127);
    const reloadedPiece0 = reloaded.body.pieces.find(
      (p: { color: string; pieceIndex: number }) =>
        p.color === 'red' && p.pieceIndex === 0
    );
    expect(reloadedPiece0.status).toBe('active');
    expect(reloadedPiece0.position).toBe(0);

    const movesRes = await request(app)
      .get(`/api/games/${gameId}/moves`)
      .expect(200);
    expect(movesRes.body).toHaveLength(1);
    expect(movesRes.body[0].moveType).toBe('exit_base');

    // Resume and restart
    const resumed = await request(app)
      .post(`/api/games/${gameId}/resume`)
      .expect(200);
    expect(resumed.body.game.status).toBe('in_progress');

    const restarted = await request(app)
      .post(`/api/games/${gameId}/restart`)
      .expect(200);
    expect(restarted.body.game.turnNumber).toBe(1);
    expect(restarted.body.pieces.every((p: { status: string }) => p.status === 'base')).toBe(
      true
    );

    const abandoned = await request(app)
      .post(`/api/games/${gameId}/abandon`)
      .send({ durationSeconds: 45 })
      .expect(200);
    expect(abandoned.body.game.status).toBe('abandoned');
    expect(abandoned.body.game.durationSeconds).toBe(45);
  });

  it('executes bot moves via /api/games/:id/bot-move', async () => {
    const playersRes = await request(app).get('/api/players').expect(200);
    const human = playersRes.body[0];

    const gameRes = await request(app)
      .post('/api/games')
      .send({
        mode: 'vs_ai',
        players: [
          {
            playerId: human.id,
            name: human.name,
            color: 'red',
            isAi: false,
          },
          {
            name: 'Bot Teste',
            color: 'green',
            isAi: true,
            aiDifficulty: 'hard',
          },
        ],
      })
      .expect(201);

    const gameId = gameRes.body.game.id;

    // Human rolls 1 -> no valid moves -> auto-advances to green bot
    const humanRoll = await request(app)
      .post(`/api/games/${gameId}/roll`)
      .send({ diceValue: 1 })
      .expect(200);
    expect(humanRoll.body.autoAdvanced).toBe(true);
    expect(humanRoll.body.state.game.currentTurnColor).toBe('green');

    // Bot rolls 6 and moves
    const botRoll = await request(app)
      .post(`/api/games/${gameId}/roll`)
      .send({ diceValue: 6 })
      .expect(200);
    expect(botRoll.body.validMoves).toHaveLength(4);

    const botMove = await request(app)
      .post(`/api/games/${gameId}/bot-move`)
      .expect(200);
    expect(botMove.body.move.playerColor).toBe('green');
    expect(botMove.body.move.moveType).toBe('exit_base');

    await request(app).post(`/api/games/${gameId}/abandon`).expect(200);
  });

  it('updates statistics when a game finishes', async () => {
    const p1 = (
      await request(app)
        .post('/api/players')
        .send({ name: 'Campeao', preferredColor: 'red' })
        .expect(201)
    ).body;
    const p2 = (
      await request(app)
        .post('/api/players')
        .send({ name: 'Desafiante', preferredColor: 'yellow' })
        .expect(201)
    ).body;

    const created = await request(app)
      .post('/api/games')
      .send({
        mode: 'local_multiplayer',
        players: [
          { playerId: p1.id, name: p1.name, color: 'red', isAi: false },
          { playerId: p2.id, name: p2.name, color: 'yellow', isAi: false },
        ],
      })
      .expect(201);

    const gameId = created.body.game.id;

    // Fast-forward red pieces directly in DB: 3 finished, 1 at home_stretch pos 4 (1 step from goal)
    const db = getDb();
    for (const idx of [0, 1, 2]) {
      db.update(pieces)
        .set({ status: 'finished', currentPosition: 5, stepsWalked: 56 })
        .where(
          and(
            eq(pieces.gameId, gameId),
            eq(pieces.color, 'red'),
            eq(pieces.pieceNumber, idx)
          )
        )
        .run();
    }
    db.update(pieces)
      .set({ status: 'home_stretch', currentPosition: 4, stepsWalked: 55 })
      .where(
        and(
          eq(pieces.gameId, gameId),
          eq(pieces.color, 'red'),
          eq(pieces.pieceNumber, 3)
        )
      )
      .run();

    await request(app)
      .post(`/api/games/${gameId}/duration`)
      .send({ durationSeconds: 320 })
      .expect(200);

    await request(app)
      .post(`/api/games/${gameId}/roll`)
      .send({ diceValue: 1 })
      .expect(200);

    const finishMove = await request(app)
      .post(`/api/games/${gameId}/move`)
      .send({ pieceIndex: 3 })
      .expect(200);

    expect(finishMove.body.gameFinished).toBe(true);
    expect(finishMove.body.winnerColor).toBe('red');
    expect(finishMove.body.state.game.status).toBe('finished');

    const p1Stats = await request(app)
      .get(`/api/stats/players/${p1.id}`)
      .expect(200);
    expect(p1Stats.body.gamesPlayed).toBe(1);
    expect(p1Stats.body.gamesWon).toBe(1);
    expect(p1Stats.body.winRate).toBe(100);
    expect(p1Stats.body.currentWinStreak).toBe(1);
    expect(p1Stats.body.bestWinStreak).toBe(1);

    const p2Stats = await request(app)
      .get(`/api/stats/players/${p2.id}`)
      .expect(200);
    expect(p2Stats.body.gamesPlayed).toBe(1);
    expect(p2Stats.body.gamesLost).toBe(1);
    expect(p2Stats.body.currentWinStreak).toBe(0);

    const summary = await request(app).get('/api/stats/summary').expect(200);
    expect(summary.body.finishedGames).toBeGreaterThanOrEqual(3);
    expect(summary.body.leaderboard.length).toBeGreaterThanOrEqual(6);
  });

  it('persists settings updates and creates/validates/restores SQLite backups', async () => {
    const initialSettings = await request(app).get('/api/settings').expect(200);
    expect(initialSettings.body.soundEnabled).toBe(true);
    expect(initialSettings.body.aiSpeed).toBe('normal');

    const updatedSettings = await request(app)
      .put('/api/settings')
      .send({
        soundEnabled: false,
        soundVolume: 0.45,
        aiSpeed: 'fast',
        autoMoveSingle: true,
      })
      .expect(200);

    expect(updatedSettings.body.soundEnabled).toBe(false);
    expect(updatedSettings.body.soundVolume).toBe(0.45);
    expect(updatedSettings.body.aiSpeed).toBe('fast');
    expect(updatedSettings.body.autoMoveSingle).toBe(true);

    // Create backup before adding a marker player
    const backup = await request(app).post('/api/backup/create').expect(201);
    expect(backup.body.filename).toMatch(/^ludo-backup-.*\.sqlite$/);
    expect(backup.body.sizeBytes).toBeGreaterThan(1000);

    const listRes = await request(app).get('/api/backup/list').expect(200);
    expect(listRes.body.some((b: { filename: string }) => b.filename === backup.body.filename)).toBe(
      true
    );

    // Download snapshot
    const downloadRes = await request(app)
      .get(`/api/backup/download?filename=${encodeURIComponent(backup.body.filename)}`)
      .expect(200);
    expect(Buffer.isBuffer(downloadRes.body)).toBe(true);
    expect(downloadRes.body.subarray(0, 15).toString('ascii')).toBe('SQLite format 3');

    // Add a marker player after backup
    const marker = await request(app)
      .post('/api/players')
      .send({ name: 'TempMarkerPlayer', preferredColor: 'green' })
      .expect(201);

    // Reject invalid non-SQLite payload
    await request(app)
      .post('/api/backup/restore')
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from('not-a-sqlite-file'))
      .expect(400);

    // Reject valid SQLite file missing Ludo tables
    const invalidSqlitePath = path.join(tempDir, 'empty.sqlite');
    const emptyDb = new Database(invalidSqlitePath);
    emptyDb.exec('CREATE TABLE foo (id INTEGER PRIMARY KEY);');
    emptyDb.close();
    const emptySqliteBuffer = fs.readFileSync(invalidSqlitePath);

    await request(app)
      .post('/api/backup/restore')
      .set('Content-Type', 'application/octet-stream')
      .send(emptySqliteBuffer)
      .expect(400);

    // Restore valid backup via binary upload -> marker player should be gone!
    const restoreRes = await request(app)
      .post('/api/backup/restore')
      .set('Content-Type', 'application/octet-stream')
      .send(downloadRes.body)
      .expect(200);
    expect(restoreRes.body.safetyBackup).not.toBeNull();

    await request(app).get(`/api/players/${marker.body.id}`).expect(404);
    const restoredSettings = await request(app).get('/api/settings').expect(200);
    expect(restoredSettings.body.soundVolume).toBe(0.45);
    expect(restoredSettings.body.aiSpeed).toBe('fast');
  });
});
