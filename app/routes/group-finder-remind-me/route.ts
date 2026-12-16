import type { ActionFunctionArgs } from 'react-router';

import { isGroupFinderV2Enabled } from '~/lib/.server/feature-flags';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';
import { getBotBlockReason, logBlockedSubmission } from '~/lib/bot-protection';
import { isContactPreference } from '~/routes/group-single/v2/interest-form';
import {
  joinLaunchReminderList,
  ROCK_COMMUNICATION_PREFERENCE,
} from '~/routes/group-finder-notify/launch-list.server';

import { validateRemindMeForm } from './remind-me-form';

const notFound = () => new Response('Not Found', { status: 404 });

/** The honeypot's start time, read when the Remind me sheet opens. */
export function loader() {
  if (!isGroupFinderV2Enabled()) throw notFound();
  return { formStartedAt: Date.now() };
}

/**
 * The Groups Finder 2.0 Remind me form (CFDP-4645). Same Rock path as the
 * Notify Me form: find or create the person, then add them to their campus's
 * launch reminder list. It sends only the contact they picked, and stores the
 * pick as the member's Communication Preference (Text → SMS, Email → Email).
 */
export async function action({ request }: ActionFunctionArgs) {
  if (!isGroupFinderV2Enabled()) throw notFound();

  const body = await request.formData().catch(() => null);
  if (!body) {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const formData = Object.fromEntries(body);

  // Bots get the same success response so they don't adapt, but never reach Rock.
  const botReason = getBotBlockReason(formData);
  if (botReason) {
    logBlockedSubmission('group-remind-me', botReason);
    return Response.json({ success: true });
  }

  const preference = formData.contactPreference?.toString() ?? '';
  const values = {
    firstName: formData.firstName?.toString().trim() ?? '',
    lastName: formData.lastName?.toString().trim() ?? '',
    phoneNumber: formData.phoneNumber?.toString().trim() ?? '',
    email: formData.email?.toString().trim() ?? '',
    campus: formData.campus?.toString().trim() ?? '',
    // Required for Text me, so nobody is texted without agreeing.
    smsConsent: formData.smsConsent?.toString() ?? '',
  };
  if (
    !isContactPreference(preference) ||
    Object.keys(validateRemindMeForm(values, preference)).length
  ) {
    return Response.json(
      { error: 'Check the highlighted fields and try again.' },
      { status: 400 },
    );
  }

  try {
    const { error } = await joinLaunchReminderList({
      campusGuid: values.campus,
      // Only the picked contact, so the other is never looked up or written.
      person: {
        firstName: values.firstName,
        lastName: values.lastName,
        ...(preference === 'Text'
          ? { phoneNumber: values.phoneNumber }
          : { email: values.email }),
      },
      communicationPreference:
        preference === 'Text'
          ? ROCK_COMMUNICATION_PREFERENCE.SMS
          : ROCK_COMMUNICATION_PREFERENCE.Email,
    });
    if (error) return Response.json({ error }, { status: 400 });
    return Response.json({ success: true });
  } catch (error) {
    logFormError('group-remind-me', error);
    return Response.json({ error: FORM_ERROR_MESSAGE }, { status: 502 });
  }
}
