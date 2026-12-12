import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X, Check } from 'lucide-react';
import { apiClient } from '../api/client';
import { AvatarPicker, PlayerAvatar } from '../components/players';
import { ConfirmDialog } from '../components/layout';
import { formatDate } from '../components/layout/formatters';
import type { Player, PlayerColor } from '../types';
import {
  PLAYER_COLORS,
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
} from '../types';

export const PlayersPage: React.FC = () => {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [formName, setFormName] = useState('');
  const [formAvatar, setFormAvatar] = useState('crown');
  const [formColor, setFormColor] = useState<PlayerColor>('red');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listPlayers();
      setPlayers(list.filter((p) => p.isHuman));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os jogadores.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  const openCreateDrawer = () => {
    setEditingPlayer(null);
    setFormName('');
    setFormAvatar('crown');
    setFormColor('red');
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (player: Player) => {
    setEditingPlayer(player);
    setFormName(player.name);
    setFormAvatar(player.avatar || 'crown');
    setFormColor(player.preferredColor || player.avatarColor || 'red');
    setFormError(null);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    if (saving) return;
    setDrawerOpen(false);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = formName.trim();
    if (!trimmed) {
      setFormError('Informe o nome do jogador.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingPlayer) {
        await apiClient.updatePlayer(editingPlayer.id, {
          name: trimmed,
          avatar: formAvatar,
          preferredColor: formColor,
          avatarColor: formColor,
        });
      } else {
        await apiClient.createPlayer({
          name: trimmed,
          avatar: formAvatar,
          preferredColor: formColor,
          avatarColor: formColor,
          isHuman: true,
        });
      }
      setDrawerOpen(false);
      await loadPlayers();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar jogador.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.deletePlayer(deleteTarget.id);
      setDeleteTarget(null);
      await loadPlayers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível excluir o jogador.'
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F1EA]">
            Jogadores
          </h1>
          <p className="mt-1 text-base text-[#A5B8BE]">
            Perfis salvos para reutilizar em novas partidas e acompanhar o ranking.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E4A827] px-4 py-2.5 text-sm font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Novo jogador</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-[#D6323C]/50 bg-[#D6323C]/10 px-4 py-3 text-sm text-[#F59EA4]">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#223B43] bg-[#122329]">
        {loading ? (
          <div className="p-8 text-center text-base text-[#A5B8BE]">
            Carregando perfis...
          </div>
        ) : players.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-base text-[#A5B8BE]">
              Nenhum perfil cadastrado ainda.
            </p>
            <button
              type="button"
              onClick={openCreateDrawer}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#E4A827] px-4 py-2.5 text-sm font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B]"
            >
              <Plus className="h-4 w-4" />
              <span>Criar primeiro jogador</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#1D333B]">
            {players.map((player) => {
              const color = player.preferredColor || player.avatarColor || 'red';
              return (
                <li
                  key={player.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <PlayerAvatar
                      avatar={player.avatar}
                      color={color}
                      name={player.name}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-lg font-semibold text-[#F4F1EA]">
                        {player.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#A5B8BE]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: PLAYER_COLOR_HEX[color] }}
                            aria-hidden="true"
                          />
                          <span>Cor preferida: {PLAYER_COLOR_LABELS[color]}</span>
                        </span>
                        <span>Criado em {formatDate(player.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditDrawer(player)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#182D34] px-3 py-2 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827]"
                    >
                      <Pencil className="h-4 w-4" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(player)}
                      aria-label={`Excluir ${player.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#182D34] px-3 py-2 text-sm font-medium text-[#A5B8BE] transition-colors hover:border-[#D6323C]/70 hover:text-[#F59EA4]"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Excluir</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="player-drawer-title"
          onClick={closeDrawer}
        >
          <div
            className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-[#223B43] bg-[#122329] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#1E3740] pb-4">
              <h2
                id="player-drawer-title"
                className="font-display text-2xl font-bold text-[#F4F1EA]"
              >
                {editingPlayer ? 'Editar jogador' : 'Novo jogador'}
              </h2>
              <button
                type="button"
                onClick={closeDrawer}
                disabled={saving}
                aria-label="Fechar painel"
                className="rounded-lg p-1.5 text-[#A5B8BE] transition-colors hover:bg-[#182D34] hover:text-[#F4F1EA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="mt-6 flex flex-1 flex-col justify-between gap-6"
            >
              <div className="space-y-6">
                <div>
                  <label
                    htmlFor="player-name-input"
                    className="block text-sm font-medium text-[#A5B8BE]"
                  >
                    Nome do jogador
                  </label>
                  <input
                    id="player-name-input"
                    type="text"
                    maxLength={28}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ex.: Rafael"
                    autoFocus
                    className="mt-2 w-full rounded-xl border border-[#26424B] bg-[#0C1A1E] px-4 py-2.5 text-base text-[#F4F1EA] placeholder:text-[#A5B8BE]/60 focus:border-[#E4A827] focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#A5B8BE]">
                    Cor preferida no tabuleiro
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Cor preferida"
                    className="mt-2 grid grid-cols-4 gap-2 rounded-xl bg-[#0C1A1E] p-1.5"
                  >
                    {PLAYER_COLORS.map((color) => {
                      const selected = formColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setFormColor(color)}
                          className={
                            selected
                              ? 'flex items-center justify-center gap-2 rounded-lg bg-[#182D34] px-2.5 py-2 text-sm font-semibold text-[#F4F1EA] transition-colors'
                              : 'flex items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                          }
                        >
                          <span
                            className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                            style={{ backgroundColor: PLAYER_COLOR_HEX[color] }}
                          >
                            {selected && (
                              <Check className="h-3 w-3 stroke-[3] text-[#F4F1EA]" />
                            )}
                          </span>
                          <span>{PLAYER_COLOR_LABELS[color]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-sm font-medium text-[#A5B8BE]">
                    Avatar
                  </span>
                  <AvatarPicker
                    value={formAvatar}
                    color={formColor}
                    playerName={formName || 'Jogador'}
                    onChange={setFormAvatar}
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-sm font-medium text-[#F59EA4]">
                    {formError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#1E3740] pt-4">
                <button
                  type="button"
                  onClick={closeDrawer}
                  disabled={saving}
                  className="rounded-xl border border-[#26424B] bg-[#182D34] px-4 py-2.5 text-sm font-medium text-[#F4F1EA] transition-colors hover:bg-[#203B44]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#E4A827] px-5 py-2.5 text-sm font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B] disabled:opacity-50"
                >
                  {saving ? 'Salvando...' : 'Salvar jogador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir jogador"
        description={`Tem certeza que deseja excluir o perfil de ${deleteTarget?.name ?? ''}? Partidas antigas manterão o nome registrado, mas o perfil não aparecerá mais para seleção.`}
        confirmLabel="Excluir perfil"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
