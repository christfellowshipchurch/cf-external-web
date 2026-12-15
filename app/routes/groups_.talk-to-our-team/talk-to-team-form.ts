/**
 * Field rules for the Talk to our team form (CFDP-4633, Figma "Errors –
 * Mobile · Talk to our team"). Shared by the form, which shows the messages,
 * and the action, which rejects anything the form would have.
 */
import { validateEmail, validatePhoneNumber } from '~/lib/contact-fields';

export const TALK_TO_TEAM_FIELDS = [
  'firstName',
  'lastName',
  'contact',
  'campus',
  'hopingFor',
] as const;

export type TalkToTeamField = (typeof TALK_TO_TEAM_FIELDS)[number];
export type TalkToTeamValues = Record<TalkToTeamField, string>;
export type TalkToTeamErrors = Partial<Record<TalkToTeamField, string>>;

export const NAME_MAX_LENGTH = 50;
/** The longest an email address can be. */
export const CONTACT_MAX_LENGTH = 254;
export const HOPING_FOR_MAX_LENGTH = 1000;
/** The longest "What they searched for" line Rock gets from us. */
export const SEARCH_CONTEXT_MAX_LENGTH = 500;

const CONTACT_MISSING = 'Enter a phone number or email we can reach you at.';

/** An email when the value has an @, otherwise a phone number. */
export const isEmailContact = (value: string) => value.includes('@');

export function validateTalkToTeamField(
  field: TalkToTeamField,
  raw: string,
): string | undefined {
  const value = raw.trim();
  switch (field) {
    case 'firstName':
      return value ? undefined : 'Please enter your first name.';
    case 'lastName':
      return value ? undefined : 'Please enter your last name.';
    case 'contact':
      if (!value) return CONTACT_MISSING;
      if (isEmailContact(value)) return validateEmail(value);
      // Letters with no @ aren't a phone number or an email.
      if (!/\d/.test(value) || /[a-z]/i.test(value)) return CONTACT_MISSING;
      return validatePhoneNumber(value);
    case 'campus':
      return value ? undefined : 'Please choose a campus.';
    case 'hopingFor':
      return value
        ? undefined
        : 'Tell us a little about what you’re hoping for.';
  }
}

export function validateTalkToTeamForm(
  values: TalkToTeamValues,
): TalkToTeamErrors {
  const errors: TalkToTeamErrors = {};
  for (const field of TALK_TO_TEAM_FIELDS) {
    const error = validateTalkToTeamField(field, values[field]);
    if (error) errors[field] = error;
  }
  return errors;
}

/** How the chips join into workflow 419's SearchContext attribute. */
export const joinSearchContext = (chips: string[]) => chips.join(' · ');

export const TALK_TO_TEAM_PATH = '/groups/talk-to-our-team';

/** The page's URL; `from` (a finder URL) fills the search chips and Back link. */
export const talkToTeamHref = (from?: string) =>
  from
    ? `${TALK_TO_TEAM_PATH}?${new URLSearchParams({ from })}`
    : TALK_TO_TEAM_PATH;
