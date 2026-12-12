import type { PieceStatus, PlayerColor } from '../types/index.ts';

export type BoardCoord = readonly [number, number];

/**
 * 52-cell clockwise outer track on the 15x15 classic Ludo grid (0..14 rows/cols).
 * Index 0 is Red's start square [6, 1].
 */
export const MAIN_TRACK: readonly BoardCoord[] = [
  // 0..4: Red arm top row moving right
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  // 5..10: Top arm left col moving up
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  // 11: Top middle turn
  [0, 7],
  // 12..17: Top arm right col moving down (13 is Green start)
  [0, 8],
  [1, 8],
  [2, 8],
  [3, 8],
  [4, 8],
  [5, 8],
  // 18..23: Right arm top row moving right
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 12],
  [6, 13],
  [6, 14],
  // 24: Right middle turn
  [7, 14],
  // 25..30: Right arm bottom row moving left (26 is Yellow start)
  [8, 14],
  [8, 13],
  [8, 12],
  [8, 11],
  [8, 10],
  [8, 9],
  // 31..36: Bottom arm right col moving down
  [9, 8],
  [10, 8],
  [11, 8],
  [12, 8],
  [13, 8],
  [14, 8],
  // 37: Bottom middle turn
  [14, 7],
  // 38..43: Bottom arm left col moving up (39 is Blue start)
  [14, 6],
  [13, 6],
  [12, 6],
  [11, 6],
  [10, 6],
  [9, 6],
  // 44..49: Left arm bottom row moving left
  [8, 5],
  [8, 4],
  [8, 3],
  [8, 2],
  [8, 1],
  [8, 0],
  // 50: Left middle turn
  [7, 0],
  // 51: Top-left corner entry back to 0
  [6, 0],
] as const;

export const MAIN_TRACK_LENGTH = 52;
export const MAX_ACTIVE_STEPS = 50;
export const HOME_STRETCH_START_STEPS = 51;
export const HOME_STRETCH_END_STEPS = 55;
export const FINISH_STEPS = 56;

export const START_TRACK_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const STAR_TRACK_INDICES = [8, 21, 34, 47] as const;

export const SAFE_TRACK_INDICES = [0, 8, 13, 21, 26, 34, 39, 47] as const;

export const HOME_STRETCH_COORDS: Record<PlayerColor, [number, number][]> = {
  red: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  green: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  yellow: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
  blue: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
};

export const BASE_SLOTS: Record<PlayerColor, [number, number][]> = {
  red: [
    [1.6, 1.6],
    [1.6, 3.4],
    [3.4, 1.6],
    [3.4, 3.4],
  ],
  green: [
    [1.6, 10.6],
    [1.6, 12.4],
    [3.4, 10.6],
    [3.4, 12.4],
  ],
  yellow: [
    [10.6, 10.6],
    [10.6, 12.4],
    [12.4, 10.6],
    [12.4, 12.4],
  ],
  blue: [
    [10.6, 1.6],
    [10.6, 3.4],
    [12.4, 1.6],
    [12.4, 3.4],
  ],
};

export const GOAL_COORDS: Record<PlayerColor, [number, number]> = {
  red: [7, 6.2],
  green: [6.2, 7],
  yellow: [7, 7.8],
  blue: [7.8, 7],
};

/**
 * Converts a player's active stepsWalked (0..50) to a global MAIN_TRACK index (0..51).
 * Returns -1 if stepsWalked is outside the active outer-track range.
 */
export function getTrackIndex(color: PlayerColor, stepsWalked: number): number {
  if (stepsWalked < 0 || stepsWalked > MAX_ACTIVE_STEPS) {
    return -1;
  }
  return (START_TRACK_INDEX[color] + stepsWalked) % MAIN_TRACK_LENGTH;
}

/**
 * Recovers stepsWalked (0..56) from a piece's status and position.
 * - base: 0 (position = -1)
 * - active: 0..50 (position = 0..51 global track index)
 * - home_stretch: 51..55 (position = 0..4 home stretch index)
 * - finished: 56 (position = 5)
 */
export function getStepsWalkedFromState(
  color: PlayerColor,
  status: PieceStatus,
  position: number,
): number {
  switch (status) {
    case 'base':
      return 0;
    case 'active':
      return (
        (position - START_TRACK_INDEX[color] + MAIN_TRACK_LENGTH) %
        MAIN_TRACK_LENGTH
      );
    case 'home_stretch':
      return HOME_STRETCH_START_STEPS + position;
    case 'finished':
      return FINISH_STEPS;
  }
}

/**
 * Maps a piece's (status, position, pieceIndex) to [row, col] coordinates on the 15x15 board.
 */
export function getPieceBoardCoords(
  color: PlayerColor,
  status: PieceStatus,
  position: number,
  pieceIndex: number = 0,
): [number, number] {
  switch (status) {
    case 'base': {
      const slots = BASE_SLOTS[color];
      const slot = slots[pieceIndex] ?? slots[0];
      return [slot[0], slot[1]];
    }
    case 'active': {
      const coord = MAIN_TRACK[position];
      if (!coord) {
        throw new Error(`Invalid active track position ${position} for ${color}`);
      }
      return [coord[0], coord[1]];
    }
    case 'home_stretch': {
      const stretch = HOME_STRETCH_COORDS[color];
      const coord = stretch[position];
      if (!coord) {
        throw new Error(
          `Invalid home_stretch position ${position} for ${color}`,
        );
      }
      return [coord[0], coord[1]];
    }
    case 'finished': {
      const goal = GOAL_COORDS[color];
      return [goal[0], goal[1]];
    }
  }
}

/**
 * Returns the sequence of [row, col] coordinates stepped onto during a move
 * from (fromStatus, fromPosition) to (toStatus, toPosition) for cell-by-cell animation.
 */
export function getStepByStepCoords(
  color: PlayerColor,
  fromStatus: PieceStatus,
  fromPosition: number,
  toStatus: PieceStatus,
  toPosition: number,
  pieceIndex: number = 0,
): [number, number][] {
  if (toStatus === 'base') {
    return [getPieceBoardCoords(color, 'base', -1, pieceIndex)];
  }

  if (fromStatus === 'base') {
    return [getPieceBoardCoords(color, toStatus, toPosition, pieceIndex)];
  }

  const fromSteps = getStepsWalkedFromState(color, fromStatus, fromPosition);
  const toSteps = getStepsWalkedFromState(color, toStatus, toPosition);

  if (toSteps <= fromSteps) {
    return [getPieceBoardCoords(color, toStatus, toPosition, pieceIndex)];
  }

  const coords: [number, number][] = [];
  for (let step = fromSteps + 1; step <= toSteps; step += 1) {
    if (step <= MAX_ACTIVE_STEPS) {
      const trackIdx = getTrackIndex(color, step);
      coords.push(getPieceBoardCoords(color, 'active', trackIdx, pieceIndex));
    } else if (step <= HOME_STRETCH_END_STEPS) {
      const stretchIdx = step - HOME_STRETCH_START_STEPS;
      coords.push(
        getPieceBoardCoords(color, 'home_stretch', stretchIdx, pieceIndex),
      );
    } else {
      coords.push(getPieceBoardCoords(color, 'finished', 5, pieceIndex));
    }
  }

  return coords;
}
