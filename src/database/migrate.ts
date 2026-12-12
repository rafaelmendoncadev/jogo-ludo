import { getSqlite } from './db.js';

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

export function migrateDatabase(): void {
  const sqlite = getSqlite();
  sqlite.transaction(() => {
    for (const statement of MIGRATION_STATEMENTS) {
      sqlite.exec(statement);
    }
  })();
}
