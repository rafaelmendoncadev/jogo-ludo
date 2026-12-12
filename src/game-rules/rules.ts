import {
  PIECES_PER_PLAYER,
  type Piece,
  type PieceStatus,
  type PlayerColor,
  type TripleSixRule,
  type ValidMove,
} from '../types/index.ts';
import {
  FINISH_STEPS,
  HOME_STRETCH_START_STEPS,
  MAX_ACTIVE_STEPS,
  SAFE_TRACK_INDICES,
  STAR_TRACK_INDICES,
  START_TRACK_INDEX,
  getStepsWalkedFromState,
  getTrackIndex,
} from './board-layout.ts';

const SAFE_TRACK_SET = new Set<number>(SAFE_TRACK_INDICES);
const STAR_TRACK_SET = new Set<number>(STAR_TRACK_INDICES);

/**
 * Returns true when a global MAIN_TRACK index (0..51) is safe from captures
 * (4 starting squares + 4 star squares).
 */
export function isSafeTrackIndex(trackIndex: number): boolean {
  return SAFE_TRACK_SET.has(trackIndex);
}

/**
 * Returns true when a global MAIN_TRACK index (0..51) is one of the 4 star squares.
 */
export function isStarTrackIndex(trackIndex: number): boolean {
  return STAR_TRACK_SET.has(trackIndex);
}

/**
 * Resolves a stepsWalked value (0..56) for an on-board piece into its
 * canonical { status, position, stepsWalked } tuple.
 */
export function resolveStepState(
  color: PlayerColor,
  stepsWalked: number,
): { status: PieceStatus; position: number; stepsWalked: number } {
  if (stepsWalked >= FINISH_STEPS) {
    return { status: 'finished', position: 5, stepsWalked: FINISH_STEPS };
  }
  if (stepsWalked >= HOME_STRETCH_START_STEPS) {
    return {
      status: 'home_stretch',
      position: stepsWalked - HOME_STRETCH_START_STEPS,
      stepsWalked,
    };
  }
  return {
    status: 'active',
    position: getTrackIndex(color, Math.max(0, stepsWalked)),
    stepsWalked: Math.max(0, stepsWalked),
  };
}

/**
 * Returns all opponent active pieces sitting on an unsafe MAIN_TRACK square.
 */
export function findCapturablePieces(
  pieces: readonly Piece[],
  movingColor: PlayerColor,
  trackIndex: number,
): Piece[] {
  if (trackIndex < 0 || isSafeTrackIndex(trackIndex)) {
    return [];
  }
  return pieces.filter(
    (p) =>
      p.color !== movingColor &&
      p.status === 'active' &&
      p.position === trackIndex,
  );
}

/**
 * Returns true when rolling a 6 with the current consecutiveSixes count
 * triggers a triple-six turn forfeit.
 */
export function isTripleSixForfeit(
  tripleSixRule: TripleSixRule,
  consecutiveSixesAfterRoll: number,
): boolean {
  return tripleSixRule === 'cancel_turn' && consecutiveSixesAfterRoll >= 3;
}

/**
 * Computes all valid moves for `color` given the current `pieces` and `diceValue` (1..6).
 *
 * Piece position convention:
 * - base: status='base', position=-1, stepsWalked=0
 * - active: status='active', position=0..51 (global MAIN_TRACK index), stepsWalked=0..50
 * - home_stretch: status='home_stretch', position=0..4, stepsWalked=51..55
 * - finished: status='finished', position=5, stepsWalked=56
 */
export function getValidMoves(
  pieces: readonly Piece[],
  color: PlayerColor,
  diceValue: number,
  exactFinishRequired: boolean = true,
): ValidMove[] {
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    return [];
  }

  const playerPieces = pieces
    .filter((p) => p.color === color)
    .sort((a, b) => a.pieceIndex - b.pieceIndex);

  const validMoves: ValidMove[] = [];

  for (const piece of playerPieces) {
    if (piece.status === 'finished') {
      continue;
    }

    if (piece.status === 'base') {
      if (diceValue === 6) {
        const startPos = START_TRACK_INDEX[color];
        validMoves.push({
          pieceIndex: piece.pieceIndex,
          color,
          moveType: 'exit_base',
          fromStatus: 'base',
          fromPosition: -1,
          toStatus: 'active',
          toPosition: startPos,
          stepsAfter: 0,
          capturedColor: null,
          capturedPieceIndex: null,
          grantsExtraTurn: true,
        });
      }
      continue;
    }

    const currentSteps = getStepsWalkedFromState(
      color,
      piece.status,
      piece.position,
    );
    const rawNextSteps = currentSteps + diceValue;

    if (rawNextSteps > FINISH_STEPS && exactFinishRequired) {
      continue;
    }

    const nextSteps = Math.min(rawNextSteps, FINISH_STEPS);
    const resolved = resolveStepState(color, nextSteps);

    if (resolved.status === 'finished') {
      validMoves.push({
        pieceIndex: piece.pieceIndex,
        color,
        moveType: 'finish',
        fromStatus: piece.status,
        fromPosition: piece.position,
        toStatus: 'finished',
        toPosition: 5,
        stepsAfter: FINISH_STEPS,
        capturedColor: null,
        capturedPieceIndex: null,
        grantsExtraTurn: true,
      });
      continue;
    }

    if (resolved.status === 'home_stretch') {
      validMoves.push({
        pieceIndex: piece.pieceIndex,
        color,
        moveType:
          piece.status === 'active' ? 'enter_home_stretch' : 'normal',
        fromStatus: piece.status,
        fromPosition: piece.position,
        toStatus: 'home_stretch',
        toPosition: resolved.position,
        stepsAfter: resolved.stepsWalked,
        capturedColor: null,
        capturedPieceIndex: null,
        grantsExtraTurn: diceValue === 6,
      });
      continue;
    }

    // Active track move (stepsWalked 0..50)
    const capturable =
      resolved.stepsWalked <= MAX_ACTIVE_STEPS
        ? findCapturablePieces(pieces, color, resolved.position)
        : [];
    const primaryCapture = capturable[0] ?? null;

    validMoves.push({
      pieceIndex: piece.pieceIndex,
      color,
      moveType: primaryCapture ? 'capture' : 'normal',
      fromStatus: piece.status,
      fromPosition: piece.position,
      toStatus: 'active',
      toPosition: resolved.position,
      stepsAfter: resolved.stepsWalked,
      capturedColor: primaryCapture ? primaryCapture.color : null,
      capturedPieceIndex: primaryCapture ? primaryCapture.pieceIndex : null,
      grantsExtraTurn: Boolean(primaryCapture) || diceValue === 6,
    });
  }

  return validMoves;
}

/**
 * Returns true if all 4 pieces of `color` have reached `finished`.
 */
export function hasPlayerWon(
  pieces: readonly Piece[],
  color: PlayerColor,
): boolean {
  const playerPieces = pieces.filter((p) => p.color === color);
  return (
    playerPieces.length >= PIECES_PER_PLAYER &&
    playerPieces.every((p) => p.status === 'finished')
  );
}
