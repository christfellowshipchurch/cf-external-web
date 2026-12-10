import type { ActionFunctionArgs } from 'react-router';
import { getBotBlockReason, logBlockedSubmission } from '~/lib/bot-protection';
import { action as groupSignupAction } from '../group-finder/action';
import { validateInterestForm } from './v2/interest-form';

/**
 * The Groups Finder 2.0 "I'm interested" form (CFDP-4604). It checks the
 * honeypot and the field rules, then hands the request to the `/group-finder`
 * signup action, so Rock gets the same person lookup, campus update and
 * workflow launch (1941 for groups, 654 for classes) as the current form.
 */
export async function action(args: ActionFunctionArgs) {
  const body = await args.request
    .clone()
    .formData()
    .catch(() => null);
  if (!body) {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const formData = Object.fromEntries(body);

  // Bots get the same success response so they don't adapt, but never reach Rock.
  const botReason = getBotBlockReason(formData);
  if (botReason) {
    logBlockedSubmission('group-interest', botReason);
    return Response.json({ success: true });
  }

  const errors = validateInterestForm({
    firstName: formData.firstName?.toString() ?? '',
    lastName: formData.lastName?.toString() ?? '',
    phoneNumber: formData.phoneNumber?.toString() ?? '',
    email: formData.email?.toString() ?? '',
    campus: formData.campus?.toString() ?? '',
  });
  if (Object.keys(errors).length) {
    return Response.json(
      { error: 'Check the highlighted fields and try again.' },
      { status: 400 },
    );
  }

  return groupSignupAction(args);
}
