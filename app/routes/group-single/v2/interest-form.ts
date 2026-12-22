/**
 * Field rules for the "I'm interested" form (CFDP-4604, Figma "Validation
 * rules"). Shared by the form, which shows the messages, and the detail page
 * action, which rejects anything the form would have.
 */
import {
  EMAIL_MESSAGES,
  PHONE_MESSAGES,
  validateEmail,
  validatePhoneNumber,
} from '~/lib/contact-fields';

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

/**
 * The field messages in English. The Spanish form passes its own from
 * `group-finder-copy.ts` (CFDP-4660); the rules stay the same.
 */
export const INTEREST_MESSAGES = {
  firstName: 'Please enter your first name.',
  lastName: 'Please enter your last name.',
  campus: 'Please choose a campus.',
  phone: PHONE_MESSAGES,
  email: EMAIL_MESSAGES,
};

export type InterestMessages = typeof INTEREST_MESSAGES;

export function validateInterestField(
  field: InterestField,
  raw: string,
  messages: InterestMessages = INTEREST_MESSAGES,
): string | undefined {
  const value = raw.trim();
  switch (field) {
    case 'firstName':
      return value ? undefined : messages.firstName;
    case 'lastName':
      return value ? undefined : messages.lastName;
    case 'phoneNumber':
      return validatePhoneNumber(value, messages.phone);
    case 'email':
      return validateEmail(value, messages.email);
    case 'campus':
      return value ? undefined : messages.campus;
  }
}

/**
 * The campus field's "I don't have one yet" value (CFDP-4691). The signup
 * action leaves the person's Rock campus as it is, since there's no campus
 * to set and one Rock already has shouldn't be cleared.
 */
export const NO_CAMPUS = 'none';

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

export function validateInterestForm(
  values: InterestValues,
  messages: InterestMessages = INTEREST_MESSAGES,
): InterestErrors {
  const errors: InterestErrors = {};
  for (const field of INTEREST_FIELDS) {
    const error = validateInterestField(field, values[field], messages);
    if (error) errors[field] = error;
  }
  return errors;
}
