import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createInitialGameState,
  createInitialPieces,
  getNextTurnColor,
  processDiceRoll,
  rollDie,
} from '../src/game-engine/index.ts';
import type { CreateGamePlayerConfig } from '../src/types/index.ts';

function playersConfig(count: 2 | 3 | 4): CreateGamePlayerConfig[] {
  const all: CreateGamePlayerConfig[] = [
    { name: 'Ana', color: 'red', isAi: false },
    { name: 'Beto', color: 'green', isAi: false },
    { name: 'Carla', color: 'yellow', isAi: false },
    { name: 'Diego', color: 'blue', isAi: false },
  ];
  return all.slice(0, count);
}

describe('game-engine', () => {
  it('creates 4 pieces per player in base and deterministic rollDie', () => {
    const state = createInitialGameState({
      mode: 'local_multiplayer',
      players: playersConfig(4),
    });

    expect(state.pieces).toHaveLength(16);
    for (const p of state.pieces) {
      expect(p.status).toBe('base');
      expect(p.position).toBe(-1);
      expect(p.stepsWalked).toBe(0);
    }

    const rawPieces = createInitialPieces('g-1', state.game.players);
    expect(rawPieces).toHaveLength(16);

    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.5)).toBe(4);
    expect(rollDie(() => 0.999999)).toBe(6);
  });

  it('auto-advances turn when there are no valid moves across 2, 3, and 4 players', () => {
    for (const count of [2, 3, 4] as const) {
      let state = createInitialGameState({
        mode: 'local_multiplayer',
        players: playersConfig(count),
      });

      const colors = state.game.players.map((p) => p.color);
      for (let i = 0; i < count; i += 1) {
        expect(state.game.currentTurnColor).toBe(colors[i]);
        const rolled = processDiceRoll(state, 3);
        expect(rolled.autoAdvanced).toBe(true);
        expect(rolled.forfeitReason).toBe('no_valid_moves');
        expect(rolled.turnPhase).toBe('waiting_roll');
        expect(rolled.validMoves).toEqual([]);
        expect(rolled.recordedMove?.moveType).toBe('no_valid_moves');
        state = rolled.state;
      }

      // Wrapped back to first player
      expect(state.game.currentTurnColor).toBe(colors[0]);
      expect(state.game.turnNumber).toBe(count + 1);
    }
  });

  it('grants extra turn on rolling 6 and handles triple-six forfeit vs disabled rule', () => {
    // cancel_turn (default)
    let state = createInitialGameState({
      mode: 'local_multiplayer',
      players: playersConfig(2),
      tripleSixRule: 'cancel_turn',
    });

    // 1st six -> move piece 0 out of base -> stays red
    let roll1 = processDiceRoll(state, 6);
    expect(roll1.consecutiveSixes).toBe(1);
    expect(roll1.forfeitReason).toBeNull();
    let move1 = applyMove(roll1.state, 0);
    expect(move1.grantsExtraTurn).toBe(true);
    expect(move1.state.game.currentTurnColor).toBe('red');
    expect(move1.state.consecutiveSixes).toBe(1);

    // 2nd six -> move piece 0 six steps -> stays red
    let roll2 = processDiceRoll(move1.state, 6);
    expect(roll2.consecutiveSixes).toBe(2);
    let move2 = applyMove(roll2.state, 0);
    expect(move2.grantsExtraTurn).toBe(true);
    expect(move2.state.game.currentTurnColor).toBe('red');
    expect(move2.state.consecutiveSixes).toBe(2);

    // 3rd six -> forfeited immediately without moving!
    let roll3 = processDiceRoll(move2.state, 6);
    expect(roll3.autoAdvanced).toBe(true);
    expect(roll3.forfeitReason).toBe('triple_six_forfeit');
    expect(roll3.recordedMove?.moveType).toBe('triple_six_forfeit');
    expect(roll3.state.game.currentTurnColor).toBe('green');
    expect(roll3.state.consecutiveSixes).toBe(0);
    expect(roll3.state.game.players[0].sixesRolled).toBe(3);

    // disabled rule allows 3rd six
    let relaxedState = createInitialGameState({
      mode: 'local_multiplayer',
      players: playersConfig(2),
      tripleSixRule: 'disabled',
    });
    relaxedState = applyMove(processDiceRoll(relaxedState, 6).state, 0).state;
    relaxedState = applyMove(processDiceRoll(relaxedState, 6).state, 0).state;
    const roll3Relaxed = processDiceRoll(relaxedState, 6);
    expect(roll3Relaxed.autoAdvanced).toBe(false);
    expect(roll3Relaxed.forfeitReason).toBeNull();
    expect(roll3Relaxed.turnPhase).toBe('waiting_move');
    expect(roll3Relaxed.consecutiveSixes).toBe(3);
  });

  it('resolves captures (including stacked opponents), updates stats, and grants extra turn', () => {
    const baseState = createInitialGameState({
      mode: 'local_multiplayer',
      players: playersConfig(2),
    });

    // Red piece 0 at pos 2 (steps 2), two Green pieces at pos 5 (unsafe square)
    const pieces = baseState.pieces.map((p) => {
      if (p.color === 'red' && p.pieceIndex === 0) {
        return { ...p, status: 'active' as const, position: 2, stepsWalked: 2 };
      }
      if (p.color === 'green' && (p.pieceIndex === 0 || p.pieceIndex === 1)) {
        return {
          ...p,
          status: 'active' as const,
          position: 5,
          stepsWalked: (5 - 13 + 52) % 52,
        };
      }
      return p;
    });

    const state = { ...baseState, pieces };
    const rolled = processDiceRoll(state, 3);
    expect(rolled.validMoves[0].moveType).toBe('capture');

    const moved = applyMove(rolled.state, 0);
    expect(moved.grantsExtraTurn).toBe(true);
    expect(moved.capturedPieces).toHaveLength(2);
    expect(moved.move.moveType).toBe('capture');
    expect(moved.state.game.currentTurnColor).toBe('red');
    expect(moved.state.consecutiveSixes).toBe(0);

    const redPlayer = moved.state.game.players.find((p) => p.color === 'red')!;
    const greenPlayer = moved.state.game.players.find((p) => p.color === 'green')!;
    expect(redPlayer.capturesCount).toBe(2);
    expect(greenPlayer.timesCaptured).toBe(2);

    const greenPieces = moved.state.pieces.filter((p) => p.color === 'green');
    expect(greenPieces.every((p) => p.status === 'base' && p.position === -1)).toBe(
      true,
    );
  });

  it('grants extra turn on finishing a piece and detects victory on the 4th piece', () => {
    const baseState = createInitialGameState({
      mode: 'local_multiplayer',
      players: playersConfig(2),
    });

    // Put 2 red pieces finished, 2 red pieces at home_stretch pos 3 (steps 54)
    const pieces = baseState.pieces.map((p) => {
      if (p.color !== 'red') return p;
      if (p.pieceIndex < 2) {
        return { ...p, status: 'finished' as const, position: 5, stepsWalked: 56 };
      }
      return { ...p, status: 'home_stretch' as const, position: 3, stepsWalked: 54 };
    });

    const players = baseState.game.players.map((pl) =>
      pl.color === 'red' ? { ...pl, finishedPieces: 2 } : pl,
    );

    const state = {
      ...baseState,
      game: { ...baseState.game, players },
      pieces,
    };

    // Finish 3rd piece with roll 2 -> grants extra turn, game not finished
    const roll3rd = processDiceRoll(state, 2);
    const move3rd = applyMove(roll3rd.state, 2);
    expect(move3rd.gameFinished).toBe(false);
    expect(move3rd.grantsExtraTurn).toBe(true);
    expect(move3rd.state.game.currentTurnColor).toBe('red');
    expect(move3rd.state.game.players[0].finishedPieces).toBe(3);

    // Finish 4th piece with roll 2 -> game finishes!
    const roll4th = processDiceRoll(move3rd.state, 2);
    const move4th = applyMove(roll4th.state, 3);
    expect(move4th.gameFinished).toBe(true);
    expect(move4th.winnerColor).toBe('red');
    expect(move4th.grantsExtraTurn).toBe(false);
    expect(move4th.state.game.status).toBe('finished');
    expect(move4th.state.turnPhase).toBe('finished');
    expect(move4th.state.game.winnerName).toBe('Ana');
    expect(move4th.state.game.players[0].isWinner).toBe(true);
    expect(move4th.state.game.players[0].finishOrder).toBe(1);
    expect(move4th.state.game.players[0].finishedPieces).toBe(4);
  });

  it('skips finished players in getNextTurnColor and validates phase guards', () => {
    const state = createInitialGameState({
      mode: 'local_multiplayer',
      players: playersConfig(3),
    });
    const playersWithFinishedGreen = state.game.players.map((p) =>
      p.color === 'green' ? { ...p, finishedPieces: 4, isWinner: true } : p,
    );
    expect(getNextTurnColor(playersWithFinishedGreen, 'red')).toBe('yellow');

    expect(() => applyMove(state, 0)).toThrow();
    const rolled = processDiceRoll(state, 6);
    expect(() => processDiceRoll(rolled.state, 2)).toThrow();
    expect(() => applyMove(rolled.state, 99)).toThrow();
  });
});
