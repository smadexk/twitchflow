import { z } from 'zod';
import { MODULE_IDS, type ModuleId } from '@/shared/types';

const moduleSettings = z.object({
  enabled: z.boolean().default(false),
  paused: z.boolean().default(false),
  intervalMinutes: z.number().min(1).max(1440).default(5),
  favoriteChannels: z.array(z.string().regex(/^[a-zA-Z0-9_]{1,25}$/)).default([]),
});

export type ModuleSettings = z.infer<typeof moduleSettings>;

const modulesShape = Object.fromEntries(MODULE_IDS.map((id) => [id, moduleSettings.default({})])) as Record<
  ModuleId,
  z.ZodDefault<typeof moduleSettings>
>;

export const NOTIFICATION_CATEGORIES = ['badges', 'drops', 'channelPoints', 'chests', 'streaks', 'auth', 'automation'] as const;

export const settingsSchema = z.object({
  version: z.literal(1).default(1),
  globalMode: z.enum(['full', 'badgesOnly', 'dropsOnly', 'channelPointsOnly', 'manual']).default('manual'),
  modules: z.object(modulesShape).default({}),
  notifications: z
    .object({
      enabled: z.boolean().default(true),
      categories: z.array(z.enum(NOTIFICATION_CATEGORIES)).default([...NOTIFICATION_CATEGORIES]),
      muted: z.boolean().default(false),
      importantOnly: z.boolean().default(false),
    })
    .default({}),
  feeds: z
    .object({
      /** User-hosted JSON feed of badge campaigns (https only). Empty = not configured. */
      badgeCampaignsUrl: z
        .string()
        .trim()
        .regex(/^(https:\/\/\S+)?$/, 'URL фида должен начинаться с https://')
        .default(''),
    })
    .default({}),
  limits: z
    .object({
      /** Number of streams the extension may keep playing at once. */
      maxConcurrentWatch: z.number().int().min(1).max(2).default(1),
    })
    .default({}),
});

export type Settings = z.infer<typeof settingsSchema>;

/** Parses untrusted stored data, falling back to defaults for anything invalid. */
export function parseSettings(raw: unknown): Settings {
  const res = settingsSchema.safeParse(raw ?? {});
  return res.success ? res.data : settingsSchema.parse({});
}

/** Strict variant for user edits: invalid input is rejected instead of silently reset. */
export function validateSettings(raw: unknown): Settings {
  const res = settingsSchema.safeParse(raw);
  if (!res.success) throw new Error(`Некорректные настройки: ${res.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; ')}`);
  return res.data;
}

/** Application-wide configuration, independent of the active account. */
export const appConfigSchema = z.object({
  version: z.literal(1).default(1),
  /** Public Twitch application Client ID (not a secret). Empty = OAuth disabled. */
  twitchClientId: z
    .string()
    .trim()
    .regex(/^([a-z0-9]{30})?$/, 'Client ID — 30 символов [a-z0-9]')
    .default(''),
  maxAccounts: z.number().int().min(1).max(50).default(5),
});

export type AppConfig = z.infer<typeof appConfigSchema>;

export function parseAppConfig(raw: unknown): AppConfig {
  const res = appConfigSchema.safeParse(raw ?? {});
  return res.success ? res.data : appConfigSchema.parse({});
}

export function validateAppConfig(raw: unknown): AppConfig {
  const res = appConfigSchema.safeParse(raw);
  if (!res.success) throw new Error(res.error.issues.map((i) => i.message).join('; '));
  return res.data;
}

/** Modules that a global mode allows to run; 'manual' allows none automatically. */
export function modulesAllowedByMode(mode: Settings['globalMode']): readonly ModuleId[] {
  switch (mode) {
    case 'full':
      return MODULE_IDS;
    case 'badgesOnly':
      return ['badges'];
    case 'dropsOnly':
      return ['drops'];
    case 'channelPointsOnly':
      return ['channelPoints', 'chests'];
    case 'manual':
      return [];
  }
}
