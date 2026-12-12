import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Star } from 'lucide-react';
import { PLAYER_COLOR_HEX, type PlayerColor } from '../../types/index';

export type BoardCellKind =
  | { type: 'track'; trackIndex: number; isStar: boolean; startColor?: PlayerColor; homeEntryColor?: PlayerColor }
  | { type: 'home_stretch'; color: PlayerColor; stretchIndex: number };

export interface BoardCellProps {
  row: number;
  col: number;
  kind: BoardCellKind;
}

const START_ARROW: Record<PlayerColor, React.ReactNode> = {
  red: <ArrowRight className="w-[52%] h-[52%] text-[#F6F2E8]" strokeWidth={2.75} aria-hidden="true" />,
  green: <ArrowDown className="w-[52%] h-[52%] text-[#F6F2E8]" strokeWidth={2.75} aria-hidden="true" />,
  yellow: <ArrowLeft className="w-[52%] h-[52%] text-[#0C1A1E]" strokeWidth={2.75} aria-hidden="true" />,
  blue: <ArrowUp className="w-[52%] h-[52%] text-[#F6F2E8]" strokeWidth={2.75} aria-hidden="true" />,
};

const HOME_ENTRY_ARROW: Record<PlayerColor, React.ReactNode> = {
  red: <ArrowRight className="w-[44%] h-[44%] opacity-45" style={{ color: PLAYER_COLOR_HEX.red }} strokeWidth={2.5} aria-hidden="true" />,
  green: <ArrowDown className="w-[44%] h-[44%] opacity-45" style={{ color: PLAYER_COLOR_HEX.green }} strokeWidth={2.5} aria-hidden="true" />,
  yellow: <ArrowLeft className="w-[44%] h-[44%] opacity-55" style={{ color: '#A87408' }} strokeWidth={2.5} aria-hidden="true" />,
  blue: <ArrowUp className="w-[44%] h-[44%] opacity-45" style={{ color: PLAYER_COLOR_HEX.blue }} strokeWidth={2.5} aria-hidden="true" />,
};

export const BoardCell: React.FC<BoardCellProps> = ({ row, col, kind }) => {
  const gridStyle: React.CSSProperties = {
    gridRowStart: row + 1,
    gridColumnStart: col + 1,
  };

  if (kind.type === 'home_stretch') {
    const bg = PLAYER_COLOR_HEX[kind.color];
    return (
      <div
        style={{ ...gridStyle, backgroundColor: bg }}
        className="relative flex items-center justify-center border-[0.5px] border-[#0C1A1E]/20 select-none"
      >
        <div className="w-[26%] h-[26%] rounded-full bg-[#F6F2E8]/35" />
      </div>
    );
  }

  if (kind.startColor) {
    const bg = PLAYER_COLOR_HEX[kind.startColor];
    return (
      <div
        style={{ ...gridStyle, backgroundColor: bg }}
        className="relative flex items-center justify-center border-[0.5px] border-[#0C1A1E]/25 select-none"
        title={`Casa inicial (${kind.startColor})`}
      >
        {START_ARROW[kind.startColor]}
      </div>
    );
  }

  if (kind.isStar) {
    return (
      <div
        style={gridStyle}
        className="relative flex items-center justify-center bg-[#ECE4D2] border-[0.5px] border-[#C9BFA8] select-none"
        title="Casa segura"
      >
        <Star
          className="w-[56%] h-[56%] text-[#B87D14] fill-[#E4A827]/45"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <div
      style={gridStyle}
      className="relative flex items-center justify-center bg-[#F6F2E8] border-[0.5px] border-[#D8D0BE] select-none"
    >
      {kind.homeEntryColor && HOME_ENTRY_ARROW[kind.homeEntryColor]}
    </div>
  );
};
