/**
 * Field rules for the Groups Finder 2.0 Remind me form (CFDP-4645, Figma "Get
 * a heads-up"). Shared by the sheet, which shows the messages, and the action,
 * which rejects anything the sheet would have. Only the contact the person
 * picked (Text me or Email me) is checked and sent.
 */
import { validateEmail, validatePhoneNumber } from '~/lib/contact-fields';
import type { ContactPreference } from '~/routes/group-single/v2/interest-form';

export const REMIND_ME_FIELDS = [
  'firstName',
  'lastName',
  'phoneNumber',
  'email',
  'campus',
  'smsConsent',
] as const;

export type RemindMeField = (typeof REMIND_ME_FIELDS)[number];
export type RemindMeValues = Record<RemindMeField, string>;
export type RemindMeErrors = Partial<Record<RemindMeField, string>>;

/** The value a ticked SMS agreement sends. */
export const SMS_CONSENT_VALUE = 'yes';

/** The contact field a choice uses. */
export const contactFieldFor = (preference: ContactPreference) =>
  preference === 'Text' ? 'phoneNumber' : 'email';

export function validateRemindMeField(
  field: RemindMeField,
  raw: string,
): string | undefined {
  const value = raw.trim();
  switch (field) {
    case 'firstName':
      return value ? undefined : 'Please enter your first name.';
    case 'lastName':
      return value ? undefined : 'Please enter your last name.';
    case 'phoneNumber':
      return validatePhoneNumber(value);
    case 'email':
      return validateEmail(value);
    case 'campus':
      return value ? undefined : 'Please choose a campus.';
    case 'smsConsent':
      return value === SMS_CONSENT_VALUE
        ? undefined
        : 'Please agree to get text messages, or choose Email me.';
  }
}

export function validateRemindMeForm(
  values: RemindMeValues,
  preference: ContactPreference,
): RemindMeErrors {
  // Email me needs no phone and no SMS agreement; Text me needs no email.
  const unused: RemindMeField[] =
    preference === 'Text' ? ['email'] : ['phoneNumber', 'smsConsent'];
  const errors: RemindMeErrors = {};
  for (const field of REMIND_ME_FIELDS) {
    if (unused.includes(field)) continue;
    const error = validateRemindMeField(field, values[field]);
    if (error) errors[field] = error;
  }
  return errors;
}
