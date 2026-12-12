import { and, count, eq } from 'drizzle-orm';
import {
  gamePlayers,
  games,
  getDb,
  moves,
  players,
  statistics,
} from '../database/index.js';
import {
  PLAYER_COLORS,
  type GlobalStatsSummary,
  type PlayerColor,
  type PlayerStats,
} from '../types/index.js';
import { HttpError } from './errors.js';

function computePlayerStats(playerId: string): PlayerStats | null {
  const db = getDb();
  const player = db.select().from(players).where(eq(players.id, playerId)).get();
  if (!player) return null;

  const statsRow = db
    .select()
    .from(statistics)
    .where(eq(statistics.playerId, playerId))
    .get();

  const gamesPlayed = statsRow?.gamesPlayed ?? 0;
  const gamesWon = statsRow?.gamesWon ?? 0;
  const gamesLost = statsRow?.gamesLost ?? 0;
  const winRate =
    gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 1000) / 10 : 0;

  const wonGames = db
    .select({ turnNumber: games.turnNumber })
    .from(games)
    .where(and(eq(games.status, 'finished'), eq(games.winnerId, playerId)))
    .all();

  const averageTurnsToWin =
    wonGames.length > 0
      ? Math.round(
          (wonGames.reduce((acc, g) => acc + g.turnNumber, 0) / wonGames.length) * 10
        ) / 10
      : null;

  const totalDurationSeconds = statsRow?.totalDurationSeconds ?? 0;
  const averageDurationSeconds =
    gamesPlayed > 0 ? Math.round(totalDurationSeconds / gamesPlayed) : null;

  return {
    playerId: player.id,
    playerName: player.name,
    avatar: player.avatar,
    avatarColor: player.avatarColor,
    isHuman: player.isHuman,
    gamesPlayed,
    gamesWon,
    gamesLost,
    winRate,
    totalCaptures: statsRow?.totalCaptures ?? 0,
    totalTimesCaptured: statsRow?.totalTimesCaptured ?? 0,
    totalSixes: statsRow?.totalSixes ?? 0,
    totalMoves: statsRow?.totalMoves ?? 0,
    averageTurnsToWin,
    averageDurationSeconds,
    currentWinStreak: statsRow?.currentWinStreak ?? 0,
    bestWinStreak: statsRow?.bestWinStreak ?? 0,
  };
}

export function getPlayerStats(playerId: string): PlayerStats {
  const stats = computePlayerStats(playerId);
  if (!stats) {
    throw new HttpError(404, 'Jogador não encontrado.');
  }
  return stats;
}

export function getStatsRanking(options?: { includeBots?: boolean }): PlayerStats[] {
  const db = getDb();
  const allPlayers = db.select().from(players).all();
  const statsList: PlayerStats[] = [];

  for (const player of allPlayers) {
    const computed = computePlayerStats(player.id);
    if (!computed) continue;
    if (!options?.includeBots && player.isSystemBot && computed.gamesPlayed === 0) {
      continue;
    }
    statsList.push(computed);
  }

  return statsList.sort((a, b) => {
    if (b.gamesWon !== a.gamesWon) return b.gamesWon - a.gamesWon;
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    if (b.totalCaptures !== a.totalCaptures) return b.totalCaptures - a.totalCaptures;
    return a.playerName.localeCompare(b.playerName, 'pt-BR');
  });
}

export function getStatsSummary(): GlobalStatsSummary {
  const db = getDb();
  const allGames = db.select().from(games).all();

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
    if (game.status === 'finished') {
      finishedGames += 1;
      finishedDurationSum += game.durationSeconds;
      if (game.winnerColor && PLAYER_COLORS.includes(game.winnerColor)) {
        colorWins[game.winnerColor] += 1;
      }
    } else if (game.status === 'in_progress' || game.status === 'paused') {
      inProgressGames += 1;
    } else if (game.status === 'abandoned') {
      abandonedGames += 1;
    }
  }

  const totalMovesRow = db.select({ total: count() }).from(moves).get();
  const totalMoves = totalMovesRow?.total ?? 0;

  const allGamePlayers = db.select().from(gamePlayers).all();
  let totalCaptures = 0;
  let totalSixes = 0;
  for (const gp of allGamePlayers) {
    totalCaptures += gp.capturesCount;
    totalSixes += gp.sixesRolled;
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
    leaderboard: getStatsRanking(),
  };
}

export function recordFinishedGameStats(gameId: string): void {
  const db = getDb();
  const game = db.select().from(games).where(eq(games.id, gameId)).get();
  if (!game || game.status !== 'finished') return;

  const participants = db
    .select()
    .from(gamePlayers)
    .where(eq(gamePlayers.gameId, gameId))
    .all();

  const gameMoves = db.select().from(moves).where(eq(moves.gameId, gameId)).all();
  const movesByColor = new Map<PlayerColor, number>();
  for (const m of gameMoves) {
    movesByColor.set(m.playerColor, (movesByColor.get(m.playerColor) ?? 0) + 1);
  }

  const now = new Date().toISOString();

  db.transaction((tx) => {
    for (const gp of participants) {
      if (!gp.playerId) continue;

      const existing = tx
        .select()
        .from(statistics)
        .where(eq(statistics.playerId, gp.playerId))
        .get();

      const movesCount = movesByColor.get(gp.color) ?? 0;
      const won = gp.isWinner ? 1 : 0;
      const lost = gp.isWinner ? 0 : 1;

      if (!existing) {
        tx.insert(statistics)
          .values({
            playerId: gp.playerId,
            gamesPlayed: 1,
            gamesWon: won,
            gamesLost: lost,
            totalCaptures: gp.capturesCount,
            totalTimesCaptured: gp.timesCaptured,
            totalSixes: gp.sixesRolled,
            totalMoves: movesCount,
            totalDurationSeconds: game.durationSeconds,
            currentWinStreak: won,
            bestWinStreak: won,
            updatedAt: now,
          })
          .run();
      } else {
        const nextStreak = gp.isWinner ? existing.currentWinStreak + 1 : 0;
        const nextBest = Math.max(existing.bestWinStreak, nextStreak);
        tx.update(statistics)
          .set({
            gamesPlayed: existing.gamesPlayed + 1,
            gamesWon: existing.gamesWon + won,
            gamesLost: existing.gamesLost + lost,
            totalCaptures: existing.totalCaptures + gp.capturesCount,
            totalTimesCaptured: existing.totalTimesCaptured + gp.timesCaptured,
            totalSixes: existing.totalSixes + gp.sixesRolled,
            totalMoves: existing.totalMoves + movesCount,
            totalDurationSeconds: existing.totalDurationSeconds + game.durationSeconds,
            currentWinStreak: nextStreak,
            bestWinStreak: nextBest,
            updatedAt: now,
          })
          .where(eq(statistics.playerId, gp.playerId))
          .run();
      }
    }
  });
}
