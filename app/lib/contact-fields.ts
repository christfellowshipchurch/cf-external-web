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

/** The message for a phone number that isn't 10 digits, else `undefined`. */
export function validatePhoneNumber(raw: string): string | undefined {
  const value = raw.trim();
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

/** The message for an email without an @ and a domain, else `undefined`. */
export function validateEmail(raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return 'Please enter your email.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ? undefined
    : 'Add the rest of your email, like name@email.com.';
}

/** "(561) 555-0142" from any 10-digit US number; anything else as typed. */
export function formatPhoneNumber(value: string) {
  const digits = phoneDigits(value);
  return digits.length === 10
    ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    : value.trim();
}
