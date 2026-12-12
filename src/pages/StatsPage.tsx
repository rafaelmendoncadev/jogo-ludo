import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiClient } from '../api/client';
import { PlayerAvatar } from '../components/players';
import { formatDuration } from '../components/layout/formatters';
import type { GlobalStatsSummary, PlayerStats } from '../types';
import {
  PLAYER_COLORS,
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
} from '../types';

export const StatsPage: React.FC = () => {
  const [summary, setSummary] = useState<GlobalStatsSummary | null>(null);
  const [ranking, setRanking] = useState<PlayerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedStats, setSelectedStats] = useState<PlayerStats | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([apiClient.getStatsSummary(), apiClient.getStatsRanking()])
      .then(([sum, rank]) => {
        if (cancelled) return;
        setSummary(sum);
        setRanking(rank);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar as estatísticas.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openPlayerDetail = async (playerId: string) => {
    setLoadingDetail(true);
    try {
      const detail = await apiClient.getPlayerStats(playerId);
      setSelectedStats(detail);
    } catch {
      const fallback = ranking.find((r) => r.playerId === playerId) ?? null;
      setSelectedStats(fallback);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F1EA]">
            Estatísticas
          </h1>
          <p className="mt-1 text-base text-[#A5B8BE]">
            Desempenho geral do clube, vitórias por cor e ranking dos jogadores.
          </p>
        </div>

        {ranking.length > 0 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="player-stats-select"
              className="text-sm font-medium text-[#A5B8BE]"
            >
              Detalhar jogador:
            </label>
            <select
              id="player-stats-select"
              value={selectedStats?.playerId ?? ''}
              onChange={(e) => {
                if (e.target.value) void openPlayerDetail(e.target.value);
              }}
              className="rounded-xl border border-[#26424B] bg-[#122329] px-3 py-2 text-sm text-[#F4F1EA] focus:border-[#E4A827] focus:outline-none"
            >
              <option value="">Selecionar perfil</option>
              {ranking.map((item) => (
                <option key={item.playerId} value={item.playerId}>
                  {item.playerName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[#D6323C]/50 bg-[#D6323C]/10 px-4 py-3 text-sm text-[#F59EA4]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#223B43] bg-[#122329] p-8 text-center text-base text-[#A5B8BE]">
          Carregando estatísticas...
        </div>
      ) : (
        <>
          {summary && (
            <section
              aria-label="Resumo geral"
              className="rounded-2xl border border-[#223B43] bg-[#122329] p-5 sm:p-6"
            >
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                <div>
                  <div className="text-sm text-[#A5B8BE]">Total de partidas</div>
                  <div className="tabular-nums mt-1 font-display text-3xl font-bold text-[#F4F1EA]">
                    {summary.totalGames}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-[#A5B8BE]">Finalizadas</div>
                  <div className="tabular-nums mt-1 font-display text-3xl font-bold text-[#F4F1EA]">
                    {summary.finishedGames}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-[#A5B8BE]">Capturas totais</div>
                  <div className="tabular-nums mt-1 font-display text-3xl font-bold text-[#E4A827]">
                    {summary.totalCaptures}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-[#A5B8BE]">Tempo médio</div>
                  <div className="tabular-nums mt-1 font-display text-3xl font-bold text-[#F4F1EA]">
                    {formatDuration(summary.averageDurationSeconds)}
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-[#1E3740] pt-5">
                <h2 className="text-sm font-medium text-[#A5B8BE]">
                  Vitórias por cor
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {PLAYER_COLORS.map((color) => (
                    <div key={color} className="flex items-center gap-3">
                      <span
                        className="inline-block h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: PLAYER_COLOR_HEX[color] }}
                        aria-hidden="true"
                      />
                      <span className="text-base text-[#F4F1EA]">
                        {PLAYER_COLOR_LABELS[color]}
                      </span>
                      <span className="tabular-nums ml-auto text-lg font-bold text-[#F4F1EA]">
                        {summary.colorWins[color] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-[#223B43] bg-[#122329]">
            <div className="border-b border-[#1E3740] px-5 py-4 sm:px-6">
              <h2 className="font-display text-xl font-bold text-[#F4F1EA]">
                Ranking de jogadores
              </h2>
            </div>

            {ranking.length === 0 ? (
              <div className="p-8 text-center text-base text-[#A5B8BE]">
                Ainda não há partidas finalizadas suficientes para gerar o ranking.
              </div>
            ) : (
              <>
                <ul className="divide-y divide-[#1D333B] md:hidden">
                  {ranking.map((player, index) => (
                    <li key={player.playerId}>
                      <button
                        type="button"
                        onClick={() => void openPlayerDetail(player.playerId)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#182D34]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="tabular-nums w-6 shrink-0 text-sm font-semibold text-[#E4A827]">
                            {index + 1}º
                          </span>
                          <PlayerAvatar
                            avatar={player.avatar}
                            color={player.avatarColor}
                            name={player.playerName}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-base font-medium text-[#F4F1EA]">
                              {player.playerName}
                            </div>
                            <div className="tabular-nums mt-0.5 text-sm text-[#A5B8BE]">
                              {player.gamesWon}V / {player.gamesLost}D ·{' '}
                              {player.totalCaptures} capturas
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="tabular-nums text-base font-semibold text-[#E4A827]">
                            {player.winRate.toFixed(1)}%
                          </div>
                          <div className="tabular-nums text-sm text-[#A5B8BE]">
                            Seq. {player.bestWinStreak}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[720px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#1E3740] text-sm font-medium text-[#A5B8BE]">
                        <th className="py-3.5 pr-3 pl-5 sm:pl-6">#</th>
                        <th className="px-3 py-3.5">Jogador</th>
                        <th className="px-3 py-3.5 text-right">Partidas</th>
                        <th className="px-3 py-3.5 text-right">Vitórias</th>
                        <th className="px-3 py-3.5 text-right">Derrotas</th>
                        <th className="px-3 py-3.5 text-right">Taxa</th>
                        <th className="px-3 py-3.5 text-right">Capturas</th>
                        <th className="px-3 py-3.5 text-right">Tempo médio</th>
                        <th className="py-3.5 pr-5 pl-3 text-right sm:pr-6">
                          Melhor sequência
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D333B] text-sm">
                      {ranking.map((player, index) => (
                        <tr
                          key={player.playerId}
                          onClick={() => void openPlayerDetail(player.playerId)}
                          className="cursor-pointer transition-colors hover:bg-[#182D34]"
                        >
                          <td className="tabular-nums py-3.5 pr-3 pl-5 font-semibold text-[#E4A827] sm:pl-6">
                            {index + 1}º
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex items-center gap-3">
                              <PlayerAvatar
                                avatar={player.avatar}
                                color={player.avatarColor}
                                name={player.playerName}
                                size="sm"
                              />
                              <span className="text-base font-medium text-[#F4F1EA]">
                                {player.playerName}
                              </span>
                            </div>
                          </td>
                          <td className="tabular-nums px-3 py-3.5 text-right text-[#F4F1EA]">
                            {player.gamesPlayed}
                          </td>
                          <td className="tabular-nums px-3 py-3.5 text-right font-semibold text-[#F4F1EA]">
                            {player.gamesWon}
                          </td>
                          <td className="tabular-nums px-3 py-3.5 text-right text-[#A5B8BE]">
                            {player.gamesLost}
                          </td>
                          <td className="tabular-nums px-3 py-3.5 text-right font-semibold text-[#E4A827]">
                            {player.winRate.toFixed(1)}%
                          </td>
                          <td className="tabular-nums px-3 py-3.5 text-right text-[#F4F1EA]">
                            {player.totalCaptures}
                          </td>
                          <td className="tabular-nums px-3 py-3.5 text-right text-[#A5B8BE]">
                            {formatDuration(player.averageDurationSeconds)}
                          </td>
                          <td className="tabular-nums py-3.5 pr-5 pl-3 text-right font-semibold text-[#F4F1EA] sm:pr-6">
                            {player.bestWinStreak}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}

      {(selectedStats || loadingDetail) && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="player-detail-title"
          onClick={() => setSelectedStats(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-[#223B43] bg-[#122329] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#1E3740] pb-4">
              <h2
                id="player-detail-title"
                className="font-display text-2xl font-bold text-[#F4F1EA]"
              >
                Estatísticas do jogador
              </h2>
              <button
                type="button"
                onClick={() => setSelectedStats(null)}
                aria-label="Fechar detalhes"
                className="rounded-lg p-1.5 text-[#A5B8BE] transition-colors hover:bg-[#182D34] hover:text-[#F4F1EA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingDetail || !selectedStats ? (
              <div className="py-10 text-center text-base text-[#A5B8BE]">
                Carregando detalhes...
              </div>
            ) : (
              <div className="mt-6 space-y-6">
                <div className="flex items-center gap-4">
                  <PlayerAvatar
                    avatar={selectedStats.avatar}
                    color={selectedStats.avatarColor}
                    name={selectedStats.playerName}
                    size="lg"
                  />
                  <div>
                    <div className="font-display text-2xl font-bold text-[#F4F1EA]">
                      {selectedStats.playerName}
                    </div>
                    <div className="tabular-nums text-base text-[#E4A827]">
                      Taxa de vitória: {selectedStats.winRate.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <dl className="divide-y divide-[#1D333B] border-y border-[#1D333B] text-base">
                  {[
                    {
                      label: 'Partidas disputadas',
                      value: selectedStats.gamesPlayed,
                    },
                    { label: 'Vitórias', value: selectedStats.gamesWon },
                    { label: 'Derrotas', value: selectedStats.gamesLost },
                    {
                      label: 'Capturas realizadas',
                      value: selectedStats.totalCaptures,
                    },
                    {
                      label: 'Peças capturadas por rivais',
                      value: selectedStats.totalTimesCaptured,
                    },
                    {
                      label: 'Lançamentos com 6',
                      value: selectedStats.totalSixes,
                    },
                    {
                      label: 'Total de jogadas',
                      value: selectedStats.totalMoves,
                    },
                    {
                      label: 'Média de turnos por vitória',
                      value:
                        selectedStats.averageTurnsToWin !== null
                          ? selectedStats.averageTurnsToWin.toFixed(1)
                          : 'Sem registro',
                    },
                    {
                      label: 'Tempo médio de partida',
                      value: formatDuration(
                        selectedStats.averageDurationSeconds
                      ),
                    },
                    {
                      label: 'Sequência atual',
                      value: selectedStats.currentWinStreak,
                    },
                    {
                      label: 'Melhor sequência',
                      value: selectedStats.bestWinStreak,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-4 py-3"
                    >
                      <dt className="text-sm text-[#A5B8BE]">{row.label}</dt>
                      <dd className="tabular-nums font-semibold text-[#F4F1EA]">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
