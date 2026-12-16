/**
 * Field rules for the "I'm interested" form (CFDP-4604, Figma "Validation
 * rules"). Shared by the form, which shows the messages, and the detail page
 * action, which rejects anything the form would have.
 */
import { validateEmail, validatePhoneNumber } from '~/lib/contact-fields';

export const INTEREST_FIELDS = [
  'firstName',
  'lastName',
  'phoneNumber',
  'email',
  'campus',
] as const;

export type InterestField = (typeof INTEREST_FIELDS)[number];
export type InterestValues = Record<InterestField, string>;
export type InterestErrors = Partial<Record<InterestField, string>>;

export function validateInterestField(
  field: InterestField,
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
  }
}

/**
 * How the person wants leaders to reach them (CFDP-4630). Phone and email stay
 * required either way, since Rock matches the person on both.
 */
export const CONTACT_PREFERENCES = ['Text', 'Email'] as const;
export type ContactPreference = (typeof CONTACT_PREFERENCES)[number];

export const isContactPreference = (
  value: string,
): value is ContactPreference =>
  (CONTACT_PREFERENCES as readonly string[]).includes(value);

/** The longest "Anything you'd like them to know?" note Rock accepts from us. */
export const INTEREST_NOTE_MAX_LENGTH = 500;

export function validateInterestForm(values: InterestValues): InterestErrors {
  const errors: InterestErrors = {};
  for (const field of INTEREST_FIELDS) {
    const error = validateInterestField(field, values[field]);
    if (error) errors[field] = error;
  }
  return errors;
}
