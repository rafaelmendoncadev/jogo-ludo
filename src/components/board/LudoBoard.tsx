import React, { useMemo } from 'react';
import { Crown } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import {
  BASE_SLOTS,
  HOME_STRETCH_COORDS,
  MAIN_TRACK,
  STAR_TRACK_INDICES,
  START_TRACK_INDEX,
  getPieceBoardCoords,
} from '../../game-rules/board-layout';
import {
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
  type GamePlayer,
  type Piece,
  type PlayerColor,
  type ValidMove,
} from '../../types/index';
import { BoardCell, type BoardCellKind } from './BoardCell';
import { BoardPiece } from './BoardPiece';

export interface AnimatingPieceState {
  color: PlayerColor;
  pieceIndex: number;
  row: number;
  col: number;
}

export interface LudoBoardProps {
  pieces: Piece[];
  players: GamePlayer[];
  currentTurnColor: PlayerColor;
  validMoves: ValidMove[];
  showValidMoveHints?: boolean;
  isHumanTurn?: boolean;
  animatingPiece?: AnimatingPieceState | null;
  onSelectPiece?: (pieceIndex: number) => void;
  className?: string;
}

const CORNER_YARDS: {
  color: PlayerColor;
  gridRow: string;
  gridColumn: string;
  labelPosition: 'top' | 'bottom';
}[] = [
  { color: 'red', gridRow: '1 / 7', gridColumn: '1 / 7', labelPosition: 'top' },
  { color: 'green', gridRow: '1 / 7', gridColumn: '10 / 16', labelPosition: 'top' },
  { color: 'yellow', gridRow: '10 / 16', gridColumn: '10 / 16', labelPosition: 'bottom' },
  { color: 'blue', gridRow: '10 / 16', gridColumn: '1 / 7', labelPosition: 'bottom' },
];

const HOME_ENTRY_MAP: Record<string, PlayerColor> = {
  '7,0': 'red',
  '0,7': 'green',
  '7,14': 'yellow',
  '14,7': 'blue',
};

const START_COORD_COLOR: Record<number, PlayerColor> = {
  [START_TRACK_INDEX.red]: 'red',
  [START_TRACK_INDEX.green]: 'green',
  [START_TRACK_INDEX.yellow]: 'yellow',
  [START_TRACK_INDEX.blue]: 'blue',
};

const STAR_SET = new Set<number>(STAR_TRACK_INDICES);

function buildBoardCells(): { row: number; col: number; kind: BoardCellKind }[] {
  const cells: { row: number; col: number; kind: BoardCellKind }[] = [];

  MAIN_TRACK.forEach(([row, col], trackIndex) => {
    cells.push({
      row,
      col,
      kind: {
        type: 'track',
        trackIndex,
        isStar: STAR_SET.has(trackIndex),
        startColor: START_COORD_COLOR[trackIndex],
        homeEntryColor: HOME_ENTRY_MAP[`${row},${col}`],
      },
    });
  });

  (Object.keys(HOME_STRETCH_COORDS) as PlayerColor[]).forEach((color) => {
    HOME_STRETCH_COORDS[color].forEach(([row, col], stretchIndex) => {
      cells.push({
        row,
        col,
        kind: { type: 'home_stretch', color, stretchIndex },
      });
    });
  });

  return cells;
}

const STATIC_BOARD_CELLS = buildBoardCells();

const STACK_OFFSETS: Record<number, readonly [number, number][]> = {
  2: [
    [-0.17, -0.11],
    [0.17, 0.11],
  ],
  3: [
    [0, -0.18],
    [-0.17, 0.14],
    [0.17, 0.14],
  ],
  4: [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ],
};

function getStackOffset(indexInGroup: number, groupSize: number): [number, number] {
  if (groupSize <= 1) return [0, 0];
  const preset = STACK_OFFSETS[groupSize];
  if (preset && preset[indexInGroup]) {
    return [preset[indexInGroup][0], preset[indexInGroup][1]];
  }
  const angle = (indexInGroup / groupSize) * Math.PI * 2;
  return [Math.cos(angle) * 0.2, Math.sin(angle) * 0.2];
}

export const LudoBoard: React.FC<LudoBoardProps> = ({
  pieces,
  players,
  currentTurnColor,
  validMoves,
  showValidMoveHints = true,
  isHumanTurn = false,
  animatingPiece = null,
  onSelectPiece,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());

  const playerByColor = useMemo(() => {
    const map = new Map<PlayerColor, GamePlayer>();
    for (const player of players) {
      map.set(player.color, player);
    }
    return map;
  }, [players]);

  const validPieceIndexSet = useMemo(() => {
    if (!isHumanTurn || !showValidMoveHints) return new Set<number>();
    return new Set(validMoves.map((m) => m.pieceIndex));
  }, [isHumanTurn, showValidMoveHints, validMoves]);

  const clickablePieceIndexSet = useMemo(() => {
    if (!isHumanTurn) return new Set<number>();
    return new Set(validMoves.map((m) => m.pieceIndex));
  }, [isHumanTurn, validMoves]);

  const positionedPieces = useMemo(() => {
    const groups = new Map<string, Piece[]>();
    const rawCoords = new Map<string, [number, number]>();

    for (const piece of pieces) {
      const isThisAnimating =
        animatingPiece !== null &&
        animatingPiece.color === piece.color &&
        animatingPiece.pieceIndex === piece.pieceIndex;

      const coords: [number, number] = isThisAnimating
        ? [animatingPiece.row, animatingPiece.col]
        : getPieceBoardCoords(piece.color, piece.status, piece.position, piece.pieceIndex);

      rawCoords.set(`${piece.color}:${piece.pieceIndex}`, coords);
      const bucketKey = `${coords[0].toFixed(2)},${coords[1].toFixed(2)}`;
      const existing = groups.get(bucketKey);
      if (existing) {
        existing.push(piece);
      } else {
        groups.set(bucketKey, [piece]);
      }
    }

    return pieces.map((piece) => {
      const pieceKey = `${piece.color}:${piece.pieceIndex}`;
      const [row, col] = rawCoords.get(pieceKey) ?? [7, 7];
      const bucketKey = `${row.toFixed(2)},${col.toFixed(2)}`;
      const group = groups.get(bucketKey) ?? [piece];
      const idx = group.findIndex(
        (p) => p.color === piece.color && p.pieceIndex === piece.pieceIndex,
      );
      const [dx, dy] = getStackOffset(Math.max(0, idx), group.length);

      const xPercent = ((col + 0.5 + dx) / 15) * 100;
      const yPercent = ((row + 0.5 + dy) / 15) * 100;
      const scale = group.length === 1 ? 1 : group.length <= 3 ? 0.8 : 0.68;

      const isCurrentColor = piece.color === currentTurnColor;
      const isClickable = isCurrentColor && clickablePieceIndexSet.has(piece.pieceIndex);
      const showHalo = isCurrentColor && validPieceIndexSet.has(piece.pieceIndex);
      const isAnimating =
        animatingPiece !== null &&
        animatingPiece.color === piece.color &&
        animatingPiece.pieceIndex === piece.pieceIndex;

      return {
        piece,
        xPercent,
        yPercent,
        scale,
        zIndex: 10 + idx,
        isClickable,
        showHalo,
        isAnimating,
      };
    });
  }, [pieces, animatingPiece, currentTurnColor, clickablePieceIndexSet, validPieceIndexSet]);

  return (
    <div
      className={`relative aspect-square w-full max-w-[min(80vh,680px)] rounded-2xl p-2 sm:p-2.5 bg-[#1B3139] border border-[#E4A827]/35 shadow-[0_20px_50px_rgba(0,0,0,0.55)] select-none ${className}`}
      role="region"
      aria-label="Tabuleiro de Ludo"
    >
      <div className="relative h-full w-full rounded-xl overflow-hidden bg-[#F6F2E8] border-2 border-[#C9BFA8]">
        {/* 15x15 Grid Layer */}
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
          }}
        >
          {/* 4 Corner Bases */}
          {CORNER_YARDS.map(({ color, gridRow, gridColumn, labelPosition }) => {
            const player = playerByColor.get(color);
            const isTurn = currentTurnColor === color;
            const bg = PLAYER_COLOR_HEX[color];
            const isYellow = color === 'yellow';
            const labelColor = isYellow ? '#0C1A1E' : '#F6F2E8';
            const yardName = player ? player.name : PLAYER_COLOR_LABELS[color];

            return (
              <div
                key={color}
                style={{ gridRow, gridColumn, backgroundColor: bg }}
                className={`relative border border-[#0C1A1E]/25 flex items-center justify-center ${
                  !player ? 'opacity-65' : ''
                }`}
              >
                {/* Turn subtle ring inside active corner */}
                {isTurn && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1 rounded-lg border-2 border-[#F6F2E8]/85 shadow-[inset_0_0_16px_rgba(255,255,255,0.22)]"
                  />
                )}

                {/* Player name integrated subtly in outer rim */}
                <span
                  style={{ color: labelColor }}
                  className={`pointer-events-none absolute left-2 right-2 text-center font-semibold tracking-tight truncate text-xs sm:text-[13px] leading-none ${
                    labelPosition === 'top' ? 'top-[4.5%]' : 'bottom-[4.5%]'
                  }`}
                >
                  {yardName}
                </span>

                {/* Inner ivory court matching BASE_SLOTS */}
                <div className="w-[66%] h-[66%] rounded-2xl bg-[#F6F2E8] border border-[#0C1A1E]/20 shadow-inner" />
              </div>
            );
          })}

          {/* Track & Home Stretch Cells */}
          {STATIC_BOARD_CELLS.map((cell) => (
            <BoardCell
              key={`${cell.row}-${cell.col}`}
              row={cell.row}
              col={cell.col}
              kind={cell.kind}
            />
          ))}

          {/* Center 3x3 Finish Zone */}
          <div
            style={{ gridRow: '7 / 10', gridColumn: '7 / 10' }}
            className="relative border border-[#0C1A1E]/30 overflow-hidden"
            aria-label="Zona de chegada"
          >
            <svg viewBox="0 0 100 100" className="h-full w-full block" aria-hidden="true">
              {/* Left: Red */}
              <polygon points="0,0 50,50 0,100" fill={PLAYER_COLOR_HEX.red} />
              {/* Top: Green */}
              <polygon points="0,0 100,0 50,50" fill={PLAYER_COLOR_HEX.green} />
              {/* Right: Yellow */}
              <polygon points="100,0 100,100 50,50" fill={PLAYER_COLOR_HEX.yellow} />
              {/* Bottom: Blue */}
              <polygon points="0,100 50,50 100,100" fill={PLAYER_COLOR_HEX.blue} />
              {/*Crisp diagonal dividers */}
              <line x1="0" y1="0" x2="100" y2="100" stroke="#F6F2E8" strokeWidth="2.2" />
              <line x1="100" y1="0" x2="0" y2="100" stroke="#F6F2E8" strokeWidth="2.2" />
            </svg>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex h-[38%] w-[38%] items-center justify-center rounded-full bg-[#122329] border-2 border-[#E4A827] shadow-md">
                <Crown className="h-[58%] w-[58%] text-[#E4A827]" strokeWidth={2.2} aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        {/* Recessed Base Slot Circles positioned identically to BASE_SLOTS */}
        <div className="pointer-events-none absolute inset-0">
          {(Object.keys(BASE_SLOTS) as PlayerColor[]).map((color) =>
            BASE_SLOTS[color].map(([row, col], slotIdx) => (
              <div
                key={`slot-${color}-${slotIdx}`}
                style={{
                  left: `${((col + 0.5) / 15) * 100}%`,
                  top: `${((row + 0.5) / 15) * 100}%`,
                  width: '6.2%',
                  height: '6.2%',
                  transform: 'translate(-50%, -50%)',
                  borderColor: `${PLAYER_COLOR_HEX[color]}99`,
                  backgroundColor: `${PLAYER_COLOR_HEX[color]}18`,
                }}
                className="absolute rounded-full border-2 shadow-[inset_0_2px_4px_rgba(12,26,30,0.18)]"
              />
            )),
          )}
        </div>

        {/* Pieces Overlay Layer */}
        <div className="pointer-events-none absolute inset-0">
          {positionedPieces.map((item) => (
            <BoardPiece
              key={`${item.piece.color}-${item.piece.pieceIndex}`}
              color={item.piece.color}
              pieceIndex={item.piece.pieceIndex}
              xPercent={item.xPercent}
              yPercent={item.yPercent}
              scale={item.scale}
              zIndex={item.zIndex}
              isValid={item.showHalo}
              isAnimating={item.isAnimating}
              reducedMotion={reducedMotion}
              onSelect={item.isClickable ? onSelectPiece : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
