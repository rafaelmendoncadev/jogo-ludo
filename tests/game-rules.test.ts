import { describe, expect, it } from 'vitest';
import {
  BASE_SLOTS,
  FINISH_STEPS,
  GOAL_COORDS,
  HOME_STRETCH_COORDS,
  MAIN_TRACK,
  MAIN_TRACK_LENGTH,
  SAFE_TRACK_INDICES,
  STAR_TRACK_INDICES,
  START_TRACK_INDEX,
  getPieceBoardCoords,
  getStepByStepCoords,
  getStepsWalkedFromState,
  getTrackIndex,
  getValidMoves,
  hasPlayerWon,
  isSafeTrackIndex,
  isStarTrackIndex,
  isTripleSixForfeit,
} from '../src/game-rules/index.ts';
import type { Piece, PlayerColor } from '../src/types/index.ts';

function makePiece(
  color: PlayerColor,
  pieceIndex: number,
  overrides: Partial<Piece> = {},
): Piece {
  return {
    id: `${color}-${pieceIndex}`,
    gameId: 'game-1',
    color,
    pieceIndex,
    status: 'base',
    position: -1,
    stepsWalked: 0,
    ...overrides,
  };
}

function makeAllInBase(colors: PlayerColor[] = ['red', 'green', 'yellow', 'blue']): Piece[] {
  const pieces: Piece[] = [];
  for (const color of colors) {
    for (let i = 0; i < 4; i += 1) {
      pieces.push(makePiece(color, i));
    }
  }
  return pieces;
}

describe('board-layout', () => {
  it('defines a 52-cell unique MAIN_TRACK inside 0..14 grid', () => {
    expect(MAIN_TRACK).toHaveLength(52);
    const seen = new Set<string>();
    for (const [r, c] of MAIN_TRACK) {
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(14);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(14);
      seen.add(`${r},${c}`);
    }
    expect(seen.size).toBe(52);
  });

  it('places start, star, home stretch, base slots, and goal coords accurately', () => {
    expect(START_TRACK_INDEX).toEqual({
      red: 0,
      green: 13,
      yellow: 26,
      blue: 39,
    });
    expect(SAFE_TRACK_INDICES).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);
    expect(STAR_TRACK_INDICES).toEqual([8, 21, 34, 47]);

    expect(MAIN_TRACK[8]).toEqual([2, 6]);
    expect(MAIN_TRACK[21]).toEqual([6, 12]);
    expect(MAIN_TRACK[34]).toEqual([12, 8]);
    expect(MAIN_TRACK[47]).toEqual([8, 2]);

    for (const color of ['red', 'green', 'yellow', 'blue'] as const) {
      expect(HOME_STRETCH_COORDS[color]).toHaveLength(5);
      expect(BASE_SLOTS[color]).toHaveLength(4);
      expect(GOAL_COORDS[color]).toHaveLength(2);
    }
  });

  it('converts stepsWalked <-> track index & status/position consistently', () => {
    expect(getTrackIndex('red', 0)).toBe(0);
    expect(getTrackIndex('red', 50)).toBe(50);
    expect(getTrackIndex('red', 51)).toBe(-1);

    expect(getTrackIndex('green', 0)).toBe(13);
    expect(getTrackIndex('green', 39)).toBe(0);
    expect(getTrackIndex('green', 50)).toBe(11);

    expect(getTrackIndex('yellow', 50)).toBe(24);
    expect(getTrackIndex('blue', 50)).toBe(37);

    expect(getStepsWalkedFromState('green', 'active', 0)).toBe(39);
    expect(getStepsWalkedFromState('green', 'home_stretch', 2)).toBe(53);
    expect(getStepsWalkedFromState('green', 'finished', 5)).toBe(FINISH_STEPS);
    expect(getStepsWalkedFromState('green', 'base', -1)).toBe(0);
  });

  it('computes step-by-step animation coordinates across transitions', () => {
    // Exit base -> start square
    expect(getStepByStepCoords('red', 'base', -1, 'active', 0, 2)).toEqual([
      [6, 1],
    ]);

    // Active wrap-around and enter home stretch (red: steps 49 -> 52)
    // step 50 = track 50 [7,0], step 51 = home_stretch[0] [7,1], step 52 = home_stretch[1] [7,2]
    const path = getStepByStepCoords('red', 'active', 49, 'home_stretch', 1, 0);
    expect(path).toEqual([
      [7, 0],
      [7, 1],
      [7, 2],
    ]);

    // Home stretch to goal (yellow: home_stretch 3 -> finished 5)
    const finishPath = getStepByStepCoords(
      'yellow',
      'home_stretch',
      3,
      'finished',
      5,
      1,
    );
    expect(finishPath).toEqual([
      HOME_STRETCH_COORDS.yellow[4],
      GOAL_COORDS.yellow,
    ]);

    expect(getPieceBoardCoords('blue', 'base', -1, 3)).toEqual(
      BASE_SLOTS.blue[3],
    );
  });
});

describe('rules', () => {
  it('allows exiting base only when rolling a 6', () => {
    const pieces = makeAllInBase(['red', 'green']);

    for (let die = 1; die <= 5; die += 1) {
      expect(getValidMoves(pieces, 'red', die)).toEqual([]);
    }

    const movesOnSix = getValidMoves(pieces, 'red', 6);
    expect(movesOnSix).toHaveLength(4);
    for (const move of movesOnSix) {
      expect(move.moveType).toBe('exit_base');
      expect(move.fromStatus).toBe('base');
      expect(move.toStatus).toBe('active');
      expect(move.toPosition).toBe(START_TRACK_INDEX.red);
      expect(move.stepsAfter).toBe(0);
      expect(move.grantsExtraTurn).toBe(true);
    }
  });

  it('moves active pieces accurately around the 52-cell track', () => {
    const pieces = makeAllInBase(['blue', 'red']);
    // Blue starts at 39; stepsWalked = 10 -> track index 49
    pieces[0] = makePiece('blue', 0, {
      status: 'active',
      position: (39 + 10) % MAIN_TRACK_LENGTH,
      stepsWalked: 10,
    });

    const moves = getValidMoves(pieces, 'blue', 5);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({
      pieceIndex: 0,
      moveType: 'normal',
      fromStatus: 'active',
      fromPosition: 49,
      toStatus: 'active',
      toPosition: 2, // (49 + 5) % 52 = 2
      stepsAfter: 15,
      capturedColor: null,
      capturedPieceIndex: null,
      grantsExtraTurn: false,
    });
  });

  it('protects all 8 safe squares from capture', () => {
    expect(SAFE_TRACK_INDICES).toHaveLength(8);
    for (const safeIdx of SAFE_TRACK_INDICES) {
      expect(isSafeTrackIndex(safeIdx)).toBe(true);
    }
    expect(isStarTrackIndex(8)).toBe(true);
    expect(isStarTrackIndex(0)).toBe(false);

    for (const safeIdx of SAFE_TRACK_INDICES) {
      const pieces = makeAllInBase(['red', 'green']);
      // Place green opponent on safeIdx (unless green would be in home_stretch, pick steps <= 50)
      const greenSteps = (safeIdx - START_TRACK_INDEX.green + 52) % 52;
      if (greenSteps <= 50) {
        pieces[4] = makePiece('green', 0, {
          status: 'active',
          position: safeIdx,
          stepsWalked: greenSteps,
        });
      }

      // Place red 3 steps before safeIdx
      const redDestSteps = (safeIdx - START_TRACK_INDEX.red + 52) % 52;
      if (redDestSteps >= 3 && redDestSteps <= 50) {
        const fromSteps = redDestSteps - 3;
        pieces[0] = makePiece('red', 0, {
          status: 'active',
          position: getTrackIndex('red', fromSteps),
          stepsWalked: fromSteps,
        });

        const moves = getValidMoves(pieces, 'red', 3);
        expect(moves).toHaveLength(1);
        expect(moves[0].toPosition).toBe(safeIdx);
        expect(moves[0].moveType).toBe('normal');
        expect(moves[0].capturedColor).toBeNull();
        expect(moves[0].grantsExtraTurn).toBe(false);
      }
    }
  });

  it('triggers capture on unsafe squares and grants an extra turn', () => {
    const pieces = makeAllInBase(['red', 'yellow']);
    // Unsafe square 5 ([5,6])
    pieces[0] = makePiece('red', 0, {
      status: 'active',
      position: 2,
      stepsWalked: 2,
    });
    pieces[4] = makePiece('yellow', 0, {
      status: 'active',
      position: 5,
      stepsWalked: (5 - 26 + 52) % 52,
    });

    const moves = getValidMoves(pieces, 'red', 3);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({
      pieceIndex: 0,
      moveType: 'capture',
      toStatus: 'active',
      toPosition: 5,
      capturedColor: 'yellow',
      capturedPieceIndex: 0,
      grantsExtraTurn: true,
    });
  });

  it('handles home stretch entry, exact finish, and overshoot rejection', () => {
    const pieces = makeAllInBase(['red']);
    // Red at stepsWalked = 49 (track index 49)
    pieces[0] = makePiece('red', 0, {
      status: 'active',
      position: 49,
      stepsWalked: 49,
    });
    // Red at stepsWalked = 54 (home_stretch index 3)
    pieces[1] = makePiece('red', 1, {
      status: 'home_stretch',
      position: 3,
      stepsWalked: 54,
    });

    // Roll 3: piece 0 enters home_stretch at 52 (pos 1); piece 1 would overshoot (54+3=57 > 56)
    const movesStrict = getValidMoves(pieces, 'red', 3, true);
    expect(movesStrict).toHaveLength(1);
    expect(movesStrict[0]).toMatchObject({
      pieceIndex: 0,
      moveType: 'enter_home_stretch',
      toStatus: 'home_stretch',
      toPosition: 1,
      stepsAfter: 52,
      grantsExtraTurn: false,
    });

    // Roll 2: piece 1 finishes exactly (54+2=56) and grants extra turn
    const finishMoves = getValidMoves(pieces, 'red', 2, true);
    expect(finishMoves.some((m) => m.pieceIndex === 1 && m.moveType === 'finish')).toBe(true);
    const finishMove = finishMoves.find((m) => m.pieceIndex === 1)!;
    expect(finishMove.toStatus).toBe('finished');
    expect(finishMove.toPosition).toBe(5);
    expect(finishMove.stepsAfter).toBe(56);
    expect(finishMove.grantsExtraTurn).toBe(true);

    // With exactFinishRequired = false, piece 1 can overshoot to finish
    const movesRelaxed = getValidMoves(pieces, 'red', 3, false);
    expect(movesRelaxed.some((m) => m.pieceIndex === 1 && m.moveType === 'finish')).toBe(true);
  });

  it('evaluates triple-six forfeit rule and win detection', () => {
    expect(isTripleSixForfeit('cancel_turn', 2)).toBe(false);
    expect(isTripleSixForfeit('cancel_turn', 3)).toBe(true);
    expect(isTripleSixForfeit('disabled', 3)).toBe(false);

    const pieces = makeAllInBase(['red']);
    expect(hasPlayerWon(pieces, 'red')).toBe(false);
    for (let i = 0; i < 4; i += 1) {
      pieces[i] = makePiece('red', i, {
        status: 'finished',
        position: 5,
        stepsWalked: 56,
      });
    }
    expect(hasPlayerWon(pieces, 'red')).toBe(true);
  });
});
