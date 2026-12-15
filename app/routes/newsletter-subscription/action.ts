import { ActionFunction, data } from 'react-router';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { NewsletterSubscriptionFormType } from './types';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = Object.fromEntries(await request.formData());
    const { FirstName, LastName, PhoneNumber, EmailAddress, Campus } = formData;

    const newsletterSubscriptionSubmission: NewsletterSubscriptionFormType = {
      FirstName: FirstName as string,
      LastName: LastName as string,
      PhoneNumber: PhoneNumber as string,
      EmailAddress: EmailAddress as string,
      Campus: Campus as string,
      LaunchSource: 'app',
    };

    await launchRockWorkflow({
      workflowTypeId: '1202',
      workflowName: 'Newsletter Subscription',
      body: newsletterSubscriptionSubmission,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    logFormError('newsletter-subscription', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
