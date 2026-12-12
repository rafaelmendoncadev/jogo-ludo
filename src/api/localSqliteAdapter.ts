import { chooseAiMove } from '../ai/index.js';
import {
  applyMove,
  createInitialGameState,
  processDiceRoll,
  rollDie,
} from '../game-engine/index.js';
import { getValidMoves } from '../game-rules/index.js';
import {
  PLAYER_COLORS,
  type AiDifficulty,
  type AiSpeed,
  type AppSettings,
  type BackupInfo,
  type CreateGameInput,
  type CreatePlayerInput,
  type ExecuteMoveResponse,
  type GameMode,
  type GamePlayer,
  type GameStateSnapshot,
  type GameStatus,
  type GameSummary,
  type GlobalStatsSummary,
  type MoveRecord,
  type MoveType,
  type Piece,
  type PieceStatus,
  type Player,
  type PlayerColor,
  type PlayerStats,
  type RollDiceResponse,
  type TripleSixRule,
  type UpdatePlayerInput,
  type UpdateSettingsInput,
} from '../types/index.js';

export interface AndroidSqliteBridge {
  query(sql: string, paramsJson: string): string;
  exec(sql: string, paramsJson: string): string;
  runTransaction(operationsJson: string): string;
  getDbPath(): string;
  createBackup(): string;
  listBackups(): string;
  restoreBackup(filename: string): string;
  restoreBackupBase64(base64: string): string;
  exportBackupBase64(filename: string): string;
}

export interface BridgeHealthResponse {
  status: string;
  dbPath: string;
  timestamp: string;
}

export interface BridgeRestoreResponse {
  safetyBackup: BackupInfo | null;
  restoredAt: string;
  restoredFilename?: string;
}

interface SqlOperation {
  sql: string;
  params: unknown[];
}

export class LocalBridgeError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'LocalBridgeError';
    this.status = status;
  }
}

const VALID_COLORS = new Set<string>(PLAYER_COLORS);
const VALID_DIFFICULTIES = new Set<string>(['easy', 'medium', 'hard']);
const VALID_MODES = new Set<string>(['vs_ai', 'local_multiplayer']);

const MIGRATION_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT 'crown',
    preferred_color TEXT NOT NULL DEFAULT 'red',
    avatar_color TEXT NOT NULL DEFAULT 'red',
    is_human INTEGER NOT NULL DEFAULT 1,
    ai_difficulty TEXT,
    is_system_bot INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY NOT NULL,
    game_mode TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress',
    player_count INTEGER NOT NULL,
    current_player_id TEXT REFERENCES players(id) ON DELETE SET NULL,
    current_turn_color TEXT NOT NULL,
    turn_number INTEGER NOT NULL DEFAULT 1,
    turn_phase TEXT NOT NULL DEFAULT 'waiting_roll',
    last_dice_value INTEGER,
    consecutive_sixes INTEGER NOT NULL DEFAULT 0,
    triple_six_rule TEXT NOT NULL DEFAULT 'cancel_turn',
    exact_finish_required INTEGER NOT NULL DEFAULT 1,
    winner_id TEXT REFERENCES players(id) ON DELETE SET NULL,
    winner_color TEXT,
    winner_name TEXT,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    started_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    finished_at TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS game_players (
    id TEXT PRIMARY KEY NOT NULL,
    game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    player_id TEXT REFERENCES players(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT 'crown',
    color TEXT NOT NULL,
    position INTEGER NOT NULL,
    is_computer INTEGER NOT NULL DEFAULT 0,
    ai_difficulty TEXT,
    is_winner INTEGER NOT NULL DEFAULT 0,
    finish_order INTEGER,
    finished_pieces INTEGER NOT NULL DEFAULT 0,
    captures_count INTEGER NOT NULL DEFAULT 0,
    times_captured INTEGER NOT NULL DEFAULT 0,
    sixes_rolled INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS pieces (
    id TEXT PRIMARY KEY NOT NULL,
    game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    player_id TEXT REFERENCES players(id) ON DELETE SET NULL,
    color TEXT NOT NULL,
    piece_number INTEGER NOT NULL,
    current_position INTEGER NOT NULL DEFAULT -1,
    steps_walked INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'base'
  );`,
  `CREATE TABLE IF NOT EXISTS moves (
    id TEXT PRIMARY KEY NOT NULL,
    game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    player_id TEXT REFERENCES players(id) ON DELETE SET NULL,
    piece_id TEXT REFERENCES pieces(id) ON DELETE SET NULL,
    turn_number INTEGER NOT NULL,
    player_color TEXT NOT NULL,
    piece_index INTEGER,
    dice_value INTEGER NOT NULL,
    origin_position INTEGER,
    destination_position INTEGER,
    from_status TEXT,
    to_status TEXT,
    move_type TEXT NOT NULL,
    captured_color TEXT,
    captured_piece_index INTEGER,
    grants_extra_turn INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS statistics (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    player_id TEXT NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
    games_played INTEGER NOT NULL DEFAULT 0,
    games_won INTEGER NOT NULL DEFAULT 0,
    games_lost INTEGER NOT NULL DEFAULT 0,
    total_captures INTEGER NOT NULL DEFAULT 0,
    total_times_captured INTEGER NOT NULL DEFAULT 0,
    total_sixes INTEGER NOT NULL DEFAULT 0,
    total_moves INTEGER NOT NULL DEFAULT 0,
    total_duration_seconds INTEGER NOT NULL DEFAULT 0,
    current_win_streak INTEGER NOT NULL DEFAULT 0,
    best_win_streak INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    setting_key TEXT NOT NULL UNIQUE,
    setting_value TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);`,
  `CREATE INDEX IF NOT EXISTS idx_games_started_at ON games(started_at);`,
  `CREATE INDEX IF NOT EXISTS idx_game_players_game_id ON game_players(game_id);`,
  `CREATE INDEX IF NOT EXISTS idx_game_players_player_id ON game_players(player_id);`,
  `CREATE INDEX IF NOT EXISTS idx_pieces_game_id ON pieces(game_id);`,
  `CREATE INDEX IF NOT EXISTS idx_pieces_game_id_color ON pieces(game_id, color);`,
  `CREATE INDEX IF NOT EXISTS idx_moves_game_id ON moves(game_id);`,
  `CREATE INDEX IF NOT EXISTS idx_moves_created_at ON moves(created_at);`,
];

const DEFAULT_SETTING_ENTRIES: ReadonlyArray<{ key: string; value: string }> = [
  { key: 'sound_enabled', value: 'true' },
  { key: 'sound_volume', value: '0.7' },
  { key: 'ai_speed', value: 'normal' },
  { key: 'default_triple_six_rule', value: 'cancel_turn' },
  { key: 'default_exact_finish', value: 'true' },
  { key: 'show_valid_move_hints', value: 'true' },
  { key: 'confirm_exit_game', value: 'true' },
  { key: 'auto_move_single', value: 'false' },
];

let initializedBridgeRef: AndroidSqliteBridge | null = null;

function uuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getAndroidSqliteBridge(): AndroidSqliteBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    __LUDO_ANDROID_SQLITE__?: AndroidSqliteBridge;
  };
  return win.__LUDO_ANDROID_SQLITE__ ?? null;
}

function parseEnvelope<T>(raw: string): T {
  const parsed = JSON.parse(raw) as {
    ok: boolean;
    data?: T;
    rows?: T;
    error?: string;
  };
  if (!parsed.ok) {
    throw new LocalBridgeError(500, parsed.error || 'Erro no banco SQLite local.');
  }
  if (parsed.rows !== undefined) return parsed.rows;
  return parsed.data as T;
}

function queryRows<T = Record<string, unknown>>(
  bridge: AndroidSqliteBridge,
  sql: string,
  params: unknown[] = []
): T[] {
  return parseEnvelope<T[]>(bridge.query(sql, JSON.stringify(params)));
}

function execSql(
  bridge: AndroidSqliteBridge,
  sql: string,
  params: unknown[] = []
): void {
  parseEnvelope<unknown>(bridge.exec(sql, JSON.stringify(params)));
}

function runTx(bridge: AndroidSqliteBridge, operations: SqlOperation[]): void {
  parseEnvelope<unknown>(bridge.runTransaction(JSON.stringify(operations)));
}

function asBool(val: unknown): boolean {
  return val === true || val === 1 || val === '1';
}

function asNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asNullableNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : null;
}

function asNullableStr(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  return String(val);
}

function ensureInitialized(): AndroidSqliteBridge {
  const bridge = getAndroidSqliteBridge();
  if (!bridge) {
    throw new LocalBridgeError(500, 'Bridge SQLite Android não disponível.');
  }
  if (initializedBridgeRef === bridge) {
    return bridge;
  }

  runTx(
    bridge,
    MIGRATION_STATEMENTS.map((sql) => ({ sql, params: [] }))
  );

  const defaultOps: SqlOperation[] = DEFAULT_SETTING_ENTRIES.map((entry) => ({
    sql: 'INSERT OR IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)',
    params: [entry.key, entry.value],
  }));
  runTx(bridge, defaultOps);

  const countRows = queryRows<{ total: number }>(
    bridge,
    'SELECT COUNT(*) AS total FROM players'
  );
  const totalPlayers = asNum(countRows[0]?.total, 0);

  if (totalPlayers === 0) {
    seedInitialData(bridge);
  }

  initializedBridgeRef = bridge;
  return bridge;
}

export function resetAdapterInitialization(): void {
  initializedBridgeRef = null;
}

function seedInitialData(bridge: AndroidSqliteBridge): void {
  const now = new Date();
  const daysAgo = (days: number, minutesOffset = 0) =>
    new Date(now.getTime() - days * 86_400_000 + minutesOffset * 60_000).toISOString();

  const rafaelId = uuid();
  const marinaId = uuid();
  const lucasId = uuid();
  const beatrizId = uuid();

  const botEasyId = uuid();
  const botMediumId = uuid();
  const botHardId = uuid();

  const createdAt = daysAgo(14);
  const ops: SqlOperation[] = [];

  const seedPlayers: Array<[string, string, string, PlayerColor, number, string | null, number]> = [
    [rafaelId, 'Rafael', 'crown', 'red', 1, null, 0],
    [marinaId, 'Marina', 'fox', 'green', 1, null, 0],
    [lucasId, 'Lucas', 'owl', 'yellow', 1, null, 0],
    [beatrizId, 'Beatriz', 'compass', 'blue', 1, null, 0],
    [botEasyId, 'Bot Brisa', 'shield', 'green', 0, 'easy', 1],
    [botMediumId, 'Bot Estrategista', 'knight', 'yellow', 0, 'medium', 1],
    [botHardId, 'Bot Mestre', 'dragon', 'blue', 0, 'hard', 1],
  ];

  for (const [id, name, avatar, color, isHuman, diff, isBot] of seedPlayers) {
    ops.push({
      sql: `INSERT INTO players (id, name, avatar, preferred_color, avatar_color, is_human, ai_difficulty, is_system_bot, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [id, name, avatar, color, color, isHuman, diff, isBot, createdAt, createdAt],
    });
  }

  const game1Id = uuid();
  const g1Start = daysAgo(3, 0);
  const g1End = daysAgo(3, 19);
  ops.push({
    sql: `INSERT INTO games (id, game_mode, status, player_count, current_player_id, current_turn_color, turn_number, turn_phase, last_dice_value, consecutive_sixes, triple_six_rule, exact_finish_required, winner_id, winner_color, winner_name, duration_seconds, started_at, updated_at, finished_at)
          VALUES (?, 'local_multiplayer', 'finished', 4, ?, 'red', 42, 'finished', 4, 0, 'cancel_turn', 1, ?, 'red', 'Rafael', 1140, ?, ?, ?)`,
    params: [game1Id, rafaelId, rafaelId, g1Start, g1End, g1End],
  });

  const g1Players = [
    [uuid(), game1Id, rafaelId, 'Rafael', 'crown', 'red', 0, 0, null, 1, 1, 4, 3, 1, 7],
    [uuid(), game1Id, marinaId, 'Marina', 'fox', 'green', 1, 0, null, 0, null, 2, 2, 2, 5],
    [uuid(), game1Id, lucasId, 'Lucas', 'owl', 'yellow', 2, 0, null, 0, null, 1, 1, 2, 4],
    [uuid(), game1Id, beatrizId, 'Beatriz', 'compass', 'blue', 3, 0, null, 0, null, 1, 1, 2, 3],
  ];
  for (const params of g1Players) {
    ops.push({
      sql: `INSERT INTO game_players (id, game_id, player_id, name, avatar, color, position, is_computer, ai_difficulty, is_winner, finish_order, finished_pieces, captures_count, times_captured, sixes_rolled)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params,
    });
  }

  const g1Pieces: Array<[string, string, PlayerColor, number, number, number, PieceStatus]> = [
    [uuid(), rafaelId, 'red', 0, 5, 56, 'finished'],
    [uuid(), rafaelId, 'red', 1, 5, 56, 'finished'],
    [uuid(), rafaelId, 'red', 2, 5, 56, 'finished'],
    [uuid(), rafaelId, 'red', 3, 5, 56, 'finished'],
    [uuid(), marinaId, 'green', 0, 5, 56, 'finished'],
    [uuid(), marinaId, 'green', 1, 5, 56, 'finished'],
    [uuid(), marinaId, 'green', 2, 3, 54, 'home_stretch'],
    [uuid(), marinaId, 'green', 3, 48, 35, 'active'],
    [uuid(), lucasId, 'yellow', 0, 5, 56, 'finished'],
    [uuid(), lucasId, 'yellow', 1, 14, 40, 'active'],
    [uuid(), lucasId, 'yellow', 2, 39, 13, 'active'],
    [uuid(), lucasId, 'yellow', 3, -1, 0, 'base'],
    [uuid(), beatrizId, 'blue', 0, 5, 56, 'finished'],
    [uuid(), beatrizId, 'blue', 1, 1, 52, 'home_stretch'],
    [uuid(), beatrizId, 'blue', 2, -1, 0, 'base'],
    [uuid(), beatrizId, 'blue', 3, -1, 0, 'base'],
  ];

  for (const [id, pid, color, num, pos, steps, status] of g1Pieces) {
    ops.push({
      sql: `INSERT INTO pieces (id, game_id, player_id, color, piece_number, current_position, steps_walked, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [id, game1Id, pid, color, num, pos, steps, status],
    });
  }

  const findPiece = (
    list: typeof g1Pieces,
    color: PlayerColor,
    num: number
  ): string | null => list.find((p) => p[2] === color && p[3] === num)?.[0] ?? null;

  const g1Moves: Array<[string, string | null, number, PlayerColor, number, number, number, number, PieceStatus, PieceStatus, MoveType, PlayerColor | null, number | null, number, string]> = [
    [rafaelId, findPiece(g1Pieces, 'red', 0), 1, 'red', 0, 6, -1, 0, 'base', 'active', 'exit_base', null, null, 1, daysAgo(3, 1)],
    [marinaId, findPiece(g1Pieces, 'green', 0), 2, 'green', 0, 6, -1, 13, 'base', 'active', 'exit_base', null, null, 1, daysAgo(3, 2)],
    [rafaelId, findPiece(g1Pieces, 'red', 0), 9, 'red', 0, 5, 14, 19, 'active', 'active', 'capture', 'green', 1, 1, daysAgo(3, 6)],
    [lucasId, findPiece(g1Pieces, 'yellow', 0), 18, 'yellow', 0, 4, 18, 22, 'active', 'active', 'capture', 'blue', 2, 1, daysAgo(3, 10)],
    [rafaelId, findPiece(g1Pieces, 'red', 2), 34, 'red', 2, 3, 49, 1, 'active', 'home_stretch', 'enter_home_stretch', null, null, 0, daysAgo(3, 15)],
    [rafaelId, findPiece(g1Pieces, 'red', 3), 42, 'red', 3, 4, 1, 5, 'home_stretch', 'finished', 'finish', null, null, 0, daysAgo(3, 19)],
  ];
  for (const m of g1Moves) {
    ops.push({
      sql: `INSERT INTO moves (id, game_id, player_id, piece_id, turn_number, player_color, piece_index, dice_value, origin_position, destination_position, from_status, to_status, move_type, captured_color, captured_piece_index, grants_extra_turn, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [uuid(), game1Id, ...m],
    });
  }

  const game2Id = uuid();
  const g2Start = daysAgo(1, 0);
  const g2End = daysAgo(1, 13);
  ops.push({
    sql: `INSERT INTO games (id, game_mode, status, player_count, current_player_id, current_turn_color, turn_number, turn_phase, last_dice_value, consecutive_sixes, triple_six_rule, exact_finish_required, winner_id, winner_color, winner_name, duration_seconds, started_at, updated_at, finished_at)
          VALUES (?, 'vs_ai', 'finished', 2, ?, 'green', 34, 'finished', 2, 0, 'cancel_turn', 1, ?, 'green', 'Marina', 780, ?, ?, ?)`,
    params: [game2Id, marinaId, marinaId, g2Start, g2End, g2End],
  });

  const g2Players = [
    [uuid(), game2Id, marinaId, 'Marina', 'fox', 'green', 0, 0, null, 1, 1, 4, 2, 1, 6],
    [uuid(), game2Id, botMediumId, 'Bot Estrategista', 'knight', 'blue', 1, 1, 'medium', 0, null, 2, 1, 2, 4],
  ];
  for (const params of g2Players) {
    ops.push({
      sql: `INSERT INTO game_players (id, game_id, player_id, name, avatar, color, position, is_computer, ai_difficulty, is_winner, finish_order, finished_pieces, captures_count, times_captured, sixes_rolled)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params,
    });
  }

  const g2Pieces: Array<[string, string, PlayerColor, number, number, number, PieceStatus]> = [
    [uuid(), marinaId, 'green', 0, 5, 56, 'finished'],
    [uuid(), marinaId, 'green', 1, 5, 56, 'finished'],
    [uuid(), marinaId, 'green', 2, 5, 56, 'finished'],
    [uuid(), marinaId, 'green', 3, 5, 56, 'finished'],
    [uuid(), botMediumId, 'blue', 0, 5, 56, 'finished'],
    [uuid(), botMediumId, 'blue', 1, 5, 56, 'finished'],
    [uuid(), botMediumId, 'blue', 2, 2, 53, 'home_stretch'],
    [uuid(), botMediumId, 'blue', 3, 45, 6, 'active'],
  ];
  for (const [id, pid, color, num, pos, steps, status] of g2Pieces) {
    ops.push({
      sql: `INSERT INTO pieces (id, game_id, player_id, color, piece_number, current_position, steps_walked, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [id, game2Id, pid, color, num, pos, steps, status],
    });
  }

  const g2Moves: Array<[string, string | null, number, PlayerColor, number, number, number, number, PieceStatus, PieceStatus, MoveType, PlayerColor | null, number | null, number, string]> = [
    [marinaId, findPiece(g2Pieces, 'green', 0), 1, 'green', 0, 6, -1, 13, 'base', 'active', 'exit_base', null, null, 1, daysAgo(1, 1)],
    [botMediumId, findPiece(g2Pieces, 'blue', 0), 2, 'blue', 0, 6, -1, 39, 'base', 'active', 'exit_base', null, null, 1, daysAgo(1, 2)],
    [marinaId, findPiece(g2Pieces, 'green', 1), 19, 'green', 1, 5, 40, 45, 'active', 'active', 'capture', 'blue', 3, 1, daysAgo(1, 8)],
    [marinaId, findPiece(g2Pieces, 'green', 3), 34, 'green', 3, 2, 3, 5, 'home_stretch', 'finished', 'finish', null, null, 0, daysAgo(1, 13)],
  ];
  for (const m of g2Moves) {
    ops.push({
      sql: `INSERT INTO moves (id, game_id, player_id, piece_id, turn_number, player_color, piece_index, dice_value, origin_position, destination_position, from_status, to_status, move_type, captured_color, captured_piece_index, grants_extra_turn, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [uuid(), game2Id, ...m],
    });
  }

  const statsRows: Array<[string, number, number, number, number, number, number, number, number, number, number, string]> = [
    [rafaelId, 1, 1, 0, 3, 1, 7, 4, 1140, 1, 1, g1End],
    [marinaId, 2, 1, 1, 4, 3, 11, 4, 1920, 1, 1, g2End],
    [lucasId, 1, 0, 1, 1, 2, 4, 1, 1140, 0, 0, g1End],
    [beatrizId, 1, 0, 1, 1, 2, 3, 0, 1140, 0, 0, g1End],
    [botMediumId, 1, 0, 1, 1, 2, 4, 1, 780, 0, 0, g2End],
  ];
  for (const s of statsRows) {
    ops.push({
      sql: `INSERT INTO statistics (player_id, games_played, games_won, games_lost, total_captures, total_times_captured, total_sixes, total_moves, total_duration_seconds, current_win_streak, best_win_streak, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: s,
    });
  }

  runTx(bridge, ops);
}

function mapPlayer(row: Record<string, unknown>): Player {
  return {
    id: String(row.id),
    name: String(row.name),
    avatar: String(row.avatar ?? 'crown'),
    preferredColor: String(row.preferred_color) as PlayerColor,
    avatarColor: String(row.avatar_color) as PlayerColor,
    isHuman: asBool(row.is_human),
    aiDifficulty: (asNullableStr(row.ai_difficulty) as AiDifficulty | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapGamePlayer(row: Record<string, unknown>): GamePlayer {
  return {
    id: String(row.id),
    gameId: String(row.game_id),
    playerId: asNullableStr(row.player_id),
    name: String(row.name),
    avatar: String(row.avatar ?? 'crown'),
    color: String(row.color) as PlayerColor,
    seatOrder: asNum(row.position),
    isAi: asBool(row.is_computer),
    aiDifficulty: (asNullableStr(row.ai_difficulty) as AiDifficulty | null) ?? null,
    isWinner: asBool(row.is_winner),
    finishOrder: asNullableNum(row.finish_order),
    finishedPieces: asNum(row.finished_pieces),
    capturesCount: asNum(row.captures_count),
    timesCaptured: asNum(row.times_captured),
    sixesRolled: asNum(row.sixes_rolled),
  };
}

function mapPiece(row: Record<string, unknown>): Piece {
  return {
    id: String(row.id),
    gameId: String(row.game_id),
    color: String(row.color) as PlayerColor,
    pieceIndex: asNum(row.piece_number),
    status: String(row.status) as PieceStatus,
    position: asNum(row.current_position, -1),
    stepsWalked: asNum(row.steps_walked, 0),
  };
}

function mapMove(row: Record<string, unknown>): MoveRecord {
  return {
    id: String(row.id),
    gameId: String(row.game_id),
    turnNumber: asNum(row.turn_number),
    playerColor: String(row.player_color) as PlayerColor,
    pieceIndex: asNullableNum(row.piece_index),
    diceValue: asNum(row.dice_value),
    moveType: String(row.move_type) as MoveType,
    fromStatus: (asNullableStr(row.from_status) as PieceStatus | null) ?? null,
    fromPosition: asNullableNum(row.origin_position),
    toStatus: (asNullableStr(row.to_status) as PieceStatus | null) ?? null,
    toPosition: asNullableNum(row.destination_position),
    capturedColor: (asNullableStr(row.captured_color) as PlayerColor | null) ?? null,
    capturedPieceIndex: asNullableNum(row.captured_piece_index),
    grantsExtraTurn: asBool(row.grants_extra_turn),
    createdAt: String(row.created_at),
  };
}

function mapGameSummary(
  row: Record<string, unknown>,
  gpRows: Record<string, unknown>[]
): GameSummary {
  return {
    id: String(row.id),
    mode: String(row.game_mode) as GameMode,
    status: String(row.status) as GameStatus,
    playerCount: asNum(row.player_count),
    currentTurnColor: String(row.current_turn_color) as PlayerColor,
    turnNumber: asNum(row.turn_number, 1),
    winnerColor: (asNullableStr(row.winner_color) as PlayerColor | null) ?? null,
    winnerName: asNullableStr(row.winner_name),
    tripleSixRule: String(row.triple_six_rule) as TripleSixRule,
    exactFinishRequired: asBool(row.exact_finish_required),
    durationSeconds: asNum(row.duration_seconds),
    startedAt: String(row.started_at),
    updatedAt: String(row.updated_at),
    finishedAt: asNullableStr(row.finished_at),
    players: gpRows
      .slice()
      .sort((a, b) => asNum(a.position) - asNum(b.position))
      .map(mapGamePlayer),
  };
}

function assertValidColor(color: string, field: string): PlayerColor {
  if (!VALID_COLORS.has(color)) {
    throw new LocalBridgeError(400, `Cor inválida para ${field}: ${color}`);
  }
  return color as PlayerColor;
}

function assertValidDifficulty(
  difficulty: string | null | undefined
): AiDifficulty | null {
  if (difficulty === null || difficulty === undefined) return null;
  if (!VALID_DIFFICULTIES.has(difficulty)) {
    throw new LocalBridgeError(400, `Dificuldade de IA inválida: ${difficulty}`);
  }
  return difficulty as AiDifficulty;
}

export async function getHealth(): Promise<BridgeHealthResponse> {
  const bridge = ensureInitialized();
  return {
    status: 'ok',
    dbPath: bridge.getDbPath(),
    timestamp: new Date().toISOString(),
  };
}

export async function listPlayers(includeBots = false): Promise<Player[]> {
  const bridge = ensureInitialized();
  const rows = includeBots
    ? queryRows(bridge, 'SELECT * FROM players ORDER BY created_at ASC')
    : queryRows(
        bridge,
        'SELECT * FROM players WHERE is_system_bot = 0 ORDER BY created_at ASC'
      );
  return rows.map(mapPlayer);
}

export async function createPlayer(input: CreatePlayerInput): Promise<Player> {
  const bridge = ensureInitialized();
  const name = input.name?.trim();
  if (!name) {
    throw new LocalBridgeError(400, 'O nome do jogador é obrigatório.');
  }
  if (name.length > 40) {
    throw new LocalBridgeError(
      400,
      'O nome do jogador deve ter no máximo 40 caracteres.'
    );
  }

  const preferredColor = input.preferredColor
    ? assertValidColor(input.preferredColor, 'preferredColor')
    : 'red';
  const avatarColor = input.avatarColor
    ? assertValidColor(input.avatarColor, 'avatarColor')
    : preferredColor;
  const isHuman = input.isHuman ?? true;
  const aiDifficulty = isHuman
    ? null
    : assertValidDifficulty(input.aiDifficulty ?? 'medium');
  const avatar = input.avatar?.trim() || 'crown';
  const now = new Date().toISOString();
  const id = uuid();

  runTx(bridge, [
    {
      sql: `INSERT INTO players (id, name, avatar, preferred_color, avatar_color, is_human, ai_difficulty, is_system_bot, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        id,
        name,
        avatar,
        preferredColor,
        avatarColor,
        isHuman ? 1 : 0,
        aiDifficulty,
        isHuman ? 0 : 1,
        now,
        now,
      ],
    },
    {
      sql: `INSERT INTO statistics (player_id, games_played, games_won, games_lost, total_captures, total_times_captured, total_sixes, total_moves, total_duration_seconds, current_win_streak, best_win_streak, updated_at)
            VALUES (?, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ?)`,
      params: [id, now],
    },
  ]);

  const rows = queryRows(bridge, 'SELECT * FROM players WHERE id = ?', [id]);
  if (!rows[0]) {
    throw new LocalBridgeError(500, 'Falha ao carregar jogador recém-criado.');
  }
  return mapPlayer(rows[0]);
}

export async function updatePlayer(
  id: string,
  input: UpdatePlayerInput
): Promise<Player> {
  const bridge = ensureInitialized();
  const existingRows = queryRows(bridge, 'SELECT * FROM players WHERE id = ?', [id]);
  const existing = existingRows[0];
  if (!existing) {
    throw new LocalBridgeError(404, 'Jogador não encontrado.');
  }

  let nextName = String(existing.name);
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) {
      throw new LocalBridgeError(400, 'O nome do jogador não pode ficar vazio.');
    }
    if (trimmed.length > 40) {
      throw new LocalBridgeError(
        400,
        'O nome do jogador deve ter no máximo 40 caracteres.'
      );
    }
    nextName = trimmed;
  }

  const nextPreferredColor =
    input.preferredColor !== undefined
      ? assertValidColor(input.preferredColor, 'preferredColor')
      : (String(existing.preferred_color) as PlayerColor);
  const nextAvatarColor =
    input.avatarColor !== undefined
      ? assertValidColor(input.avatarColor, 'avatarColor')
      : input.preferredColor !== undefined
        ? nextPreferredColor
        : (String(existing.avatar_color) as PlayerColor);
  const nextAvatar =
    input.avatar !== undefined
      ? input.avatar.trim() || String(existing.avatar)
      : String(existing.avatar);
  const nextAiDifficulty =
    input.aiDifficulty !== undefined
      ? assertValidDifficulty(input.aiDifficulty)
      : (asNullableStr(existing.ai_difficulty) as AiDifficulty | null);

  const now = new Date().toISOString();
  execSql(
    bridge,
    `UPDATE players SET name = ?, avatar = ?, preferred_color = ?, avatar_color = ?, ai_difficulty = ?, updated_at = ? WHERE id = ?`,
    [nextName, nextAvatar, nextPreferredColor, nextAvatarColor, nextAiDifficulty, now, id]
  );

  const updated = queryRows(bridge, 'SELECT * FROM players WHERE id = ?', [id]);
  return mapPlayer(updated[0]);
}

export async function deletePlayer(
  id: string
): Promise<{ deleted: true; id: string }> {
  const bridge = ensureInitialized();
  const existing = queryRows(bridge, 'SELECT * FROM players WHERE id = ?', [id])[0];
  if (!existing) {
    throw new LocalBridgeError(404, 'Jogador não encontrado.');
  }
  if (asBool(existing.is_system_bot)) {
    throw new LocalBridgeError(
      400,
      'Perfis de robô do sistema não podem ser excluídos.'
    );
  }
  execSql(bridge, 'DELETE FROM players WHERE id = ?', [id]);
  return { deleted: true, id };
}

function getGameRowOrThrow(bridge: AndroidSqliteBridge, gameId: string): Record<string, unknown> {
  const row = queryRows(bridge, 'SELECT * FROM games WHERE id = ?', [gameId])[0];
  if (!row) {
    throw new LocalBridgeError(404, 'Partida não encontrada.');
  }
  return row;
}

export async function listGames(
  status?: GameStatus | 'active' | 'all'
): Promise<GameSummary[]> {
  const bridge = ensureInitialized();
  let rows: Record<string, unknown>[];
  if (!status || status === 'all') {
    rows = queryRows(bridge, 'SELECT * FROM games ORDER BY started_at DESC');
  } else if (status === 'active') {
    rows = queryRows(
      bridge,
      `SELECT * FROM games WHERE status IN ('in_progress', 'paused') ORDER BY updated_at DESC`
    );
  } else {
    rows = queryRows(
      bridge,
      'SELECT * FROM games WHERE status = ? ORDER BY started_at DESC',
      [status]
    );
  }

  if (rows.length === 0) return [];

  const placeholders = rows.map(() => '?').join(', ');
  const gpRows = queryRows(
    bridge,
    `SELECT * FROM game_players WHERE game_id IN (${placeholders}) ORDER BY position ASC`,
    rows.map((r) => r.id)
  );
  const byGame = new Map<string, Record<string, unknown>[]>();
  for (const gp of gpRows) {
    const gid = String(gp.game_id);
    const list = byGame.get(gid) ?? [];
    list.push(gp);
    byGame.set(gid, list);
  }

  return rows.map((r) => mapGameSummary(r, byGame.get(String(r.id)) ?? []));
}

export async function getActiveGame(): Promise<GameSummary | null> {
  const bridge = ensureInitialized();
  const row = queryRows(
    bridge,
    `SELECT * FROM games WHERE status IN ('in_progress', 'paused') ORDER BY updated_at DESC LIMIT 1`
  )[0];
  if (!row) return null;

  const gpRows = queryRows(
    bridge,
    'SELECT * FROM game_players WHERE game_id = ? ORDER BY position ASC',
    [row.id]
  );
  return mapGameSummary(row, gpRows);
}

function getGameStateSync(
  bridge: AndroidSqliteBridge,
  gameId: string
): GameStateSnapshot {
  const gameRow = getGameRowOrThrow(bridge, gameId);
  const gpRows = queryRows(
    bridge,
    'SELECT * FROM game_players WHERE game_id = ? ORDER BY position ASC',
    [gameId]
  );
  const pieceRows = queryRows(
    bridge,
    'SELECT * FROM pieces WHERE game_id = ? ORDER BY color ASC, piece_number ASC',
    [gameId]
  );
  const moveRows = queryRows(
    bridge,
    'SELECT * FROM moves WHERE game_id = ? ORDER BY turn_number DESC, created_at DESC LIMIT 30',
    [gameId]
  ).reverse();

  const mappedPieces = pieceRows.map(mapPiece);
  const turnPhase = String(gameRow.turn_phase) as GameStateSnapshot['turnPhase'];
  const lastDiceValue = asNullableNum(gameRow.last_dice_value);
  const currentTurnColor = String(gameRow.current_turn_color) as PlayerColor;
  const exactFinishRequired = asBool(gameRow.exact_finish_required);

  const validMoves =
    String(gameRow.status) === 'in_progress' &&
    turnPhase === 'waiting_move' &&
    lastDiceValue !== null
      ? getValidMoves(
          mappedPieces,
          currentTurnColor,
          lastDiceValue,
          exactFinishRequired
        )
      : [];

  return {
    game: mapGameSummary(gameRow, gpRows),
    turnPhase,
    lastDiceValue,
    consecutiveSixes: asNum(gameRow.consecutive_sixes),
    validMoves,
    pieces: mappedPieces,
    recentMoves: moveRows.map(mapMove),
  };
}

export async function getGame(id: string): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  return getGameStateSync(bridge, id);
}

export async function getGameMoves(id: string): Promise<MoveRecord[]> {
  const bridge = ensureInitialized();
  getGameRowOrThrow(bridge, id);
  const rows = queryRows(
    bridge,
    'SELECT * FROM moves WHERE game_id = ? ORDER BY turn_number ASC, created_at ASC',
    [id]
  );
  return rows.map(mapMove);
}

export async function createGame(
  input: CreateGameInput
): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  if (!input || !VALID_MODES.has(input.mode)) {
    throw new LocalBridgeError(400, 'Modo de jogo inválido.');
  }
  if (
    !Array.isArray(input.players) ||
    input.players.length < 2 ||
    input.players.length > 4
  ) {
    throw new LocalBridgeError(
      400,
      'Uma partida de Ludo precisa de 2 a 4 jogadores.'
    );
  }

  const seenColors = new Set<PlayerColor>();
  const normalizedPlayers = input.players.map((cfg, idx) => {
    const name = cfg.name?.trim();
    if (!name) {
      throw new LocalBridgeError(400, `Nome do jogador ${idx + 1} é obrigatório.`);
    }
    if (!VALID_COLORS.has(cfg.color)) {
      throw new LocalBridgeError(
        400,
        `Cor inválida para o jogador ${name}: ${cfg.color}`
      );
    }
    if (seenColors.has(cfg.color)) {
      throw new LocalBridgeError(400, `Cor duplicada selecionada: ${cfg.color}`);
    }
    seenColors.add(cfg.color);

    let resolvedPlayerId: string | null = cfg.playerId ?? null;
    let resolvedAvatar = cfg.avatar?.trim() || undefined;

    if (resolvedPlayerId) {
      const existing = queryRows(bridge, 'SELECT * FROM players WHERE id = ?', [
        resolvedPlayerId,
      ])[0];
      if (!existing) {
        throw new LocalBridgeError(
          400,
          `Perfil de jogador não encontrado: ${resolvedPlayerId}`
        );
      }
      if (!resolvedAvatar) {
        resolvedAvatar = String(existing.avatar);
      }
    } else if (cfg.isAi) {
      const diff = cfg.aiDifficulty ?? 'medium';
      const bot = queryRows(
        bridge,
        'SELECT * FROM players WHERE is_system_bot = 1 AND ai_difficulty = ? LIMIT 1',
        [diff]
      )[0];
      if (bot) {
        resolvedPlayerId = String(bot.id);
        if (!resolvedAvatar) {
          resolvedAvatar = String(bot.avatar);
        }
      }
    }

    return {
      ...cfg,
      name,
      playerId: resolvedPlayerId,
      avatar: resolvedAvatar ?? (cfg.isAi ? 'knight' : 'crown'),
    };
  });

  const currentSettings = getSettingsSync(bridge);
  const tripleSixRule = input.tripleSixRule ?? currentSettings.defaultTripleSixRule;
  const exactFinishRequired =
    input.exactFinishRequired ?? currentSettings.defaultExactFinish;

  const initialState = createInitialGameState({
    mode: input.mode as GameMode,
    players: normalizedPlayers,
    tripleSixRule,
    exactFinishRequired,
  });

  const playerIdByColor = new Map<PlayerColor, string | null>();
  for (const gp of initialState.game.players) {
    playerIdByColor.set(gp.color, gp.playerId);
  }
  const firstPlayerId = playerIdByColor.get(initialState.game.currentTurnColor) ?? null;

  const ops: SqlOperation[] = [
    {
      sql: `INSERT INTO games (id, game_mode, status, player_count, current_player_id, current_turn_color, turn_number, turn_phase, last_dice_value, consecutive_sixes, triple_six_rule, exact_finish_required, winner_id, winner_color, winner_name, duration_seconds, started_at, updated_at, finished_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, 0, ?, ?, NULL)`,
      params: [
        initialState.game.id,
        initialState.game.mode,
        initialState.game.status,
        initialState.game.playerCount,
        firstPlayerId,
        initialState.game.currentTurnColor,
        initialState.game.turnNumber,
        initialState.turnPhase,
        initialState.lastDiceValue,
        initialState.consecutiveSixes,
        initialState.game.tripleSixRule,
        initialState.game.exactFinishRequired ? 1 : 0,
        initialState.game.startedAt,
        initialState.game.updatedAt,
      ],
    },
    ...initialState.game.players.map((gp) => ({
      sql: `INSERT INTO game_players (id, game_id, player_id, name, avatar, color, position, is_computer, ai_difficulty, is_winner, finish_order, finished_pieces, captures_count, times_captured, sixes_rolled)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        gp.id,
        gp.gameId,
        gp.playerId,
        gp.name,
        gp.avatar ?? 'crown',
        gp.color,
        gp.seatOrder,
        gp.isAi ? 1 : 0,
        gp.aiDifficulty,
        gp.isWinner ? 1 : 0,
        gp.finishOrder,
        gp.finishedPieces,
        gp.capturesCount,
        gp.timesCaptured,
        gp.sixesRolled,
      ],
    })),
    ...initialState.pieces.map((p) => ({
      sql: `INSERT INTO pieces (id, game_id, player_id, color, piece_number, current_position, steps_walked, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        p.id,
        p.gameId,
        playerIdByColor.get(p.color) ?? null,
        p.color,
        p.pieceIndex,
        p.position,
        p.stepsWalked,
        p.status,
      ],
    })),
  ];

  runTx(bridge, ops);
  return getGameStateSync(bridge, initialState.game.id);
}

export async function rollDice(
  id: string,
  forcedDiceValue?: number
): Promise<RollDiceResponse> {
  const bridge = ensureInitialized();
  const currentState = getGameStateSync(bridge, id);

  if (currentState.game.status !== 'in_progress') {
    throw new LocalBridgeError(
      409,
      `Não é possível lançar o dado com a partida em status "${currentState.game.status}".`
    );
  }
  if (currentState.turnPhase !== 'waiting_roll') {
    throw new LocalBridgeError(
      409,
      'Aguardando movimentação de peça antes de rolar novamente.'
    );
  }

  const diceValue =
    forcedDiceValue !== undefined ? forcedDiceValue : rollDie();
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    throw new LocalBridgeError(400, `Valor de dado inválido: ${diceValue}`);
  }

  const result = processDiceRoll(currentState, diceValue);
  const nextState = result.state;
  const nextCurrentPlayerId =
    nextState.game.players.find(
      (p) => p.color === nextState.game.currentTurnColor
    )?.playerId ?? null;

  const ops: SqlOperation[] = [
    {
      sql: `UPDATE games SET current_player_id = ?, current_turn_color = ?, turn_number = ?, turn_phase = ?, last_dice_value = ?, consecutive_sixes = ?, updated_at = ? WHERE id = ?`,
      params: [
        nextCurrentPlayerId,
        nextState.game.currentTurnColor,
        nextState.game.turnNumber,
        nextState.turnPhase,
        nextState.lastDiceValue,
        nextState.consecutiveSixes,
        nextState.game.updatedAt,
        id,
      ],
    },
    ...nextState.game.players.map((gp) => ({
      sql: 'UPDATE game_players SET sixes_rolled = ? WHERE id = ?',
      params: [gp.sixesRolled, gp.id],
    })),
  ];

  if (result.recordedMove) {
    const actingPlayerId =
      nextState.game.players.find(
        (p) => p.color === result.recordedMove?.playerColor
      )?.playerId ?? null;

    ops.push({
      sql: `INSERT INTO moves (id, game_id, player_id, piece_id, turn_number, player_color, piece_index, dice_value, origin_position, destination_position, from_status, to_status, move_type, captured_color, captured_piece_index, grants_extra_turn, created_at)
            VALUES (?, ?, ?, NULL, ?, ?, NULL, ?, NULL, NULL, NULL, NULL, ?, NULL, NULL, ?, ?)`,
      params: [
        result.recordedMove.id,
        id,
        actingPlayerId,
        result.recordedMove.turnNumber,
        result.recordedMove.playerColor,
        result.recordedMove.diceValue,
        result.recordedMove.moveType,
        result.recordedMove.grantsExtraTurn ? 1 : 0,
        result.recordedMove.createdAt,
      ],
    });
  }

  runTx(bridge, ops);

  return {
    diceValue: result.diceValue,
    consecutiveSixes: result.consecutiveSixes,
    turnPhase: result.turnPhase,
    validMoves: result.validMoves,
    autoAdvanced: result.autoAdvanced,
    forfeitReason: result.forfeitReason,
    state: getGameStateSync(bridge, id),
  };
}

function recordFinishedStatsSync(
  bridge: AndroidSqliteBridge,
  gameId: string
): void {
  const game = queryRows(bridge, 'SELECT * FROM games WHERE id = ?', [gameId])[0];
  if (!game || String(game.status) !== 'finished') return;

  const participants = queryRows(
    bridge,
    'SELECT * FROM game_players WHERE game_id = ?',
    [gameId]
  );
  const gameMoves = queryRows(bridge, 'SELECT * FROM moves WHERE game_id = ?', [
    gameId,
  ]);
  const movesByColor = new Map<PlayerColor, number>();
  for (const m of gameMoves) {
    const c = String(m.player_color) as PlayerColor;
    movesByColor.set(c, (movesByColor.get(c) ?? 0) + 1);
  }

  const now = new Date().toISOString();
  const gameDuration = asNum(game.duration_seconds);
  const ops: SqlOperation[] = [];

  for (const gp of participants) {
    const playerId = asNullableStr(gp.player_id);
    if (!playerId) continue;

    const existing = queryRows(
      bridge,
      'SELECT * FROM statistics WHERE player_id = ?',
      [playerId]
    )[0];
    const color = String(gp.color) as PlayerColor;
    const movesCount = movesByColor.get(color) ?? 0;
    const isWinner = asBool(gp.is_winner);
    const won = isWinner ? 1 : 0;
    const lost = isWinner ? 0 : 1;

    if (!existing) {
      ops.push({
        sql: `INSERT INTO statistics (player_id, games_played, games_won, games_lost, total_captures, total_times_captured, total_sixes, total_moves, total_duration_seconds, current_win_streak, best_win_streak, updated_at)
              VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          playerId,
          won,
          lost,
          asNum(gp.captures_count),
          asNum(gp.times_captured),
          asNum(gp.sixes_rolled),
          movesCount,
          gameDuration,
          won,
          won,
          now,
        ],
      });
    } else {
      const nextStreak = isWinner ? asNum(existing.current_win_streak) + 1 : 0;
      const nextBest = Math.max(asNum(existing.best_win_streak), nextStreak);
      ops.push({
        sql: `UPDATE statistics SET games_played = ?, games_won = ?, games_lost = ?, total_captures = ?, total_times_captured = ?, total_sixes = ?, total_moves = ?, total_duration_seconds = ?, current_win_streak = ?, best_win_streak = ?, updated_at = ? WHERE player_id = ?`,
        params: [
          asNum(existing.games_played) + 1,
          asNum(existing.games_won) + won,
          asNum(existing.games_lost) + lost,
          asNum(existing.total_captures) + asNum(gp.captures_count),
          asNum(existing.total_times_captured) + asNum(gp.times_captured),
          asNum(existing.total_sixes) + asNum(gp.sixes_rolled),
          asNum(existing.total_moves) + movesCount,
          asNum(existing.total_duration_seconds) + gameDuration,
          nextStreak,
          nextBest,
          now,
          playerId,
        ],
      });
    }
  }

  if (ops.length > 0) {
    runTx(bridge, ops);
  }
}

export async function executeMove(
  id: string,
  pieceIndex: number
): Promise<ExecuteMoveResponse> {
  const bridge = ensureInitialized();
  if (!Number.isInteger(pieceIndex) || pieceIndex < 0 || pieceIndex > 3) {
    throw new LocalBridgeError(400, 'Índice de peça inválido. Use 0 a 3.');
  }

  const currentState = getGameStateSync(bridge, id);
  if (currentState.game.status !== 'in_progress') {
    throw new LocalBridgeError(
      409,
      `Não é possível mover peça com a partida em status "${currentState.game.status}".`
    );
  }
  if (currentState.turnPhase !== 'waiting_move') {
    throw new LocalBridgeError(409, 'Lance o dado antes de movimentar uma peça.');
  }

  let result;
  try {
    result = applyMove(currentState, pieceIndex);
  } catch (err) {
    throw new LocalBridgeError(
      400,
      err instanceof Error ? err.message : 'Movimento inválido.'
    );
  }

  const nextState = result.state;
  const nextCurrentPlayer = nextState.game.players.find(
    (p) => p.color === nextState.game.currentTurnColor
  );
  const winnerPlayer = nextState.game.winnerColor
    ? nextState.game.players.find((p) => p.color === nextState.game.winnerColor)
    : undefined;
  const actingPlayer = nextState.game.players.find(
    (p) => p.color === result.move.playerColor
  );
  const movedPiece = nextState.pieces.find(
    (p) => p.color === result.move.playerColor && p.pieceIndex === pieceIndex
  );

  const affectedPieceIds = new Set<string>();
  if (movedPiece) affectedPieceIds.add(movedPiece.id);
  for (const captured of result.capturedPieces) {
    affectedPieceIds.add(captured.id);
  }

  const ops: SqlOperation[] = [];
  for (const p of nextState.pieces) {
    if (!affectedPieceIds.has(p.id)) continue;
    ops.push({
      sql: 'UPDATE pieces SET status = ?, current_position = ?, steps_walked = ? WHERE id = ?',
      params: [p.status, p.position, p.stepsWalked, p.id],
    });
  }

  for (const gp of nextState.game.players) {
    ops.push({
      sql: `UPDATE game_players SET is_winner = ?, finish_order = ?, finished_pieces = ?, captures_count = ?, times_captured = ? WHERE id = ?`,
      params: [
        gp.isWinner ? 1 : 0,
        gp.finishOrder,
        gp.finishedPieces,
        gp.capturesCount,
        gp.timesCaptured,
        gp.id,
      ],
    });
  }

  ops.push({
    sql: `INSERT INTO moves (id, game_id, player_id, piece_id, turn_number, player_color, piece_index, dice_value, origin_position, destination_position, from_status, to_status, move_type, captured_color, captured_piece_index, grants_extra_turn, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params: [
      result.move.id,
      id,
      actingPlayer?.playerId ?? null,
      movedPiece?.id ?? null,
      result.move.turnNumber,
      result.move.playerColor,
      result.move.pieceIndex,
      result.move.diceValue,
      result.move.fromPosition,
      result.move.toPosition,
      result.move.fromStatus,
      result.move.toStatus,
      result.move.moveType,
      result.move.capturedColor,
      result.move.capturedPieceIndex,
      result.move.grantsExtraTurn ? 1 : 0,
      result.move.createdAt,
    ],
  });

  ops.push({
    sql: `UPDATE games SET status = ?, current_player_id = ?, current_turn_color = ?, turn_number = ?, turn_phase = ?, last_dice_value = ?, consecutive_sixes = ?, winner_id = ?, winner_color = ?, winner_name = ?, updated_at = ?, finished_at = ? WHERE id = ?`,
    params: [
      nextState.game.status,
      nextCurrentPlayer?.playerId ?? null,
      nextState.game.currentTurnColor,
      nextState.game.turnNumber,
      nextState.turnPhase,
      nextState.lastDiceValue,
      nextState.consecutiveSixes,
      winnerPlayer?.playerId ?? null,
      nextState.game.winnerColor,
      nextState.game.winnerName,
      nextState.game.updatedAt,
      nextState.game.finishedAt,
      id,
    ],
  });

  runTx(bridge, ops);

  if (result.gameFinished) {
    recordFinishedStatsSync(bridge, id);
  }

  return {
    move: result.move,
    grantsExtraTurn: result.grantsExtraTurn,
    gameFinished: result.gameFinished,
    winnerColor: result.winnerColor,
    state: getGameStateSync(bridge, id),
  };
}

export async function executeBotMove(id: string): Promise<ExecuteMoveResponse> {
  const bridge = ensureInitialized();
  const currentState = getGameStateSync(bridge, id);
  if (currentState.game.status !== 'in_progress') {
    throw new LocalBridgeError(
      409,
      `Partida não está em andamento (status: "${currentState.game.status}").`
    );
  }
  if (currentState.turnPhase !== 'waiting_move') {
    throw new LocalBridgeError(409, 'O bot precisa rolar o dado antes de mover.');
  }

  const currentPlayer = currentState.game.players.find(
    (p) => p.color === currentState.game.currentTurnColor
  );
  if (!currentPlayer || !currentPlayer.isAi) {
    throw new LocalBridgeError(400, 'O turno atual não pertence a um jogador IA.');
  }
  if (currentState.validMoves.length === 0) {
    throw new LocalBridgeError(
      409,
      'Não há movimentos válidos para a IA executar.'
    );
  }

  const chosen = chooseAiMove(
    currentState,
    currentPlayer.aiDifficulty ?? 'medium'
  );
  return executeMove(id, chosen.pieceIndex);
}

export async function pauseGame(
  id: string,
  durationSeconds?: number
): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  const row = getGameRowOrThrow(bridge, id);
  const status = String(row.status);
  if (status === 'finished' || status === 'abandoned') {
    throw new LocalBridgeError(409, 'Partidas encerradas não podem ser pausadas.');
  }

  const nextDuration =
    typeof durationSeconds === 'number' &&
    Number.isFinite(durationSeconds) &&
    durationSeconds >= 0
      ? Math.max(asNum(row.duration_seconds), Math.floor(durationSeconds))
      : asNum(row.duration_seconds);

  execSql(
    bridge,
    `UPDATE games SET status = 'paused', duration_seconds = ?, updated_at = ? WHERE id = ?`,
    [nextDuration, new Date().toISOString(), id]
  );
  return getGameStateSync(bridge, id);
}

export async function resumeGame(id: string): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  const row = getGameRowOrThrow(bridge, id);
  const status = String(row.status);
  if (status === 'finished' || status === 'abandoned') {
    throw new LocalBridgeError(
      409,
      'Partidas encerradas não podem ser retomadas.'
    );
  }

  execSql(
    bridge,
    `UPDATE games SET status = 'in_progress', updated_at = ? WHERE id = ?`,
    [new Date().toISOString(), id]
  );
  return getGameStateSync(bridge, id);
}

export async function updateGameDuration(
  id: string,
  durationSeconds: number
): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  const row = getGameRowOrThrow(bridge, id);
  if (
    typeof durationSeconds !== 'number' ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds < 0
  ) {
    throw new LocalBridgeError(400, 'durationSeconds inválido.');
  }

  execSql(
    bridge,
    'UPDATE games SET duration_seconds = ?, updated_at = ? WHERE id = ?',
    [
      Math.max(asNum(row.duration_seconds), Math.floor(durationSeconds)),
      new Date().toISOString(),
      id,
    ]
  );
  return getGameStateSync(bridge, id);
}

export async function restartGame(id: string): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  getGameRowOrThrow(bridge, id);
  const gpRows = queryRows(
    bridge,
    'SELECT * FROM game_players WHERE game_id = ? ORDER BY position ASC',
    [id]
  );
  if (gpRows.length < 2) {
    throw new LocalBridgeError(
      400,
      'Partida sem jogadores suficientes para reiniciar.'
    );
  }

  const firstPlayer = gpRows[0];
  const now = new Date().toISOString();
  const ops: SqlOperation[] = [
    { sql: 'DELETE FROM moves WHERE game_id = ?', params: [id] },
    { sql: 'DELETE FROM pieces WHERE game_id = ?', params: [id] },
  ];

  for (const gp of gpRows) {
    ops.push({
      sql: `UPDATE game_players SET is_winner = 0, finish_order = NULL, finished_pieces = 0, captures_count = 0, times_captured = 0, sixes_rolled = 0 WHERE id = ?`,
      params: [gp.id],
    });
    for (let pieceNumber = 0; pieceNumber < 4; pieceNumber += 1) {
      ops.push({
        sql: `INSERT INTO pieces (id, game_id, player_id, color, piece_number, current_position, steps_walked, status)
              VALUES (?, ?, ?, ?, ?, -1, 0, 'base')`,
        params: [uuid(), id, gp.player_id ?? null, gp.color, pieceNumber],
      });
    }
  }

  ops.push({
    sql: `UPDATE games SET status = 'in_progress', current_player_id = ?, current_turn_color = ?, turn_number = 1, turn_phase = 'waiting_roll', last_dice_value = NULL, consecutive_sixes = 0, winner_id = NULL, winner_color = NULL, winner_name = NULL, duration_seconds = 0, started_at = ?, updated_at = ?, finished_at = NULL WHERE id = ?`,
    params: [firstPlayer.player_id ?? null, firstPlayer.color, now, now, id],
  });

  runTx(bridge, ops);
  return getGameStateSync(bridge, id);
}

export async function abandonGame(
  id: string,
  durationSeconds?: number
): Promise<GameStateSnapshot> {
  const bridge = ensureInitialized();
  const row = getGameRowOrThrow(bridge, id);
  if (String(row.status) === 'finished') {
    throw new LocalBridgeError(
      409,
      'Partida já finalizada não pode ser abandonada.'
    );
  }

  const nextDuration =
    typeof durationSeconds === 'number' &&
    Number.isFinite(durationSeconds) &&
    durationSeconds >= 0
      ? Math.max(asNum(row.duration_seconds), Math.floor(durationSeconds))
      : asNum(row.duration_seconds);
  const now = new Date().toISOString();

  execSql(
    bridge,
    `UPDATE games SET status = 'abandoned', duration_seconds = ?, updated_at = ?, finished_at = ? WHERE id = ?`,
    [nextDuration, now, now, id]
  );
  return getGameStateSync(bridge, id);
}

function computePlayerStatsSync(
  bridge: AndroidSqliteBridge,
  playerId: string
): PlayerStats | null {
  const player = queryRows(bridge, 'SELECT * FROM players WHERE id = ?', [
    playerId,
  ])[0];
  if (!player) return null;

  const statsRow = queryRows(
    bridge,
    'SELECT * FROM statistics WHERE player_id = ?',
    [playerId]
  )[0];

  const gamesPlayed = asNum(statsRow?.games_played);
  const gamesWon = asNum(statsRow?.games_won);
  const gamesLost = asNum(statsRow?.games_lost);
  const winRate =
    gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 1000) / 10 : 0;

  const wonGames = queryRows<{ turn_number: number }>(
    bridge,
    `SELECT turn_number FROM games WHERE status = 'finished' AND winner_id = ?`,
    [playerId]
  );

  const averageTurnsToWin =
    wonGames.length > 0
      ? Math.round(
          (wonGames.reduce((acc, g) => acc + asNum(g.turn_number), 0) /
            wonGames.length) *
            10
        ) / 10
      : null;

  const totalDurationSeconds = asNum(statsRow?.total_duration_seconds);
  const averageDurationSeconds =
    gamesPlayed > 0 ? Math.round(totalDurationSeconds / gamesPlayed) : null;

  return {
    playerId: String(player.id),
    playerName: String(player.name),
    avatar: String(player.avatar ?? 'crown'),
    avatarColor: String(player.avatar_color) as PlayerColor,
    isHuman: asBool(player.is_human),
    gamesPlayed,
    gamesWon,
    gamesLost,
    winRate,
    totalCaptures: asNum(statsRow?.total_captures),
    totalTimesCaptured: asNum(statsRow?.total_times_captured),
    totalSixes: asNum(statsRow?.total_sixes),
    totalMoves: asNum(statsRow?.total_moves),
    averageTurnsToWin,
    averageDurationSeconds,
    currentWinStreak: asNum(statsRow?.current_win_streak),
    bestWinStreak: asNum(statsRow?.best_win_streak),
  };
}

export async function getPlayerStats(id: string): Promise<PlayerStats> {
  const bridge = ensureInitialized();
  const stats = computePlayerStatsSync(bridge, id);
  if (!stats) {
    throw new LocalBridgeError(404, 'Jogador não encontrado.');
  }
  return stats;
}

export async function getStatsRanking(): Promise<PlayerStats[]> {
  const bridge = ensureInitialized();
  const allPlayers = queryRows(bridge, 'SELECT * FROM players');
  const statsList: PlayerStats[] = [];

  for (const player of allPlayers) {
    const computed = computePlayerStatsSync(bridge, String(player.id));
    if (!computed) continue;
    if (asBool(player.is_system_bot) && computed.gamesPlayed === 0) continue;
    statsList.push(computed);
  }

  return statsList.sort((a, b) => {
    if (b.gamesWon !== a.gamesWon) return b.gamesWon - a.gamesWon;
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    if (b.totalCaptures !== a.totalCaptures) return b.totalCaptures - a.totalCaptures;
    return a.playerName.localeCompare(b.playerName, 'pt-BR');
  });
}

export async function getStatsSummary(): Promise<GlobalStatsSummary> {
  const bridge = ensureInitialized();
  const allGames = queryRows(bridge, 'SELECT * FROM games');

  const totalGames = allGames.length;
  let finishedGames = 0;
  let inProgressGames = 0;
  let abandonedGames = 0;
  let finishedDurationSum = 0;

  const colorWins: Record<PlayerColor, number> = {
    red: 0,
    green: 0,
    yellow: 0,
    blue: 0,
  };

  for (const game of allGames) {
    const status = String(game.status);
    if (status === 'finished') {
      finishedGames += 1;
      finishedDurationSum += asNum(game.duration_seconds);
      const winnerColor = asNullableStr(game.winner_color) as PlayerColor | null;
      if (winnerColor && PLAYER_COLORS.includes(winnerColor)) {
        colorWins[winnerColor] += 1;
      }
    } else if (status === 'in_progress' || status === 'paused') {
      inProgressGames += 1;
    } else if (status === 'abandoned') {
      abandonedGames += 1;
    }
  }

  const totalMoves = asNum(
    queryRows<{ total: number }>(bridge, 'SELECT COUNT(*) AS total FROM moves')[0]
      ?.total
  );

  const allGamePlayers = queryRows(
    bridge,
    'SELECT captures_count, sixes_rolled FROM game_players'
  );
  let totalCaptures = 0;
  let totalSixes = 0;
  for (const gp of allGamePlayers) {
    totalCaptures += asNum(gp.captures_count);
    totalSixes += asNum(gp.sixes_rolled);
  }

  const averageDurationSeconds =
    finishedGames > 0 ? Math.round(finishedDurationSum / finishedGames) : null;

  let mostWinningColor: PlayerColor | null = null;
  let maxColorWins = 0;
  for (const color of PLAYER_COLORS) {
    if (colorWins[color] > maxColorWins) {
      maxColorWins = colorWins[color];
      mostWinningColor = color;
    }
  }

  return {
    totalGames,
    finishedGames,
    inProgressGames,
    abandonedGames,
    totalMoves,
    totalCaptures,
    totalSixes,
    averageDurationSeconds,
    mostWinningColor,
    colorWins,
    leaderboard: await getStatsRanking(),
  };
}

function getSettingsSync(bridge: AndroidSqliteBridge): AppSettings {
  const rows = queryRows<{ setting_key: string; setting_value: string }>(
    bridge,
    'SELECT setting_key, setting_value FROM settings'
  );
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(String(r.setting_key), String(r.setting_value));
  }

  const vol = Number(map.get('sound_volume') ?? '0.7');
  return {
    id: 1,
    soundEnabled: (map.get('sound_enabled') ?? 'true') === 'true',
    soundVolume: Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.7,
    aiSpeed: (map.get('ai_speed') === 'fast' ? 'fast' : 'normal') as AiSpeed,
    defaultTripleSixRule: (
      map.get('default_triple_six_rule') === 'disabled'
        ? 'disabled'
        : 'cancel_turn'
    ) as TripleSixRule,
    defaultExactFinish: (map.get('default_exact_finish') ?? 'true') === 'true',
    showValidMoveHints: (map.get('show_valid_move_hints') ?? 'true') === 'true',
    autoMoveSingle: (map.get('auto_move_single') ?? 'false') === 'true',
    confirmExitGame: (map.get('confirm_exit_game') ?? 'true') === 'true',
    updatedAt: map.get('updated_at') ?? new Date().toISOString(),
  };
}

export async function getSettings(): Promise<AppSettings> {
  const bridge = ensureInitialized();
  return getSettingsSync(bridge);
}

export async function updateSettings(
  input: UpdateSettingsInput
): Promise<AppSettings> {
  const bridge = ensureInitialized();
  const updates: Array<{ key: string; value: string }> = [];

  if (input.soundEnabled !== undefined) {
    updates.push({
      key: 'sound_enabled',
      value: String(Boolean(input.soundEnabled)),
    });
  }
  if (input.soundVolume !== undefined) {
    if (
      typeof input.soundVolume !== 'number' ||
      !Number.isFinite(input.soundVolume) ||
      input.soundVolume < 0 ||
      input.soundVolume > 1
    ) {
      throw new LocalBridgeError(400, 'soundVolume deve estar entre 0 e 1.');
    }
    updates.push({
      key: 'sound_volume',
      value: String(Math.round(input.soundVolume * 100) / 100),
    });
  }
  if (input.aiSpeed !== undefined) {
    if (input.aiSpeed !== 'normal' && input.aiSpeed !== 'fast') {
      throw new LocalBridgeError(400, 'aiSpeed inválido.');
    }
    updates.push({ key: 'ai_speed', value: input.aiSpeed });
  }
  if (input.defaultTripleSixRule !== undefined) {
    if (
      input.defaultTripleSixRule !== 'cancel_turn' &&
      input.defaultTripleSixRule !== 'disabled'
    ) {
      throw new LocalBridgeError(400, 'defaultTripleSixRule inválido.');
    }
    updates.push({
      key: 'default_triple_six_rule',
      value: input.defaultTripleSixRule,
    });
  }
  if (input.defaultExactFinish !== undefined) {
    updates.push({
      key: 'default_exact_finish',
      value: String(Boolean(input.defaultExactFinish)),
    });
  }
  if (input.showValidMoveHints !== undefined) {
    updates.push({
      key: 'show_valid_move_hints',
      value: String(Boolean(input.showValidMoveHints)),
    });
  }
  if (input.autoMoveSingle !== undefined) {
    updates.push({
      key: 'auto_move_single',
      value: String(Boolean(input.autoMoveSingle)),
    });
  }
  if (input.confirmExitGame !== undefined) {
    updates.push({
      key: 'confirm_exit_game',
      value: String(Boolean(input.confirmExitGame)),
    });
  }

  if (updates.length > 0) {
    updates.push({ key: 'updated_at', value: new Date().toISOString() });
    runTx(
      bridge,
      updates.map((u) => ({
        sql: `INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
              ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value`,
        params: [u.key, u.value],
      }))
    );
  }

  return getSettingsSync(bridge);
}

export async function listBackups(): Promise<BackupInfo[]> {
  const bridge = ensureInitialized();
  return parseEnvelope<BackupInfo[]>(bridge.listBackups());
}

export async function createBackup(): Promise<BackupInfo> {
  const bridge = ensureInitialized();
  return parseEnvelope<BackupInfo>(bridge.createBackup());
}

export async function restoreBackupByFilename(
  filename: string
): Promise<BridgeRestoreResponse> {
  const bridge = ensureInitialized();
  const res = parseEnvelope<BridgeRestoreResponse>(
    bridge.restoreBackup(filename)
  );
  initializedBridgeRef = null;
  ensureInitialized();
  return res;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function restoreBackupFromFile(
  file: File
): Promise<BridgeRestoreResponse> {
  const bridge = ensureInitialized();
  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const res = parseEnvelope<BridgeRestoreResponse>(
    bridge.restoreBackupBase64(base64)
  );
  initializedBridgeRef = null;
  ensureInitialized();
  return res;
}

export async function exportBackupBlob(
  filename?: string
): Promise<{ filename: string; blob: Blob }> {
  const bridge = ensureInitialized();
  const res = parseEnvelope<{ filename: string; base64: string }>(
    bridge.exportBackupBase64(filename ?? '')
  );
  const binary = atob(res.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {
    filename: res.filename,
    blob: new Blob([bytes], { type: 'application/x-sqlite3' }),
  };
}
