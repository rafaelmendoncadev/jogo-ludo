import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { chooseAiMove } from '../ai/index.js';
import {
  gamePlayers,
  games,
  getDb,
  moves,
  pieces,
  players,
} from '../database/index.js';
import {
  applyMove,
  createInitialGameState,
  processDiceRoll,
  rollDie,
} from '../game-engine/index.js';
import { getValidMoves } from '../game-rules/index.js';
import {
  PLAYER_COLORS,
  type CreateGameInput,
  type ExecuteMoveResponse,
  type GameMode,
  type GamePlayer,
  type GameStateSnapshot,
  type GameStatus,
  type GameSummary,
  type MoveRecord,
  type Piece,
  type PlayerColor,
  type RollDiceResponse,
} from '../types/index.js';
import { HttpError } from './errors.js';
import { findSystemBotByDifficulty } from './playerService.js';
import { getSettings } from './settingsService.js';
import { recordFinishedGameStats } from './statsService.js';

type GameRow = typeof games.$inferSelect;
type GamePlayerRow = typeof gamePlayers.$inferSelect;
type PieceRow = typeof pieces.$inferSelect;
type MoveRow = typeof moves.$inferSelect;

const VALID_COLORS = new Set<string>(PLAYER_COLORS);
const VALID_MODES = new Set<string>(['vs_ai', 'local_multiplayer']);

function mapGamePlayerRow(row: GamePlayerRow): GamePlayer {
  return {
    id: row.id,
    gameId: row.gameId,
    playerId: row.playerId ?? null,
    name: row.name,
    avatar: row.avatar,
    color: row.color,
    seatOrder: row.position,
    isAi: row.isComputer,
    aiDifficulty: row.aiDifficulty ?? null,
    isWinner: row.isWinner,
    finishOrder: row.finishOrder ?? null,
    finishedPieces: row.finishedPieces,
    capturesCount: row.capturesCount,
    timesCaptured: row.timesCaptured,
    sixesRolled: row.sixesRolled,
  };
}

function mapPieceRow(row: PieceRow): Piece {
  return {
    id: row.id,
    gameId: row.gameId,
    color: row.color,
    pieceIndex: row.pieceNumber,
    status: row.status,
    position: row.currentPosition,
    stepsWalked: row.stepsWalked,
  };
}

function mapMoveRow(row: MoveRow): MoveRecord {
  return {
    id: row.id,
    gameId: row.gameId,
    turnNumber: row.turnNumber,
    playerColor: row.playerColor,
    pieceIndex: row.pieceIndex ?? null,
    diceValue: row.diceValue,
    moveType: row.moveType,
    fromStatus: row.fromStatus ?? null,
    fromPosition: row.originPosition ?? null,
    toStatus: row.toStatus ?? null,
    toPosition: row.destinationPosition ?? null,
    capturedColor: row.capturedColor ?? null,
    capturedPieceIndex: row.capturedPieceIndex ?? null,
    grantsExtraTurn: row.grantsExtraTurn,
    createdAt: row.createdAt,
  };
}

function mapGameSummary(row: GameRow, gpRows: GamePlayerRow[]): GameSummary {
  return {
    id: row.id,
    mode: row.gameMode,
    status: row.status,
    playerCount: row.playerCount,
    currentTurnColor: row.currentTurnColor,
    turnNumber: row.turnNumber,
    winnerColor: row.winnerColor ?? null,
    winnerName: row.winnerName ?? null,
    tripleSixRule: row.tripleSixRule,
    exactFinishRequired: row.exactFinishRequired,
    durationSeconds: row.durationSeconds,
    startedAt: row.startedAt,
    updatedAt: row.updatedAt,
    finishedAt: row.finishedAt ?? null,
    players: gpRows
      .slice()
      .sort((a, b) => a.position - b.position)
      .map(mapGamePlayerRow),
  };
}

function getGameRowOrThrow(gameId: string): GameRow {
  const db = getDb();
  const row = db.select().from(games).where(eq(games.id, gameId)).get();
  if (!row) {
    throw new HttpError(404, 'Partida não encontrada.');
  }
  return row;
}

export function listGames(statusFilter?: string): GameSummary[] {
  const db = getDb();
  let rows: GameRow[];

  if (!statusFilter || statusFilter === 'all') {
    rows = db.select().from(games).orderBy(desc(games.startedAt)).all();
  } else if (statusFilter === 'active') {
    rows = db
      .select()
      .from(games)
      .where(inArray(games.status, ['in_progress', 'paused']))
      .orderBy(desc(games.updatedAt))
      .all();
  } else {
    rows = db
      .select()
      .from(games)
      .where(eq(games.status, statusFilter as GameStatus))
      .orderBy(desc(games.startedAt))
      .all();
  }

  if (rows.length === 0) return [];

  const gameIds = rows.map((r) => r.id);
  const allPlayers = db
    .select()
    .from(gamePlayers)
    .where(inArray(gamePlayers.gameId, gameIds))
    .orderBy(asc(gamePlayers.position))
    .all();

  const byGame = new Map<string, GamePlayerRow[]>();
  for (const gp of allPlayers) {
    const list = byGame.get(gp.gameId) ?? [];
    list.push(gp);
    byGame.set(gp.gameId, list);
  }

  return rows.map((row) => mapGameSummary(row, byGame.get(row.id) ?? []));
}

export function getActiveGame(): GameSummary | null {
  const db = getDb();
  const row = db
    .select()
    .from(games)
    .where(inArray(games.status, ['in_progress', 'paused']))
    .orderBy(desc(games.updatedAt))
    .limit(1)
    .get();

  if (!row) return null;

  const gpRows = db
    .select()
    .from(gamePlayers)
    .where(eq(gamePlayers.gameId, row.id))
    .orderBy(asc(gamePlayers.position))
    .all();

  return mapGameSummary(row, gpRows);
}

export function getGameState(gameId: string): GameStateSnapshot {
  const db = getDb();
  const gameRow = getGameRowOrThrow(gameId);

  const gpRows = db
    .select()
    .from(gamePlayers)
    .where(eq(gamePlayers.gameId, gameId))
    .orderBy(asc(gamePlayers.position))
    .all();

  const pieceRows = db
    .select()
    .from(pieces)
    .where(eq(pieces.gameId, gameId))
    .orderBy(asc(pieces.color), asc(pieces.pieceNumber))
    .all();

  const moveRows = db
    .select()
    .from(moves)
    .where(eq(moves.gameId, gameId))
    .orderBy(desc(moves.turnNumber), desc(moves.createdAt))
    .limit(30)
    .all()
    .reverse();

  const mappedPieces = pieceRows.map(mapPieceRow);
  const validMoves =
    gameRow.status === 'in_progress' &&
    gameRow.turnPhase === 'waiting_move' &&
    gameRow.lastDiceValue !== null
      ? getValidMoves(
          mappedPieces,
          gameRow.currentTurnColor,
          gameRow.lastDiceValue,
          gameRow.exactFinishRequired
        )
      : [];

  return {
    game: mapGameSummary(gameRow, gpRows),
    turnPhase: gameRow.turnPhase,
    lastDiceValue: gameRow.lastDiceValue ?? null,
    consecutiveSixes: gameRow.consecutiveSixes,
    validMoves,
    pieces: mappedPieces,
    recentMoves: moveRows.map(mapMoveRow),
  };
}

export function getGameMoves(gameId: string): MoveRecord[] {
  getGameRowOrThrow(gameId);
  const db = getDb();
  const rows = db
    .select()
    .from(moves)
    .where(eq(moves.gameId, gameId))
    .orderBy(asc(moves.turnNumber), asc(moves.createdAt))
    .all();

  return rows.map(mapMoveRow);
}

export function createGame(input: CreateGameInput): GameStateSnapshot {
  if (!input || !VALID_MODES.has(input.mode)) {
    throw new HttpError(400, 'Modo de jogo inválido.');
  }
  if (!Array.isArray(input.players) || input.players.length < 2 || input.players.length > 4) {
    throw new HttpError(400, 'Uma partida de Ludo precisa de 2 a 4 jogadores.');
  }

  const seenColors = new Set<PlayerColor>();
  const db = getDb();

  const normalizedPlayers = input.players.map((cfg, idx) => {
    const name = cfg.name?.trim();
    if (!name) {
      throw new HttpError(400, `Nome do jogador ${idx + 1} é obrigatório.`);
    }
    if (!VALID_COLORS.has(cfg.color)) {
      throw new HttpError(400, `Cor inválida para o jogador ${name}: ${cfg.color}`);
    }
    if (seenColors.has(cfg.color)) {
      throw new HttpError(400, `Cor duplicada selecionada: ${cfg.color}`);
    }
    seenColors.add(cfg.color);

    let resolvedPlayerId: string | null = cfg.playerId ?? null;
    let resolvedAvatar = cfg.avatar?.trim() || undefined;

    if (resolvedPlayerId) {
      const existingPlayer = db
        .select()
        .from(players)
        .where(eq(players.id, resolvedPlayerId))
        .get();
      if (!existingPlayer) {
        throw new HttpError(400, `Perfil de jogador não encontrado: ${resolvedPlayerId}`);
      }
      if (!resolvedAvatar) {
        resolvedAvatar = existingPlayer.avatar;
      }
    } else if (cfg.isAi) {
      const bot = findSystemBotByDifficulty(cfg.aiDifficulty ?? 'medium');
      if (bot) {
        resolvedPlayerId = bot.id;
        if (!resolvedAvatar) {
          resolvedAvatar = bot.avatar;
        }
      }
    }

    return {
      ...cfg,
      name,
      playerId: resolvedPlayerId,
      avatar: resolvedAvatar ?? (cfg.isAi ? 'knight' : 'crown'),
    };
  });

  const currentSettings = getSettings();
  const tripleSixRule = input.tripleSixRule ?? currentSettings.defaultTripleSixRule;
  const exactFinishRequired =
    input.exactFinishRequired ?? currentSettings.defaultExactFinish;

  const initialState = createInitialGameState({
    mode: input.mode as GameMode,
    players: normalizedPlayers,
    tripleSixRule,
    exactFinishRequired,
  });

  const playerIdByColor = new Map<PlayerColor, string | null>();
  for (const gp of initialState.game.players) {
    playerIdByColor.set(gp.color, gp.playerId);
  }

  const firstPlayerId = playerIdByColor.get(initialState.game.currentTurnColor) ?? null;

  db.transaction((tx) => {
    tx.insert(games)
      .values({
        id: initialState.game.id,
        gameMode: initialState.game.mode,
        status: initialState.game.status,
        playerCount: initialState.game.playerCount,
        currentPlayerId: firstPlayerId,
        currentTurnColor: initialState.game.currentTurnColor,
        turnNumber: initialState.game.turnNumber,
        turnPhase: initialState.turnPhase,
        lastDiceValue: initialState.lastDiceValue,
        consecutiveSixes: initialState.consecutiveSixes,
        tripleSixRule: initialState.game.tripleSixRule,
        exactFinishRequired: initialState.game.exactFinishRequired,
        winnerId: null,
        winnerColor: null,
        winnerName: null,
        durationSeconds: 0,
        startedAt: initialState.game.startedAt,
        updatedAt: initialState.game.updatedAt,
        finishedAt: null,
      })
      .run();

    tx.insert(gamePlayers)
      .values(
        initialState.game.players.map((gp) => ({
          id: gp.id,
          gameId: gp.gameId,
          playerId: gp.playerId,
          name: gp.name,
          avatar: gp.avatar ?? 'crown',
          color: gp.color,
          position: gp.seatOrder,
          isComputer: gp.isAi,
          aiDifficulty: gp.aiDifficulty,
          isWinner: gp.isWinner,
          finishOrder: gp.finishOrder,
          finishedPieces: gp.finishedPieces,
          capturesCount: gp.capturesCount,
          timesCaptured: gp.timesCaptured,
          sixesRolled: gp.sixesRolled,
        }))
      )
      .run();

    tx.insert(pieces)
      .values(
        initialState.pieces.map((p) => ({
          id: p.id,
          gameId: p.gameId,
          playerId: playerIdByColor.get(p.color) ?? null,
          color: p.color,
          pieceNumber: p.pieceIndex,
          currentPosition: p.position,
          stepsWalked: p.stepsWalked,
          status: p.status,
        }))
      )
      .run();
  });

  return getGameState(initialState.game.id);
}

export function rollDiceForGame(
  gameId: string,
  forcedDiceValue?: number
): RollDiceResponse {
  const currentState = getGameState(gameId);

  if (currentState.game.status !== 'in_progress') {
    throw new HttpError(
      409,
      `Não é possível lançar o dado com a partida em status "${currentState.game.status}".`
    );
  }
  if (currentState.turnPhase !== 'waiting_roll') {
    throw new HttpError(409, 'Aguardando movimentação de peça antes de rolar novamente.');
  }

  const diceValue =
    forcedDiceValue !== undefined ? forcedDiceValue : rollDie();
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    throw new HttpError(400, `Valor de dado inválido: ${diceValue}`);
  }

  const result = processDiceRoll(currentState, diceValue);
  const nextState = result.state;
  const db = getDb();

  const nextCurrentPlayerId =
    nextState.game.players.find(
      (p) => p.color === nextState.game.currentTurnColor
    )?.playerId ?? null;

  db.transaction((tx) => {
    tx.update(games)
      .set({
        currentPlayerId: nextCurrentPlayerId,
        currentTurnColor: nextState.game.currentTurnColor,
        turnNumber: nextState.game.turnNumber,
        turnPhase: nextState.turnPhase,
        lastDiceValue: nextState.lastDiceValue,
        consecutiveSixes: nextState.consecutiveSixes,
        updatedAt: nextState.game.updatedAt,
      })
      .where(eq(games.id, gameId))
      .run();

    for (const gp of nextState.game.players) {
      tx.update(gamePlayers)
        .set({ sixesRolled: gp.sixesRolled })
        .where(eq(gamePlayers.id, gp.id))
        .run();
    }

    if (result.recordedMove) {
      const actingPlayerId =
        nextState.game.players.find(
          (p) => p.color === result.recordedMove?.playerColor
        )?.playerId ?? null;

      tx.insert(moves)
        .values({
          id: result.recordedMove.id,
          gameId,
          playerId: actingPlayerId,
          pieceId: null,
          turnNumber: result.recordedMove.turnNumber,
          playerColor: result.recordedMove.playerColor,
          pieceIndex: null,
          diceValue: result.recordedMove.diceValue,
          originPosition: null,
          destinationPosition: null,
          fromStatus: null,
          toStatus: null,
          moveType: result.recordedMove.moveType,
          capturedColor: null,
          capturedPieceIndex: null,
          grantsExtraTurn: result.recordedMove.grantsExtraTurn,
          createdAt: result.recordedMove.createdAt,
        })
        .run();
    }
  });

  const persistedState = getGameState(gameId);
  return {
    diceValue: result.diceValue,
    consecutiveSixes: result.consecutiveSixes,
    turnPhase: result.turnPhase,
    validMoves: result.validMoves,
    autoAdvanced: result.autoAdvanced,
    forfeitReason: result.forfeitReason,
    state: persistedState,
  };
}

export function executeMoveForGame(
  gameId: string,
  pieceIndex: number
): ExecuteMoveResponse {
  if (!Number.isInteger(pieceIndex) || pieceIndex < 0 || pieceIndex > 3) {
    throw new HttpError(400, 'Índice de peça inválido. Use 0 a 3.');
  }

  const currentState = getGameState(gameId);
  if (currentState.game.status !== 'in_progress') {
    throw new HttpError(
      409,
      `Não é possível mover peça com a partida em status "${currentState.game.status}".`
    );
  }
  if (currentState.turnPhase !== 'waiting_move') {
    throw new HttpError(409, 'Lance o dado antes de movimentar uma peça.');
  }

  let result;
  try {
    result = applyMove(currentState, pieceIndex);
  } catch (err) {
    throw new HttpError(
      400,
      err instanceof Error ? err.message : 'Movimento inválido.'
    );
  }

  const nextState = result.state;
  const db = getDb();

  const nextCurrentPlayer = nextState.game.players.find(
    (p) => p.color === nextState.game.currentTurnColor
  );
  const winnerPlayer = nextState.game.winnerColor
    ? nextState.game.players.find((p) => p.color === nextState.game.winnerColor)
    : undefined;
  const actingPlayer = nextState.game.players.find(
    (p) => p.color === result.move.playerColor
  );
  const movedPiece = nextState.pieces.find(
    (p) => p.color === result.move.playerColor && p.pieceIndex === pieceIndex
  );

  const affectedPieceIds = new Set<string>();
  if (movedPiece) affectedPieceIds.add(movedPiece.id);
  for (const captured of result.capturedPieces) {
    affectedPieceIds.add(captured.id);
  }

  db.transaction((tx) => {
    for (const p of nextState.pieces) {
      if (!affectedPieceIds.has(p.id)) continue;
      tx.update(pieces)
        .set({
          status: p.status,
          currentPosition: p.position,
          stepsWalked: p.stepsWalked,
        })
        .where(eq(pieces.id, p.id))
        .run();
    }

    for (const gp of nextState.game.players) {
      tx.update(gamePlayers)
        .set({
          isWinner: gp.isWinner,
          finishOrder: gp.finishOrder,
          finishedPieces: gp.finishedPieces,
          capturesCount: gp.capturesCount,
          timesCaptured: gp.timesCaptured,
        })
        .where(eq(gamePlayers.id, gp.id))
        .run();
    }

    tx.insert(moves)
      .values({
        id: result.move.id,
        gameId,
        playerId: actingPlayer?.playerId ?? null,
        pieceId: movedPiece?.id ?? null,
        turnNumber: result.move.turnNumber,
        playerColor: result.move.playerColor,
        pieceIndex: result.move.pieceIndex,
        diceValue: result.move.diceValue,
        originPosition: result.move.fromPosition,
        destinationPosition: result.move.toPosition,
        fromStatus: result.move.fromStatus,
        toStatus: result.move.toStatus,
        moveType: result.move.moveType,
        capturedColor: result.move.capturedColor,
        capturedPieceIndex: result.move.capturedPieceIndex,
        grantsExtraTurn: result.move.grantsExtraTurn,
        createdAt: result.move.createdAt,
      })
      .run();

    tx.update(games)
      .set({
        status: nextState.game.status,
        currentPlayerId: nextCurrentPlayer?.playerId ?? null,
        currentTurnColor: nextState.game.currentTurnColor,
        turnNumber: nextState.game.turnNumber,
        turnPhase: nextState.turnPhase,
        lastDiceValue: nextState.lastDiceValue,
        consecutiveSixes: nextState.consecutiveSixes,
        winnerId: winnerPlayer?.playerId ?? null,
        winnerColor: nextState.game.winnerColor,
        winnerName: nextState.game.winnerName,
        updatedAt: nextState.game.updatedAt,
        finishedAt: nextState.game.finishedAt,
      })
      .where(eq(games.id, gameId))
      .run();
  });

  if (result.gameFinished) {
    recordFinishedGameStats(gameId);
  }

  return {
    move: result.move,
    grantsExtraTurn: result.grantsExtraTurn,
    gameFinished: result.gameFinished,
    winnerColor: result.winnerColor,
    state: getGameState(gameId),
  };
}

export function executeBotMoveForGame(gameId: string): ExecuteMoveResponse {
  const currentState = getGameState(gameId);
  if (currentState.game.status !== 'in_progress') {
    throw new HttpError(
      409,
      `Partida não está em andamento (status: "${currentState.game.status}").`
    );
  }
  if (currentState.turnPhase !== 'waiting_move') {
    throw new HttpError(409, 'O bot precisa rolar o dado antes de mover.');
  }

  const currentPlayer = currentState.game.players.find(
    (p) => p.color === currentState.game.currentTurnColor
  );
  if (!currentPlayer || !currentPlayer.isAi) {
    throw new HttpError(400, 'O turno atual não pertence a um jogador IA.');
  }
  if (currentState.validMoves.length === 0) {
    throw new HttpError(409, 'Não há movimentos válidos para a IA executar.');
  }

  const chosen = chooseAiMove(
    currentState,
    currentPlayer.aiDifficulty ?? 'medium'
  );
  return executeMoveForGame(gameId, chosen.pieceIndex);
}

export function pauseGame(
  gameId: string,
  durationSeconds?: number
): GameStateSnapshot {
  const row = getGameRowOrThrow(gameId);
  if (row.status === 'finished' || row.status === 'abandoned') {
    throw new HttpError(409, 'Partidas encerradas não podem ser pausadas.');
  }

  const nextDuration =
    typeof durationSeconds === 'number' &&
    Number.isFinite(durationSeconds) &&
    durationSeconds >= 0
      ? Math.max(row.durationSeconds, Math.floor(durationSeconds))
      : row.durationSeconds;

  const db = getDb();
  db.update(games)
    .set({
      status: 'paused',
      durationSeconds: nextDuration,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(games.id, gameId))
    .run();

  return getGameState(gameId);
}

export function resumeGame(gameId: string): GameStateSnapshot {
  const row = getGameRowOrThrow(gameId);
  if (row.status === 'finished' || row.status === 'abandoned') {
    throw new HttpError(409, 'Partidas encerradas não podem ser retomadas.');
  }

  const db = getDb();
  db.update(games)
    .set({
      status: 'in_progress',
      updatedAt: new Date().toISOString(),
    })
    .where(eq(games.id, gameId))
    .run();

  return getGameState(gameId);
}

export function updateGameDuration(
  gameId: string,
  durationSeconds: number
): GameStateSnapshot {
  const row = getGameRowOrThrow(gameId);
  if (
    typeof durationSeconds !== 'number' ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds < 0
  ) {
    throw new HttpError(400, 'durationSeconds inválido.');
  }

  const db = getDb();
  db.update(games)
    .set({
      durationSeconds: Math.max(row.durationSeconds, Math.floor(durationSeconds)),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(games.id, gameId))
    .run();

  return getGameState(gameId);
}

export function restartGame(gameId: string): GameStateSnapshot {
  getGameRowOrThrow(gameId);
  const db = getDb();

  const gpRows = db
    .select()
    .from(gamePlayers)
    .where(eq(gamePlayers.gameId, gameId))
    .orderBy(asc(gamePlayers.position))
    .all();

  if (gpRows.length < 2) {
    throw new HttpError(400, 'Partida sem jogadores suficientes para reiniciar.');
  }

  const firstPlayer = gpRows[0];
  const now = new Date().toISOString();

  db.transaction((tx) => {
    tx.delete(moves).where(eq(moves.gameId, gameId)).run();
    tx.delete(pieces).where(eq(pieces.gameId, gameId)).run();

    for (const gp of gpRows) {
      tx.update(gamePlayers)
        .set({
          isWinner: false,
          finishOrder: null,
          finishedPieces: 0,
          capturesCount: 0,
          timesCaptured: 0,
          sixesRolled: 0,
        })
        .where(eq(gamePlayers.id, gp.id))
        .run();

      const freshPieces = [0, 1, 2, 3].map((pieceNumber) => ({
        id: crypto.randomUUID(),
        gameId,
        playerId: gp.playerId,
        color: gp.color,
        pieceNumber,
        currentPosition: -1,
        stepsWalked: 0,
        status: 'base' as const,
      }));
      tx.insert(pieces).values(freshPieces).run();
    }

    tx.update(games)
      .set({
        status: 'in_progress',
        currentPlayerId: firstPlayer.playerId,
        currentTurnColor: firstPlayer.color,
        turnNumber: 1,
        turnPhase: 'waiting_roll',
        lastDiceValue: null,
        consecutiveSixes: 0,
        winnerId: null,
        winnerColor: null,
        winnerName: null,
        durationSeconds: 0,
        startedAt: now,
        updatedAt: now,
        finishedAt: null,
      })
      .where(and(eq(games.id, gameId)))
      .run();
  });

  return getGameState(gameId);
}

export function abandonGame(
  gameId: string,
  durationSeconds?: number
): GameStateSnapshot {
  const row = getGameRowOrThrow(gameId);
  if (row.status === 'finished') {
    throw new HttpError(409, 'Partidas já finalizadas não podem ser abandonadas.');
  }

  const nextDuration =
    typeof durationSeconds === 'number' &&
    Number.isFinite(durationSeconds) &&
    durationSeconds >= 0
      ? Math.max(row.durationSeconds, Math.floor(durationSeconds))
      : row.durationSeconds;

  const now = new Date().toISOString();
  const db = getDb();
  db.update(games)
    .set({
      status: 'abandoned',
      durationSeconds: nextDuration,
      updatedAt: now,
      finishedAt: now,
    })
    .where(eq(games.id, gameId))
    .run();

  return getGameState(gameId);
}
