import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendRockV2 } from '~/lib/.server/fetch-rock-v2';
import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { fetchGroupMembers } from '~/lib/.server/rock-people-groups';
import {
  addRockGroupMember,
  findOrCreateRockPersonForSignup,
} from '~/lib/.server/rock-signup';

import { joinLaunchReminderList } from './launch-list.server';

vi.mock('~/lib/.server/fetch-rock-v2', () => ({
  sendRockV2: vi.fn(),
  requireV2Guid: (guid: string) => guid,
}));
vi.mock('~/lib/.server/rock-campuses', () => ({ fetchCampuses: vi.fn() }));
vi.mock('~/lib/.server/rock-people-groups', () => ({
  fetchGroupMembers: vi.fn(),
}));
vi.mock('~/lib/.server/rock-signup', () => ({
  addRockGroupMember: vi.fn(),
  findOrCreateRockPersonForSignup: vi.fn(),
}));

const person = {
  firstName: 'Jane',
  lastName: 'Doe',
  phoneNumber: '5615550142',
};

describe('joinLaunchReminderList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Westlake (19), which the old form didn't map.
    vi.mocked(fetchCampuses).mockResolvedValue([{ id: 19 }]);
    vi.mocked(findOrCreateRockPersonForSignup).mockResolvedValue('123');
    vi.mocked(fetchGroupMembers).mockResolvedValue([]);
  });

  it('adds a new member with their communication preference', async () => {
    await joinLaunchReminderList({
      campusGuid: 'g',
      person,
      communicationPreference: 2,
    });

    expect(addRockGroupMember).toHaveBeenCalledWith({
      groupId: 1331565,
      personId: '123',
      groupRoleId: 359,
      groupMemberStatus: 1,
      communicationPreference: 2,
    });
  });

  it('updates the preference of someone already on the list', async () => {
    vi.mocked(fetchGroupMembers).mockResolvedValue({
      id: 5,
      guid: 'member-guid',
    });

    await joinLaunchReminderList({
      campusGuid: 'g',
      person,
      communicationPreference: 1,
    });

    expect(addRockGroupMember).not.toHaveBeenCalled();
    expect(sendRockV2).toHaveBeenCalledWith(
      'PATCH',
      'groupmembers/member-guid',
      {
        CommunicationPreference: 1,
      },
    );
  });

  it('leaves an existing member alone without a preference (Notify Me)', async () => {
    vi.mocked(fetchGroupMembers).mockResolvedValue([
      { id: 5, guid: 'member-guid' },
    ]);

    await joinLaunchReminderList({ campusGuid: 'g', person });

    expect(addRockGroupMember).not.toHaveBeenCalled();
    expect(sendRockV2).not.toHaveBeenCalled();
  });
});
