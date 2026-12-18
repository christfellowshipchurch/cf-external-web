import type { GroupFinderLang } from './group-finder-copy';

/**
 * The English · Español choice, remembered for the next visit (CFDP-4659).
 * The switch writes it; the loader reads it when `/group-finder` has no `lang`.
 * It only holds a language, so it is a preference cookie, not tracking.
 */
const COOKIE_NAME = 'group_finder_lang';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Call from the switch's click handler, before it navigates. */
export function rememberGroupFinderLang(lang: GroupFinderLang) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE_NAME}=${lang}; Max-Age=${ONE_YEAR_SECONDS}; Path=/; SameSite=Lax${secure}`;
}

/** The remembered language from a request's `Cookie` header, if any. */
export function readRememberedGroupFinderLang(
  cookieHeader: string | null,
): GroupFinderLang | undefined {
  for (const part of cookieHeader?.split(';') ?? []) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE_NAME && (value === 'es' || value === 'en')) {
      return value;
    }
  }
  return undefined;
}
