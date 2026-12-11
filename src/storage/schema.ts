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
  limits: z
    .object({
      maxAccounts: z.number().int().min(1).max(50).default(5),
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
