import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Play, ListOrdered, Trophy, X } from 'lucide-react';
import { apiClient } from '../api/client';
import type { AppRoute } from '../components/layout';
import {
  GAME_MODE_LABELS,
  GAME_STATUS_LABELS,
  formatDateTime,
  formatDuration,
} from '../components/layout/formatters';
import type { GameSummary, MoveRecord } from '../types';
import { PLAYER_COLOR_HEX, PLAYER_COLOR_LABELS } from '../types';

export interface HistoryPageProps {
  onNavigate: (route: AppRoute) => void;
}

type HistoryFilter = 'all' | 'active' | 'finished' | 'abandoned';

const FILTER_TABS: Array<{ id: HistoryFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'active', label: 'Em andamento' },
  { id: 'finished', label: 'Finalizadas' },
  { id: 'abandoned', label: 'Abandonadas' },
];

function describeMoveRecord(move: MoveRecord): string {
  const colorLabel = PLAYER_COLOR_LABELS[move.playerColor];
  const pieceLabel =
    move.pieceIndex !== null ? `peça ${move.pieceIndex + 1}` : 'peça';

  switch (move.moveType) {
    case 'exit_base':
      return `${colorLabel} tirou ${move.diceValue} e saiu da base com a ${pieceLabel}.`;
    case 'capture': {
      const targetColor = move.capturedColor
        ? PLAYER_COLOR_LABELS[move.capturedColor]
        : 'adversário';
      return `${colorLabel} tirou ${move.diceValue} e capturou ${targetColor}!`;
    }
    case 'enter_home_stretch':
      return `${colorLabel} tirou ${move.diceValue} e entrou na reta final com a ${pieceLabel}.`;
    case 'finish':
      return `${colorLabel} tirou ${move.diceValue} e concluiu a ${pieceLabel}!`;
    case 'triple_six_forfeit':
      return `${colorLabel} tirou o terceiro 6 seguido e perdeu a vez.`;
    case 'no_valid_moves':
      return `${colorLabel} tirou ${move.diceValue} sem jogadas válidas.`;
    case 'normal':
    default:
      return `${colorLabel} tirou ${move.diceValue} e avançou a ${pieceLabel}.`;
  }
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onNavigate }) => {
  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const [selectedGame, setSelectedGame] = useState<GameSummary | null>(null);
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [loadingMoves, setLoadingMoves] = useState(false);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listGames();
      setGames(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar o histórico.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const filteredGames = useMemo(() => {
    switch (filter) {
      case 'active':
        return games.filter(
          (g) => g.status === 'in_progress' || g.status === 'paused'
        );
      case 'finished':
        return games.filter((g) => g.status === 'finished');
      case 'abandoned':
        return games.filter((g) => g.status === 'abandoned');
      case 'all':
      default:
        return games;
    }
  }, [games, filter]);

  const openMovesModal = async (game: GameSummary) => {
    setSelectedGame(game);
    setMoves([]);
    setLoadingMoves(true);
    try {
      const list = await apiClient.getGameMoves(game.id);
      setMoves(list);
    } catch {
      setMoves([]);
    } finally {
      setLoadingMoves(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F1EA]">
            Histórico
          </h1>
          <p className="mt-1 text-base text-[#A5B8BE]">
            Consulte partidas anteriores, retome jogos pausados ou revise cada jogada.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar partidas"
          className="inline-flex flex-wrap rounded-xl bg-[#122329] p-1 border border-[#223B43]"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={
                  active
                    ? 'rounded-lg bg-[#182D34] px-3.5 py-2 text-sm font-semibold text-[#E4A827] transition-colors'
                    : 'rounded-lg px-3.5 py-2 text-sm font-medium text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-[#D6323C]/50 bg-[#D6323C]/10 px-4 py-3 text-sm text-[#F59EA4]">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#223B43] bg-[#122329]">
        {loading ? (
          <div className="p-8 text-center text-base text-[#A5B8BE]">
            Carregando partidas...
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-base text-[#A5B8BE]">
              Nenhuma partida encontrada para este filtro.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#1D333B]">
            {filteredGames.map((game) => {
              const canResume =
                game.status === 'in_progress' || game.status === 'paused';
              return (
                <li
                  key={game.id}
                  className="flex flex-col gap-4 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="text-base font-semibold text-[#F4F1EA]">
                        {GAME_MODE_LABELS[game.mode]}
                      </span>
                      <span className="text-sm font-medium text-[#E4A827]">
                        {GAME_STATUS_LABELS[game.status]}
                      </span>
                      <span className="tabular-nums text-sm text-[#A5B8BE]">
                        {formatDateTime(game.startedAt)}
                      </span>
                      <span className="tabular-nums text-sm text-[#A5B8BE]">
                        Duração: {formatDuration(game.durationSeconds)}
                      </span>
                      <span className="tabular-nums text-sm text-[#A5B8BE]">
                        {game.turnNumber} turnos
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#A5B8BE]">
                      {game.players.map((p) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: PLAYER_COLOR_HEX[p.color],
                            }}
                            aria-hidden="true"
                          />
                          <span
                            className={
                              p.isWinner
                                ? 'font-semibold text-[#F4F1EA]'
                                : 'text-[#A5B8BE]'
                            }
                          >
                            {p.name}
                          </span>
                          {p.isWinner && (
                            <Trophy
                              className="h-3.5 w-3.5 text-[#E4A827]"
                              aria-label="Vencedor"
                            />
                          )}
                        </span>
                      ))}
                    </div>

                    {game.winnerName && (
                      <div className="text-sm text-[#F4F1EA]">
                        Vencedor:{' '}
                        <span className="font-semibold text-[#E4A827]">
                          {game.winnerName}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canResume && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'game', gameId: game.id })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#E4A827] px-3.5 py-2 text-sm font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B]"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Continuar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void openMovesModal(game)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#182D34] px-3.5 py-2 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827]"
                    >
                      <ListOrdered className="h-4 w-4" />
                      <span>Ver jogadas</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selectedGame && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="moves-modal-title"
          onClick={() => setSelectedGame(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[#223B43] bg-[#122329] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#1E3740] px-6 py-4">
              <div>
                <h2
                  id="moves-modal-title"
                  className="font-display text-xl font-bold text-[#F4F1EA]"
                >
                  Jogadas da partida
                </h2>
                <p className="text-sm text-[#A5B8BE]">
                  {GAME_MODE_LABELS[selectedGame.mode]} em{' '}
                  {formatDateTime(selectedGame.startedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-[#A5B8BE] transition-colors hover:bg-[#182D34] hover:text-[#F4F1EA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {loadingMoves ? (
                <p className="py-8 text-center text-base text-[#A5B8BE]">
                  Carregando jogadas...
                </p>
              ) : moves.length === 0 ? (
                <p className="py-8 text-center text-base text-[#A5B8BE]">
                  Nenhuma jogada registrada nesta partida ainda.
                </p>
              ) : (
                <ol className="divide-y divide-[#1D333B]">
                  {moves.map((move) => (
                    <li
                      key={move.id}
                      className="flex items-start justify-between gap-4 py-3 text-sm"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              PLAYER_COLOR_HEX[move.playerColor],
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-[#F4F1EA]">
                          {describeMoveRecord(move)}
                        </span>
                      </div>
                      <span className="tabular-nums shrink-0 text-[#A5B8BE]">
                        Turno {move.turnNumber}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
