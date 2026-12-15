import { ActionFunction, data } from 'react-router';
import { PrayerRequestFormType } from './types';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = Object.fromEntries(await request.formData());

    const {
      FirstName,
      LastName,
      Email,
      MobilePhone,
      Campus,
      Request,
      FollowUp,
    } = formData;

    const prayerRequestSubmission: PrayerRequestFormType = {
      FirstName: FirstName as string,
      LastName: LastName as string,
      Email: Email as string,
      MobilePhone: MobilePhone as string,
      Campus: Campus as string,
      Request: Request as string,
      LaunchSource: 'app',
      SendingFormName: 'CFDP App Prayer Request',
    };

    if (FollowUp) {
      prayerRequestSubmission.FollowUp = FollowUp as string;
    }

    await launchRockWorkflow({
      workflowTypeId: '348',
      workflowName: 'CFDP App Prayer Request',
      body: prayerRequestSubmission,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    logFormError('prayer-request', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
