import { describe, expect, it } from 'vitest';
import { detectPageType } from './pageType';

describe('detectPageType', () => {
  it.each([
    ['/somestreamer', 'channel'],
    ['/drops/inventory', 'dropsInventory'],
    ['/drops/campaigns', 'dropsCampaigns'],
    ['/directory/category/just-chatting', 'directory'],
    ['/settings', 'other'],
    ['/', 'other'],
  ])('%s -> %s', (path, type) => expect(detectPageType(path)).toBe(type));
});
