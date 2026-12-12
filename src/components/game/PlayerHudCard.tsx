import React from 'react';
import {
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
  type AiDifficulty,
  type GamePlayer,
  type Piece,
} from '../../types/index';
import { PlayerAvatar } from '../players/PlayerAvatar';

export interface PlayerHudCardProps {
  player: GamePlayer;
  pieces: Piece[];
  isActiveTurn: boolean;
  className?: string;
}

const DIFFICULTY_LABEL: Record<AiDifficulty, string> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
};

export const PlayerHudCard: React.FC<PlayerHudCardProps> = ({
  player,
  pieces,
  isActiveTurn,
  className = '',
}) => {
  const playerPieces = pieces.filter((p) => p.color === player.color);
  const baseCount = playerPieces.filter((p) => p.status === 'base').length;
  const trackCount = playerPieces.filter(
    (p) => p.status === 'active' || p.status === 'home_stretch',
  ).length;
  const finishedCount = playerPieces.filter((p) => p.status === 'finished').length;

  const colorHex = PLAYER_COLOR_HEX[player.color];
  const roleLabel = player.isAi
    ? `Computador (${player.aiDifficulty ? DIFFICULTY_LABEL[player.aiDifficulty] : 'Médio'})`
    : 'Jogador local';

  return (
    <div
      style={{
        borderColor: isActiveTurn ? colorHex : 'rgba(255, 255, 255, 0.1)',
        boxShadow: isActiveTurn
          ? `0 0 0 1px ${colorHex}80, 0 8px 24px rgba(0, 0, 0, 0.35)`
          : 'none',
      }}
      className={`rounded-xl border p-3.5 transition-colors duration-150 ${
        isActiveTurn ? 'bg-[var(--surface-elevated)]' : 'bg-[var(--surface)]'
      } ${className}`}
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar
          avatar={player.avatar}
          color={player.color}
          name={player.name}
          size="md"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: colorHex }}
              aria-hidden="true"
            />
            <p className="truncate text-base font-semibold text-[var(--text-primary)] leading-snug">
              {player.name}
            </p>
          </div>
          <p className="truncate text-[13px] text-[var(--text-muted)] leading-snug mt-0.5">
            {isActiveTurn
              ? `Jogando agora (${PLAYER_COLOR_LABELS[player.color]})`
              : `${PLAYER_COLOR_LABELS[player.color]} · ${roleLabel}`}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 border-t border-white/10 pt-2.5 text-center tabular-nums">
        <div>
          <p className="text-[13px] text-[var(--text-muted)]">Base</p>
          <p className="text-base font-semibold text-[var(--text-primary)]">{baseCount}</p>
        </div>
        <div>
          <p className="text-[13px] text-[var(--text-muted)]">Percurso</p>
          <p className="text-base font-semibold text-[var(--text-primary)]">{trackCount}</p>
        </div>
        <div>
          <p className="text-[13px] text-[var(--text-muted)]">Chegada</p>
          <p className="text-base font-semibold text-[var(--accent-gold)]">
            {finishedCount}/4
          </p>
        </div>
        <div>
          <p className="text-[13px] text-[var(--text-muted)]">Capturas</p>
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {player.capturesCount}
          </p>
        </div>
      </div>
    </div>
  );
};
