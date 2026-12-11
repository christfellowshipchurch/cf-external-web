import type { ActionFunctionArgs } from 'react-router';
import {
  findOrCreateRockPersonForSignup,
  launchClassSignupWorkflow,
  launchGroupSignupWorkflow,
  resolveGroupClassSignupTarget,
  updateRockPersonCampusForSignup,
} from '~/lib/.server/rock-signup';
import {
  INTEREST_NOTE_MAX_LENGTH,
  isContactPreference,
} from '~/routes/group-single/v2/interest-form';

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const formData = Object.fromEntries(await request.formData());

    const firstName = formData.firstName?.toString() ?? '';
    const lastName = formData.lastName?.toString() ?? '';
    const phoneNumber = formData.phoneNumber?.toString() ?? '';
    const email = formData.email?.toString() ?? '';
    const groupId = formData.groupId?.toString() ?? '';
    const campus = formData.campus?.toString() ?? '';

    // Optional, sent only by the Groups Finder 2.0 form (CFDP-4630).
    const contactPreference = formData.contactPreference?.toString() ?? '';
    const interestNote = formData.interestNote?.toString().trim() ?? '';

    if (
      !firstName ||
      !lastName ||
      !phoneNumber ||
      !email ||
      !groupId ||
      !campus
    ) {
      return Response.json(
        { error: 'Missing required fields' },
        { status: 400 },
      );
    }
    if (
      (contactPreference && !isContactPreference(contactPreference)) ||
      interestNote.length > INTEREST_NOTE_MAX_LENGTH
    ) {
      return Response.json(
        { error: 'Invalid contact details' },
        { status: 400 },
      );
    }

    const signupTarget = await resolveGroupClassSignupTarget(groupId);
    const personId = await findOrCreateRockPersonForSignup({
      firstName,
      lastName,
      email,
      phoneNumber,
    });

    await updateRockPersonCampusForSignup(personId, campus);
    if (signupTarget === 'group') {
      await launchGroupSignupWorkflow(groupId, personId, {
        contactPreference: isContactPreference(contactPreference)
          ? contactPreference
          : undefined,
        interestNote: interestNote || undefined,
      });
    } else {
      // Workflow 654 has no place for these, and class leaders get no pending email.
      await launchClassSignupWorkflow(groupId, personId);
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Network error please try again',
      },
      { status: 400 },
    );
  }
};
