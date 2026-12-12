import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import {
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
  type GameSummary,
} from '../../types/index';
import { PlayerAvatar } from '../players/PlayerAvatar';

export interface VictoryModalProps {
  isOpen: boolean;
  game: GameSummary;
  elapsedSeconds?: number;
  isRestarting?: boolean;
  onPlayAgain: () => Promise<void> | void;
  onBackHome: () => void;
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  isOpen,
  game,
  elapsedSeconds,
  isRestarting = false,
  onPlayAgain,
  onBackHome,
}) => {
  if (!isOpen) return null;

  const winner =
    game.players.find((p) => p.isWinner || p.color === game.winnerColor) ?? game.players[0];

  const standings = [...game.players].sort((a, b) => {
    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
    if (a.finishedPieces !== b.finishedPieces) return b.finishedPieces - a.finishedPieces;
    return b.capturesCount - a.capturesCount;
  });

  const totalCaptures = game.players.reduce((acc, p) => acc + p.capturesCount, 0);
  const displaySeconds = elapsedSeconds ?? game.durationSeconds;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E4A827]/45 bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            {winner && (
              <PlayerAvatar
                avatar={winner.avatar}
                color={winner.color}
                name={winner.name}
                size="lg"
              />
            )}
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-gold)] text-[#0C1A1E] shadow-md">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          <h2
            id="victory-modal-title"
            className="mt-4 font-display text-3xl font-bold text-[var(--text-primary)]"
          >
            {winner ? `${winner.name} venceu!` : 'Fim de partida!'}
          </h2>
          {winner && (
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Vitória com a cor {PLAYER_COLOR_LABELS[winner.color]} em {game.turnNumber} turnos
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-[var(--bg-table)] p-3.5 text-center tabular-nums">
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">Turnos</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">{game.turnNumber}</p>
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">Duração</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">
              {formatDuration(displaySeconds)}
            </p>
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">Capturas</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">{totalCaptures}</p>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Classificação final
          </h3>
          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[var(--bg-table)]/60">
            {standings.map((player, idx) => (
              <div
                key={player.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm tabular-nums"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 font-semibold text-[var(--text-muted)]">
                    {idx + 1}.
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: PLAYER_COLOR_HEX[player.color] }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {player.name}
                  </span>
                </div>
                <div className="flex items-center gap-4 shrink-0 text-[13px] text-[var(--text-muted)]">
                  <span>{player.finishedPieces}/4 peças</span>
                  <span>{player.capturesCount} cap.</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={isRestarting}
            onClick={onPlayAgain}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-gold)] px-4 py-3 text-base font-semibold text-[#0C1A1E] hover:brightness-105 transition-transform duration-150 active:scale-[0.99] disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {isRestarting ? 'Reiniciando...' : 'Jogar novamente'}
          </button>
          <button
            type="button"
            disabled={isRestarting}
            onClick={onBackHome}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[var(--surface-elevated)] px-4 py-3 text-base font-medium text-[var(--text-primary)] hover:border-white/30 transition-colors duration-150 disabled:opacity-60"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Voltar ao início
          </button>
        </div>
      </div>
    </div>
  );
};
