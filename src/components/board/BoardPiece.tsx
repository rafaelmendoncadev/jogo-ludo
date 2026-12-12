import React from 'react';
import { motion } from 'framer-motion';
import { PLAYER_COLOR_HEX, PLAYER_COLOR_LABELS, type PlayerColor } from '../../types/index';

export interface BoardPieceProps {
  color: PlayerColor;
  pieceIndex: number;
  xPercent: number;
  yPercent: number;
  scale?: number;
  zIndex?: number;
  isValid: boolean;
  isAnimating: boolean;
  reducedMotion: boolean;
  onSelect?: (pieceIndex: number) => void;
}

const PIECE_INNER_RING: Record<PlayerColor, string> = {
  red: '#F8A5AA',
  green: '#8CE0B3',
  yellow: '#FCE39D',
  blue: '#98C1FA',
};

const PIECE_DARK_RIM: Record<PlayerColor, string> = {
  red: '#8F1B22',
  green: '#0D5E36',
  yellow: '#966606',
  blue: '#113E85',
};

export const BoardPiece: React.FC<BoardPieceProps> = ({
  color,
  pieceIndex,
  xPercent,
  yPercent,
  scale = 1,
  zIndex = 10,
  isValid,
  isAnimating,
  reducedMotion,
  onSelect,
}) => {
  const fill = PLAYER_COLOR_HEX[color];
  const rim = PIECE_DARK_RIM[color];
  const inner = PIECE_INNER_RING[color];
  const label = `Peça ${pieceIndex + 1} de ${PLAYER_COLOR_LABELS[color]}`;

  const transition = reducedMotion
    ? { duration: 0.01 }
    : isAnimating
      ? { duration: 0.085, ease: [0.22, 1, 0.36, 1] as const }
      : { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

  const sizePercent = 5.1;

  const pieceContent = (
    <>
      {isValid && (
        <span
          aria-hidden="true"
          className={`absolute -inset-1.5 rounded-full border-2 border-[#E4A827] bg-[#E4A827]/25 ${
            reducedMotion ? '' : 'animate-ping'
          }`}
          style={{ animationDuration: '1.5s' }}
        />
      )}
      {isValid && (
        <span
          aria-hidden="true"
          className="absolute -inset-1 rounded-full ring-2 ring-[#E4A827] shadow-[0_0_12px_rgba(228,168,39,0.75)]"
        />
      )}
      <span
        className="relative flex h-full w-full items-center justify-center rounded-full"
        style={{
          background: `radial-gradient(circle at 32% 30%, ${inner} 0%, ${fill} 52%, ${rim} 100%)`,
          border: `2px solid #F6F2E8`,
          boxShadow: isValid
            ? '0 4px 10px rgba(12, 26, 30, 0.55), inset 0 1px 2px rgba(255,255,255,0.55)'
            : '0 2px 6px rgba(12, 26, 30, 0.45), inset 0 1px 2px rgba(255,255,255,0.4)',
        }}
      >
        <span
          className="h-[44%] w-[44%] rounded-full border border-[#F6F2E8]/75 bg-white/20"
          aria-hidden="true"
        />
      </span>
    </>
  );

  const sharedStyle: React.CSSProperties = {
    width: `${sizePercent}%`,
    height: `${sizePercent}%`,
    zIndex: isAnimating ? 45 : isValid ? 35 : zIndex,
  };

  if (isValid && onSelect) {
    return (
      <motion.button
        type="button"
        onClick={() => onSelect(pieceIndex)}
        aria-label={`Mover ${label}`}
        initial={false}
        animate={{
          left: `${xPercent}%`,
          top: `${yPercent}%`,
          x: '-50%',
          y: '-50%',
          scale: isAnimating ? scale * 1.15 : scale * 1.06,
        }}
        whileHover={reducedMotion ? undefined : { scale: scale * 1.18 }}
        whileTap={reducedMotion ? undefined : { scale: scale * 0.96 }}
        transition={transition}
        style={sharedStyle}
        className="pointer-events-auto absolute rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A827] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1A1E]"
      >
        {pieceContent}
      </motion.button>
    );
  }

  return (
    <motion.div
      aria-label={label}
      initial={false}
      animate={{
        left: `${xPercent}%`,
        top: `${yPercent}%`,
        x: '-50%',
        y: '-50%',
        scale: isAnimating ? scale * 1.14 : scale,
      }}
      transition={transition}
      style={sharedStyle}
      className="pointer-events-none absolute rounded-full"
    >
      {pieceContent}
    </motion.div>
  );
};
