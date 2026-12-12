import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, HardDrive, RotateCcw, Upload, Check } from 'lucide-react';
import { apiClient } from '../api/client';
import { useSettings } from '../hooks';
import { ConfirmDialog } from '../components/layout';
import { formatBytes, formatDateTime } from '../components/layout/formatters';
import type { BackupInfo, UpdateSettingsInput } from '../types';

interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <div className="flex items-center justify-between gap-4 py-4">
    <div>
      <div className="text-base font-medium text-[#F4F1EA]">{label}</div>
      <div className="mt-0.5 text-sm text-[#A5B8BE]">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={
        checked
          ? 'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-[#E4A827] transition-colors'
          : 'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-[#243E47] transition-colors'
      }
    >
      <span
        className={
          checked
            ? 'inline-block h-5 w-5 translate-x-6 rounded-full bg-[#0C1A1E] transition-transform'
            : 'inline-block h-5 w-5 translate-x-1 rounded-full bg-[#F4F1EA] transition-transform'
        }
      />
    </button>
  </div>
);

export const SettingsPage: React.FC = () => {
  const { settings, loading, saveSettings } = useSettings();
  const [savedBanner, setSavedBanner] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const [restoreTargetFilename, setRestoreTargetFilename] = useState<
    string | null
  >(null);
  const [restoreUploadFile, setRestoreUploadFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadBackups = useCallback(async () => {
    setLoadingBackups(true);
    try {
      const list = await apiClient.listBackups();
      setBackups(list);
    } catch (err) {
      setBackupError(
        err instanceof Error
          ? err.message
          : 'Não foi possível listar os backups.'
      );
    } finally {
      setLoadingBackups(false);
    }
  }, []);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  const handleUpdate = async (patch: UpdateSettingsInput) => {
    setSettingsError(null);
    try {
      await saveSettings(patch);
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 2000);
    } catch (err) {
      setSettingsError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar as configurações.'
      );
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const created = await apiClient.createBackup();
      setBackupMessage(`Backup criado: ${created.filename}`);
      await loadBackups();
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Erro ao criar backup.'
      );
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleConfirmRestore = async () => {
    setRestoring(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      if (restoreTargetFilename) {
        await apiClient.restoreBackupByFilename(restoreTargetFilename);
        setBackupMessage(
          `Banco restaurado a partir de ${restoreTargetFilename}.`
        );
      } else if (restoreUploadFile) {
        await apiClient.restoreBackupFromFile(restoreUploadFile);
        setBackupMessage(
          `Banco restaurado a partir de ${restoreUploadFile.name}.`
        );
      }
      setRestoreTargetFilename(null);
      setRestoreUploadFile(null);
      await loadBackups();
    } catch (err) {
      setBackupError(
        err instanceof Error
          ? err.message
          : 'Arquivo inválido ou falha ao restaurar o banco SQLite.'
      );
      setRestoreTargetFilename(null);
      setRestoreUploadFile(null);
    } finally {
      setRestoring(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setRestoreUploadFile(file);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F1EA]">
            Configurações
          </h1>
          <p className="mt-1 text-base text-[#A5B8BE]">
            Ajuste áudio, ritmo da inteligência artificial, regras padrão e backups locais.
          </p>
        </div>

        {savedBanner && (
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#169859]">
            <Check className="h-4 w-4" />
            <span>Preferências salvas</span>
          </div>
        )}
      </div>

      {settingsError && (
        <div className="rounded-xl border border-[#D6323C]/50 bg-[#D6323C]/10 px-4 py-3 text-sm text-[#F59EA4]">
          {settingsError}
        </div>
      )}

      <section className="rounded-2xl border border-[#223B43] bg-[#122329] p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#F4F1EA]">
          Áudio e jogabilidade
        </h2>

        {loading || !settings ? (
          <p className="mt-4 text-base text-[#A5B8BE]">
            Carregando configurações...
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#1D333B]">
            <SwitchRow
              label="Som ativado"
              description="Reproduz efeitos táteis ao lançar o dado, mover peças e capturar."
              checked={settings.soundEnabled}
              onChange={(value) => void handleUpdate({ soundEnabled: value })}
            />

            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label
                  htmlFor="volume-slider"
                  className="text-base font-medium text-[#F4F1EA]"
                >
                  Volume dos efeitos
                </label>
                <div className="mt-0.5 text-sm text-[#A5B8BE]">
                  Intensidade sonora do sintetizador local.
                </div>
              </div>
              <div className="flex items-center gap-3 sm:w-64">
                <input
                  id="volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.soundVolume}
                  disabled={!settings.soundEnabled}
                  onChange={(e) =>
                    void handleUpdate({
                      soundVolume: parseFloat(e.target.value),
                    })
                  }
                  className="h-2 flex-1 cursor-pointer accent-[#E4A827] disabled:opacity-40"
                />
                <span className="tabular-nums w-12 text-right text-sm font-semibold text-[#F4F1EA]">
                  {Math.round(settings.soundVolume * 100)}%
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-base font-medium text-[#F4F1EA]">
                  Velocidade da IA
                </div>
                <div className="mt-0.5 text-sm text-[#A5B8BE]">
                  Define o intervalo de resposta dos oponentes automáticos.
                </div>
              </div>
              <div
                role="radiogroup"
                aria-label="Velocidade da IA"
                className="inline-grid grid-cols-2 rounded-xl bg-[#0C1A1E] p-1"
              >
                {(
                  [
                    { value: 'normal', label: 'Normal' },
                    { value: 'fast', label: 'Rápida' },
                  ] as const
                ).map((opt) => {
                  const selected = settings.aiSpeed === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => void handleUpdate({ aiSpeed: opt.value })}
                      className={
                        selected
                          ? 'rounded-lg bg-[#182D34] px-4 py-2 text-sm font-semibold text-[#E4A827] transition-colors'
                          : 'rounded-lg px-4 py-2 text-sm font-medium text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-base font-medium text-[#F4F1EA]">
                  Regra dos três 6 seguidos
                </div>
                <div className="mt-0.5 text-sm text-[#A5B8BE]">
                  Configuração padrão aplicada ao criar novas partidas.
                </div>
              </div>
              <div
                role="radiogroup"
                aria-label="Regra dos três 6"
                className="inline-grid grid-cols-2 rounded-xl bg-[#0C1A1E] p-1"
              >
                {(
                  [
                    { value: 'cancel_turn', label: 'Cancelar 3º lançamento' },
                    { value: 'disabled', label: 'Desativar' },
                  ] as const
                ).map((opt) => {
                  const selected = settings.defaultTripleSixRule === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() =>
                        void handleUpdate({ defaultTripleSixRule: opt.value })
                      }
                      className={
                        selected
                          ? 'rounded-lg bg-[#182D34] px-3.5 py-2 text-sm font-semibold text-[#E4A827] transition-colors'
                          : 'rounded-lg px-3.5 py-2 text-sm font-medium text-[#A5B8BE] transition-colors hover:text-[#F4F1EA]'
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <SwitchRow
              label="Chegada exata na casa final"
              description="Padrão para novas partidas exigindo o número exato para concluir."
              checked={settings.defaultExactFinish}
              onChange={(value) =>
                void handleUpdate({ defaultExactFinish: value })
              }
            />

            <SwitchRow
              label="Mover automaticamente quando houver 1 opção"
              description="Executa o único movimento válido sem exigir clique extra na peça."
              checked={settings.autoMoveSingle}
              onChange={(value) => void handleUpdate({ autoMoveSingle: value })}
            />

            <SwitchRow
              label="Destacar peças válidas"
              description="Exibe realce dourado nas peças aptas a jogar no turno atual."
              checked={settings.showValidMoveHints}
              onChange={(value) =>
                void handleUpdate({ showValidMoveHints: value })
              }
            />

            <SwitchRow
              label="Confirmar ao abandonar ou sair da partida"
              description="Solicita confirmação antes de abandonar ou encerrar o jogo em andamento."
              checked={settings.confirmExitGame}
              onChange={(value) =>
                void handleUpdate({ confirmExitGame: value })
              }
            />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#223B43] bg-[#122329] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F4F1EA]">
              Backup e restauração SQLite
            </h2>
            <p className="mt-1 text-sm text-[#A5B8BE]">
              Salve cópias de segurança locais ou restaure o banco completo offline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCreateBackup}
              disabled={creatingBackup}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E4A827] px-4 py-2.5 text-sm font-bold text-[#0C1A1E] transition-colors hover:bg-[#EEB63B] disabled:opacity-50"
            >
              <HardDrive className="h-4 w-4" />
              <span>
                {creatingBackup ? 'Criando backup...' : 'Criar backup agora'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void apiClient.downloadBackup().catch((err) => {
                  setBackupError(
                    err instanceof Error
                      ? err.message
                      : 'Falha ao exportar banco SQLite.'
                  );
                });
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[#26424B] bg-[#182D34] px-4 py-2.5 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827]"
            >
              <Download className="h-4 w-4" />
              <span>Baixar banco (.sqlite)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".sqlite,.db,application/octet-stream"
              onChange={handleFileSelected}
              className="hidden"
              id="sqlite-upload-input"
            />
            <label
              htmlFor="sqlite-upload-input"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#26424B] bg-[#182D34] px-4 py-2.5 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827]"
            >
              <Upload className="h-4 w-4" />
              <span>Restaurar arquivo</span>
            </label>
          </div>
        </div>

        {backupMessage && (
          <div className="mt-4 rounded-xl border border-[#169859]/50 bg-[#169859]/10 px-4 py-3 text-sm text-[#86EFAC]">
            {backupMessage}
          </div>
        )}

        {backupError && (
          <div className="mt-4 rounded-xl border border-[#D6323C]/50 bg-[#D6323C]/10 px-4 py-3 text-sm text-[#F59EA4]">
            {backupError}
          </div>
        )}

        <div className="mt-6 border-t border-[#1E3740] pt-4">
          <h3 className="text-sm font-medium text-[#A5B8BE]">
            Backups locais disponíveis
          </h3>

          {loadingBackups ? (
            <p className="mt-3 text-sm text-[#A5B8BE]">
              Carregando backups...
            </p>
          ) : backups.length === 0 ? (
            <p className="mt-3 text-sm text-[#A5B8BE]">
              Nenhum backup local criado ainda.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#1D333B]">
              {backups.map((backup) => (
                <li
                  key={backup.filename}
                  className="flex flex-wrap items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#F4F1EA]">
                      {backup.filename}
                    </div>
                    <div className="tabular-nums mt-0.5 text-sm text-[#A5B8BE]">
                      {formatDateTime(backup.createdAt)} ·{' '}
                      {formatBytes(backup.sizeBytes)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void apiClient.downloadBackup(backup.filename).catch((err) => {
                          setBackupError(
                            err instanceof Error
                              ? err.message
                              : 'Falha ao baixar backup.'
                          );
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#182D34] px-3 py-1.5 text-sm font-medium text-[#F4F1EA] transition-colors hover:border-[#E4A827]/70 hover:text-[#E4A827]"
                    >
                      <Download className="h-4 w-4" />
                      <span>Baixar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreTargetFilename(backup.filename)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26424B] bg-[#182D34] px-3 py-1.5 text-sm font-medium text-[#E4A827] transition-colors hover:border-[#E4A827] hover:bg-[#203B44]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(restoreTargetFilename || restoreUploadFile)}
        title="Restaurar banco de dados"
        description={
          restoreTargetFilename
            ? `Tem certeza que deseja restaurar o backup ${restoreTargetFilename}? O banco atual será substituído após uma cópia automática de segurança.`
            : `Tem certeza que deseja restaurar o arquivo ${restoreUploadFile?.name ?? ''}? O banco atual será substituído após uma cópia automática de segurança.`
        }
        confirmLabel="Restaurar agora"
        variant="primary"
        busy={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => {
          setRestoreTargetFilename(null);
          setRestoreUploadFile(null);
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        }}
      />
    </div>
  );
};
