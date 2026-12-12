import { describe, expect, it } from 'vitest';
import { chooseAiMove, getThreatProbability } from '../src/ai/index.ts';
import { createInitialGameState, processDiceRoll } from '../src/game-engine/index.ts';
import type { AiDifficulty, CreateGamePlayerConfig } from '../src/types/index.ts';

function makeAiGameState(difficulty: AiDifficulty = 'hard') {
  const players: CreateGamePlayerConfig[] = [
    { name: 'Bot', color: 'red', isAi: true, aiDifficulty: difficulty },
    { name: 'Human', color: 'green', isAi: false },
  ];
  return createInitialGameState({
    mode: 'vs_ai',
    players,
  });
}

describe('ai', () => {
  it('returns valid moves across easy, medium, and hard difficulties', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const base = makeAiGameState(difficulty);
      const rolled = processDiceRoll(base, 6);
      const chosen = chooseAiMove(rolled.state, difficulty, () => 0.4);
      expect(rolled.validMoves).toContainEqual(chosen);
    }
  });

  it('throws when validMoves is empty and handles easy RNG selection', () => {
    const base = makeAiGameState('easy');
    expect(() => chooseAiMove(base, 'easy')).toThrow();

    const rolled = processDiceRoll(base, 6);
    expect(chooseAiMove(rolled.state, 'easy', () => 0).pieceIndex).toBe(0);
    expect(chooseAiMove(rolled.state, 'easy', () => 0.99).pieceIndex).toBe(3);
  });

  it('medium and hard AI prefer capturing over an ordinary move', () => {
    for (const difficulty of ['medium', 'hard'] as const) {
      const base = makeAiGameState(difficulty);
      const pieces = base.pieces.map((p) => {
        if (p.color === 'red' && p.pieceIndex === 0) {
          // Piece 0 can capture green at pos 5 with roll 3
          return { ...p, status: 'active' as const, position: 2, stepsWalked: 2 };
        }
        if (p.color === 'red' && p.pieceIndex === 1) {
          // Piece 1 makes an ordinary move 10 -> 13 (wait 13 is safe, use 14 -> 17)
          return { ...p, status: 'active' as const, position: 14, stepsWalked: 14 };
        }
        if (p.color === 'green' && p.pieceIndex === 0) {
          return {
            ...p,
            status: 'active' as const,
            position: 5,
            stepsWalked: (5 - 13 + 52) % 52,
          };
        }
        return p;
      });

      const rolled = processDiceRoll({ ...base, pieces }, 3);
      const chosen = chooseAiMove(rolled.state, difficulty);
      expect(chosen.pieceIndex).toBe(0);
      expect(chosen.moveType).toBe('capture');
    }
  });

  it('hard AI prefers capturing high-progress opponent and escaping danger to a safe square', () => {
    const base = makeAiGameState('hard');

    // Scenario 1: Two possible captures — piece 0 captures high-progress green, piece 1 captures low-progress green
    const capturePieces = base.pieces.map((p) => {
      if (p.color === 'red' && p.pieceIndex === 0) {
        return { ...p, status: 'active' as const, position: 2, stepsWalked: 2 };
      }
      if (p.color === 'red' && p.pieceIndex === 1) {
        return { ...p, status: 'active' as const, position: 16, stepsWalked: 16 };
      }
      if (p.color === 'green' && p.pieceIndex === 0) {
        // High progress: track index 5 is 44 steps for green!
        return { ...p, status: 'active' as const, position: 5, stepsWalked: 44 };
      }
      if (p.color === 'green' && p.pieceIndex === 1) {
        // Low progress: track index 19 is 6 steps for green!
        return { ...p, status: 'active' as const, position: 19, stepsWalked: 6 };
      }
      return p;
    });

    const captureRoll = processDiceRoll({ ...base, pieces: capturePieces }, 3);
    const chosenCapture = chooseAiMove(captureRoll.state, 'hard');
    expect(chosenCapture.pieceIndex).toBe(0);

    // Scenario 2: Escaping immediate threat onto star square 8 vs moving another safe piece onto threatened square 17
    const escapePieces = base.pieces.map((p) => {
      if (p.color === 'red' && p.pieceIndex === 0) {
        // At pos 5 (threatened by green at pos 2, distance 3) -> moves +3 to safe star square 8!
        return { ...p, status: 'active' as const, position: 5, stepsWalked: 5 };
      }
      if (p.color === 'red' && p.pieceIndex === 1) {
        // At safe square 13 -> moving +3 to 16 walks into green threat at 14 (distance 2)
        return { ...p, status: 'active' as const, position: 13, stepsWalked: 13 };
      }
      if (p.color === 'green' && p.pieceIndex === 0) {
        return { ...p, status: 'active' as const, position: 2, stepsWalked: 41 };
      }
      if (p.color === 'green' && p.pieceIndex === 1) {
        return { ...p, status: 'active' as const, position: 14, stepsWalked: 1 };
      }
      return p;
    });

    const escapeRoll = processDiceRoll({ ...base, pieces: escapePieces }, 3);
    const chosenEscape = chooseAiMove(escapeRoll.state, 'hard');
    expect(chosenEscape.pieceIndex).toBe(0);
    expect(chosenEscape.toPosition).toBe(8);
  });

  it('computes exact threat probability and ignores opponents turning into home stretch', () => {
    const base = makeAiGameState('hard');
    const pieces = base.pieces.map((p) => {
      if (p.color === 'green' && p.pieceIndex === 0) {
        // Green at pos 11 has stepsWalked = 50 (next step enters green's home stretch, cannot reach track 14!)
        return { ...p, status: 'active' as const, position: 11, stepsWalked: 50 };
      }
      return p;
    });

    // Safe square always 0
    expect(getThreatProbability(pieces, 'red', 8)).toBe(0);
    // Green at stepsWalked=50 cannot land on track 14
    expect(getThreatProbability(pieces, 'red', 14)).toBe(0);

    // Green at pos 14 (stepsWalked=1) CAN hit track 17
    pieces[4] = { ...pieces[4], position: 14, stepsWalked: 1 };
    expect(getThreatProbability(pieces, 'red', 17)).toBeCloseTo(1 / 6, 5);
  });

  it('hard AI always takes the winning 4th-piece finish move', () => {
    const base = makeAiGameState('hard');
    const pieces = base.pieces.map((p) => {
      if (p.color !== 'red') return p;
      if (p.pieceIndex < 3) {
        return { ...p, status: 'finished' as const, position: 5, stepsWalked: 56 };
      }
      return { ...p, status: 'home_stretch' as const, position: 3, stepsWalked: 54 };
    });

    const rolled = processDiceRoll({ ...base, pieces }, 2);
    const chosen = chooseAiMove(rolled.state, 'hard');
    expect(chosen.pieceIndex).toBe(3);
    expect(chosen.moveType).toBe('finish');
  });
});
