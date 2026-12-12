import React, { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PLAYER_COLOR_HEX, PLAYER_COLOR_LABELS, type PlayerColor } from '../../types/index';

export interface Dice3DProps {
  value: number | null;
  activeColor: PlayerColor;
  isRolling: boolean;
  canRoll: boolean;
  disabledReason?: string;
  enableKeyboardShortcut?: boolean;
  onRoll: () => void;
  className?: string;
}

const PIP_LAYOUTS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export const Dice3D: React.FC<Dice3DProps> = ({
  value,
  activeColor,
  isRolling,
  canRoll,
  disabledReason,
  enableKeyboardShortcut = true,
  onRoll,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const accentHex = PLAYER_COLOR_HEX[activeColor];
  const colorLabel = PLAYER_COLOR_LABELS[activeColor];
  const pipIndices = value && value >= 1 && value <= 6 ? PIP_LAYOUTS[value] : [];

  useEffect(() => {
    if (!enableKeyboardShortcut || !canRoll || isRolling) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      onRoll();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardShortcut, canRoll, isRolling, onRoll]);

  const hintText = isRolling
    ? 'Rolando o dado...'
    : canRoll
      ? 'Toque para lançar ou Espaço'
      : disabledReason ?? `Vez de ${colorLabel}`;

  return (
    <div
      data-testid="dice-container"
      className={`flex flex-col items-center gap-2 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-center gap-3.5 lg:flex-col lg:gap-2.5">
        <motion.button
          type="button"
          data-testid="dice-button"
          onClick={() => {
            if (canRoll && !isRolling) onRoll();
          }}
          disabled={!canRoll || isRolling}
          aria-label={
            canRoll
              ? `Rolar dado para ${colorLabel}`
              : value
                ? `Dado marcando ${value}`
                : 'Dado aguardando jogada'
          }
          animate={
            isRolling && !reducedMotion
              ? {
                  rotate: [0, -14, 16, -10, 8, 0],
                  scale: [1, 1.08, 0.96, 1.06, 1],
                  y: [0, -6, 2, -4, 0],
                }
              : { rotate: 0, scale: 1, y: 0 }
          }
          whileHover={canRoll && !isRolling && !reducedMotion ? { scale: 1.05, y: -2 } : undefined}
          whileTap={canRoll && !isRolling && !reducedMotion ? { scale: 0.95, y: 1 } : undefined}
          transition={{ duration: isRolling ? 0.42 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{
            borderColor: canRoll ? accentHex : 'rgba(216, 208, 190, 0.5)',
            boxShadow: canRoll
              ? `0 10px 22px rgba(0, 0, 0, 0.48), 0 0 0 3px ${accentHex}44, inset 0 -4px 0 #D8D0BE`
              : '0 6px 14px rgba(0, 0, 0, 0.35), inset 0 -3px 0 #D8D0BE',
          }}
          className={`relative grid h-16 w-16 shrink-0 grid-cols-3 grid-rows-3 gap-1.5 rounded-2xl border-2 bg-[#F6F2E8] p-2.5 transition-opacity duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A827] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1A1E] lg:h-20 lg:w-20 lg:p-3 ${
            canRoll && !isRolling
              ? 'cursor-pointer opacity-100'
              : 'cursor-not-allowed opacity-85'
          }`}
        >
          {value === null ? (
            <span
              className="col-span-3 row-span-3 flex items-center justify-center font-display text-2xl font-bold"
              style={{ color: accentHex }}
            >
              ?
            </span>
          ) : (
            Array.from({ length: 9 }).map((_, cellIdx) => {
              const hasPip = pipIndices.includes(cellIdx);
              return (
                <span
                  key={cellIdx}
                  className="flex items-center justify-center"
                  aria-hidden="true"
                >
                  {hasPip && (
                    <span
                      className="h-2.5 w-2.5 rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] lg:h-3 lg:w-3"
                      style={{ backgroundColor: accentHex }}
                    />
                  )}
                </span>
              );
            })
          )}
        </motion.button>

        <button
          type="button"
          data-testid="dice-roll-cta"
          onClick={() => {
            if (canRoll && !isRolling) onRoll();
          }}
          disabled={!canRoll || isRolling}
          className={
            canRoll && !isRolling
              ? 'min-h-[44px] rounded-xl bg-[#E4A827] px-4 py-2 text-sm font-bold text-[#0C1A1E] shadow-md transition-colors hover:bg-[#EEB63B] active:scale-[0.98]'
              : 'min-h-[44px] cursor-not-allowed rounded-xl border border-[#243E47] bg-[#182D34] px-4 py-2 text-sm font-medium text-[#A5B8BE] opacity-75'
          }
        >
          {isRolling ? 'Rolando...' : 'Lançar dado'}
        </button>
      </div>

      <div className="text-center">
        <p className="text-[13px] font-medium text-[var(--text-muted)] leading-snug">
          {hintText}
        </p>
      </div>
    </div>
  );
};
