import {
  fetchGroupMembers,
  fetchGroups,
  fetchPeople,
  fetchPhoneNumbers,
} from './rock-people-groups';
import { TTL } from './fetch-rock-data';
import { RockAPIError } from './error-types';
import { requireV2Guid, sendRockV2 } from './fetch-rock-v2';
import {
  createPhoneNumberInRock,
  parsePhoneNumberUtil,
} from './rock-phone-numbers';
import { createUserProfile, fetchUserLogin, updatePerson } from './rock-person';
import { fetchCampuses } from './rock-campuses';
import { escapeOData } from './rock-utils';
import { launchRockWorkflow } from './rock-workflow';

/**
 * Most forms send both contacts. Remind me (CFDP-4645) sends one: lookup steps
 * for the missing contact are skipped and nothing is written for it.
 */
export interface SignupPersonInput {
  firstName: string;
  lastName: string;
  email?: string;
  phoneNumber?: string;
}

export type GroupClassSignupTarget = 'group' | 'class';

const ADULT_GROUP_TYPE_ID = 31;
const CLASS_GROUP_TYPE_IDS = new Set([101, 135, 136]);
const ROCK_GUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SignupGroup = {
  id?: number;
  groupTypeId?: number;
  isActive?: boolean;
  isArchived?: boolean;
  isSecurityRole?: boolean;
};

const normalizeName = (name: string | undefined) =>
  name?.trim().toLowerCase() ?? '';

const personNameMatches = async (
  personId: string | number,
  firstName: string,
  lastName: string,
): Promise<boolean> => {
  const personDetails = await fetchPeople({
    endpoint: 'People',
    queryParams: {
      $filter: `Id eq ${personId}`,
      $select: 'FirstName, LastName',
    },
    ttl: TTL.NONE,
  });

  const person = Array.isArray(personDetails)
    ? personDetails[0]
    : personDetails;

  return (
    normalizeName(person?.firstName) === normalizeName(firstName) &&
    normalizeName(person?.lastName) === normalizeName(lastName)
  );
};

const getCreatedPersonId = (createdPerson: unknown): string => {
  if (typeof createdPerson === 'string' || typeof createdPerson === 'number') {
    return createdPerson.toString();
  }

  if (
    createdPerson &&
    typeof createdPerson === 'object' &&
    'id' in createdPerson &&
    (typeof createdPerson.id === 'string' ||
      typeof createdPerson.id === 'number')
  ) {
    return createdPerson.id.toString();
  }

  throw new Error('Unable to create profile!');
};

export const findOrCreateRockPersonForSignup = async (
  input: SignupPersonInput,
): Promise<string> => {
  const { firstName, lastName, email, phoneNumber } = input;
  const { significantNumber, countryCode } = phoneNumber
    ? parsePhoneNumberUtil(phoneNumber)
    : { significantNumber: '', countryCode: undefined };
  const contact = { email, phoneNumber };
  // A number with 10 digits can still fail to parse (0000000000). With no
  // email either, we'd create a person nobody can reach.
  if (!email && !significantNumber) {
    throw new Error('A usable email or phone number is required');
  }

  // Step 1: Check by email login
  const emailLogin = email ? await fetchUserLogin(email) : null;
  if (
    emailLogin &&
    (await personNameMatches(emailLogin.personId, firstName, lastName))
  ) {
    await updatePerson(emailLogin.personId.toString(), contact);
    return emailLogin.personId.toString();
  }

  // Step 2: Check by phone login
  const phoneLogin = significantNumber
    ? await fetchUserLogin(significantNumber)
    : null;
  if (
    phoneLogin &&
    (await personNameMatches(phoneLogin.personId, firstName, lastName))
  ) {
    await updatePerson(phoneLogin.personId.toString(), contact);
    return phoneLogin.personId.toString();
  }

  // Step 3: Query People by first name, last name, and email
  const peopleByEmail = email
    ? await fetchPeople({
        endpoint: 'People',
        queryParams: {
          $filter: `FirstName eq '${escapeOData(firstName)}' and LastName eq '${escapeOData(lastName)}' and Email eq '${escapeOData(email)}'`,
          $select: 'Id',
        },
        ttl: TTL.NONE,
      })
    : null;

  const personByEmail = Array.isArray(peopleByEmail)
    ? peopleByEmail[0]
    : peopleByEmail;

  if (personByEmail?.id) {
    await updatePerson(personByEmail.id.toString(), contact);
    return personByEmail.id.toString();
  }

  // Step 4: Query PhoneNumbers by significant number, then verify name match
  const phoneEntries = significantNumber
    ? await fetchPhoneNumbers({
        endpoint: 'PhoneNumbers',
        queryParams: {
          $select: 'PersonId',
          $filter: `Number eq '${escapeOData(significantNumber)}'`,
        },
        ttl: TTL.NONE,
      })
    : null;

  const phoneEntriesArr = Array.isArray(phoneEntries)
    ? phoneEntries
    : phoneEntries != null
      ? [phoneEntries]
      : [];

  for (const entry of phoneEntriesArr) {
    if (!entry.personId) continue;

    if (await personNameMatches(entry.personId, firstName, lastName)) {
      await updatePerson(entry.personId.toString(), contact);
      return entry.personId.toString();
    }
  }

  // Step 5: No match found — create a new person directly
  const newPersonId = await createUserProfile({
    ...(email ? { email } : {}),
    FirstName: firstName,
    LastName: lastName,
  });
  const newPersonIdString = getCreatedPersonId(newPersonId);
  if (phoneNumber && countryCode) {
    const phoneSaved = await createPhoneNumberInRock({
      personId: newPersonIdString,
      phoneNumber,
      countryCode,
    });
    // With no email, the phone is the only way to reach them; don't report
    // success for a person nobody can contact.
    if (!phoneSaved && !email) {
      throw new Error('Unable to save the phone number');
    }
  }
  return newPersonIdString;
};

export const updateRockPersonCampusForSignup = async (
  personId: string,
  campusIdentifier: string,
): Promise<void> => {
  const [campusResult, personResult] = await Promise.all([
    fetchCampuses<{ id?: number }>(
      ROCK_GUID_RE.test(campusIdentifier)
        ? { guid: campusIdentifier }
        : { name: campusIdentifier },
      ['Id'],
      TTL.NONE,
    ),
    fetchPeople({
      endpoint: 'People',
      queryParams: {
        $filter: `Id eq ${personId}`,
        $select: 'PrimaryFamilyId',
      },
      ttl: TTL.NONE,
    }),
  ]);
  const [campus] = campusResult;
  const person = Array.isArray(personResult) ? personResult[0] : personResult;

  if (!campus?.id) {
    throw new Error('Campus not found in Rock');
  }
  if (!person?.primaryFamilyId) {
    throw new Error('Primary family not found in Rock');
  }

  const family = await fetchGroups({
    endpoint: 'Groups',
    queryParams: {
      $filter: `Id eq ${person.primaryFamilyId}`,
      $select: 'Guid',
    },
    ttl: TTL.NONE,
  });
  const familyGuid = (Array.isArray(family) ? family[0] : family)?.guid;
  await sendRockV2('PATCH', `groups/${requireV2Guid(familyGuid, 'family')}`, {
    CampusId: campus.id,
  });
};

interface NewGroupMember {
  groupId: number;
  personId: string | number;
  groupRoleId: number;
  groupMemberStatus: number;
  /** Rock's CommunicationType (Email 1, SMS 2); left out when not given. */
  communicationPreference?: number;
}

/** Adds a person to a group. Returns the new member's Id and Guid. */
export const addRockGroupMember = async ({
  groupId,
  personId,
  groupRoleId,
  groupMemberStatus,
  communicationPreference,
}: NewGroupMember): Promise<{ id: number | null; guid?: string }> => {
  // v2 requires the group's type.
  const group = await fetchGroups({
    endpoint: 'Groups',
    queryParams: { $filter: `Id eq ${groupId}`, $select: 'GroupTypeId' },
  });
  const groupTypeId = (Array.isArray(group) ? group[0] : group)?.groupTypeId;
  if (!groupTypeId) {
    throw new RockAPIError('No group type for the group member', 404);
  }
  const created = (await sendRockV2('POST', 'groupmembers', {
    GroupId: groupId,
    GroupTypeId: groupTypeId,
    PersonId: Number(personId),
    GroupRoleId: groupRoleId,
    GroupMemberStatus: groupMemberStatus,
    IsArchived: false,
    IsSystem: false,
    ...(communicationPreference
      ? { CommunicationPreference: communicationPreference }
      : {}),
  })) as { id?: number; guid?: string } | null;
  return { id: created?.id ?? null, guid: created?.guid };
};

export const resolveGroupClassSignupTarget = async (
  groupId: string,
): Promise<GroupClassSignupTarget> => {
  if (!/^\d+$/.test(groupId) || Number(groupId) <= 0) {
    throw new Error('Invalid signup group');
  }

  const result = await fetchGroups({
    endpoint: 'Groups',
    queryParams: {
      $filter: `Id eq ${groupId}`,
      $select: 'Id,GroupTypeId,IsActive,IsArchived,IsSecurityRole',
    },
    ttl: TTL.NONE,
  });
  const group: SignupGroup | undefined = Array.isArray(result)
    ? result[0]
    : result;

  if (
    group?.id !== Number(groupId) ||
    group.isActive !== true ||
    group.isArchived !== false ||
    group.isSecurityRole !== false
  ) {
    throw new Error('Invalid signup group');
  }

  if (group.groupTypeId === ADULT_GROUP_TYPE_ID) return 'group';
  if (
    group.groupTypeId != null &&
    CLASS_GROUP_TYPE_IDS.has(group.groupTypeId)
  ) {
    return 'class';
  }

  throw new Error('Invalid signup group');
};

export const launchClassSignupWorkflow = async (
  groupId: string,
  personId: string,
): Promise<void> => {
  await launchRockWorkflow({
    workflowTypeId: '654',
    workflowName: 'Add To Group/Class',
    body: { GroupId: groupId, PersonId: personId },
  });
};

/**
 * Optional values from the Groups Finder 2.0 form (CFDP-4630). Workflow 1941
 * copies them onto the pending member for the leaders' email.
 */
export interface GroupSignupContact {
  contactPreference?: 'Text' | 'Email';
  interestNote?: string;
}

export const launchGroupSignupWorkflow = async (
  groupId: string,
  personId: string,
  { contactPreference, interestNote }: GroupSignupContact = {},
): Promise<void> => {
  const existingMembership = await fetchGroupMembers({
    endpoint: 'GroupMembers',
    queryParams: {
      $filter: `GroupId eq ${groupId} and PersonId eq ${personId} and IsArchived eq false`,
      $select: 'Id,GroupMemberStatus',
    },
    ttl: TTL.NONE,
  });

  const memberships = Array.isArray(existingMembership)
    ? existingMembership
    : existingMembership
      ? [existingMembership]
      : [];
  const statuses = memberships.map(
    (membership) => membership.groupMemberStatus,
  );

  if (
    statuses.some(
      (status) =>
        status === 1 ||
        status === 2 ||
        status === 'Active' ||
        status === 'Pending',
    )
  ) {
    return;
  }

  if (statuses.some((status) => status !== 0 && status !== 'Inactive')) {
    throw new Error('Unknown existing group membership status');
  }

  const workflowTypeId = process.env.ROCK_GROUP_SIGNUP_WORKFLOW_ID?.trim();
  if (!workflowTypeId || !/^\d+$/.test(workflowTypeId)) {
    throw new Error('ROCK_GROUP_SIGNUP_WORKFLOW_ID is not configured');
  }

  await launchRockWorkflow({
    workflowTypeId,
    workflowName: 'Website Adult Group Signup',
    // Left out when blank, so Rock never stores "" or "undefined".
    body: {
      GroupId: groupId,
      PersonId: personId,
      ...(contactPreference ? { ContactPreference: contactPreference } : {}),
      ...(interestNote ? { InterestNote: interestNote } : {}),
    },
  });
};

const resolveRockCampusGuidByName = async (
  campusName: string,
): Promise<string> => {
  const [record] = await fetchCampuses<{ guid?: unknown }>(
    { name: campusName },
    ['Guid'],
    TTL.NONE,
  );
  if (!record?.guid || typeof record.guid !== 'string') {
    throw new Error(`Campus not found in Rock: "${campusName}"`);
  }
  return record.guid;
};

export interface CommunityServingSignupInput {
  groupGuid: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  /** ISO yyyy-mm-dd from <input type="date">. */
  birthdate: string;
  /** Rock canonical campus name (matches RockCampuses[].name in rock-config.ts). Resolved to a Guid before posting. */
  campus: string;
  waiverAccepted: boolean;
}

export const launchCommunityServingSignupWorkflow = async (
  input: CommunityServingSignupInput,
): Promise<void> => {
  const campusGuid = await resolveRockCampusGuidByName(input.campus);

  await launchRockWorkflow({
    workflowTypeId: '1840',
    workflowName: 'Community Serving Opportunity Sign Up',
    body: {
      Group: input.groupGuid,
      FirstName: input.firstName,
      LastName: input.lastName,
      Email: input.email,
      CellPhone: input.phoneNumber,
      Birthdate: input.birthdate,
      Campus: campusGuid,
      'IacceptthetermsoftheChristFellowshipwaiver.': input.waiverAccepted
        ? 'Yes'
        : '',
    },
  });
};
