import type { ActionFunctionArgs } from 'react-router';

import { getBotBlockReason, logBlockedSubmission } from '~/lib/bot-protection';
import { action as groupSignupAction } from '~/routes/group-finder/action';

import { validateClassSignUp } from './v2/class-sign-up-form';

/**
 * The class sign-up form (CFDP-4702). It checks the honeypot and the field
 * rules, then hands the request to the `/group-finder` signup action, so Rock
 * gets the same person lookup, campus update and workflow 654 as today's form.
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
    logBlockedSubmission('class-sign-up', botReason);
    return Response.json({ success: true });
  }

  const errors = validateClassSignUp({
    firstName: formData.firstName?.toString() ?? '',
    lastName: formData.lastName?.toString() ?? '',
    email: formData.email?.toString() ?? '',
    phoneNumber: formData.phoneNumber?.toString() ?? '',
  });
  if (Object.keys(errors).length > 0) {
    return Response.json(
      { error: 'Check the highlighted fields and try again.' },
      { status: 400 },
    );
  }

  return groupSignupAction(args);
}
