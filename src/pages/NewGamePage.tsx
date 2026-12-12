import React, { useEffect, useState } from 'react';
import { Play, UserPlus, Check } from 'lucide-react';
import { apiClient } from '../api/client';
import { useSettings } from '../hooks';
import { PlayerAvatar } from '../components/players';
import type {
  AiDifficulty,
  AppSettings,
  CreateGamePlayerConfig,
  GameMode,
  Player,
  PlayerColor,
  TripleSixRule,
} from '../types';
import {
  PLAYER_COLORS,
  PLAYER_COLOR_HEX,
  PLAYER_COLOR_LABELS,
} from '../types';
import type { AppRoute } from '../components/layout';

export interface NewGamePageProps {
  onNavigate: (route: AppRoute) => void;
}

interface SlotDraft {
  profileId: string;
  customName: string;
  avatar: string;
  color: PlayerColor;
  isAi: boolean;
  aiDifficulty: AiDifficulty;
  savedNotice: boolean;
}

const AI_DEFAULT_NAMES = ['Computador 1', 'Computador 2', 'Computador 3'];
const AI_DEFAULT_AVATARS = ['owl', 'knight', 'fox'];

function defaultColorsForCount(count: number): PlayerColor[] {
  if (count === 2) return ['red', 'yellow'];
  if (count === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

function buildInitialSlots(
  mode: GameMode,
  count: number,
  savedPlayers: Player[]
): SlotDraft[] {
  const colors = defaultColorsForCount(count);
  const humanProfiles = savedPlayers.filter((p) => p.isHuman);
  const slots: SlotDraft[] = [];

  for (let i = 0; i < count; i++) {
    const isAi = mode === 'vs_ai' && i > 0;
    if (isAi) {
      slots.push({
        profileId: '',
        customName: AI_DEFAULT_NAMES[i - 1] ?? `Computador ${i}`,
        avatar: AI_DEFAULT_AVATARS[(i - 1) % AI_DEFAULT_AVATARS.length],
        color: colors[i],
        isAi: true,
        aiDifficulty: 'medium',
        savedNotice: false,
      });
    } else {
      const profile = humanProfiles[i];
      slots.push({
        profileId: profile ? profile.id : '',
        customName: profile ? profile.name : `Jogador ${i + 1}`,
        avatar: profile ? profile.avatar : 'crown',
        color: colors[i],
        isAi: false,
        aiDifficulty: 'medium',
        savedNotice: false,
      });
    }
  }
  return slots;
}

export const NewGamePage: React.FC<NewGamePageProps> = ({ onNavigate }) => {
  const { settings } = useSettings();
  const [savedPlayers, setSavedPlayers] = useState<Player[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(true);

  const [mode, setMode] = useState<GameMode>('vs_ai');
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [slots, setSlots] = useState<SlotDraft[]>(() =>
    buildInitialSlots('vs_ai', 2, [])
  );

  const [tripleSixRule, setTripleSixRule] =
    useState<TripleSixRule>('cancel_turn');
  const [exactFinishRequired, setExactFinishRequired] = useState<boolean>(true);
  const [rulesInitialized, setRulesInitialized] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [savingSlotIndex, setSavingSlotIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (settings && !rulesInitialized) {
      setTripleSixRule(settings.defaultTripleSixRule);
      setExactFinishRequired(settings.defaultExactFinish);
      setRulesInitialized(true);
    }
  }, [settings, rulesInitialized]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .listPlayers()
      .then((players) => {
        if (cancelled) return;
        setSavedPlayers(players);
        setSlots((prev) => {
          const humanProfiles = players.filter((p) => p.isHuman);
          return prev.map((slot, idx) => {
            if (slot.isAi || slot.profileId) return slot;
            const match = humanProfiles[idx];
            if (!match) return slot;
            return {
              ...slot,
              profileId: match.id,
              customName: match.name,
              avatar: match.avatar,
            };
          });
        });
      })
      .catch(() => {
        if (!cancelled) setSavedPlayers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPlayers(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    setSlots(buildInitialSlots(nextMode, playerCount, savedPlayers));
    setError(null);
  };

  const handlePlayerCountChange = (nextCount: number) => {
    setPlayerCount(nextCount);
    setSlots((prev) => {
      const nextColors = defaultColorsForCount(nextCount);
      const humanProfiles = savedPlayers.filter((p) => p.isHuman);
      const nextSlots: SlotDraft[] = [];

      for (let i = 0; i < nextCount; i++) {
        const isAi = mode === 'vs_ai' && i > 0;
        const existing = prev[i];
        if (existing && existing.isAi === isAi) {
          nextSlots.push({ ...existing, color: nextColors[i] });
        } else if (isAi) {
          nextSlots.push({
            profileId: '',
            customName: AI_DEFAULT_NAMES[i - 1] ?? `Computador ${i}`,
            avatar: AI_DEFAULT_AVATARS[(i - 1) % AI_DEFAULT_AVATARS.length],
            color: nextColors[i],
            isAi: true,
            aiDifficulty: 'medium',
            savedNotice: false,
          });
        } else {
          const usedIds = new Set(nextSlots.map((s) => s.profileId).filter(Boolean));
          const availableProfile = humanProfiles.find((p) => !usedIds.has(p.id));
          nextSlots.push({
            profileId: availableProfile ? availableProfile.id : '',
            customName: availableProfile
              ? availableProfile.name
              : `Jogador ${i + 1}`,
            avatar: availableProfile ? availableProfile.avatar : 'crown',
            color: nextColors[i],
            isAi: false,
            aiDifficulty: 'medium',
            savedNotice: false,
          });
        }
      }
      return nextSlots;
    });
  };

  const handleSelectProfile = (slotIndex: number, profileId: string) => {
    const profile = savedPlayers.find((p) => p.id === profileId);
    setSlots((prev) =>
      prev.map((slot, idx) => {
        if (idx !== slotIndex) return slot;
        if (!profile) {
          return {
            ...slot,
            profileId: '',
            savedNotice: false,
          };
        }
        return {
          ...slot,
          profileId: profile.id,
          customName: profile.name,
          avatar: profile.avatar,
          savedNotice: false,
        };
      })
    );
  };

  const handleSelectColor = (slotIndex: number, nextColor: PlayerColor) => {
    setSlots((prev) => {
      const currentColor = prev[slotIndex].color;
      if (currentColor === nextColor) return prev;
      const otherIndex = prev.findIndex(
        (s, idx) => idx !== slotIndex && s.color === nextColor
      );
      return prev.map((slot, idx) => {
        if (idx === slotIndex) return { ...slot, color: nextColor };
        if (idx === otherIndex) return { ...slot, color: currentColor };
        return slot;
      });
    });
  };

  const handleQuickSaveProfile = async (slotIndex: number) => {
    const slot = slots[slotIndex];
    const trimmed = slot.customName.trim();
    if (!trimmed) {
      setError('Informe um nome para salvar o perfil.');
      return;
    }

    setSavingSlotIndex(slotIndex);
    setError(null);
    try {
      const created = await apiClient.createPlayer({
        name: trimmed,
        avatar: slot.avatar || 'crown',
        preferredColor: slot.color,
        avatarColor: slot.color,
        isHuman: true,
      });
      setSavedPlayers((prev) => [...prev, created]);
      setSlots((prev) =>
        prev.map((s, idx) =>
          idx === slotIndex
            ? {
                ...s,
                profileId: created.id,
                customName: created.name,
                avatar: created.avatar,
                savedNotice: true,
              }
            : s
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível salvar o perfil.'
      );
    } finally {
      setSavingSlotIndex(null);
    }
  };

  const handleStartGame = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const validatedPlayers: CreateGamePlayerConfig[] = [];
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const name = slot.customName.trim();
      if (!name) {
        setError(`Informe o nome do participante ${i + 1}.`);
        return;
      }
      validatedPlayers.push({
        playerId: slot.isAi ? null : slot.profileId || null,
        name,
        avatar: slot.avatar,
        color: slot.color,
        isAi: slot.isAi,
        aiDifficulty: slot.isAi ? slot.aiDifficulty : null,
      });
    }

    setSubmitting(true);
    try {
      const snapshot = await apiClient.createGame({
        mode,
        players: validatedPlayers,
        tripleSixRule,
        exactFinishRequired,
      });
      onNavigate({ name: 'game', gameId: snapshot.game.id });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível iniciar a partida.'
      );
      setSubmitting(false);
    }
  };

  const humanProfiles = savedPlayers.filter((p) => p.isHuman);
  const currentSettings: Partial<AppSettings> | null = settings;
  void currentSettings;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold text-[#F4F1EA]">
          Nova partida
        </h1>
        <p className="mt-1 text-base text-[#A5B8BE]">
          Defina o modo de jogo, os participantes e as regras da mesa.
        </p>
      </div>

      <form
        onSubmit={handleStartGame}
        className="divide-y divide-[#1E3740] rounded-2xl border border-[#223B43] bg-[#122329]"
      >
        <section className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-[#A5B8BE]">
                Modo de jogo
              </span>
              <div
                role="radiogroup"
                aria-label="Modo de jogo"
                className="mt-2 grid grid-cols-2 rounded-xl bg-[#0C1A1E] p-1"
              >
                {(
                  [
                    { value: 'vs_ai', label: 'Contra computador' },
                    { value: 'local_multiplayer', label: 'Multiplayer local' },
                  ] as const
                ).map((option) => {
                  const selected = mode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleModeChange(option.value)}
                      className={
                        selected
                          ? 'rounded-lg bg-[#182D34] px-3 py-2.5 text-sm font-semibold text-[#E4A827] transition-colors'
                          : 'rounded-lg px-3 py-2.5 text-sm font-medium text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                      }
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#A5B8BE]">
                Número de participantes
              </span>
              <div
                role="radiogroup"
                aria-label="Número de participantes"
                className="mt-2 grid grid-cols-3 rounded-xl bg-[#0C1A1E] p-1"
              >
                {[2, 3, 4].map((count) => {
                  const selected = playerCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handlePlayerCountChange(count)}
                      className={
                        selected
                          ? 'tabular-nums rounded-lg bg-[#182D34] px-3 py-2.5 text-sm font-semibold text-[#E4A827] transition-colors'
                          : 'tabular-nums rounded-lg px-3 py-2.5 text-sm font-medium text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                      }
                    >
                      {count} jogadores
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
            Participantes
          </h2>
          <div className="mt-4 divide-y divide-[#1D333B]">
            {slots.map((slot, index) => (
              <div
                key={index}
                className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <PlayerAvatar
                    avatar={slot.avatar}
                    color={slot.color}
                    name={slot.customName || `J${index + 1}`}
                    size="md"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {!slot.isAi && (
                        <select
                          aria-label={`Perfil do jogador ${index + 1}`}
                          value={slot.profileId}
                          onChange={(e) =>
                            handleSelectProfile(index, e.target.value)
                          }
                          disabled={loadingPlayers}
                          className="rounded-lg border border-[#26424B] bg-[#0C1A1E] px-3 py-2 text-sm text-[#F4F1EA] focus:border-[#E4A827] focus:outline-none"
                        >
                          <option value="">Personalizado</option>
                          {humanProfiles.map((profile) => (
                            <option key={profile.id} value={profile.id}>
                              {profile.name}
                            </option>
                          ))}
                        </select>
                      )}

                      <input
                        type="text"
                        value={slot.customName}
                        maxLength={28}
                        aria-label={`Nome do participante ${index + 1}`}
                        onChange={(e) => {
                          const value = e.target.value;
                          setSlots((prev) =>
                            prev.map((s, idx) =>
                              idx === index
                                ? {
                                    ...s,
                                    customName: value,
                                    profileId:
                                      s.profileId &&
                                      savedPlayers.find(
                                        (p) => p.id === s.profileId
                                      )?.name !== value
                                        ? ''
                                        : s.profileId,
                                    savedNotice: false,
                                  }
                                : s
                            )
                          );
                        }}
                        placeholder={
                          slot.isAi
                            ? 'Nome do computador'
                            : 'Nome do jogador'
                        }
                        className="min-w-[160px] flex-1 rounded-lg border border-[#26424B] bg-[#0C1A1E] px-3 py-2 text-sm text-[#F4F1EA] placeholder:text-[#A5B8BE]/60 focus:border-[#E4A827] focus:outline-none"
                      />

                      {!slot.isAi && !slot.profileId && (
                        <button
                          type="button"
                          onClick={() => handleQuickSaveProfile(index)}
                          disabled={savingSlotIndex === index}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B4A54] bg-[#182D34] px-3 py-2 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827] disabled:opacity-50"
                        >
                          <UserPlus className="h-4 w-4" />
                          <span>
                            {savingSlotIndex === index
                              ? 'Salvando...'
                              : 'Salvar perfil'}
                          </span>
                        </button>
                      )}

                      {slot.savedNotice && (
                        <span className="inline-flex items-center gap-1 text-sm font-medium text-[#169859]">
                          <Check className="h-4 w-4" />
                          <span>Salvo</span>
                        </span>
                      )}
                    </div>

                    {slot.isAi && (
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm text-[#A5B8BE]">
                          Nível da IA:
                        </span>
                        <div
                          role="radiogroup"
                          aria-label={`Dificuldade de ${slot.customName}`}
                          className="inline-grid grid-cols-3 rounded-lg bg-[#0C1A1E] p-0.5"
                        >
                          {(
                            [
                              { value: 'easy', label: 'Fácil' },
                              { value: 'medium', label: 'Médio' },
                              { value: 'hard', label: 'Difícil' },
                            ] as const
                          ).map((lvl) => {
                            const active = slot.aiDifficulty === lvl.value;
                            return (
                              <button
                                key={lvl.value}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() =>
                                  setSlots((prev) =>
                                    prev.map((s, idx) =>
                                      idx === index
                                        ? { ...s, aiDifficulty: lvl.value }
                                        : s
                                    )
                                  )
                                }
                                className={
                                  active
                                    ? 'rounded-md bg-[#182D34] px-3 py-1 text-sm font-semibold text-[#E4A827] transition-colors'
                                    : 'rounded-md px-3 py-1 text-sm text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                                }
                              >
                                {lvl.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  role="radiogroup"
                  aria-label={`Cor de ${slot.customName}`}
                  className="flex shrink-0 items-center gap-2"
                >
                  {PLAYER_COLORS.map((color) => {
                    const selected = slot.color === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={PLAYER_COLOR_LABELS[color]}
                        title={PLAYER_COLOR_LABELS[color]}
                        onClick={() => handleSelectColor(index, color)}
                        className={
                          selected
                            ? 'flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-[#F4F1EA] ring-offset-2 ring-offset-[#122329] transition-transform'
                            : 'flex h-9 w-9 items-center justify-center rounded-full opacity-55 transition-opacity hover:opacity-90'
                        }
                        style={{ backgroundColor: PLAYER_COLOR_HEX[color] }}
                      >
                        {selected && (
                          <Check className="h-4 w-4 stroke-[3] text-[#F4F1EA]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
            Regras da partida
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-[#A5B8BE]">
                Regra dos três 6 seguidos
              </span>
              <div
                role="radiogroup"
                aria-label="Regra dos três 6 seguidos"
                className="mt-2 grid grid-cols-2 rounded-xl bg-[#0C1A1E] p-1"
              >
                {(
                  [
                    { value: 'cancel_turn', label: 'Cancelar 3º lançamento' },
                    { value: 'disabled', label: 'Desativada' },
                  ] as const
                ).map((opt) => {
                  const selected = tripleSixRule === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTripleSixRule(opt.value)}
                      className={
                        selected
                          ? 'rounded-lg bg-[#182D34] px-3 py-2 text-sm font-semibold text-[#E4A827] transition-colors'
                          : 'rounded-lg px-3 py-2 text-sm font-medium text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl bg-[#0C1A1E] px-4 py-3">
              <div>
                <div className="text-sm font-medium text-[#F4F1EA]">
                  Chegada exata na casa final
                </div>
                <div className="text-sm text-[#A5B8BE]">
                  Exige o valor exato do dado para concluir a peça.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={exactFinishRequired}
                onClick={() => setExactFinishRequired((v) => !v)}
                className={
                  exactFinishRequired
                    ? 'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-[#E4A827] transition-colors'
                    : 'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-[#243E47] transition-colors'
                }
              >
                <span
                  className={
                    exactFinishRequired
                      ? 'inline-block h-5 w-5 translate-x-6 rounded-full bg-[#0C1A1E] transition-transform'
                      : 'inline-block h-5 w-5 translate-x-1 rounded-full bg-[#F4F1EA] transition-transform'
                  }
                />
              </button>
            </div>
          </div>
        </section>

        {error && (
          <div className="px-5 py-3 text-sm font-medium text-[#F59EA4] sm:px-6">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="rounded-xl border border-[#26424B] bg-[#182D34] px-5 py-3 text-sm font-medium text-[#F4F1EA] transition-colors hover:bg-[#203B44]"
          >
            Voltar ao início
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#E4A827] px-6 py-3 text-base font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{submitting ? 'Iniciando...' : 'Iniciar partida'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
