/**
 * Phone and email rules for the Groups Finder 2.0 forms (Figma "Validation
 * rules"): I'm interested, Talk to our team and Remind me. Plain functions, so
 * a form can show the message and its action can reject the same input.
 */

/** The phone's digits, without a leading US country code. */
function phoneDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('1')
    ? digits.slice(1)
    : digits;
}

/** The phone messages in English. I'm interested passes Spanish ones (CFDP-4660). */
export const PHONE_MESSAGES = {
  empty: 'Please enter your phone number.',
  tooShort: 'That number looks too short. Check it and try again.',
  tooLong: 'That number looks too long. Check it and try again.',
};

/** The email messages in English. */
export const EMAIL_MESSAGES = {
  empty: 'Please enter your email.',
  incomplete: 'Add the rest of your email, like name@email.com.',
};

/** The message for a phone number that isn't 10 digits, else `undefined`. */
export function validatePhoneNumber(
  raw: string,
  messages: typeof PHONE_MESSAGES = PHONE_MESSAGES,
): string | undefined {
  const value = raw.trim();
  if (!value) return messages.empty;
  const digits = phoneDigits(value);
  if (digits.length < 10) return messages.tooShort;
  if (digits.length > 10) return messages.tooLong;
  return undefined;
}

/** The message for an email without an @ and a domain, else `undefined`. */
export function validateEmail(
  raw: string,
  messages: typeof EMAIL_MESSAGES = EMAIL_MESSAGES,
): string | undefined {
  const value = raw.trim();
  if (!value) return messages.empty;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ? undefined
    : messages.incomplete;
}

/** "(561) 555-0142" from any 10-digit US number; anything else as typed. */
export function formatPhoneNumber(value: string) {
  const digits = phoneDigits(value);
  return digits.length === 10
    ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    : value.trim();
}
