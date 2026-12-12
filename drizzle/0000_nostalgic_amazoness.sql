CREATE TABLE `game_players` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`player_id` text,
	`name` text NOT NULL,
	`avatar` text DEFAULT 'crown' NOT NULL,
	`color` text NOT NULL,
	`position` integer NOT NULL,
	`is_computer` integer DEFAULT false NOT NULL,
	`ai_difficulty` text,
	`is_winner` integer DEFAULT false NOT NULL,
	`finish_order` integer,
	`finished_pieces` integer DEFAULT 0 NOT NULL,
	`captures_count` integer DEFAULT 0 NOT NULL,
	`times_captured` integer DEFAULT 0 NOT NULL,
	`sixes_rolled` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_game_players_game_id` ON `game_players` (`game_id`);--> statement-breakpoint
CREATE INDEX `idx_game_players_player_id` ON `game_players` (`player_id`);--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`game_mode` text NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`player_count` integer NOT NULL,
	`current_player_id` text,
	`current_turn_color` text NOT NULL,
	`turn_number` integer DEFAULT 1 NOT NULL,
	`turn_phase` text DEFAULT 'waiting_roll' NOT NULL,
	`last_dice_value` integer,
	`consecutive_sixes` integer DEFAULT 0 NOT NULL,
	`triple_six_rule` text DEFAULT 'cancel_turn' NOT NULL,
	`exact_finish_required` integer DEFAULT true NOT NULL,
	`winner_id` text,
	`winner_color` text,
	`winner_name` text,
	`duration_seconds` integer DEFAULT 0 NOT NULL,
	`started_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`finished_at` text,
	FOREIGN KEY (`current_player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`winner_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_games_status` ON `games` (`status`);--> statement-breakpoint
CREATE INDEX `idx_games_started_at` ON `games` (`started_at`);--> statement-breakpoint
CREATE TABLE `moves` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`player_id` text,
	`piece_id` text,
	`turn_number` integer NOT NULL,
	`player_color` text NOT NULL,
	`piece_index` integer,
	`dice_value` integer NOT NULL,
	`origin_position` integer,
	`destination_position` integer,
	`from_status` text,
	`to_status` text,
	`move_type` text NOT NULL,
	`captured_color` text,
	`captured_piece_index` integer,
	`grants_extra_turn` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`piece_id`) REFERENCES `pieces`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_moves_game_id` ON `moves` (`game_id`);--> statement-breakpoint
CREATE INDEX `idx_moves_created_at` ON `moves` (`created_at`);--> statement-breakpoint
CREATE TABLE `pieces` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`player_id` text,
	`color` text NOT NULL,
	`piece_number` integer NOT NULL,
	`current_position` integer DEFAULT -1 NOT NULL,
	`steps_walked` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'base' NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_pieces_game_id` ON `pieces` (`game_id`);--> statement-breakpoint
CREATE INDEX `idx_pieces_game_id_color` ON `pieces` (`game_id`,`color`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`avatar` text DEFAULT 'crown' NOT NULL,
	`preferred_color` text DEFAULT 'red' NOT NULL,
	`avatar_color` text DEFAULT 'red' NOT NULL,
	`is_human` integer DEFAULT true NOT NULL,
	`ai_difficulty` text,
	`is_system_bot` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`setting_key` text NOT NULL,
	`setting_value` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `settings_setting_key_unique` ON `settings` (`setting_key`);--> statement-breakpoint
CREATE TABLE `statistics` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`player_id` text NOT NULL,
	`games_played` integer DEFAULT 0 NOT NULL,
	`games_won` integer DEFAULT 0 NOT NULL,
	`games_lost` integer DEFAULT 0 NOT NULL,
	`total_captures` integer DEFAULT 0 NOT NULL,
	`total_times_captured` integer DEFAULT 0 NOT NULL,
	`total_sixes` integer DEFAULT 0 NOT NULL,
	`total_moves` integer DEFAULT 0 NOT NULL,
	`total_duration_seconds` integer DEFAULT 0 NOT NULL,
	`current_win_streak` integer DEFAULT 0 NOT NULL,
	`best_win_streak` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `statistics_player_id_unique` ON `statistics` (`player_id`);