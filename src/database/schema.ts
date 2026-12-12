import { integer, index, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type {
  AiDifficulty,
  GameMode,
  GameStatus,
  MoveType,
  PieceStatus,
  PlayerColor,
  TripleSixRule,
  TurnPhase,
} from '../types/index.js';

export const players = sqliteTable('players', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  avatar: text('avatar').notNull().default('crown'),
  preferredColor: text('preferred_color').$type<PlayerColor>().notNull().default('red'),
  avatarColor: text('avatar_color').$type<PlayerColor>().notNull().default('red'),
  isHuman: integer('is_human', { mode: 'boolean' }).notNull().default(true),
  aiDifficulty: text('ai_difficulty').$type<AiDifficulty | null>(),
  isSystemBot: integer('is_system_bot', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const games = sqliteTable(
  'games',
  {
    id: text('id').primaryKey(),
    gameMode: text('game_mode').$type<GameMode>().notNull(),
    status: text('status').$type<GameStatus>().notNull().default('in_progress'),
    playerCount: integer('player_count').notNull(),
    currentPlayerId: text('current_player_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    currentTurnColor: text('current_turn_color').$type<PlayerColor>().notNull(),
    turnNumber: integer('turn_number').notNull().default(1),
    turnPhase: text('turn_phase').$type<TurnPhase>().notNull().default('waiting_roll'),
    lastDiceValue: integer('last_dice_value'),
    consecutiveSixes: integer('consecutive_sixes').notNull().default(0),
    tripleSixRule: text('triple_six_rule')
      .$type<TripleSixRule>()
      .notNull()
      .default('cancel_turn'),
    exactFinishRequired: integer('exact_finish_required', { mode: 'boolean' })
      .notNull()
      .default(true),
    winnerId: text('winner_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    winnerColor: text('winner_color').$type<PlayerColor | null>(),
    winnerName: text('winner_name'),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    startedAt: text('started_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    finishedAt: text('finished_at'),
  },
  (table) => [
    index('idx_games_status').on(table.status),
    index('idx_games_started_at').on(table.startedAt),
  ]
);

export const gamePlayers = sqliteTable(
  'game_players',
  {
    id: text('id').primaryKey(),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    playerId: text('player_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    avatar: text('avatar').notNull().default('crown'),
    color: text('color').$type<PlayerColor>().notNull(),
    position: integer('position').notNull(),
    isComputer: integer('is_computer', { mode: 'boolean' }).notNull().default(false),
    aiDifficulty: text('ai_difficulty').$type<AiDifficulty | null>(),
    isWinner: integer('is_winner', { mode: 'boolean' }).notNull().default(false),
    finishOrder: integer('finish_order'),
    finishedPieces: integer('finished_pieces').notNull().default(0),
    capturesCount: integer('captures_count').notNull().default(0),
    timesCaptured: integer('times_captured').notNull().default(0),
    sixesRolled: integer('sixes_rolled').notNull().default(0),
  },
  (table) => [
    index('idx_game_players_game_id').on(table.gameId),
    index('idx_game_players_player_id').on(table.playerId),
  ]
);

export const pieces = sqliteTable(
  'pieces',
  {
    id: text('id').primaryKey(),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    playerId: text('player_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    color: text('color').$type<PlayerColor>().notNull(),
    pieceNumber: integer('piece_number').notNull(),
    currentPosition: integer('current_position').notNull().default(-1),
    stepsWalked: integer('steps_walked').notNull().default(0),
    status: text('status').$type<PieceStatus>().notNull().default('base'),
  },
  (table) => [
    index('idx_pieces_game_id').on(table.gameId),
    index('idx_pieces_game_id_color').on(table.gameId, table.color),
  ]
);

export const moves = sqliteTable(
  'moves',
  {
    id: text('id').primaryKey(),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    playerId: text('player_id').references(() => players.id, {
      onDelete: 'set null',
    }),
    pieceId: text('piece_id').references(() => pieces.id, {
      onDelete: 'set null',
    }),
    turnNumber: integer('turn_number').notNull(),
    playerColor: text('player_color').$type<PlayerColor>().notNull(),
    pieceIndex: integer('piece_index'),
    diceValue: integer('dice_value').notNull(),
    originPosition: integer('origin_position'),
    destinationPosition: integer('destination_position'),
    fromStatus: text('from_status').$type<PieceStatus | null>(),
    toStatus: text('to_status').$type<PieceStatus | null>(),
    moveType: text('move_type').$type<MoveType>().notNull(),
    capturedColor: text('captured_color').$type<PlayerColor | null>(),
    capturedPieceIndex: integer('captured_piece_index'),
    grantsExtraTurn: integer('grants_extra_turn', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_moves_game_id').on(table.gameId),
    index('idx_moves_created_at').on(table.createdAt),
  ]
);

export const statistics = sqliteTable('statistics', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  playerId: text('player_id')
    .notNull()
    .unique()
    .references(() => players.id, { onDelete: 'cascade' }),
  gamesPlayed: integer('games_played').notNull().default(0),
  gamesWon: integer('games_won').notNull().default(0),
  gamesLost: integer('games_lost').notNull().default(0),
  totalCaptures: integer('total_captures').notNull().default(0),
  totalTimesCaptured: integer('total_times_captured').notNull().default(0),
  totalSixes: integer('total_sixes').notNull().default(0),
  totalMoves: integer('total_moves').notNull().default(0),
  totalDurationSeconds: integer('total_duration_seconds').notNull().default(0),
  currentWinStreak: integer('current_win_streak').notNull().default(0),
  bestWinStreak: integer('best_win_streak').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  settingKey: text('setting_key').notNull().unique(),
  settingValue: text('setting_value').notNull(),
});
