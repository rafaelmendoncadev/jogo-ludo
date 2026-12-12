export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type GameMode = 'vs_ai' | 'local_multiplayer';

export type GameStatus = 'in_progress' | 'paused' | 'finished' | 'abandoned';

export type TurnPhase = 'waiting_roll' | 'waiting_move' | 'finished';

export type PieceStatus = 'base' | 'active' | 'home_stretch' | 'finished';

export type MoveType =
  | 'exit_base'
  | 'normal'
  | 'capture'
  | 'enter_home_stretch'
  | 'finish'
  | 'triple_six_forfeit'
  | 'no_valid_moves';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

export type TripleSixRule = 'cancel_turn' | 'disabled';

export type AiSpeed = 'normal' | 'fast';

export const PLAYER_COLORS: readonly PlayerColor[] = [
  'red',
  'green',
  'yellow',
  'blue',
] as const;

export const PIECES_PER_PLAYER = 4;

export const PLAYER_COLOR_LABELS: Record<PlayerColor, string> = {
  red: 'Vermelho',
  green: 'Verde',
  yellow: 'Amarelo',
  blue: 'Azul',
};

export const PLAYER_COLOR_HEX: Record<PlayerColor, string> = {
  red: '#D6323C',
  green: '#169859',
  yellow: '#E09F15',
  blue: '#1E66D0',
};

export interface Player {
  id: string;
  name: string;
  avatar: string;
  preferredColor: PlayerColor;
  avatarColor: PlayerColor;
  isHuman: boolean;
  aiDifficulty: AiDifficulty | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePlayerInput {
  name: string;
  avatar?: string;
  preferredColor?: PlayerColor;
  avatarColor?: PlayerColor;
  isHuman?: boolean;
  aiDifficulty?: AiDifficulty | null;
}

export interface UpdatePlayerInput {
  name?: string;
  avatar?: string;
  preferredColor?: PlayerColor;
  avatarColor?: PlayerColor;
  aiDifficulty?: AiDifficulty | null;
}

export interface GamePlayer {
  id: string;
  gameId: string;
  playerId: string | null;
  name: string;
  avatar?: string;
  color: PlayerColor;
  seatOrder: number;
  isAi: boolean;
  aiDifficulty: AiDifficulty | null;
  isWinner: boolean;
  finishOrder: number | null;
  finishedPieces: number;
  capturesCount: number;
  timesCaptured: number;
  sixesRolled: number;
}

export interface Piece {
  id: string;
  gameId: string;
  color: PlayerColor;
  pieceIndex: number;
  status: PieceStatus;
  position: number;
  stepsWalked: number;
}

export interface MoveRecord {
  id: string;
  gameId: string;
  turnNumber: number;
  playerColor: PlayerColor;
  pieceIndex: number | null;
  diceValue: number;
  moveType: MoveType;
  fromStatus: PieceStatus | null;
  fromPosition: number | null;
  toStatus: PieceStatus | null;
  toPosition: number | null;
  capturedColor: PlayerColor | null;
  capturedPieceIndex: number | null;
  grantsExtraTurn: boolean;
  createdAt: string;
}

export interface ValidMove {
  pieceIndex: number;
  color: PlayerColor;
  moveType: Exclude<MoveType, 'triple_six_forfeit' | 'no_valid_moves'>;
  fromStatus: PieceStatus;
  fromPosition: number;
  toStatus: PieceStatus;
  toPosition: number;
  stepsAfter: number;
  capturedColor: PlayerColor | null;
  capturedPieceIndex: number | null;
  grantsExtraTurn: boolean;
}

export interface GameSummary {
  id: string;
  mode: GameMode;
  status: GameStatus;
  playerCount: number;
  currentTurnColor: PlayerColor;
  turnNumber: number;
  winnerColor: PlayerColor | null;
  winnerName: string | null;
  tripleSixRule: TripleSixRule;
  exactFinishRequired: boolean;
  durationSeconds: number;
  startedAt: string;
  updatedAt: string;
  finishedAt: string | null;
  players: GamePlayer[];
}

export interface GameStateSnapshot {
  game: GameSummary;
  turnPhase: TurnPhase;
  lastDiceValue: number | null;
  consecutiveSixes: number;
  validMoves: ValidMove[];
  pieces: Piece[];
  recentMoves: MoveRecord[];
}

export interface CreateGamePlayerConfig {
  playerId?: string | null;
  name: string;
  avatar?: string;
  color: PlayerColor;
  isAi: boolean;
  aiDifficulty?: AiDifficulty | null;
}

export interface CreateGameInput {
  mode: GameMode;
  players: CreateGamePlayerConfig[];
  tripleSixRule?: TripleSixRule;
  exactFinishRequired?: boolean;
}

export interface RollDiceResponse {
  diceValue: number;
  consecutiveSixes: number;
  turnPhase: TurnPhase;
  validMoves: ValidMove[];
  autoAdvanced: boolean;
  forfeitReason: 'triple_six_forfeit' | 'no_valid_moves' | null;
  state: GameStateSnapshot;
}

export interface ExecuteMoveResponse {
  move: MoveRecord;
  grantsExtraTurn: boolean;
  gameFinished: boolean;
  winnerColor: PlayerColor | null;
  state: GameStateSnapshot;
}

export interface PlayerStats {
  playerId: string;
  playerName: string;
  avatar: string;
  avatarColor: PlayerColor;
  isHuman: boolean;
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  winRate: number;
  totalCaptures: number;
  totalTimesCaptured: number;
  totalSixes: number;
  totalMoves: number;
  averageTurnsToWin: number | null;
  averageDurationSeconds: number | null;
  currentWinStreak: number;
  bestWinStreak: number;
}

export interface GlobalStatsSummary {
  totalGames: number;
  finishedGames: number;
  inProgressGames: number;
  abandonedGames: number;
  totalMoves: number;
  totalCaptures: number;
  totalSixes: number;
  averageDurationSeconds: number | null;
  mostWinningColor: PlayerColor | null;
  colorWins: Record<PlayerColor, number>;
  leaderboard: PlayerStats[];
}

export interface AppSettings {
  id: number;
  soundEnabled: boolean;
  soundVolume: number;
  aiSpeed: AiSpeed;
  defaultTripleSixRule: TripleSixRule;
  defaultExactFinish: boolean;
  showValidMoveHints: boolean;
  autoMoveSingle: boolean;
  confirmExitGame: boolean;
  updatedAt: string;
}

export interface UpdateSettingsInput {
  soundEnabled?: boolean;
  soundVolume?: number;
  aiSpeed?: AiSpeed;
  defaultTripleSixRule?: TripleSixRule;
  defaultExactFinish?: boolean;
  showValidMoveHints?: boolean;
  autoMoveSingle?: boolean;
  confirmExitGame?: boolean;
}

export interface BackupInfo {
  filename: string;
  path: string;
  sizeBytes: number;
  createdAt: string;
}
