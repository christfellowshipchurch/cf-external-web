import { data, type ActionFunctionArgs } from 'react-router';

import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { getBotBlockReason, logBlockedSubmission } from '~/lib/bot-protection';
import { formatPhoneNumber } from '~/lib/contact-fields';

import {
  CONTACT_MAX_LENGTH,
  HOPING_FOR_MAX_LENGTH,
  NAME_MAX_LENGTH,
  SEARCH_CONTEXT_MAX_LENGTH,
  TALK_TO_TEAM_FIELDS,
  isEmailContact,
  validateTalkToTeamForm,
  type TalkToTeamValues,
} from './talk-to-team-form';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sends the Talk to our team form to workflow 419 (Need Help Finding a
 * Group), as Leo set it up for CFDP-4633:
 * - `LaunchSource: 'app'` skips 419's prompt and redirect steps.
 * - FirstName and LastName find or create the person.
 * - Campus (a Guid) picks the group they join.
 * - EmailAddress or PhoneNumber, whichever they gave, plus Comments and
 *   SearchContext. Type and Hub stay out, and so does any blank value.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const formData = Object.fromEntries(await request.formData());

  const botReason = getBotBlockReason(formData);
  if (botReason) {
    logBlockedSubmission('talk-to-our-team', botReason);
    return { success: true, contact: '' };
  }

  const values = Object.fromEntries(
    TALK_TO_TEAM_FIELDS.map((field) => [
      field,
      formData[field]?.toString().trim() ?? '',
    ]),
  ) as TalkToTeamValues;
  if (
    Object.keys(validateTalkToTeamForm(values)).length ||
    !GUID.test(values.campus) ||
    values.firstName.length > NAME_MAX_LENGTH ||
    values.lastName.length > NAME_MAX_LENGTH ||
    values.contact.length > CONTACT_MAX_LENGTH
  ) {
    return data(
      { error: 'Please check the form and try again.' },
      { status: 400 },
    );
  }

  const body: Record<string, string> = {
    FirstName: values.firstName,
    LastName: values.lastName,
    Campus: values.campus,
    LaunchSource: 'app',
  };
  // Optional (CFDP-4691), so Rock gets no Comments when it's blank.
  if (values.hopingFor) {
    body.Comments = values.hopingFor.slice(0, HOPING_FOR_MAX_LENGTH);
  }
  if (isEmailContact(values.contact)) body.EmailAddress = values.contact;
  else body.PhoneNumber = formatPhoneNumber(values.contact);
  // For the sent page; it's what the person just typed.
  const contact = body.EmailAddress ?? body.PhoneNumber;
  const searchContext = formData.searchContext
    ?.toString()
    .trim()
    .slice(0, SEARCH_CONTEXT_MAX_LENGTH);
  if (searchContext) body.SearchContext = searchContext;

  try {
    await launchRockWorkflow({
      workflowTypeId: '419',
      workflowName: 'Talk to our team',
      body,
    });
  } catch (error) {
    console.error('[talk-to-our-team] workflow 419 launch failed', error);
    return data(
      {
        error: 'We couldn’t send that just now. Please try again in a moment.',
      },
      { status: 502 },
    );
  }

  return { success: true, contact };
};
