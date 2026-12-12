import React, { useState } from 'react';
import { Pause, Volume2, VolumeX, ArrowLeft } from 'lucide-react';
import { LudoLogo } from '../assets/logo';
import { LudoBoard } from '../components/board';
import {
  Dice3D,
  MoveFeed,
  PauseModal,
  PlayerHudCard,
  VictoryModal,
} from '../components/game';
import type { AppRoute } from '../components/layout';
import { GAME_MODE_LABELS, formatClock } from '../components/layout/formatters';
import { useGameSession } from '../hooks';
import {
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
  type AppSettings,
} from '../types';

export interface GamePageProps {
  gameId: string;
  onNavigate: (route: AppRoute) => void;
  settings: AppSettings | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const GamePage: React.FC<GamePageProps> = ({
  gameId,
  onNavigate,
  settings,
  soundEnabled,
  onToggleSound,
}) => {
  const {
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
  } = useGameSession(gameId, settings);

  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  if (loading && !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0C1A1E] px-4">
        <div className="text-base text-[#A5B8BE]">Carregando partida...</div>
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0C1A1E] px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F4F1EA]">
          Partida indisponível
        </h1>
        <p className="mt-2 max-w-md text-base text-[#A5B8BE]">
          {error ?? 'Não foi possível localizar os dados desta partida.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#E4A827] px-5 py-2.5 text-sm font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar ao início</span>
        </button>
      </div>
    );
  }

  const { game, turnPhase, validMoves, pieces, recentMoves } = state;
  const activePlayer =
    game.players.find((p) => p.color === game.currentTurnColor) ??
    game.players[0];
  const isHumanTurn = Boolean(activePlayer && !activePlayer.isAi);
  const isPlayable = game.status === 'in_progress' || game.status === 'paused';

  const canRoll =
    game.status === 'in_progress' &&
    isHumanTurn &&
    turnPhase === 'waiting_roll' &&
    !isRolling &&
    !isAnimatingPiece;

  let disabledReason: string | undefined;
  if (game.status === 'finished') {
    disabledReason = 'Partida encerrada';
  } else if (game.status === 'abandoned') {
    disabledReason = 'Partida abandonada';
  } else if (game.status === 'paused') {
    disabledReason = 'Partida pausada';
  } else if (!isHumanTurn) {
    disabledReason = `${activePlayer?.name ?? 'Computador'} está jogando`;
  } else if (turnPhase === 'waiting_move') {
    disabledReason = 'Escolha uma peça destacada no tabuleiro';
  } else if (isAnimatingPiece) {
    disabledReason = 'Movendo peça...';
  }

  const handleOpenPause = async () => {
    setPauseModalOpen(true);
    if (game.status === 'in_progress') {
      try {
        await pause();
      } catch {
        // Modal still opens cleanly even if background pause call fails
      }
    }
  };

  const handleResume = async () => {
    setActionBusy(true);
    try {
      if (state.game.status === 'paused') {
        await resume();
      }
      setPauseModalOpen(false);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRestart = async () => {
    setActionBusy(true);
    try {
      await restart();
      setPauseModalOpen(false);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveAndExit = async () => {
    setActionBusy(true);
    try {
      if (state.game.status === 'in_progress') {
        await pause();
      }
      setPauseModalOpen(false);
      onNavigate({ name: 'home' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleAbandon = async () => {
    setActionBusy(true);
    try {
      await abandon();
      setPauseModalOpen(false);
      onNavigate({ name: 'home' });
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0C1A1E] text-[#F4F1EA] lg:h-screen lg:overflow-hidden">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#1D343C] bg-[#0C1A1E] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (isPlayable) {
                void handleOpenPause();
              } else {
                onNavigate({ name: 'home' });
              }
            }}
            className="shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A827]"
            aria-label="Menu da partida"
          >
            <LudoLogo size="sm" showWordmark={false} />
          </button>

          <div className="flex min-w-0 items-center gap-3 text-sm">
            <span className="truncate font-semibold text-[#F4F1EA]">
              {GAME_MODE_LABELS[game.mode]}
            </span>
            <span className="tabular-nums shrink-0 text-[#A5B8BE]">
              Turno {game.turnNumber}
            </span>
            <span className="tabular-nums hidden shrink-0 text-[#A5B8BE] sm:inline">
              {formatClock(elapsedSeconds)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Silenciar sons' : 'Ativar sons'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#243E47] bg-[#122329] text-[#A5B8BE] transition-colors hover:bg-[#182D34] hover:text-[#F4F1EA]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#E4A827]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          {isPlayable ? (
            <button
              type="button"
              onClick={() => void handleOpenPause()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#122329] px-3 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827]"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pausar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#122329] px-3 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Início</span>
            </button>
          )}
        </div>
      </header>

      <main className="ludo-game-main mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-2.5 p-2.5 sm:gap-3 sm:p-3 lg:min-h-0 lg:grid-cols-[270px_minmax(0,1fr)_300px] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-4 lg:p-4 xl:grid-cols-[290px_minmax(0,1fr)_320px]">
        <section
          aria-label="Identificação dos jogadores"
          data-testid="mobile-players-strip"
          className="ludo-mobile-players order-1 grid grid-cols-2 gap-1.5 lg:hidden"
        >
          {game.players.map((player) => {
            const isActive = isPlayable && player.color === game.currentTurnColor;
            const colorHex = PLAYER_COLOR_HEX[player.color];
            const finishedCount = pieces.filter(
              (p) => p.color === player.color && p.status === 'finished'
            ).length;
            return (
              <div
                key={`compact-${player.id}`}
                style={{
                  borderColor: isActive ? colorHex : 'rgba(255, 255, 255, 0.1)',
                }}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                  isActive ? 'bg-[#182D34]' : 'bg-[#122329]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colorHex }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-[13px] font-semibold text-[#F4F1EA]">
                    {player.name}
                  </span>
                </div>
                <span className="tabular-nums shrink-0 text-[13px] font-semibold text-[#E4A827]">
                  {finishedCount}/4
                </span>
              </div>
            );
          })}
        </section>

        <section
          aria-label="Tabuleiro de Ludo"
          data-testid="board-section"
          className="ludo-board-section order-2 flex items-center justify-center lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:min-h-0 lg:h-full"
        >
          <div
            data-testid="board-frame"
            className="ludo-board-frame aspect-square w-full max-w-[min(100%,calc(100dvh-16rem))] sm:max-w-[min(100%,calc(100dvh-16.5rem))] lg:max-w-[min(100%,calc(100vh-5.5rem))]"
          >
            <LudoBoard
              pieces={pieces}
              players={game.players}
              currentTurnColor={game.currentTurnColor}
              validMoves={
                game.status === 'in_progress' &&
                turnPhase === 'waiting_move' &&
                !isAnimatingPiece
                  ? validMoves
                  : []
              }
              showValidMoveHints={settings?.showValidMoveHints ?? true}
              isHumanTurn={isHumanTurn}
              animatingPiece={animatingPiece}
              onSelectPiece={(pieceIndex) => {
                void selectPiece(pieceIndex);
              }}
            />
          </div>
        </section>

        <section
          aria-label="Área do dado"
          data-testid="dice-panel"
          className="ludo-dice-panel order-3 rounded-2xl border border-[#223B43] bg-[#122329] p-3 lg:col-start-3 lg:row-start-1 lg:p-4"
        >
          <div className="mb-2 flex items-center justify-between gap-2 lg:mb-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-full"
                style={{
                  backgroundColor: PLAYER_COLOR_HEX[game.currentTurnColor],
                }}
                aria-hidden="true"
              />
              <span className="truncate text-base font-semibold text-[#F4F1EA]">
                Vez de {activePlayer?.name ?? PLAYER_COLOR_LABELS[game.currentTurnColor]}
              </span>
            </div>
            <span className="shrink-0 text-sm text-[#A5B8BE]">
              {PLAYER_COLOR_LABELS[game.currentTurnColor]}
            </span>
          </div>

          <Dice3D
            value={diceDisplayValue}
            activeColor={game.currentTurnColor}
            isRolling={isRolling}
            canRoll={canRoll}
            disabledReason={disabledReason}
            enableKeyboardShortcut={canRoll && !pauseModalOpen}
            onRoll={() => {
              void roll();
            }}
          />

          {eventBanner && (
            <div
              role="status"
              aria-live="polite"
              className="mt-2 rounded-lg border border-[#E4A827]/40 bg-[#182D34] px-3 py-1.5 text-center text-[13px] font-medium text-[#F4F1EA] lg:hidden"
            >
              {eventBanner.text}
            </div>
          )}
        </section>

        <aside
          aria-label="Jogadores da partida"
          data-testid="players-panel"
          className="ludo-players-panel order-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:grid-cols-1 lg:self-stretch lg:content-center"
        >
          {game.players.map((player) => (
            <PlayerHudCard
              key={player.id}
              player={player}
              pieces={pieces}
              isActiveTurn={
                isPlayable && player.color === game.currentTurnColor
              }
            />
          ))}
        </aside>

        <aside
          aria-label="Histórico de jogadas"
          data-testid="move-feed-panel"
          className="ludo-feed-panel order-5 flex min-h-0 flex-col lg:col-start-3 lg:row-start-2 lg:max-h-full"
        >
          <MoveFeed
            moves={recentMoves}
            players={game.players}
            eventBanner={eventBanner}
            maxItems={8}
            className="min-h-0 flex-1"
          />
        </aside>
      </main>

      <PauseModal
        isOpen={pauseModalOpen}
        isBusy={actionBusy}
        confirmExitGame={settings?.confirmExitGame ?? true}
        onResume={() => void handleResume()}
        onRestart={handleRestart}
        onSaveAndExit={() => void handleSaveAndExit()}
        onAbandon={handleAbandon}
      />

      <VictoryModal
        isOpen={game.status === 'finished'}
        game={game}
        elapsedSeconds={elapsedSeconds}
        isRestarting={actionBusy}
        onPlayAgain={handleRestart}
        onBackHome={() => onNavigate({ name: 'home' })}
      />
    </div>
  );
};
