/**
 * The campus picked in the class finder, remembered for the next visit
 * (CFDP-4698). It's a cookie so a loader can use it for the first paint. It
 * only holds a campus name, never the visitor's location.
 */
const COOKIE_NAME = 'class_campus';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Browser only: call from a click handler. No campus forgets the saved one. */
export function saveCampus(campus: string | undefined) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  const maxAge = campus ? ONE_YEAR_SECONDS : 0;
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(campus ?? '')}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
}

/** The saved campus from a request's `Cookie` header, if any. */
export function readSavedCampus(
  cookieHeader: string | null,
): string | undefined {
  for (const part of cookieHeader?.split(';') ?? []) {
    const [name, value = ''] = part.trim().split('=');
    if (name !== COOKIE_NAME) continue;
    try {
      return decodeURIComponent(value).trim() || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}
