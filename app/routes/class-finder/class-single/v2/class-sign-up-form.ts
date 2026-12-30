/**
 * Field rules for the class sign-up form (CFDP-4702). Shared by the form, which
 * shows the messages, and the class page's action, which rejects the same input.
 */
import { validateEmail, validatePhoneNumber } from '~/lib/contact-fields';

/** In the order the form shows them. */
export const CLASS_SIGN_UP_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phoneNumber',
] as const;

export type ClassSignUpField = (typeof CLASS_SIGN_UP_FIELDS)[number];
export type ClassSignUpValues = Record<ClassSignUpField, string>;
export type ClassSignUpErrors = Partial<ClassSignUpValues>;

const EMAIL_MESSAGE = 'Add an email like name@email.com.';
/**
 * The design ends with ", or leave it blank". The phone stays required until
 * the classes team confirms that an email is enough to follow up.
 */
const PHONE_MESSAGE = 'Enter a 10-digit number.';

const VALIDATORS: Record<
  ClassSignUpField,
  (value: string) => string | undefined
> = {
  firstName: (value) => (value.trim() ? undefined : 'Add your first name.'),
  lastName: (value) => (value.trim() ? undefined : 'Add your last name.'),
  email: (value) =>
    validateEmail(value, { empty: EMAIL_MESSAGE, incomplete: EMAIL_MESSAGE }),
  phoneNumber: (value) =>
    validatePhoneNumber(value, {
      empty: PHONE_MESSAGE,
      tooShort: PHONE_MESSAGE,
      tooLong: PHONE_MESSAGE,
    }),
};

/** One message per field that needs fixing; empty when the form can be sent. */
export function validateClassSignUp(
  values: ClassSignUpValues,
): ClassSignUpErrors {
  const errors: ClassSignUpErrors = {};
  for (const field of CLASS_SIGN_UP_FIELDS) {
    const error = VALIDATORS[field](values[field]);
    if (error) errors[field] = error;
  }
  return errors;
}
