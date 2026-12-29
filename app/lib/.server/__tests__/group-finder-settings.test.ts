import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchDefinedValueByGuid = vi.hoisted(() => vi.fn());
vi.mock('../rock-defined-values', () => ({ fetchDefinedValueByGuid }));

import { DefinedValueGuids } from '~/lib/rock-config';

import { TTL } from '../cache-utils';
import {
  isGroupsRemindMeFormOn,
  isJourneyCardOn,
} from '../group-finder-settings';

// 18 Dec 2026, 2:00 PM Eastern.
const NOW = new Date('2026-12-18T19:00:00Z');

const setting = (
  isActive: boolean,
  showFrom?: string | null,
  showUntil?: string | null,
) => ({
  isActive,
  attributeValues: {
    showFrom: { value: showFrom },
    showUntil: { value: showUntil },
  },
});

describe('isGroupsRemindMeFormOn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reads the Remind Me Form value by Guid with the short cache', async () => {
    fetchDefinedValueByGuid.mockResolvedValue(setting(true));
    await isGroupsRemindMeFormOn(NOW);
    expect(fetchDefinedValueByGuid).toHaveBeenCalledWith(
      DefinedValueGuids.groupFinderRemindMeForm,
      expect.objectContaining({ attributes: 'simple', ttl: TTL.SHORT }),
    );
  });

  it('is on while the value is Active and has no dates', async () => {
    fetchDefinedValueByGuid.mockResolvedValue(setting(true, '', null));
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(true);
  });

  it('is off while the value is inactive, whatever its dates', async () => {
    fetchDefinedValueByGuid.mockResolvedValue(
      setting(false, '2026-12-01T00:00:00', '2027-01-31T00:00:00'),
    );
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(false);
  });

  it('reads Show From and Show Until as Eastern time', async () => {
    // 2:00 PM Eastern is after 1:59 PM and before 2:01 PM, though UTC reads 7 PM.
    fetchDefinedValueByGuid.mockResolvedValue(
      setting(true, '2026-12-18T13:59:00.0000000', '2026-12-18T14:01:00'),
    );
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(true);

    fetchDefinedValueByGuid.mockResolvedValue(
      setting(true, '2026-12-18T14:01:00', null),
    );
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(false);

    fetchDefinedValueByGuid.mockResolvedValue(
      setting(true, null, '2026-12-18T13:59:00'),
    );
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(false);
  });

  it('ignores a date Rock returns that cannot be read', async () => {
    fetchDefinedValueByGuid.mockResolvedValue(setting(true, 'not a date'));
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(true);
  });

  it('is off when the value is missing or Rock fails', async () => {
    fetchDefinedValueByGuid.mockResolvedValueOnce(null);
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(false);

    fetchDefinedValueByGuid.mockRejectedValueOnce(new Error('Rock down'));
    await expect(isGroupsRemindMeFormOn(NOW)).resolves.toBe(false);
    expect(console.error).toHaveBeenCalled();
  });
});

describe('isJourneyCardOn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reads its own value, not Remind Me, with the short cache', async () => {
    fetchDefinedValueByGuid.mockResolvedValue(setting(true));
    await isJourneyCardOn(NOW);
    expect(fetchDefinedValueByGuid).toHaveBeenCalledWith(
      DefinedValueGuids.classFinderJourneyCard,
      expect.objectContaining({ attributes: 'simple', ttl: TTL.SHORT }),
    );
  });

  it.each([
    ['Active with no dates', setting(true, '', null), true],
    ['Inactive', setting(false), false],
    ['before Show From', setting(true, '2026-12-18T14:01:00'), false],
    ['after Show Until', setting(true, '', '2026-12-18T13:59:00'), false],
  ])('%s', async (_case, value, expected) => {
    fetchDefinedValueByGuid.mockResolvedValue(value);
    await expect(isJourneyCardOn(NOW)).resolves.toBe(expected);
  });

  it('stays on when the value is missing or Rock fails', async () => {
    fetchDefinedValueByGuid.mockResolvedValueOnce(null);
    await expect(isJourneyCardOn(NOW)).resolves.toBe(true);

    fetchDefinedValueByGuid.mockRejectedValueOnce(new Error('Rock down'));
    await expect(isJourneyCardOn(NOW)).resolves.toBe(true);
    expect(console.error).toHaveBeenCalled();
  });
});
