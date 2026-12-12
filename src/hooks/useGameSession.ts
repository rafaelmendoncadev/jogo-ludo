import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../api/client';
import type { AnimatingPieceState } from '../components/board/LudoBoard';
import type { EventBannerInfo } from '../components/game/MoveFeed';
import { getStepByStepCoords } from '../game-rules/board-layout';
import {
  PLAYER_COLOR_LABELS,
  type AppSettings,
  type ExecuteMoveResponse,
  type GamePlayer,
  type GameStateSnapshot,
  type MoveRecord,
  type PlayerColor,
} from '../types/index';
import { useSound } from './useSound';

export interface UseGameSessionResult {
  state: GameStateSnapshot | null;
  loading: boolean;
  error: string | null;
  isRolling: boolean;
  isAnimatingPiece: boolean;
  animatingPiece: AnimatingPieceState | null;
  diceDisplayValue: number | null;
  eventBanner: EventBannerInfo | null;
  elapsedSeconds: number;
  roll: () => Promise<void>;
  selectPiece: (pieceIndex: number) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  restart: () => Promise<void>;
  abandon: () => Promise<void>;
}

const DEFAULT_RUNTIME_SETTINGS: Pick<
  AppSettings,
  'soundEnabled' | 'soundVolume' | 'aiSpeed' | 'autoMoveSingle'
> = {
  soundEnabled: true,
  soundVolume: 0.7,
  aiSpeed: 'normal',
  autoMoveSingle: false,
};

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function findPlayerName(players: GamePlayer[], color: PlayerColor): string {
  const found = players.find((p) => p.color === color);
  return found ? found.name : PLAYER_COLOR_LABELS[color];
}

export function useGameSession(
  gameId: string,
  externalSettings?: AppSettings | null,
): UseGameSessionResult {
  const [state, setState] = useState<GameStateSnapshot | null>(null);
  const [internalSettings, setInternalSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [isAnimatingPiece, setIsAnimatingPiece] = useState<boolean>(false);
  const [animatingPiece, setAnimatingPiece] = useState<AnimatingPieceState | null>(null);
  const [diceDisplayValue, setDiceDisplayValue] = useState<number | null>(null);
  const [eventBanner, setEventBanner] = useState<EventBannerInfo | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const effectiveSettings = externalSettings ?? internalSettings ?? DEFAULT_RUNTIME_SETTINGS;
  const sound = useSound(effectiveSettings.soundEnabled, effectiveSettings.soundVolume);

  const mountedRef = useRef<boolean>(true);
  const sessionEpochRef = useRef<number>(0);
  const humanBusyRef = useRef<boolean>(false);
  const aiLoopRunningRef = useRef<boolean>(false);
  const [isHumanBusy, setIsHumanBusy] = useState<boolean>(false);
  const bannerTimerRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);
  const stateRef = useRef<GameStateSnapshot | null>(null);
  const settingsRef = useRef(effectiveSettings);
  const soundRef = useRef(sound);

  stateRef.current = state;
  elapsedRef.current = elapsedSeconds;
  settingsRef.current = effectiveSettings;
  soundRef.current = sound;

  const pushBanner = useCallback(
    (text: string, tone: EventBannerInfo['tone'], color?: PlayerColor) => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setEventBanner({ id, text, tone, color });
      bannerTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) {
          setEventBanner((prev) => (prev?.id === id ? null : prev));
        }
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionEpochRef.current += 1;
      aiLoopRunningRef.current = false;
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  // Load internal settings only when not provided by parent
  useEffect(() => {
    if (externalSettings !== undefined) return;
    let active = true;
    apiClient
      .getSettings()
      .then((loadedSettings) => {
        if (active && mountedRef.current) {
          setInternalSettings(loadedSettings);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [externalSettings]);

  // Load initial game snapshot only when gameId changes
  useEffect(() => {
    sessionEpochRef.current += 1;
    const epoch = sessionEpochRef.current;
    humanBusyRef.current = false;
    aiLoopRunningRef.current = false;

    setIsHumanBusy(false);
    setLoading(true);
    setError(null);
    stateRef.current = null;
    setState(null);
    setAnimatingPiece(null);
    setIsRolling(false);
    setIsAnimatingPiece(false);
    setEventBanner(null);

    const load = async () => {
      try {
        const snapshot = await apiClient.getGame(gameId);
        if (!mountedRef.current || sessionEpochRef.current !== epoch) return;
        stateRef.current = snapshot;
        setState(snapshot);
        setElapsedSeconds(snapshot.game.durationSeconds ?? 0);
        setDiceDisplayValue(snapshot.lastDiceValue ?? null);
      } catch (err) {
        if (!mountedRef.current || sessionEpochRef.current !== epoch) return;
        setError(err instanceof Error ? err.message : 'Não foi possível carregar a partida.');
      } finally {
        if (mountedRef.current && sessionEpochRef.current === epoch) {
          setLoading(false);
        }
      }
    };

    void load();
  }, [gameId]);

  // Live elapsed match timer while game is actively in progress
  const gameStatus = state?.game.status;
  useEffect(() => {
    if (loading || gameStatus !== 'in_progress') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [loading, gameStatus]);

  const isStale = useCallback(
    (epoch: number) => !mountedRef.current || sessionEpochRef.current !== epoch,
    [],
  );

  const animateMoveSequence = useCallback(
    async (move: MoveRecord, epoch: number): Promise<boolean> => {
      const pieceIndex = move.pieceIndex ?? 0;
      const fromStatus = move.fromStatus ?? 'base';
      const fromPosition = move.fromPosition ?? -1;
      const toStatus = move.toStatus ?? 'active';
      const toPosition = move.toPosition ?? 0;

      const coords = getStepByStepCoords(
        move.playerColor,
        fromStatus,
        fromPosition,
        toStatus,
        toPosition,
        pieceIndex,
      );

      if (coords.length === 0) return true;

      const reduced = prefersReducedMotion();
      setIsAnimatingPiece(true);

      try {
        if (move.moveType === 'exit_base') {
          soundRef.current.playExitBase();
          const [row, col] = coords[0];
          setAnimatingPiece({ color: move.playerColor, pieceIndex, row, col });
          await sleep(reduced ? 10 : settingsRef.current.aiSpeed === 'fast' ? 110 : 170);
          return !isStale(epoch);
        }

        const stepMs = reduced ? 0 : settingsRef.current.aiSpeed === 'fast' ? 50 : 95;
        for (const [row, col] of coords) {
          if (isStale(epoch)) return false;
          setAnimatingPiece({ color: move.playerColor, pieceIndex, row, col });
          soundRef.current.playStep();
          await sleep(stepMs);
        }

        return !isStale(epoch);
      } finally {
        if (mountedRef.current) {
          setAnimatingPiece(null);
          setIsAnimatingPiece(false);
        }
      }
    },
    [isStale],
  );

  const finalizeMoveOutcome = useCallback(
    (res: ExecuteMoveResponse) => {
      stateRef.current = res.state;
      setState(res.state);
      const players = res.state.game.players;
      const actor = findPlayerName(players, res.move.playerColor);

      if (res.gameFinished) {
        soundRef.current.playVictory();
        pushBanner(`${actor} venceu a partida!`, 'gold', res.move.playerColor);
        return;
      }

      if (res.move.moveType === 'capture' && res.move.capturedColor) {
        const target = findPlayerName(players, res.move.capturedColor);
        soundRef.current.playCapture();
        pushBanner(`${actor} capturou ${target}! Jogada extra.`, 'danger', res.move.playerColor);
      } else if (res.move.moveType === 'finish') {
        soundRef.current.playFinishPiece();
        pushBanner(`${actor} completou uma peça! Jogada extra.`, 'success', res.move.playerColor);
      } else if (res.move.moveType === 'enter_home_stretch') {
        pushBanner(`${actor} entrou na reta final!`, 'info', res.move.playerColor);
      } else if (res.grantsExtraTurn && res.move.diceValue === 6) {
        pushBanner(`${actor} tirou 6 e joga novamente.`, 'gold', res.move.playerColor);
      }
    },
    [pushBanner],
  );

  const executeHumanMove = useCallback(
    async (pieceIndex: number, epoch: number) => {
      setError(null);
      try {
        const res = await apiClient.executeMove(gameId, pieceIndex);
        if (isStale(epoch)) return;

        const ok = await animateMoveSequence(res.move, epoch);
        if (!ok || isStale(epoch)) return;

        finalizeMoveOutcome(res);
      } catch (err) {
        if (!isStale(epoch)) {
          setError(err instanceof Error ? err.message : 'Não foi possível mover a peça.');
        }
      }
    },
    [animateMoveSequence, finalizeMoveOutcome, gameId, isStale],
  );

  const roll = useCallback(async () => {
    const current = stateRef.current;
    if (!current || current.game.status !== 'in_progress' || current.turnPhase !== 'waiting_roll') {
      return;
    }
    const activePlayer = current.game.players.find(
      (p) => p.color === current.game.currentTurnColor,
    );
    if (activePlayer?.isAi || humanBusyRef.current || aiLoopRunningRef.current) return;

    humanBusyRef.current = true;
    setIsHumanBusy(true);
    const epoch = sessionEpochRef.current;
    setError(null);
    setIsRolling(true);
    soundRef.current.playDiceRoll();

    try {
      const rollMinMs = prefersReducedMotion() ? 20 : 380;
      const [rollRes] = await Promise.all([apiClient.rollDice(gameId), sleep(rollMinMs)]);
      if (isStale(epoch)) return;

      setDiceDisplayValue(rollRes.diceValue);
      setIsRolling(false);
      stateRef.current = rollRes.state;
      setState(rollRes.state);

      const actor = findPlayerName(rollRes.state.game.players, current.game.currentTurnColor);

      if (rollRes.autoAdvanced) {
        soundRef.current.playTurnBlocked();
        if (rollRes.forfeitReason === 'triple_six_forfeit') {
          pushBanner(
            `${actor} tirou três 6 seguidos! Vez passada.`,
            'danger',
            current.game.currentTurnColor,
          );
        } else {
          pushBanner(
            `${actor} tirou ${rollRes.diceValue}, sem jogadas válidas.`,
            'info',
            current.game.currentTurnColor,
          );
        }
        return;
      }

      if (rollRes.diceValue === 6) {
        pushBanner(`${actor} tirou 6! Escolha uma peça.`, 'gold', current.game.currentTurnColor);
      }

      if (settingsRef.current.autoMoveSingle && rollRes.validMoves.length === 1) {
        await sleep(prefersReducedMotion() ? 20 : 220);
        if (isStale(epoch)) return;
        await executeHumanMove(rollRes.validMoves[0].pieceIndex, epoch);
      }
    } catch (err) {
      if (!isStale(epoch)) {
        setIsRolling(false);
        setError(err instanceof Error ? err.message : 'Erro ao rolar o dado.');
      }
    } finally {
      if (mountedRef.current && sessionEpochRef.current === epoch) {
        setIsRolling(false);
        setIsHumanBusy(false);
      }
      humanBusyRef.current = false;
    }
  }, [executeHumanMove, gameId, isStale, pushBanner]);

  const selectPiece = useCallback(
    async (pieceIndex: number) => {
      const current = stateRef.current;
      if (!current || current.game.status !== 'in_progress' || current.turnPhase !== 'waiting_move') {
        return;
      }
      const activePlayer = current.game.players.find(
        (p) => p.color === current.game.currentTurnColor,
      );
      if (activePlayer?.isAi || humanBusyRef.current || aiLoopRunningRef.current) return;
      if (!current.validMoves.some((m) => m.pieceIndex === pieceIndex)) return;

      humanBusyRef.current = true;
      setIsHumanBusy(true);
      const epoch = sessionEpochRef.current;
      try {
        await executeHumanMove(pieceIndex, epoch);
      } finally {
        humanBusyRef.current = false;
        if (mountedRef.current && sessionEpochRef.current === epoch) {
          setIsHumanBusy(false);
        }
      }
    },
    [executeHumanMove],
  );

  // Automatic AI turn loop (StrictMode-safe and resilient across multi-bot turns)
  const currentTurnColor = state?.game.currentTurnColor;
  const currentTurnPhase = state?.turnPhase;

  const currentPlayerIsAi = useMemo(() => {
    if (!state || !currentTurnColor) return false;
    return Boolean(state.game.players.find((p) => p.color === currentTurnColor)?.isAi);
  }, [state, currentTurnColor]);

  const runAiLoop = useCallback(
    async (epoch: number) => {
      if (aiLoopRunningRef.current || isStale(epoch)) return;
      aiLoopRunningRef.current = true;

      try {
        while (!isStale(epoch)) {
          let latestSnapshot = stateRef.current;
          if (
            !latestSnapshot ||
            latestSnapshot.game.status !== 'in_progress' ||
            latestSnapshot.turnPhase === 'finished'
          ) {
            break;
          }

          const actingColor = latestSnapshot.game.currentTurnColor;
          const activePlayer = latestSnapshot.game.players.find(
            (p) => p.color === actingColor,
          );
          if (!activePlayer?.isAi) {
            break;
          }

          const isFast = settingsRef.current.aiSpeed === 'fast';
          const reduced = prefersReducedMotion();

          if (latestSnapshot.turnPhase === 'waiting_roll') {
            await sleep(reduced ? 30 : isFast ? 220 : 480);
            if (isStale(epoch)) break;

            setIsRolling(true);
            soundRef.current.playDiceRoll();

            const [rollRes] = await Promise.all([
              apiClient.rollDice(gameId),
              sleep(reduced ? 20 : isFast ? 240 : 380),
            ]);

            if (isStale(epoch)) break;
            setIsRolling(false);
            setDiceDisplayValue(rollRes.diceValue);
            stateRef.current = rollRes.state;
            setState(rollRes.state);
            latestSnapshot = rollRes.state;

            const actor = findPlayerName(rollRes.state.game.players, actingColor);

            if (rollRes.autoAdvanced) {
              soundRef.current.playTurnBlocked();
              if (rollRes.forfeitReason === 'triple_six_forfeit') {
                pushBanner(
                  `${actor} tirou três 6 seguidos! Vez passada.`,
                  'danger',
                  actingColor,
                );
              } else {
                pushBanner(
                  `${actor} tirou ${rollRes.diceValue}, sem jogadas válidas.`,
                  'info',
                  actingColor,
                );
              }
              await sleep(reduced ? 30 : isFast ? 300 : 560);
              continue;
            }
          }

          if (isStale(epoch)) break;
          if (latestSnapshot.turnPhase !== 'waiting_move') {
            continue;
          }

          await sleep(reduced ? 30 : isFast ? 220 : 440);
          if (isStale(epoch)) break;

          const moveRes = await apiClient.executeBotMove(gameId);
          if (isStale(epoch)) break;

          const ok = await animateMoveSequence(moveRes.move, epoch);
          if (!ok || isStale(epoch)) break;

          finalizeMoveOutcome(moveRes);
          await sleep(reduced ? 20 : isFast ? 120 : 250);
        }
      } catch (err) {
        if (!isStale(epoch)) {
          setIsRolling(false);
          setError(err instanceof Error ? err.message : 'Erro durante a jogada do computador.');
        }
      } finally {
        aiLoopRunningRef.current = false;
        if (mountedRef.current && sessionEpochRef.current === epoch) {
          setIsRolling(false);
        }
      }
    },
    [animateMoveSequence, finalizeMoveOutcome, gameId, isStale, pushBanner],
  );

  useEffect(() => {
    if (
      loading ||
      gameStatus !== 'in_progress' ||
      !currentPlayerIsAi ||
      currentTurnPhase === 'finished' ||
      isHumanBusy ||
      aiLoopRunningRef.current
    ) {
      return;
    }

    const epoch = sessionEpochRef.current;
    const timer = window.setTimeout(() => {
      if (mountedRef.current && sessionEpochRef.current === epoch && !aiLoopRunningRef.current) {
        void runAiLoop(epoch);
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loading, gameStatus, currentPlayerIsAi, currentTurnPhase, isHumanBusy, runAiLoop]);

  const pause = useCallback(async () => {
    sessionEpochRef.current += 1;
    humanBusyRef.current = false;
    aiLoopRunningRef.current = false;
    setIsHumanBusy(false);
    setIsRolling(false);
    setAnimatingPiece(null);
    setIsAnimatingPiece(false);
    try {
      const updated = await apiClient.pauseGame(gameId, elapsedRef.current);
      if (mountedRef.current) {
        stateRef.current = updated;
        setState(updated);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Não foi possível pausar a partida.');
      }
    }
  }, [gameId]);

  const resume = useCallback(async () => {
    try {
      const updated = await apiClient.resumeGame(gameId);
      if (mountedRef.current) {
        stateRef.current = updated;
        setState(updated);
        setDiceDisplayValue(updated.lastDiceValue ?? null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Não foi possível retomar a partida.');
      }
    }
  }, [gameId]);

  const restart = useCallback(async () => {
    sessionEpochRef.current += 1;
    humanBusyRef.current = false;
    aiLoopRunningRef.current = false;
    setIsHumanBusy(false);
    setIsRolling(false);
    setAnimatingPiece(null);
    setIsAnimatingPiece(false);
    setEventBanner(null);
    setError(null);
    try {
      const updated = await apiClient.restartGame(gameId);
      if (mountedRef.current) {
        stateRef.current = updated;
        setState(updated);
        setElapsedSeconds(0);
        setDiceDisplayValue(null);
        pushBanner('Partida reiniciada!', 'info');
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Não foi possível reiniciar a partida.');
      }
    }
  }, [gameId, pushBanner]);

  const abandon = useCallback(async () => {
    sessionEpochRef.current += 1;
    humanBusyRef.current = false;
    aiLoopRunningRef.current = false;
    setIsHumanBusy(false);
    setIsRolling(false);
    setAnimatingPiece(null);
    setIsAnimatingPiece(false);
    try {
      const updated = await apiClient.abandonGame(gameId, elapsedRef.current);
      if (mountedRef.current) {
        stateRef.current = updated;
        setState(updated);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Não foi possível abandonar a partida.');
      }
    }
  }, [gameId]);

  return {
    state,
    loading,
    error,
    isRolling,
    isAnimatingPiece,
    animatingPiece,
    diceDisplayValue,
    eventBanner,
    elapsedSeconds,
    roll,
    selectPiece,
    pause,
    resume,
    restart,
    abandon,
  };
}
