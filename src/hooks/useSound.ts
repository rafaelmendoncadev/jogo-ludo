import { useCallback, useMemo } from 'react';
import {
  playCapture,
  playClick,
  playDiceRoll,
  playExitBase,
  playFinishPiece,
  playStep,
  playTurnBlocked,
  playVictory,
} from '../assets/sound';

export interface SoundControls {
  playDiceRoll: () => void;
  playStep: () => void;
  playExitBase: () => void;
  playCapture: () => void;
  playFinishPiece: () => void;
  playVictory: () => void;
  playTurnBlocked: () => void;
  playClick: () => void;
}

export function useSound(enabled: boolean, volume: number): SoundControls {
  const trigger = useCallback(
    (fn: (vol: number) => void) => {
      if (!enabled || volume <= 0) return;
      fn(volume);
    },
    [enabled, volume],
  );

  return useMemo(
    () => ({
      playDiceRoll: () => trigger(playDiceRoll),
      playStep: () => trigger(playStep),
      playExitBase: () => trigger(playExitBase),
      playCapture: () => trigger(playCapture),
      playFinishPiece: () => trigger(playFinishPiece),
      playVictory: () => trigger(playVictory),
      playTurnBlocked: () => trigger(playTurnBlocked),
      playClick: () => trigger(playClick),
    }),
    [trigger],
  );
}
