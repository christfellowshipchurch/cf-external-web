import { ActionFunction, data } from 'react-router';
import { JourneyFinderSignUpFormType } from './types';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = Object.fromEntries(await request.formData());

    const firstName = formData.firstName?.toString() ?? '';
    const lastName = formData.lastName?.toString() ?? '';
    const phone = formData.phone?.toString() ?? '';
    const email = formData.email?.toString() ?? '';
    const atCF = formData.atCF?.toString() ?? '';
    const reason = formData.reason?.toString() ?? '';
    const hopeToGet = formData.hopeToGet?.toString() ?? '';

    const url = new URL(request.url);
    const group = url.searchParams.get('Group') ?? '';
    const language =
      url.searchParams.get('Language') === 'Spanish' ? 'Spanish' : 'English';
    const workflowTypeId = language === 'Spanish' ? '1835' : '1833';

    if (
      !firstName ||
      !lastName ||
      !phone ||
      !email ||
      !atCF ||
      !reason ||
      !group
    ) {
      return data({ error: 'Missing required fields' }, { status: 400 });
    }

    const submission: JourneyFinderSignUpFormType = {
      FirstName: firstName,
      LastName: lastName,
      PrimaryPhoneNumber: phone,
      EmailAddress: email,
      AtCF: atCF,
      Reason: reason,
      LaunchSource: 'app',
      Group: group,
    };

    if (hopeToGet) {
      submission.hopetoget = hopeToGet;
    }

    await launchRockWorkflow({
      workflowTypeId,
      workflowName: 'Journey Finder Sign Up',
      body: submission,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    logFormError('journey-finder-sign-up', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
