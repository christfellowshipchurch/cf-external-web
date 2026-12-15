import { ActionFunction, data } from 'react-router';
import { buildConnectCardSubmission } from './build-submission';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = Object.fromEntries(await request.formData());
    const submission = buildConnectCardSubmission(formData);
    // --- Live Rock submission ---
    await launchRockWorkflow({
      workflowTypeId: submission.workflowTypeId,
      workflowName: submission.workflowName,
      body: submission.body,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    logFormError('connect-card', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
