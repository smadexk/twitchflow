import { z } from 'zod';

/** Format of the user-hosted badge campaign feed (see docs/badge-feed.example.json). */
export const badgeCampaignSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).default(''),
  /** How to earn the badge, as published by the campaign. */
  requirements: z.string().max(2000).default(''),
  channels: z.array(z.string().regex(/^[a-zA-Z0-9_]{1,25}$/)).default([]),
  imageUrl: z.string().url().optional(),
  url: z.string().url().optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
});

export const badgeFeedSchema = z.object({
  version: z.literal(1),
  campaigns: z.array(badgeCampaignSchema).max(500),
});

export type BadgeCampaign = z.infer<typeof badgeCampaignSchema>;

export interface BadgeFeedState {
  url: string;
  fetchedAt: number;
  campaigns: BadgeCampaign[];
  seenIds: string[];
}

export const badgeFeedKey = (accountId: string) => `badges.v1:${accountId}`;

export function parseBadgeFeed(raw: unknown): BadgeCampaign[] {
  const res = badgeFeedSchema.safeParse(raw);
  if (!res.success) {
    throw new Error(`Некорректный JSON-фид: ${res.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  }
  return res.data.campaigns;
}

export type CampaignStatus = 'upcoming' | 'active' | 'ended';

export function campaignStatus(c: BadgeCampaign, now: number): CampaignStatus {
  if (c.startsAt && Date.parse(c.startsAt) > now) return 'upcoming';
  if (c.endsAt && Date.parse(c.endsAt) <= now) return 'ended';
  return 'active';
}
