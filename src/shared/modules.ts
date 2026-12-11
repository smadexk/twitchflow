import type { ModuleId } from './types';

export type Feasibility = 'official' | 'twitchTab' | 'partial' | 'experimental' | 'blocked';

export interface ModuleDescriptor {
  id: ModuleId;
  title: string;
  feasibility: Feasibility;
  /** Requires an open www.twitch.tv tab with the user's own Twitch session. */
  requiresTwitchTab: boolean;
  /** Development stage (see docs/FEASIBILITY.md) in which the module is implemented. */
  stage: number;
  note: string;
}

export const MODULE_DESCRIPTORS: Record<ModuleId, ModuleDescriptor> = {
  channelPoints: {
    id: 'channelPoints',
    title: 'Channel Points',
    feasibility: 'twitchTab',
    requiresTwitchTab: true,
    stage: 3,
    note: 'У Helix нет API баллов для зрителя. Баланс читается из открытой вкладки канала, баллы за просмотр начисляет сам Twitch, пока эфир реально воспроизводится (можно без звука).',
  },
  chests: {
    id: 'chests',
    title: 'Chests',
    feasibility: 'twitchTab',
    requiresTwitchTab: true,
    stage: 3,
    note: 'Бонусный сундук забирается нажатием штатной кнопки во вкладке канала через секунды после появления. Успех засчитывается, только если баланс вырос.',
  },
  drops: {
    id: 'drops',
    title: 'Drops',
    feasibility: 'twitchTab',
    requiresTwitchTab: true,
    stage: 3,
    note: 'Get Drops Entitlements доступен только владельцу игры. Готовые Drops забираются кнопкой Claim на странице /drops/inventory (открывается в фоне и закрывается). Прогресс идёт только при просмотре участвующего канала.',
  },
  badges: {
    id: 'badges',
    title: 'Badges',
    feasibility: 'partial',
    requiresTwitchTab: false,
    stage: 3,
    note: 'Кампании значков берутся из вашего JSON-фида: модуль сообщает о новых и активных. В API Twitch нет условий получения и списка ваших значков, поэтому значки не «получаются» автоматически.',
  },
  watchStreaks: {
    id: 'watchStreaks',
    title: 'Watch Streaks',
    feasibility: 'partial',
    requiresTwitchTab: true,
    stage: 4,
    note: 'API для серий нет. Серия продлевается только реальным просмотром live-эфира. Таймер потери серии недоступен.',
  },
  badgeRotation: {
    id: 'badgeRotation',
    title: 'Badge Rotation',
    feasibility: 'experimental',
    requiresTwitchTab: true,
    stage: 4,
    note: 'Экспериментально: официального API нет, значок меняется через меню «Chat Identity» в открытой вкладке. Может сломаться при обновлении интерфейса Twitch.',
  },
  pokemon: {
    id: 'pokemon',
    title: 'Pokémon',
    feasibility: 'blocked',
    requiresTwitchTab: true,
    stage: 4,
    note: 'Pokémon Community Game: документированного API нет, правила об автоматизации не подтверждены. Модуль не реализуется, пока это не проверено.',
  },
};
