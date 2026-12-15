import { ActionFunction, data } from 'react-router';
import { SetAReminderType } from './types';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = Object.fromEntries(await request.formData());

    const { email, firstName, lastName, phone, campus, serviceTime, beenToCF } =
      formData;

    const beenToCFB =
      typeof beenToCF === 'string' && beenToCF.toLowerCase() === 'true';

    const [getCampusGuid] = await fetchCampuses<{ guid: string }>(
      { name: String(campus ?? '') },
      ['Guid'],
    );

    const formSubmission: SetAReminderType = {
      FirstName: firstName as string,
      LastName: lastName as string,
      CampusLocation: getCampusGuid?.guid,
      Email: email as string,
      PhoneNumber: phone as string,
      ServiceTime: serviceTime as string,
      BeenToCF: beenToCFB,
    };

    // Trigger the workflow for setting a reminder
    await launchRockWorkflow({
      workflowTypeId: '936',
      workflowName: 'Set a Reminder',
      body: formSubmission,
    });

    return { success: true };
  } catch (error) {
    logFormError('set-a-reminder', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
