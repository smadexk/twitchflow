import type { ModuleId } from './types';

export type Feasibility = 'official' | 'twitchTab' | 'partial' | 'blocked';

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
    note: 'У Helix нет API баллов для зрителя. Баланс читается из DOM открытой вкладки, баллы за просмотр начисляет сам Twitch.',
  },
  chests: {
    id: 'chests',
    title: 'Chests',
    feasibility: 'twitchTab',
    requiresTwitchTab: true,
    stage: 3,
    note: 'Бонусный сундук (+50) забирается нажатием штатной кнопки в открытой вкладке. Для зрителя официального API нет.',
  },
  drops: {
    id: 'drops',
    title: 'Drops',
    feasibility: 'twitchTab',
    requiresTwitchTab: true,
    stage: 3,
    note: 'Get Drops Entitlements доступен только организации-владельцу игры. Кампании и прогресс берутся со страниц /drops во вкладке.',
  },
  badges: {
    id: 'badges',
    title: 'Badges',
    feasibility: 'partial',
    requiresTwitchTab: false,
    stage: 3,
    note: 'Новые значки определяются сравнением с Get Global Chat Badges. Условий получения и списка ваших значков в API нет.',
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
    feasibility: 'blocked',
    requiresTwitchTab: true,
    stage: 4,
    note: 'Официального API для смены отображаемого значка нет. Возможен только через UI-адаптер чата, требуется ваше решение.',
  },
  pokemon: {
    id: 'pokemon',
    title: 'Pokémon',
    feasibility: 'blocked',
    requiresTwitchTab: true,
    stage: 4,
    note: 'Не реализуется, пока не выбрана конкретная игра или расширение и не проверены его правила и API.',
  },
};
