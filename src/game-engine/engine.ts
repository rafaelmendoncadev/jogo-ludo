function randomUUID(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
import {
  PIECES_PER_PLAYER,
  type CreateGameInput,
  type ExecuteMoveResponse,
  type GamePlayer,
  type GameStateSnapshot,
  type MoveRecord,
  type Piece,
  type PlayerColor,
  type RollDiceResponse,
} from '../types/index.ts';
import {
  findCapturablePieces,
  getValidMoves,
  hasPlayerWon,
  isTripleSixForfeit,
} from '../game-rules/index.ts';

export interface ProcessDiceRollResult extends RollDiceResponse {
  recordedMove: MoveRecord | null;
}

export interface ApplyMoveResult extends ExecuteMoveResponse {
  capturedPieces: Piece[];
}

/**
 * Creates the 4 initial pieces in base for every player in the game.
 */
export function createInitialPieces(
  gameId: string,
  players: readonly Pick<GamePlayer, 'color'>[],
): Piece[] {
  const pieces: Piece[] = [];
  for (const player of players) {
    for (let pieceIndex = 0; pieceIndex < PIECES_PER_PLAYER; pieceIndex += 1) {
      pieces.push({
        id: randomUUID(),
        gameId,
        color: player.color,
        pieceIndex,
        status: 'base',
        position: -1,
        stepsWalked: 0,
      });
    }
  }
  return pieces;
}

/**
 * Builds a fresh GameStateSnapshot for a new game.
 */
export function createInitialGameState(
  input: CreateGameInput & { gameId?: string; now?: string },
): GameStateSnapshot {
  if (input.players.length < 2 || input.players.length > 4) {
    throw new Error(
      `A Ludo game requires 2 to 4 players, received ${input.players.length}`,
    );
  }

  const gameId = input.gameId ?? randomUUID();
  const timestamp = input.now ?? new Date().toISOString();
  const tripleSixRule = input.tripleSixRule ?? 'cancel_turn';
  const exactFinishRequired = input.exactFinishRequired ?? true;

  const gamePlayers: GamePlayer[] = input.players.map((cfg, index) => ({
    id: randomUUID(),
    gameId,
    playerId: cfg.playerId ?? null,
    name: cfg.name,
    avatar: cfg.avatar,
    color: cfg.color,
    seatOrder: index,
    isAi: cfg.isAi,
    aiDifficulty: cfg.isAi ? (cfg.aiDifficulty ?? 'medium') : null,
    isWinner: false,
    finishOrder: null,
    finishedPieces: 0,
    capturesCount: 0,
    timesCaptured: 0,
    sixesRolled: 0,
  }));

  const pieces = createInitialPieces(gameId, gamePlayers);

  return {
    game: {
      id: gameId,
      mode: input.mode,
      status: 'in_progress',
      playerCount: gamePlayers.length,
      currentTurnColor: gamePlayers[0].color,
      turnNumber: 1,
      winnerColor: null,
      winnerName: null,
      tripleSixRule,
      exactFinishRequired,
      durationSeconds: 0,
      startedAt: timestamp,
      updatedAt: timestamp,
      finishedAt: null,
      players: gamePlayers,
    },
    turnPhase: 'waiting_roll',
    lastDiceValue: null,
    consecutiveSixes: 0,
    validMoves: [],
    pieces,
    recentMoves: [],
  };
}

/**
 * Rolls a 6-sided die returning an integer in 1..6.
 */
export function rollDie(rng: () => number = Math.random): number {
  const value = Math.floor(rng() * 6) + 1;
  return Math.min(6, Math.max(1, value));
}

/**
 * Returns the next active player's color in clockwise seatOrder,
 * skipping any players who have already finished all 4 pieces.
 */
export function getNextTurnColor(
  players: readonly GamePlayer[],
  currentColor: PlayerColor,
): PlayerColor {
  if (players.length === 0) {
    throw new Error('Cannot determine next turn with no players');
  }

  const ordered = [...players].sort((a, b) => a.seatOrder - b.seatOrder);
  const currentIndex = ordered.findIndex((p) => p.color === currentColor);
  if (currentIndex === -1) {
    return ordered[0].color;
  }

  for (let offset = 1; offset <= ordered.length; offset += 1) {
    const candidate = ordered[(currentIndex + offset) % ordered.length];
    if (candidate.finishedPieces < PIECES_PER_PLAYER && !candidate.isWinner) {
      return candidate.color;
    }
  }

  return ordered[(currentIndex + 1) % ordered.length].color;
}

/**
 * Processes a dice roll for the current turn, handling consecutive sixes,
 * triple-six forfeits, valid move calculation, and automatic turn pass when
 * no valid moves exist.
 */
export function processDiceRoll(
  state: GameStateSnapshot,
  diceValue: number,
  now?: string,
): ProcessDiceRollResult {
  if (state.game.status !== 'in_progress') {
    throw new Error(
      `Cannot roll dice when game status is '${state.game.status}'`,
    );
  }
  if (state.turnPhase !== 'waiting_roll') {
    throw new Error(
      `Cannot roll dice when turnPhase is '${state.turnPhase}'`,
    );
  }
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    throw new Error(`Invalid dice value: ${diceValue}`);
  }

  const timestamp = now ?? new Date().toISOString();
  const currentColor = state.game.currentTurnColor;
  const nextConsecutiveSixes =
    diceValue === 6 ? state.consecutiveSixes + 1 : 0;

  const updatedPlayers = state.game.players.map((p) =>
    p.color === currentColor && diceValue === 6
      ? { ...p, sixesRolled: p.sixesRolled + 1 }
      : { ...p },
  );

  // Check triple-six forfeit before computing moves
  if (isTripleSixForfeit(state.game.tripleSixRule, nextConsecutiveSixes)) {
    const nextColor = getNextTurnColor(updatedPlayers, currentColor);
    const forfeitMove: MoveRecord = {
      id: randomUUID(),
      gameId: state.game.id,
      turnNumber: state.game.turnNumber,
      playerColor: currentColor,
      pieceIndex: null,
      diceValue,
      moveType: 'triple_six_forfeit',
      fromStatus: null,
      fromPosition: null,
      toStatus: null,
      toPosition: null,
      capturedColor: null,
      capturedPieceIndex: null,
      grantsExtraTurn: false,
      createdAt: timestamp,
    };

    const nextState: GameStateSnapshot = {
      ...state,
      game: {
        ...state.game,
        currentTurnColor: nextColor,
        turnNumber: state.game.turnNumber + 1,
        updatedAt: timestamp,
        players: updatedPlayers,
      },
      turnPhase: 'waiting_roll',
      lastDiceValue: diceValue,
      consecutiveSixes: 0,
      validMoves: [],
      recentMoves: [...state.recentMoves, forfeitMove],
    };

    return {
      diceValue,
      consecutiveSixes: nextConsecutiveSixes,
      turnPhase: 'waiting_roll',
      validMoves: [],
      autoAdvanced: true,
      forfeitReason: 'triple_six_forfeit',
      state: nextState,
      recordedMove: forfeitMove,
    };
  }

  const validMoves = getValidMoves(
    state.pieces,
    currentColor,
    diceValue,
    state.game.exactFinishRequired,
  );

  if (validMoves.length === 0) {
    const nextColor = getNextTurnColor(updatedPlayers, currentColor);
    const passMove: MoveRecord = {
      id: randomUUID(),
      gameId: state.game.id,
      turnNumber: state.game.turnNumber,
      playerColor: currentColor,
      pieceIndex: null,
      diceValue,
      moveType: 'no_valid_moves',
      fromStatus: null,
      fromPosition: null,
      toStatus: null,
      toPosition: null,
      capturedColor: null,
      capturedPieceIndex: null,
      grantsExtraTurn: false,
      createdAt: timestamp,
    };

    const nextState: GameStateSnapshot = {
      ...state,
      game: {
        ...state.game,
        currentTurnColor: nextColor,
        turnNumber: state.game.turnNumber + 1,
        updatedAt: timestamp,
        players: updatedPlayers,
      },
      turnPhase: 'waiting_roll',
      lastDiceValue: diceValue,
      consecutiveSixes: 0,
      validMoves: [],
      recentMoves: [...state.recentMoves, passMove],
    };

    return {
      diceValue,
      consecutiveSixes: nextConsecutiveSixes,
      turnPhase: 'waiting_roll',
      validMoves: [],
      autoAdvanced: true,
      forfeitReason: 'no_valid_moves',
      state: nextState,
      recordedMove: passMove,
    };
  }

  const nextState: GameStateSnapshot = {
    ...state,
    game: {
      ...state.game,
      updatedAt: timestamp,
      players: updatedPlayers,
    },
    turnPhase: 'waiting_move',
    lastDiceValue: diceValue,
    consecutiveSixes: nextConsecutiveSixes,
    validMoves,
  };

  return {
    diceValue,
    consecutiveSixes: nextConsecutiveSixes,
    turnPhase: 'waiting_move',
    validMoves,
    autoAdvanced: false,
    forfeitReason: null,
    state: nextState,
    recordedMove: null,
  };
}

/**
 * Applies a chosen piece move for the current turn, resolving captures,
 * updating player stats, detecting victory, and advancing the turn.
 */
export function applyMove(
  state: GameStateSnapshot,
  pieceIndex: number,
  now?: string,
): ApplyMoveResult {
  if (state.game.status !== 'in_progress') {
    throw new Error(
      `Cannot apply move when game status is '${state.game.status}'`,
    );
  }
  if (state.turnPhase !== 'waiting_move') {
    throw new Error(
      `Cannot apply move when turnPhase is '${state.turnPhase}'`,
    );
  }
  if (state.lastDiceValue === null) {
    throw new Error('Cannot apply move without a rolled dice value');
  }

  const currentColor = state.game.currentTurnColor;
  const diceValue = state.lastDiceValue;
  const computedValidMoves = getValidMoves(
    state.pieces,
    currentColor,
    diceValue,
    state.game.exactFinishRequired,
  );
  const chosenMove = computedValidMoves.find(
    (m) => m.pieceIndex === pieceIndex,
  );

  if (!chosenMove) {
    throw new Error(
      `Piece ${pieceIndex} of color '${currentColor}' cannot make a valid move with dice ${diceValue}`,
    );
  }

  const timestamp = now ?? new Date().toISOString();

  // Identify all opponent pieces captured at destination (if capture move)
  const capturedPieces =
    chosenMove.moveType === 'capture'
      ? findCapturablePieces(state.pieces, currentColor, chosenMove.toPosition)
      : [];
  const capturedIds = new Set(capturedPieces.map((p) => p.id));

  const nextPieces: Piece[] = state.pieces.map((p) => {
    if (p.color === currentColor && p.pieceIndex === pieceIndex) {
      return {
        ...p,
        status: chosenMove.toStatus,
        position: chosenMove.toPosition,
        stepsWalked: chosenMove.stepsAfter,
      };
    }
    if (capturedIds.has(p.id)) {
      return {
        ...p,
        status: 'base',
        position: -1,
        stepsWalked: 0,
      };
    }
    return { ...p };
  });

  const capturedCountByColor = new Map<PlayerColor, number>();
  for (const captured of capturedPieces) {
    capturedCountByColor.set(
      captured.color,
      (capturedCountByColor.get(captured.color) ?? 0) + 1,
    );
  }

  const finishedCount = nextPieces.filter(
    (p) => p.color === currentColor && p.status === 'finished',
  ).length;
  const gameFinished = hasPlayerWon(nextPieces, currentColor);
  const grantsExtraTurn = gameFinished ? false : chosenMove.grantsExtraTurn;

  let nextPlayers: GamePlayer[] = state.game.players.map((player) => {
    if (player.color === currentColor) {
      return {
        ...player,
        finishedPieces: finishedCount,
        capturesCount: player.capturesCount + capturedPieces.length,
        isWinner: gameFinished ? true : player.isWinner,
        finishOrder: gameFinished ? 1 : player.finishOrder,
      };
    }
    const timesHit = capturedCountByColor.get(player.color) ?? 0;
    if (timesHit > 0) {
      return {
        ...player,
        timesCaptured: player.timesCaptured + timesHit,
      };
    }
    return { ...player };
  });

  const currentPlayer = nextPlayers.find((p) => p.color === currentColor);
  const moveRecord: MoveRecord = {
    id: randomUUID(),
    gameId: state.game.id,
    turnNumber: state.game.turnNumber,
    playerColor: currentColor,
    pieceIndex,
    diceValue,
    moveType: chosenMove.moveType,
    fromStatus: chosenMove.fromStatus,
    fromPosition: chosenMove.fromPosition,
    toStatus: chosenMove.toStatus,
    toPosition: chosenMove.toPosition,
    capturedColor: chosenMove.capturedColor,
    capturedPieceIndex: chosenMove.capturedPieceIndex,
    grantsExtraTurn,
    createdAt: timestamp,
  };

  const nextTurnColor = gameFinished
    ? currentColor
    : grantsExtraTurn
      ? currentColor
      : getNextTurnColor(nextPlayers, currentColor);

  const nextConsecutiveSixes =
    !gameFinished && grantsExtraTurn && diceValue === 6
      ? state.consecutiveSixes
      : 0;

  const nextState: GameStateSnapshot = {
    game: {
      ...state.game,
      status: gameFinished ? 'finished' : 'in_progress',
      currentTurnColor: nextTurnColor,
      turnNumber: gameFinished ? state.game.turnNumber : state.game.turnNumber + 1,
      winnerColor: gameFinished ? currentColor : null,
      winnerName: gameFinished ? (currentPlayer?.name ?? null) : null,
      updatedAt: timestamp,
      finishedAt: gameFinished ? timestamp : null,
      players: nextPlayers,
    },
    turnPhase: gameFinished ? 'finished' : 'waiting_roll',
    lastDiceValue: null,
    consecutiveSixes: nextConsecutiveSixes,
    validMoves: [],
    pieces: nextPieces,
    recentMoves: [...state.recentMoves, moveRecord],
  };

  return {
    move: moveRecord,
    grantsExtraTurn,
    gameFinished,
    winnerColor: gameFinished ? currentColor : null,
    capturedPieces,
    state: nextState,
  };
}
