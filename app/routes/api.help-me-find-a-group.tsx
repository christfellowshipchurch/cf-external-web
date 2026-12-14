import { type ActionFunction, type LoaderFunction, data } from 'react-router';
import type { HelpMeFindAGroupFormType } from '~/components/modals/help-me-find-a-group/types';
import type {
  HelpMeFindAGroupLoaderReturnType,
  HubOption,
} from '~/components/modals/help-me-find-a-group/types';
import { fetchCampuses, type CampusOption } from '~/lib/.server/rock-campuses';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';

// People Group Type (CFDP-4062). Feeds the "Group Preference" attribute on
// workflow 419, submitted under the `Hub` key (the workflow attribute key is
// unchanged — only the Defined Type it references moved from 366 to 625).
const HUB_DEFINED_TYPE_ID = 625;

export const loader: LoaderFunction = async () => {
  try {
    const [campuses, hubs] = await Promise.all([
      fetchCampuses<CampusOption>({ active: true }, ['Name', 'Guid']),
      fetchDefinedValues<HubOption>({
        definedTypeId: HUB_DEFINED_TYPE_ID,
        activeOnly: true,
        orderBy: 'Order',
        fields: ['Guid', 'Value'],
      }),
    ]);

    const loaderData: HelpMeFindAGroupLoaderReturnType = {
      campuses,
      hubs,
    };

    return loaderData;
  } catch (error) {
    // A thrown loader error crashes the whole modal; the form shows `error` inline.
    console.error('[help-me-find-a-group] form options failed to load', error);
    return {
      error: 'We couldn’t load this form. Please try again in a moment.',
    };
  }
};

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = await request.formData();

    const FirstName = formData.get('FirstName')?.toString().trim();
    const LastName = formData.get('LastName')?.toString().trim();
    const EmailAddress = formData.get('EmailAddress')?.toString().trim();
    const PhoneNumber = formData.get('PhoneNumber')?.toString().trim();
    const Campus = formData.get('Campus')?.toString().trim();
    const Type = formData.get('Type')?.toString().trim();
    const Comments = formData.get('Comments')?.toString().trim();
    const hubGuids = formData.getAll('Hub').map(String).filter(Boolean);

    if (
      !FirstName ||
      !LastName ||
      !EmailAddress ||
      !PhoneNumber ||
      !Campus ||
      !Type
    ) {
      return data(
        { error: 'Please fill in all required fields.' },
        { status: 400 },
      );
    }

    if (hubGuids.length === 0) {
      return data(
        { error: 'Please select at least one area.' },
        { status: 400 },
      );
    }

    const submission: HelpMeFindAGroupFormType = {
      FirstName,
      LastName,
      EmailAddress,
      PhoneNumber,
      Campus,
      Type,
      Hub: hubGuids.join(','),
      LaunchSource: 'app',
      SendingFormName: 'CFDP App Help Me Find a Group',
    };

    if (Comments) {
      submission.Comments = Comments;
    }

    await launchRockWorkflow({
      workflowTypeId: '419',
      workflowName: 'Help Me Find a Group',
      body: submission,
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    logFormError('api.help-me-find-a-group', error);
    return data({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
