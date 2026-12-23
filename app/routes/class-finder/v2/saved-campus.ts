/**
 * The campus picked in the class finder, remembered for the next visit
 * (CFDP-4698). It's a cookie so a loader can use it for the first paint. It
 * only holds a campus name, never the visitor's location.
 */
const COOKIE_NAME = 'class_campus';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Set while the visitor is looking at every class although a campus is saved,
 * so coming back from a class page doesn't filter the list again. It runs out
 * after an hour, because phones can keep a session cookie for weeks.
 */
const PAUSED_COOKIE_NAME = 'class_campus_paused';
const ONE_HOUR_SECONDS = 60 * 60;

function writeCookie(name: string, value: string, maxAge: number) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
}

function readCookie(
  cookieHeader: string | null,
  cookieName: string,
): string | undefined {
  for (const part of cookieHeader?.split(';') ?? []) {
    const [name, value = ''] = part.trim().split('=');
    if (name !== cookieName) continue;
    try {
      return decodeURIComponent(value).trim() || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Browser only. For a campus the visitor picked, not one from a link. */
export function saveCampus(campus: string) {
  writeCookie(COOKIE_NAME, campus, ONE_YEAR_SECONDS);
  writeCookie(PAUSED_COOKIE_NAME, '', 0);
}

/** Browser only. Forgets the saved campus if it's one of those removed. */
export function forgetCampus(removed: string[]) {
  const saved = readSavedCampus(document.cookie);
  if (saved && removed.includes(saved)) writeCookie(COOKIE_NAME, '', 0);
}

/** Browser only. Keeps the saved campus, but not applied for now. */
export function pauseSavedCampus() {
  if (!readSavedCampus(document.cookie)) return;
  writeCookie(PAUSED_COOKIE_NAME, '1', ONE_HOUR_SECONDS);
}

/** The saved campus from a request's `Cookie` header, if any. */
export const readSavedCampus = (cookieHeader: string | null) =>
  readCookie(cookieHeader, COOKIE_NAME);

/** The saved campus, unless the visitor just chose to see every class. */
export const readCampusToApply = (cookieHeader: string | null) =>
  readCookie(cookieHeader, PAUSED_COOKIE_NAME)
    ? undefined
    : readSavedCampus(cookieHeader);
