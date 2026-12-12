import crypto from 'node:crypto';
import { count } from 'drizzle-orm';
import { getDb } from './db.js';
import {
  gamePlayers,
  games,
  moves,
  pieces,
  players,
  settings,
  statistics,
} from './schema.js';
import type { MoveType, PieceStatus, PlayerColor } from '../types/index.js';

export const DEFAULT_SETTING_ENTRIES: ReadonlyArray<{
  key: string;
  value: string;
}> = [
  { key: 'sound_enabled', value: 'true' },
  { key: 'sound_volume', value: '0.7' },
  { key: 'ai_speed', value: 'normal' },
  { key: 'default_triple_six_rule', value: 'cancel_turn' },
  { key: 'default_exact_finish', value: 'true' },
  { key: 'show_valid_move_hints', value: 'true' },
  { key: 'confirm_exit_game', value: 'true' },
  { key: 'auto_move_single', value: 'false' },
];

export function ensureDefaultSettings(): void {
  const db = getDb();
  for (const entry of DEFAULT_SETTING_ENTRIES) {
    db.insert(settings)
      .values({
        settingKey: entry.key,
        settingValue: entry.value,
      })
      .onConflictDoNothing({ target: settings.settingKey })
      .run();
  }
}

export function seedDatabase(): { seeded: boolean } {
  const db = getDb();
  ensureDefaultSettings();

  const existing = db.select({ total: count() }).from(players).get();
  if ((existing?.total ?? 0) > 0) {
    return { seeded: false };
  }

  const now = new Date();
  const daysAgo = (days: number, minutesOffset = 0) =>
    new Date(now.getTime() - days * 86_400_000 + minutesOffset * 60_000).toISOString();

  const rafaelId = crypto.randomUUID();
  const marinaId = crypto.randomUUID();
  const lucasId = crypto.randomUUID();
  const beatrizId = crypto.randomUUID();

  const botEasyId = crypto.randomUUID();
  const botMediumId = crypto.randomUUID();
  const botHardId = crypto.randomUUID();

  const playerCreatedAt = daysAgo(14);

  db.transaction((tx) => {
    tx.insert(players)
      .values([
        {
          id: rafaelId,
          name: 'Rafael',
          avatar: 'crown',
          preferredColor: 'red',
          avatarColor: 'red',
          isHuman: true,
          aiDifficulty: null,
          isSystemBot: false,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
        {
          id: marinaId,
          name: 'Marina',
          avatar: 'fox',
          preferredColor: 'green',
          avatarColor: 'green',
          isHuman: true,
          aiDifficulty: null,
          isSystemBot: false,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
        {
          id: lucasId,
          name: 'Lucas',
          avatar: 'owl',
          preferredColor: 'yellow',
          avatarColor: 'yellow',
          isHuman: true,
          aiDifficulty: null,
          isSystemBot: false,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
        {
          id: beatrizId,
          name: 'Beatriz',
          avatar: 'compass',
          preferredColor: 'blue',
          avatarColor: 'blue',
          isHuman: true,
          aiDifficulty: null,
          isSystemBot: false,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
        {
          id: botEasyId,
          name: 'Bot Brisa',
          avatar: 'shield',
          preferredColor: 'green',
          avatarColor: 'green',
          isHuman: false,
          aiDifficulty: 'easy',
          isSystemBot: true,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
        {
          id: botMediumId,
          name: 'Bot Estrategista',
          avatar: 'knight',
          preferredColor: 'yellow',
          avatarColor: 'yellow',
          isHuman: false,
          aiDifficulty: 'medium',
          isSystemBot: true,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
        {
          id: botHardId,
          name: 'Bot Mestre',
          avatar: 'dragon',
          preferredColor: 'blue',
          avatarColor: 'blue',
          isHuman: false,
          aiDifficulty: 'hard',
          isSystemBot: true,
          createdAt: playerCreatedAt,
          updatedAt: playerCreatedAt,
        },
      ])
      .run();

    // Historical Game 1: 4-player local match won by Rafael
    const game1Id = crypto.randomUUID();
    const g1Start = daysAgo(3, 0);
    const g1End = daysAgo(3, 19);

    tx.insert(games)
      .values({
        id: game1Id,
        gameMode: 'local_multiplayer',
        status: 'finished',
        playerCount: 4,
        currentPlayerId: rafaelId,
        currentTurnColor: 'red',
        turnNumber: 42,
        turnPhase: 'finished',
        lastDiceValue: 4,
        consecutiveSixes: 0,
        tripleSixRule: 'cancel_turn',
        exactFinishRequired: true,
        winnerId: rafaelId,
        winnerColor: 'red',
        winnerName: 'Rafael',
        durationSeconds: 1140,
        startedAt: g1Start,
        updatedAt: g1End,
        finishedAt: g1End,
      })
      .run();

    tx.insert(gamePlayers)
      .values([
        {
          id: crypto.randomUUID(),
          gameId: game1Id,
          playerId: rafaelId,
          name: 'Rafael',
          avatar: 'crown',
          color: 'red',
          position: 0,
          isComputer: false,
          aiDifficulty: null,
          isWinner: true,
          finishOrder: 1,
          finishedPieces: 4,
          capturesCount: 3,
          timesCaptured: 1,
          sixesRolled: 7,
        },
        {
          id: crypto.randomUUID(),
          gameId: game1Id,
          playerId: marinaId,
          name: 'Marina',
          avatar: 'fox',
          color: 'green',
          position: 1,
          isComputer: false,
          aiDifficulty: null,
          isWinner: false,
          finishOrder: null,
          finishedPieces: 2,
          capturesCount: 2,
          timesCaptured: 2,
          sixesRolled: 5,
        },
        {
          id: crypto.randomUUID(),
          gameId: game1Id,
          playerId: lucasId,
          name: 'Lucas',
          avatar: 'owl',
          color: 'yellow',
          position: 2,
          isComputer: false,
          aiDifficulty: null,
          isWinner: false,
          finishOrder: null,
          finishedPieces: 1,
          capturesCount: 1,
          timesCaptured: 2,
          sixesRolled: 4,
        },
        {
          id: crypto.randomUUID(),
          gameId: game1Id,
          playerId: beatrizId,
          name: 'Beatriz',
          avatar: 'compass',
          color: 'blue',
          position: 3,
          isComputer: false,
          aiDifficulty: null,
          isWinner: false,
          finishOrder: null,
          finishedPieces: 1,
          capturesCount: 1,
          timesCaptured: 2,
          sixesRolled: 3,
        },
      ])
      .run();

    const game1PiecesSpec: Array<{
      playerId: string;
      color: PlayerColor;
      pieceNumber: number;
      status: PieceStatus;
      pos: number;
      steps: number;
    }> = [
      // Red (all finished)
      { playerId: rafaelId, color: 'red', pieceNumber: 0, status: 'finished', pos: 5, steps: 56 },
      { playerId: rafaelId, color: 'red', pieceNumber: 1, status: 'finished', pos: 5, steps: 56 },
      { playerId: rafaelId, color: 'red', pieceNumber: 2, status: 'finished', pos: 5, steps: 56 },
      { playerId: rafaelId, color: 'red', pieceNumber: 3, status: 'finished', pos: 5, steps: 56 },
      // Green
      { playerId: marinaId, color: 'green', pieceNumber: 0, status: 'finished', pos: 5, steps: 56 },
      { playerId: marinaId, color: 'green', pieceNumber: 1, status: 'finished', pos: 5, steps: 56 },
      { playerId: marinaId, color: 'green', pieceNumber: 2, status: 'home_stretch', pos: 3, steps: 54 },
      { playerId: marinaId, color: 'green', pieceNumber: 3, status: 'active', pos: 48, steps: 35 },
      // Yellow
      { playerId: lucasId, color: 'yellow', pieceNumber: 0, status: 'finished', pos: 5, steps: 56 },
      { playerId: lucasId, color: 'yellow', pieceNumber: 1, status: 'active', pos: 14, steps: 40 },
      { playerId: lucasId, color: 'yellow', pieceNumber: 2, status: 'active', pos: 39, steps: 13 },
      { playerId: lucasId, color: 'yellow', pieceNumber: 3, status: 'base', pos: -1, steps: 0 },
      // Blue
      { playerId: beatrizId, color: 'blue', pieceNumber: 0, status: 'finished', pos: 5, steps: 56 },
      { playerId: beatrizId, color: 'blue', pieceNumber: 1, status: 'home_stretch', pos: 1, steps: 52 },
      { playerId: beatrizId, color: 'blue', pieceNumber: 2, status: 'base', pos: -1, steps: 0 },
      { playerId: beatrizId, color: 'blue', pieceNumber: 3, status: 'base', pos: -1, steps: 0 },
    ];

    const game1PieceRows = game1PiecesSpec.map((p) => ({
      id: crypto.randomUUID(),
      gameId: game1Id,
      playerId: p.playerId,
      color: p.color,
      pieceNumber: p.pieceNumber,
      currentPosition: p.pos,
      stepsWalked: p.steps,
      status: p.status,
    }));
    tx.insert(pieces).values(game1PieceRows).run();

    const findPieceId = (
      rows: typeof game1PieceRows,
      color: PlayerColor,
      pieceNumber: number
    ) => rows.find((r) => r.color === color && r.pieceNumber === pieceNumber)?.id ?? null;

    const g1Moves: Array<{
      playerId: string;
      color: PlayerColor;
      pieceIndex: number | null;
      turnNumber: number;
      diceValue: number;
      origin: number | null;
      dest: number | null;
      fromStatus: PieceStatus | null;
      toStatus: PieceStatus | null;
      moveType: MoveType;
      capturedColor: PlayerColor | null;
      capturedPieceIndex: number | null;
      grantsExtraTurn: boolean;
      minutes: number;
    }> = [
      {
        playerId: rafaelId,
        color: 'red',
        pieceIndex: 0,
        turnNumber: 1,
        diceValue: 6,
        origin: -1,
        dest: 0,
        fromStatus: 'base',
        toStatus: 'active',
        moveType: 'exit_base',
        capturedColor: null,
        capturedPieceIndex: null,
        grantsExtraTurn: true,
        minutes: 1,
      },
      {
        playerId: marinaId,
        color: 'green',
        pieceIndex: 0,
        turnNumber: 2,
        diceValue: 6,
        origin: -1,
        dest: 13,
        fromStatus: 'base',
        toStatus: 'active',
        moveType: 'exit_base',
        capturedColor: null,
        capturedPieceIndex: null,
        grantsExtraTurn: true,
        minutes: 2,
      },
      {
        playerId: rafaelId,
        color: 'red',
        pieceIndex: 0,
        turnNumber: 9,
        diceValue: 5,
        origin: 14,
        dest: 19,
        fromStatus: 'active',
        toStatus: 'active',
        moveType: 'capture',
        capturedColor: 'green',
        capturedPieceIndex: 1,
        grantsExtraTurn: true,
        minutes: 6,
      },
      {
        playerId: lucasId,
        color: 'yellow',
        pieceIndex: 0,
        turnNumber: 18,
        diceValue: 4,
        origin: 18,
        dest: 22,
        fromStatus: 'active',
        toStatus: 'active',
        moveType: 'capture',
        capturedColor: 'blue',
        capturedPieceIndex: 2,
        grantsExtraTurn: true,
        minutes: 10,
      },
      {
        playerId: rafaelId,
        color: 'red',
        pieceIndex: 2,
        turnNumber: 34,
        diceValue: 3,
        origin: 49,
        dest: 1,
        fromStatus: 'active',
        toStatus: 'home_stretch',
        moveType: 'enter_home_stretch',
        capturedColor: null,
        capturedPieceIndex: null,
        grantsExtraTurn: false,
        minutes: 15,
      },
      {
        playerId: rafaelId,
        color: 'red',
        pieceIndex: 3,
        turnNumber: 42,
        diceValue: 4,
        origin: 1,
        dest: 5,
        fromStatus: 'home_stretch',
        toStatus: 'finished',
        moveType: 'finish',
        capturedColor: null,
        capturedPieceIndex: null,
        grantsExtraTurn: false,
        minutes: 19,
      },
    ];

    tx.insert(moves)
      .values(
        g1Moves.map((m) => ({
          id: crypto.randomUUID(),
          gameId: game1Id,
          playerId: m.playerId,
          pieceId:
            m.pieceIndex !== null
              ? findPieceId(game1PieceRows, m.color, m.pieceIndex)
              : null,
          turnNumber: m.turnNumber,
          playerColor: m.color,
          pieceIndex: m.pieceIndex,
          diceValue: m.diceValue,
          originPosition: m.origin,
          destinationPosition: m.dest,
          fromStatus: m.fromStatus,
          toStatus: m.toStatus,
          moveType: m.moveType,
          capturedColor: m.capturedColor,
          capturedPieceIndex: m.capturedPieceIndex,
          grantsExtraTurn: m.grantsExtraTurn,
          createdAt: daysAgo(3, m.minutes),
        }))
      )
      .run();

    // Historical Game 2: Marina vs Bot Estrategista won by Marina
    const game2Id = crypto.randomUUID();
    const g2Start = daysAgo(1, 0);
    const g2End = daysAgo(1, 13);

    tx.insert(games)
      .values({
        id: game2Id,
        gameMode: 'vs_ai',
        status: 'finished',
        playerCount: 2,
        currentPlayerId: marinaId,
        currentTurnColor: 'green',
        turnNumber: 34,
        turnPhase: 'finished',
        lastDiceValue: 2,
        consecutiveSixes: 0,
        tripleSixRule: 'cancel_turn',
        exactFinishRequired: true,
        winnerId: marinaId,
        winnerColor: 'green',
        winnerName: 'Marina',
        durationSeconds: 780,
        startedAt: g2Start,
        updatedAt: g2End,
        finishedAt: g2End,
      })
      .run();

    tx.insert(gamePlayers)
      .values([
        {
          id: crypto.randomUUID(),
          gameId: game2Id,
          playerId: marinaId,
          name: 'Marina',
          avatar: 'fox',
          color: 'green',
          position: 0,
          isComputer: false,
          aiDifficulty: null,
          isWinner: true,
          finishOrder: 1,
          finishedPieces: 4,
          capturesCount: 2,
          timesCaptured: 1,
          sixesRolled: 6,
        },
        {
          id: crypto.randomUUID(),
          gameId: game2Id,
          playerId: botMediumId,
          name: 'Bot Estrategista',
          avatar: 'knight',
          color: 'blue',
          position: 1,
          isComputer: true,
          aiDifficulty: 'medium',
          isWinner: false,
          finishOrder: null,
          finishedPieces: 2,
          capturesCount: 1,
          timesCaptured: 2,
          sixesRolled: 4,
        },
      ])
      .run();

    const game2PiecesSpec: Array<{
      playerId: string;
      color: PlayerColor;
      pieceNumber: number;
      status: PieceStatus;
      pos: number;
      steps: number;
    }> = [
      { playerId: marinaId, color: 'green', pieceNumber: 0, status: 'finished', pos: 5, steps: 56 },
      { playerId: marinaId, color: 'green', pieceNumber: 1, status: 'finished', pos: 5, steps: 56 },
      { playerId: marinaId, color: 'green', pieceNumber: 2, status: 'finished', pos: 5, steps: 56 },
      { playerId: marinaId, color: 'green', pieceNumber: 3, status: 'finished', pos: 5, steps: 56 },
      { playerId: botMediumId, color: 'blue', pieceNumber: 0, status: 'finished', pos: 5, steps: 56 },
      { playerId: botMediumId, color: 'blue', pieceNumber: 1, status: 'finished', pos: 5, steps: 56 },
      { playerId: botMediumId, color: 'blue', pieceNumber: 2, status: 'home_stretch', pos: 2, steps: 53 },
      { playerId: botMediumId, color: 'blue', pieceNumber: 3, status: 'active', pos: 45, steps: 6 },
    ];

    const game2PieceRows = game2PiecesSpec.map((p) => ({
      id: crypto.randomUUID(),
      gameId: game2Id,
      playerId: p.playerId,
      color: p.color,
      pieceNumber: p.pieceNumber,
      currentPosition: p.pos,
      stepsWalked: p.steps,
      status: p.status,
    }));
    tx.insert(pieces).values(game2PieceRows).run();

    tx.insert(moves)
      .values([
        {
          id: crypto.randomUUID(),
          gameId: game2Id,
          playerId: marinaId,
          pieceId: findPieceId(game2PieceRows, 'green', 0),
          turnNumber: 1,
          playerColor: 'green',
          pieceIndex: 0,
          diceValue: 6,
          originPosition: -1,
          destinationPosition: 13,
          fromStatus: 'base',
          toStatus: 'active',
          moveType: 'exit_base',
          capturedColor: null,
          capturedPieceIndex: null,
          grantsExtraTurn: true,
          createdAt: daysAgo(1, 1),
        },
        {
          id: crypto.randomUUID(),
          gameId: game2Id,
          playerId: botMediumId,
          pieceId: findPieceId(game2PieceRows, 'blue', 0),
          turnNumber: 2,
          playerColor: 'blue',
          pieceIndex: 0,
          diceValue: 6,
          originPosition: -1,
          destinationPosition: 39,
          fromStatus: 'base',
          toStatus: 'active',
          moveType: 'exit_base',
          capturedColor: null,
          capturedPieceIndex: null,
          grantsExtraTurn: true,
          createdAt: daysAgo(1, 2),
        },
        {
          id: crypto.randomUUID(),
          gameId: game2Id,
          playerId: marinaId,
          pieceId: findPieceId(game2PieceRows, 'green', 1),
          turnNumber: 19,
          playerColor: 'green',
          pieceIndex: 1,
          diceValue: 5,
          originPosition: 40,
          destinationPosition: 45,
          fromStatus: 'active',
          toStatus: 'active',
          moveType: 'capture',
          capturedColor: 'blue',
          capturedPieceIndex: 3,
          grantsExtraTurn: true,
          createdAt: daysAgo(1, 8),
        },
        {
          id: crypto.randomUUID(),
          gameId: game2Id,
          playerId: marinaId,
          pieceId: findPieceId(game2PieceRows, 'green', 3),
          turnNumber: 34,
          playerColor: 'green',
          pieceIndex: 3,
          diceValue: 2,
          originPosition: 3,
          destinationPosition: 5,
          fromStatus: 'home_stretch',
          toStatus: 'finished',
          moveType: 'finish',
          capturedColor: null,
          capturedPieceIndex: null,
          grantsExtraTurn: false,
          createdAt: daysAgo(1, 13),
        },
      ])
      .run();

    // Seed accurate statistics rows matching the 2 historical finished games
    tx.insert(statistics)
      .values([
        {
          playerId: rafaelId,
          gamesPlayed: 1,
          gamesWon: 1,
          gamesLost: 0,
          totalCaptures: 3,
          totalTimesCaptured: 1,
          totalSixes: 7,
          totalMoves: 4,
          totalDurationSeconds: 1140,
          currentWinStreak: 1,
          bestWinStreak: 1,
          updatedAt: g1End,
        },
        {
          playerId: marinaId,
          gamesPlayed: 2,
          gamesWon: 1,
          gamesLost: 1,
          totalCaptures: 4,
          totalTimesCaptured: 3,
          totalSixes: 11,
          totalMoves: 4,
          totalDurationSeconds: 1920,
          currentWinStreak: 1,
          bestWinStreak: 1,
          updatedAt: g2End,
        },
        {
          playerId: lucasId,
          gamesPlayed: 1,
          gamesWon: 0,
          gamesLost: 1,
          totalCaptures: 1,
          totalTimesCaptured: 2,
          totalSixes: 4,
          totalMoves: 1,
          totalDurationSeconds: 1140,
          currentWinStreak: 0,
          bestWinStreak: 0,
          updatedAt: g1End,
        },
        {
          playerId: beatrizId,
          gamesPlayed: 1,
          gamesWon: 0,
          gamesLost: 1,
          totalCaptures: 1,
          totalTimesCaptured: 2,
          totalSixes: 3,
          totalMoves: 0,
          totalDurationSeconds: 1140,
          currentWinStreak: 0,
          bestWinStreak: 0,
          updatedAt: g1End,
        },
        {
          playerId: botMediumId,
          gamesPlayed: 1,
          gamesWon: 0,
          gamesLost: 1,
          totalCaptures: 1,
          totalTimesCaptured: 2,
          totalSixes: 4,
          totalMoves: 1,
          totalDurationSeconds: 780,
          currentWinStreak: 0,
          bestWinStreak: 0,
          updatedAt: g2End,
        },
      ])
      .run();
  });

  return { seeded: true };
}
