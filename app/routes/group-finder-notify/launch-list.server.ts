import { TTL } from '~/lib/.server/fetch-rock-data';
import { LaunchReminderGroupIdsByCampusId } from '~/lib/rock-config';
import { requireV2Guid, sendRockV2 } from '~/lib/.server/fetch-rock-v2';
import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { fetchGroupMembers } from '~/lib/.server/rock-people-groups';
import {
  addRockGroupMember,
  findOrCreateRockPersonForSignup,
  type SignupPersonInput,
} from '~/lib/.server/rock-signup';

const GROUP_ROLE_ID = 359;
const ACTIVE_GROUP_MEMBER_STATUS = 1;

/** Rock's CommunicationType on a group member. */
export const ROCK_COMMUNICATION_PREFERENCE = { Email: 1, SMS: 2 } as const;

type CampusLookupResult = { id?: number };
type ExistingMember = { id?: number; guid?: string };

const getFirstRecord = <T>(result: T | T[] | null | undefined): T | null =>
  Array.isArray(result) ? (result[0] ?? null) : (result ?? null);

/**
 * Adds a person to their campus's groups launch reminder list: the Notify Me
 * form and Remind me (CFDP-4645). Returns an error message for a campus with
 * no list, before anything is written. A `communicationPreference` is set on
 * the member, including one already on the list, so their latest choice wins.
 */
export async function joinLaunchReminderList({
  campusGuid,
  person,
  communicationPreference,
}: {
  campusGuid: string;
  person: SignupPersonInput;
  communicationPreference?: number;
}): Promise<{ error?: string }> {
  const [campus] = await fetchCampuses<CampusLookupResult>(
    { guid: campusGuid },
    ['Id'],
    TTL.NONE,
  );
  if (!campus?.id) return { error: 'Please select a valid campus.' };

  const groupId = LaunchReminderGroupIdsByCampusId[campus.id];
  if (!groupId) {
    return { error: 'This campus is not available for group notifications.' };
  }

  const personId = await findOrCreateRockPersonForSignup(person);

  const existing = getFirstRecord<ExistingMember>(
    await fetchGroupMembers({
      endpoint: 'GroupMembers',
      queryParams: {
        $filter: `GroupId eq ${groupId} and PersonId eq ${personId}`,
        $select: 'Id,Guid',
      },
      ttl: TTL.NONE,
    }),
  );

  if (!existing) {
    await addRockGroupMember({
      groupId,
      personId,
      groupRoleId: GROUP_ROLE_ID,
      groupMemberStatus: ACTIVE_GROUP_MEMBER_STATUS,
      communicationPreference,
    });
  } else if (communicationPreference) {
    await sendRockV2(
      'PATCH',
      `groupmembers/${requireV2Guid(existing.guid, 'group member')}`,
      { CommunicationPreference: communicationPreference },
    );
  }

  return {};
}
