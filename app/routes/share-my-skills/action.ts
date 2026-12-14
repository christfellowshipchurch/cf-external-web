import { ActionFunction, data } from 'react-router';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { ShareMySkillsFormType } from './types';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = Object.fromEntries(await request.formData());

    const skillsInterestsValues: string = Object.keys(formData)
      .filter((key) => key.startsWith('skillsInterests_'))
      .map((key) => formData[key])
      .join(',');

    const { FirstName, LastName, EmailAddress, Campus1, PhoneNumber, Skills } =
      formData;

    const shareMySkillsSubmission: ShareMySkillsFormType = {
      FirstName: FirstName as string,
      LastName: LastName as string,
      EmailAddress: EmailAddress as string,
      Campus1: Campus1 as string,
      PhoneNumber: PhoneNumber as string,
      SkillsInterests: skillsInterestsValues,
      Skills: (Skills as string) ?? '',
      LaunchSource: 'app',
    };

    await launchRockWorkflow({
      workflowTypeId: '1874',
      workflowName: 'CFDP App Share My Skills',
      body: shareMySkillsSubmission,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    logFormError('share-my-skills', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
