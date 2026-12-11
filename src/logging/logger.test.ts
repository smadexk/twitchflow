import { describe, expect, it } from 'vitest';
import { redact } from './logger';

describe('redact', () => {
  it('hides credential-like keys at any depth', () => {
    expect(redact({ a: 1, accessToken: 'x', nested: { Authorization: 'Bearer y' } })).toEqual({
      a: 1,
      accessToken: '[redacted]',
      nested: { Authorization: '[redacted]' },
    });
  });
});
