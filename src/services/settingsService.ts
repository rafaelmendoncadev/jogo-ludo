import { ensureDefaultSettings, getDb, settings } from '../database/index.js';
import type {
  AiSpeed,
  AppSettings,
  TripleSixRule,
  UpdateSettingsInput,
} from '../types/index.js';
import { HttpError } from './errors.js';

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value === 'true';
}

function parseVolume(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(1, Math.max(0, parsed));
}

function parseAiSpeed(value: string | undefined): AiSpeed {
  return value === 'fast' ? 'fast' : 'normal';
}

function parseTripleSixRule(value: string | undefined): TripleSixRule {
  return value === 'disabled' ? 'disabled' : 'cancel_turn';
}

export function getSettings(): AppSettings {
  ensureDefaultSettings();
  const db = getDb();
  const rows = db.select().from(settings).all();
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.settingKey, row.settingValue);
  }

  return {
    id: 1,
    soundEnabled: parseBoolean(map.get('sound_enabled'), true),
    soundVolume: parseVolume(map.get('sound_volume'), 0.7),
    aiSpeed: parseAiSpeed(map.get('ai_speed')),
    defaultTripleSixRule: parseTripleSixRule(map.get('default_triple_six_rule')),
    defaultExactFinish: parseBoolean(map.get('default_exact_finish'), true),
    showValidMoveHints: parseBoolean(map.get('show_valid_move_hints'), true),
    autoMoveSingle: parseBoolean(map.get('auto_move_single'), false),
    confirmExitGame: parseBoolean(map.get('confirm_exit_game'), true),
    updatedAt: map.get('updated_at') ?? new Date().toISOString(),
  };
}

export function updateSettings(input: UpdateSettingsInput): AppSettings {
  ensureDefaultSettings();
  const updates: Array<{ key: string; value: string }> = [];

  if (input.soundEnabled !== undefined) {
    updates.push({ key: 'sound_enabled', value: String(Boolean(input.soundEnabled)) });
  }
  if (input.soundVolume !== undefined) {
    if (
      typeof input.soundVolume !== 'number' ||
      !Number.isFinite(input.soundVolume) ||
      input.soundVolume < 0 ||
      input.soundVolume > 1
    ) {
      throw new HttpError(400, 'soundVolume deve estar entre 0 e 1.');
    }
    updates.push({
      key: 'sound_volume',
      value: String(Math.round(input.soundVolume * 100) / 100),
    });
  }
  if (input.aiSpeed !== undefined) {
    if (input.aiSpeed !== 'normal' && input.aiSpeed !== 'fast') {
      throw new HttpError(400, 'aiSpeed inválido. Use "normal" ou "fast".');
    }
    updates.push({ key: 'ai_speed', value: input.aiSpeed });
  }
  if (input.defaultTripleSixRule !== undefined) {
    if (
      input.defaultTripleSixRule !== 'cancel_turn' &&
      input.defaultTripleSixRule !== 'disabled'
    ) {
      throw new HttpError(
        400,
        'defaultTripleSixRule inválido. Use "cancel_turn" ou "disabled".'
      );
    }
    updates.push({
      key: 'default_triple_six_rule',
      value: input.defaultTripleSixRule,
    });
  }
  if (input.defaultExactFinish !== undefined) {
    updates.push({
      key: 'default_exact_finish',
      value: String(Boolean(input.defaultExactFinish)),
    });
  }
  if (input.showValidMoveHints !== undefined) {
    updates.push({
      key: 'show_valid_move_hints',
      value: String(Boolean(input.showValidMoveHints)),
    });
  }
  if (input.autoMoveSingle !== undefined) {
    updates.push({
      key: 'auto_move_single',
      value: String(Boolean(input.autoMoveSingle)),
    });
  }
  if (input.confirmExitGame !== undefined) {
    updates.push({
      key: 'confirm_exit_game',
      value: String(Boolean(input.confirmExitGame)),
    });
  }

  if (updates.length > 0) {
    updates.push({ key: 'updated_at', value: new Date().toISOString() });
    const db = getDb();
    db.transaction((tx) => {
      for (const item of updates) {
        tx.insert(settings)
          .values({
            settingKey: item.key,
            settingValue: item.value,
          })
          .onConflictDoUpdate({
            target: settings.settingKey,
            set: { settingValue: item.value },
          })
          .run();
      }
    });
  }

  return getSettings();
}
