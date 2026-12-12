import * as localAdapter from './localSqliteAdapter.js';
import type {
  AppSettings,
  BackupInfo,
  CreateGameInput,
  CreatePlayerInput,
  ExecuteMoveResponse,
  GameStateSnapshot,
  GameStatus,
  GameSummary,
  GlobalStatsSummary,
  MoveRecord,
  Player,
  PlayerStats,
  RollDiceResponse,
  UpdatePlayerInput,
  UpdateSettingsInput,
} from '../types/index.js';

export function isNativeSqliteMode(): boolean {
  return localAdapter.getAndroidSqliteBridge() !== null;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Erro HTTP ${response.status}`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // Ignore parse error on non-JSON error body
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export interface HealthResponse {
  status: string;
  dbPath: string;
  timestamp: string;
}

export interface RestoreResponse {
  safetyBackup: BackupInfo | null;
  restoredAt: string;
  restoredFilename?: string;
}

export function getHealth(): Promise<HealthResponse> {
  if (isNativeSqliteMode()) return localAdapter.getHealth();
  return requestJson<HealthResponse>('/api/health');
}

export function listPlayers(includeBots = false): Promise<Player[]> {
  if (isNativeSqliteMode()) return localAdapter.listPlayers(includeBots);
  const qs = includeBots ? '?includeBots=true' : '';
  return requestJson<Player[]>(`/api/players${qs}`);
}

export function createPlayer(input: CreatePlayerInput): Promise<Player> {
  if (isNativeSqliteMode()) return localAdapter.createPlayer(input);
  return requestJson<Player>('/api/players', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updatePlayer(
  id: string,
  input: UpdatePlayerInput
): Promise<Player> {
  if (isNativeSqliteMode()) return localAdapter.updatePlayer(id, input);
  return requestJson<Player>(`/api/players/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function deletePlayer(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (isNativeSqliteMode()) return localAdapter.deletePlayer(id);
  return requestJson<{ deleted: true; id: string }>(
    `/api/players/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
}

export function listGames(
  status?: GameStatus | 'active' | 'all'
): Promise<GameSummary[]> {
  if (isNativeSqliteMode()) return localAdapter.listGames(status);
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return requestJson<GameSummary[]>(`/api/games${qs}`);
}

export function getActiveGame(): Promise<GameSummary | null> {
  if (isNativeSqliteMode()) return localAdapter.getActiveGame();
  return requestJson<GameSummary | null>('/api/games/active');
}

export function createGame(
  input: CreateGameInput
): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) return localAdapter.createGame(input);
  return requestJson<GameStateSnapshot>('/api/games', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function getGame(id: string): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) return localAdapter.getGame(id);
  return requestJson<GameStateSnapshot>(`/api/games/${encodeURIComponent(id)}`);
}

export function rollDice(id: string): Promise<RollDiceResponse> {
  if (isNativeSqliteMode()) return localAdapter.rollDice(id);
  return requestJson<RollDiceResponse>(
    `/api/games/${encodeURIComponent(id)}/roll`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export function executeMove(
  id: string,
  pieceIndex: number
): Promise<ExecuteMoveResponse> {
  if (isNativeSqliteMode()) return localAdapter.executeMove(id, pieceIndex);
  return requestJson<ExecuteMoveResponse>(
    `/api/games/${encodeURIComponent(id)}/move`,
    { method: 'POST', body: JSON.stringify({ pieceIndex }) }
  );
}

export function executeBotMove(id: string): Promise<ExecuteMoveResponse> {
  if (isNativeSqliteMode()) return localAdapter.executeBotMove(id);
  return requestJson<ExecuteMoveResponse>(
    `/api/games/${encodeURIComponent(id)}/bot-move`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export function pauseGame(
  id: string,
  durationSeconds?: number
): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) return localAdapter.pauseGame(id, durationSeconds);
  return requestJson<GameStateSnapshot>(
    `/api/games/${encodeURIComponent(id)}/pause`,
    {
      method: 'POST',
      body: JSON.stringify(
        durationSeconds !== undefined ? { durationSeconds } : {}
      ),
    }
  );
}

export function resumeGame(id: string): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) return localAdapter.resumeGame(id);
  return requestJson<GameStateSnapshot>(
    `/api/games/${encodeURIComponent(id)}/resume`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export function updateGameDuration(
  id: string,
  durationSeconds: number
): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) {
    return localAdapter.updateGameDuration(id, durationSeconds);
  }
  return requestJson<GameStateSnapshot>(
    `/api/games/${encodeURIComponent(id)}/duration`,
    { method: 'POST', body: JSON.stringify({ durationSeconds }) }
  );
}

export function restartGame(id: string): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) return localAdapter.restartGame(id);
  return requestJson<GameStateSnapshot>(
    `/api/games/${encodeURIComponent(id)}/restart`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export function abandonGame(
  id: string,
  durationSeconds?: number
): Promise<GameStateSnapshot> {
  if (isNativeSqliteMode()) return localAdapter.abandonGame(id, durationSeconds);
  return requestJson<GameStateSnapshot>(
    `/api/games/${encodeURIComponent(id)}/abandon`,
    {
      method: 'POST',
      body: JSON.stringify(
        durationSeconds !== undefined ? { durationSeconds } : {}
      ),
    }
  );
}

export function getGameMoves(id: string): Promise<MoveRecord[]> {
  if (isNativeSqliteMode()) return localAdapter.getGameMoves(id);
  return requestJson<MoveRecord[]>(
    `/api/games/${encodeURIComponent(id)}/moves`
  );
}

export function getStatsRanking(): Promise<PlayerStats[]> {
  if (isNativeSqliteMode()) return localAdapter.getStatsRanking();
  return requestJson<PlayerStats[]>('/api/stats/ranking');
}

export function getStatsSummary(): Promise<GlobalStatsSummary> {
  if (isNativeSqliteMode()) return localAdapter.getStatsSummary();
  return requestJson<GlobalStatsSummary>('/api/stats/summary');
}

export function getPlayerStats(id: string): Promise<PlayerStats> {
  if (isNativeSqliteMode()) return localAdapter.getPlayerStats(id);
  return requestJson<PlayerStats>(
    `/api/stats/players/${encodeURIComponent(id)}`
  );
}

export function getSettings(): Promise<AppSettings> {
  if (isNativeSqliteMode()) return localAdapter.getSettings();
  return requestJson<AppSettings>('/api/settings');
}

export function updateSettings(
  input: UpdateSettingsInput
): Promise<AppSettings> {
  if (isNativeSqliteMode()) return localAdapter.updateSettings(input);
  return requestJson<AppSettings>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function listBackups(): Promise<BackupInfo[]> {
  if (isNativeSqliteMode()) return localAdapter.listBackups();
  return requestJson<BackupInfo[]>('/api/backup/list');
}

export function createBackup(): Promise<BackupInfo> {
  if (isNativeSqliteMode()) return localAdapter.createBackup();
  return requestJson<BackupInfo>('/api/backup/create', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function getBackupDownloadUrl(filename?: string): string {
  if (!filename) return '/api/backup/download';
  return `/api/backup/download?filename=${encodeURIComponent(filename)}`;
}

export async function downloadBackup(filename?: string): Promise<void> {
  if (isNativeSqliteMode()) {
    const { filename: outName, blob } =
      await localAdapter.exportBackupBlob(filename);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = outName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return;
  }
  const link = document.createElement('a');
  link.href = getBackupDownloadUrl(filename);
  link.download = filename ?? 'jogo-ludo.sqlite';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function restoreBackupByFilename(
  filename: string
): Promise<RestoreResponse> {
  if (isNativeSqliteMode()) return localAdapter.restoreBackupByFilename(filename);
  return requestJson<RestoreResponse>('/api/backup/restore', {
    method: 'POST',
    body: JSON.stringify({ filename }),
  });
}

export async function restoreBackupFromFile(
  file: File
): Promise<RestoreResponse> {
  if (isNativeSqliteMode()) return localAdapter.restoreBackupFromFile(file);
  const buffer = await file.arrayBuffer();
  const response = await fetch('/api/backup/restore', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
    },
    body: buffer,
  });

  if (!response.ok) {
    let message = `Erro HTTP ${response.status}`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // Ignore parse error on non-JSON error body
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as RestoreResponse;
}

export const apiClient = {
  getHealth,
  listPlayers,
  createPlayer,
  updatePlayer,
  deletePlayer,
  listGames,
  getActiveGame,
  createGame,
  getGame,
  rollDice,
  executeMove,
  executeBotMove,
  pauseGame,
  resumeGame,
  updateGameDuration,
  restartGame,
  abandonGame,
  getGameMoves,
  getStatsRanking,
  getStatsSummary,
  getPlayerStats,
  getSettings,
  updateSettings,
  listBackups,
  createBackup,
  getBackupDownloadUrl,
  downloadBackup,
  restoreBackupByFilename,
  restoreBackupFromFile,
};
