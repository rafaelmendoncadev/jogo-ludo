import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
  type GamePlayer,
  type MoveRecord,
  type PlayerColor,
} from '../../types/index';

export interface EventBannerInfo {
  id: string;
  text: string;
  tone: 'info' | 'gold' | 'danger' | 'success';
  color?: PlayerColor;
}

export interface MoveFeedProps {
  moves: MoveRecord[];
  players?: GamePlayer[];
  eventBanner?: EventBannerInfo | null;
  maxItems?: number;
  className?: string;
}

function getActorLabel(color: PlayerColor, players?: GamePlayer[]): string {
  const found = players?.find((p) => p.color === color);
  return found ? found.name : PLAYER_COLOR_LABELS[color];
}

export function formatMoveDescription(move: MoveRecord, players?: GamePlayer[]): string {
  const actor = getActorLabel(move.playerColor, players);
  const target = move.capturedColor ? getActorLabel(move.capturedColor, players) : '';

  switch (move.moveType) {
    case 'exit_base':
      return `${actor} tirou 6 e saiu da base`;
    case 'capture':
      return `${actor} tirou ${move.diceValue} e capturou ${target}!`;
    case 'enter_home_stretch':
      return `${actor} tirou ${move.diceValue} e entrou na reta final`;
    case 'finish':
      return `${actor} tirou ${move.diceValue} e completou uma peça!`;
    case 'triple_six_forfeit':
      return `${actor} tirou três 6 seguidos e perdeu a vez`;
    case 'no_valid_moves':
      return `${actor} tirou ${move.diceValue}, sem jogadas válidas`;
    case 'normal':
    default:
      return `${actor} tirou ${move.diceValue} e avançou`;
  }
}

const BANNER_STYLES: Record<EventBannerInfo['tone'], string> = {
  info: 'bg-[var(--surface-elevated)] border-white/20 text-[var(--text-primary)]',
  gold: 'bg-[#2A2412] border-[#E4A827]/70 text-[#F8E2A4]',
  danger: 'bg-[#2C1418] border-[#D6323C]/70 text-[#FCA5A5]',
  success: 'bg-[#10291D] border-[#169859]/70 text-[#A7F3D0]',
};

export const MoveFeed: React.FC<MoveFeedProps> = ({
  moves,
  players,
  eventBanner,
  maxItems = 6,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const visibleMoves = moves.slice(-maxItems).reverse();

  return (
    <div className={`space-y-3 ${className}`}>
      <AnimatePresence mode="wait">
        {eventBanner && (
          <motion.div
            key={eventBanner.id}
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium leading-snug ${BANNER_STYLES[eventBanner.tone]}`}
          >
            {eventBanner.text}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-3.5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2.5">
          Últimas jogadas
        </h3>

        {visibleMoves.length === 0 ? (
          <p className="text-[13px] text-[var(--text-muted)]">
            Role o dado para iniciar a partida.
          </p>
        ) : (
          <ul className="space-y-2">
            {visibleMoves.map((move) => (
              <li
                key={move.id}
                className="flex items-start gap-2.5 text-[13px] leading-snug text-[var(--text-muted)]"
              >
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: PLAYER_COLOR_HEX[move.playerColor] }}
                  aria-hidden="true"
                />
                <span className="flex-1 text-[var(--text-primary)]/90">
                  {formatMoveDescription(move, players)}
                </span>
                <span className="shrink-0 tabular-nums text-[13px] text-[var(--text-muted)]">
                  T{move.turnNumber}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
