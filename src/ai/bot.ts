import {
  PIECES_PER_PLAYER,
  type AiDifficulty,
  type GameStateSnapshot,
  type Piece,
  type PlayerColor,
  type ValidMove,
} from '../types/index.ts';
import {
  MAIN_TRACK_LENGTH,
  MAX_ACTIVE_STEPS,
  findCapturablePieces,
  getStepsWalkedFromState,
  isSafeTrackIndex,
} from '../game-rules/index.ts';

/**
 * Computes the probability (summed per opponent color, capped reasonably by
 * distinct threatening roll distances 1..6 per opponent) that an active opponent
 * can capture a piece sitting on `trackIndex` on their next turn.
 *
 * Returns 0 if `trackIndex` is a safe square.
 */
export function getThreatProbability(
  pieces: readonly Piece[],
  targetColor: PlayerColor,
  trackIndex: number,
): number {
  if (trackIndex < 0 || isSafeTrackIndex(trackIndex)) {
    return 0;
  }

  const diceByOpponent = new Map<PlayerColor, Set<number>>();

  for (const piece of pieces) {
    if (piece.color === targetColor || piece.status !== 'active') {
      continue;
    }

    const distance =
      (trackIndex - piece.position + MAIN_TRACK_LENGTH) % MAIN_TRACK_LENGTH;
    if (distance < 1 || distance > 6) {
      continue;
    }

    // Opponent only lands on trackIndex if they don't enter their own home_stretch first
    const opponentSteps = getStepsWalkedFromState(
      piece.color,
      piece.status,
      piece.position,
    );
    if (opponentSteps + distance > MAX_ACTIVE_STEPS) {
      continue;
    }

    let set = diceByOpponent.get(piece.color);
    if (!set) {
      set = new Set<number>();
      diceByOpponent.set(piece.color, set);
    }
    set.add(distance);
  }

  let totalThreat = 0;
  for (const distances of diceByOpponent.values()) {
    totalThreat += distances.size / 6;
  }
  return totalThreat;
}

function scoreMediumMove(state: GameStateSnapshot, move: ValidMove): number {
  let score = move.stepsAfter * 0.4;

  switch (move.moveType) {
    case 'finish':
      score += 110;
      break;
    case 'capture':
      score += 95;
      break;
    case 'exit_base':
      score += 80;
      break;
    case 'enter_home_stretch':
      score += 70;
      break;
    case 'normal':
      if (move.toStatus === 'active' && isSafeTrackIndex(move.toPosition)) {
        score += 50;
      }
      break;
  }

  const fromThreat =
    move.fromStatus === 'active'
      ? getThreatProbability(state.pieces, move.color, move.fromPosition)
      : 0;
  const toThreat =
    move.toStatus === 'active'
      ? getThreatProbability(state.pieces, move.color, move.toPosition)
      : 0;

  if (fromThreat > 0 && toThreat === 0) {
    score += 30;
  }
  score -= toThreat * 45;

  return score;
}

function scoreHardMove(state: GameStateSnapshot, move: ValidMove): number {
  const color = move.color;
  const myPieces = state.pieces.filter((p) => p.color === color);
  const finishedCount = myPieces.filter((p) => p.status === 'finished').length;
  const activeCount = myPieces.filter((p) => p.status === 'active').length;

  let score = move.stepsAfter * 0.7;

  // Immediate win takes absolute priority
  if (
    move.moveType === 'finish' &&
    finishedCount + 1 >= PIECES_PER_PLAYER
  ) {
    return 10000;
  }

  switch (move.moveType) {
    case 'finish':
      score += 140;
      break;
    case 'capture': {
      const captured = findCapturablePieces(
        state.pieces,
        color,
        move.toPosition,
      );
      const progressValue = captured.reduce((sum, opp) => {
        const oppSteps = getStepsWalkedFromState(
          opp.color,
          opp.status,
          opp.position,
        );
        return sum + 20 + oppSteps * 1.5;
      }, 0);
      // Extra turn bonus (+20) plus progress setback inflicted
      score += 120 + progressValue + 20;
      break;
    }
    case 'enter_home_stretch':
      score += 95 + move.stepsAfter * 0.4;
      break;
    case 'exit_base':
      score += activeCount >= 3 ? 65 : 85;
      break;
    case 'normal':
      if (move.toStatus === 'active' && isSafeTrackIndex(move.toPosition)) {
        score += 55;
      }
      break;
  }

  const fromSteps =
    move.fromStatus === 'base'
      ? 0
      : getStepsWalkedFromState(color, move.fromStatus, move.fromPosition);

  const fromThreat =
    move.fromStatus === 'active'
      ? getThreatProbability(state.pieces, color, move.fromPosition)
      : 0;

  const toThreat =
    move.toStatus === 'active'
      ? getThreatProbability(state.pieces, color, move.toPosition)
      : 0;

  // Reward escaping danger (especially for high-progress pieces)
  if (fromThreat > 0) {
    score += fromThreat * (95 + fromSteps * 0.8);
  }

  // Penalize landing in danger (scaled by progress at risk)
  if (toThreat > 0) {
    score -= toThreat * (115 + move.stepsAfter * 1.2);

    // Avoid stacking multiple friendly pieces on a threatened unsafe square
    const friendlyAtDest = myPieces.filter(
      (p) =>
        p.pieceIndex !== move.pieceIndex &&
        p.status === 'active' &&
        p.position === move.toPosition,
    ).length;
    if (friendlyAtDest > 0) {
      score -= toThreat * friendlyAtDest * 30;
    }
  }

  // Mild preference for keeping safe cover when an alternative exists
  if (
    move.fromStatus === 'active' &&
    isSafeTrackIndex(move.fromPosition) &&
    move.toStatus === 'active' &&
    !isSafeTrackIndex(move.toPosition)
  ) {
    score -= toThreat > 0 ? 12 : 3;
  }

  return score;
}

/**
 * Scores a valid move for 'medium' or 'hard' AI difficulty.
 */
export function scoreAiMove(
  state: GameStateSnapshot,
  move: ValidMove,
  difficulty: Exclude<AiDifficulty, 'easy'>,
): number {
  return difficulty === 'hard'
    ? scoreHardMove(state, move)
    : scoreMediumMove(state, move);
}

/**
 * Selects a move from `state.validMoves` according to the requested AI difficulty.
 * Throws if `state.validMoves` is empty.
 */
export function chooseAiMove(
  state: GameStateSnapshot,
  difficulty: AiDifficulty,
  rng: () => number = Math.random,
): ValidMove {
  const { validMoves } = state;
  if (validMoves.length === 0) {
    throw new Error('Cannot choose AI move when validMoves is empty');
  }

  if (validMoves.length === 1) {
    return validMoves[0];
  }

  if (difficulty === 'easy') {
    const idx = Math.min(
      validMoves.length - 1,
      Math.max(0, Math.floor(rng() * validMoves.length)),
    );
    return validMoves[idx];
  }

  let bestScore = -Infinity;
  let topMoves: ValidMove[] = [];

  for (const move of validMoves) {
    const score = scoreAiMove(state, move, difficulty);
    if (score > bestScore + 1e-9) {
      bestScore = score;
      topMoves = [move];
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      topMoves.push(move);
    }
  }

  if (topMoves.length === 1) {
    return topMoves[0];
  }

  const pickIdx = Math.min(
    topMoves.length - 1,
    Math.max(0, Math.floor(rng() * topMoves.length)),
  );
  return topMoves[pickIdx];
}
