/**
 * Field rules for the "I'm interested" form (CFDP-4604, Figma "Validation
 * rules"). Shared by the form, which shows the messages, and the detail page
 * action, which rejects anything the form would have.
 */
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

/** The phone's digits, without a leading US country code. */
function phoneDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('1')
    ? digits.slice(1)
    : digits;
}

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
    case 'phoneNumber': {
      if (!value) return 'Please enter your phone number.';
      const digits = phoneDigits(value);
      if (digits.length < 10) {
        return 'That number looks too short. Check it and try again.';
      }
      if (digits.length > 10) {
        return 'That number looks too long. Check it and try again.';
      }
      return undefined;
    }
    case 'email':
      if (!value) return 'Please enter your email.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        ? undefined
        : 'Add the rest of your email, like name@email.com.';
    case 'campus':
      return value ? undefined : 'Please choose a campus.';
  }
}

export function validateInterestForm(values: InterestValues): InterestErrors {
  const errors: InterestErrors = {};
  for (const field of INTEREST_FIELDS) {
    const error = validateInterestField(field, values[field]);
    if (error) errors[field] = error;
  }
  return errors;
}
