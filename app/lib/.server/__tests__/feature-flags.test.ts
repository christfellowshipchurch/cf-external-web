import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isGroupFinderV2Enabled } from '../feature-flags';

const KEYS = [
  'GROUP_FINDER_V2',
  'NODE_ENV',
  'VERCEL_ENV',
  'CONTEXT',
  'SHOW_UNAPPROVED_CONTENT',
] as const;

describe('isGroupFinderV2Enabled', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    process.env.NODE_ENV = 'production';
  });

  afterEach(() => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('is off on production when the flag is unset', () => {
    process.env.VERCEL_ENV = 'production';
    process.env.CONTEXT = 'production';
    expect(isGroupFinderV2Enabled()).toBe(false);
  });

  it('falls back to off on production for a value it cannot read', () => {
    process.env.GROUP_FINDER_V2 = 'yes please';
    expect(isGroupFinderV2Enabled()).toBe(false);
  });

  it('is on on production when set to true', () => {
    process.env.GROUP_FINDER_V2 = ' TRUE ';
    expect(isGroupFinderV2Enabled()).toBe(true);
  });

  it.each([
    ['NODE_ENV', 'development'],
    ['VERCEL_ENV', 'preview'],
    ['CONTEXT', 'deploy-preview'],
    ['CONTEXT', 'branch-deploy'],
    ['SHOW_UNAPPROVED_CONTENT', 'true'],
  ])('is on by default when %s is %s', (key, value) => {
    process.env[key] = value;
    expect(isGroupFinderV2Enabled()).toBe(true);
  });

  it('can be turned off on a preview deploy', () => {
    process.env.VERCEL_ENV = 'preview';
    process.env.GROUP_FINDER_V2 = 'false';
    expect(isGroupFinderV2Enabled()).toBe(false);
  });
});
