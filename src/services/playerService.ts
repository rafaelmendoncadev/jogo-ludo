import crypto from 'node:crypto';
import { asc, eq } from 'drizzle-orm';
import { getDb, players, statistics } from '../database/index.js';
import {
  PLAYER_COLORS,
  type AiDifficulty,
  type CreatePlayerInput,
  type Player,
  type PlayerColor,
  type UpdatePlayerInput,
} from '../types/index.js';
import { HttpError } from './errors.js';

type PlayerRow = typeof players.$inferSelect;

const VALID_COLORS = new Set<string>(PLAYER_COLORS);
const VALID_DIFFICULTIES = new Set<string>(['easy', 'medium', 'hard']);

function mapPlayerRow(row: PlayerRow): Player {
  return {
    id: row.id,
    name: row.name,
    avatar: row.avatar,
    preferredColor: row.preferredColor,
    avatarColor: row.avatarColor,
    isHuman: row.isHuman,
    aiDifficulty: row.aiDifficulty ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function assertValidColor(color: string, field: string): PlayerColor {
  if (!VALID_COLORS.has(color)) {
    throw new HttpError(400, `Cor inválida para ${field}: ${color}`);
  }
  return color as PlayerColor;
}

function assertValidDifficulty(
  difficulty: string | null | undefined
): AiDifficulty | null {
  if (difficulty === null || difficulty === undefined) return null;
  if (!VALID_DIFFICULTIES.has(difficulty)) {
    throw new HttpError(400, `Dificuldade de IA inválida: ${difficulty}`);
  }
  return difficulty as AiDifficulty;
}

export function listPlayers(options?: { includeBots?: boolean }): Player[] {
  const db = getDb();
  const rows = options?.includeBots
    ? db.select().from(players).orderBy(asc(players.createdAt)).all()
    : db
        .select()
        .from(players)
        .where(eq(players.isSystemBot, false))
        .orderBy(asc(players.createdAt))
        .all();

  return rows.map(mapPlayerRow);
}

export function getPlayerById(id: string): Player | null {
  const db = getDb();
  const row = db.select().from(players).where(eq(players.id, id)).get();
  return row ? mapPlayerRow(row) : null;
}

export function createPlayer(input: CreatePlayerInput): Player {
  const name = input.name?.trim();
  if (!name) {
    throw new HttpError(400, 'O nome do jogador é obrigatório.');
  }
  if (name.length > 40) {
    throw new HttpError(400, 'O nome do jogador deve ter no máximo 40 caracteres.');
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
  const id = crypto.randomUUID();
  const db = getDb();

  db.transaction((tx) => {
    tx.insert(players)
      .values({
        id,
        name,
        avatar,
        preferredColor,
        avatarColor,
        isHuman,
        aiDifficulty,
        isSystemBot: !isHuman,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    tx.insert(statistics)
      .values({
        playerId: id,
        gamesPlayed: 0,
        gamesWon: 0,
        gamesLost: 0,
        totalCaptures: 0,
        totalTimesCaptured: 0,
        totalSixes: 0,
        totalMoves: 0,
        totalDurationSeconds: 0,
        currentWinStreak: 0,
        bestWinStreak: 0,
        updatedAt: now,
      })
      .run();
  });

  const created = getPlayerById(id);
  if (!created) {
    throw new HttpError(500, 'Falha ao carregar jogador recém-criado.');
  }
  return created;
}

export function updatePlayer(id: string, input: UpdatePlayerInput): Player {
  const db = getDb();
  const existing = db.select().from(players).where(eq(players.id, id)).get();
  if (!existing) {
    throw new HttpError(404, 'Jogador não encontrado.');
  }

  let nextName = existing.name;
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) {
      throw new HttpError(400, 'O nome do jogador não pode ficar vazio.');
    }
    if (trimmed.length > 40) {
      throw new HttpError(400, 'O nome do jogador deve ter no máximo 40 caracteres.');
    }
    nextName = trimmed;
  }

  const nextPreferredColor =
    input.preferredColor !== undefined
      ? assertValidColor(input.preferredColor, 'preferredColor')
      : existing.preferredColor;

  const nextAvatarColor =
    input.avatarColor !== undefined
      ? assertValidColor(input.avatarColor, 'avatarColor')
      : input.preferredColor !== undefined
        ? nextPreferredColor
        : existing.avatarColor;

  const nextAvatar =
    input.avatar !== undefined ? input.avatar.trim() || existing.avatar : existing.avatar;

  const nextAiDifficulty =
    input.aiDifficulty !== undefined
      ? assertValidDifficulty(input.aiDifficulty)
      : existing.aiDifficulty;

  const now = new Date().toISOString();

  db.update(players)
    .set({
      name: nextName,
      avatar: nextAvatar,
      preferredColor: nextPreferredColor,
      avatarColor: nextAvatarColor,
      aiDifficulty: nextAiDifficulty,
      updatedAt: now,
    })
    .where(eq(players.id, id))
    .run();

  const updated = getPlayerById(id);
  if (!updated) {
    throw new HttpError(500, 'Falha ao atualizar jogador.');
  }
  return updated;
}

export function deletePlayer(id: string): { deleted: true; id: string } {
  const db = getDb();
  const existing = db.select().from(players).where(eq(players.id, id)).get();
  if (!existing) {
    throw new HttpError(404, 'Jogador não encontrado.');
  }
  if (existing.isSystemBot) {
    throw new HttpError(400, 'Perfis de robô do sistema não podem ser excluídos.');
  }

  db.delete(players).where(eq(players.id, id)).run();
  return { deleted: true, id };
}

export function findSystemBotByDifficulty(difficulty: AiDifficulty): Player | null {
  const db = getDb();
  const rows = db
    .select()
    .from(players)
    .where(eq(players.isSystemBot, true))
    .all();
  const matched = rows.find((r) => r.aiDifficulty === difficulty);
  return matched ? mapPlayerRow(matched) : null;
}
