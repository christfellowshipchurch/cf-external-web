import type { ActionFunction } from 'react-router';
import { FORM_ERROR_MESSAGE, logFormError } from '~/lib/.server/form-error';
import { joinLaunchReminderList } from './launch-list.server';

export const action: ActionFunction = async ({ request }) => {
  try {
    const formData = await request.formData();

    const FirstName = formData.get('FirstName')?.toString().trim();
    const LastName = formData.get('LastName')?.toString().trim();
    const EmailAddress = formData.get('EmailAddress')?.toString().trim();
    const PhoneNumber = formData.get('PhoneNumber')?.toString().trim();
    const Campus = formData.get('Campus')?.toString().trim();

    if (!FirstName || !LastName || !EmailAddress || !PhoneNumber || !Campus) {
      return Response.json(
        { error: 'Please fill in all required fields.' },
        { status: 400 },
      );
    }

    const { error } = await joinLaunchReminderList({
      campusGuid: Campus,
      person: {
        firstName: FirstName,
        lastName: LastName,
        email: EmailAddress,
        phoneNumber: PhoneNumber,
      },
    });
    if (error) return Response.json({ error }, { status: 400 });

    return Response.json({ success: true });
  } catch (error) {
    logFormError('group-finder-notify', error);
    return Response.json({ error: FORM_ERROR_MESSAGE }, { status: 400 });
  }
};
