/** About groups: where Back goes when the visitor didn't come from another page on our site. */
export const GROUP_FINDER_BACK_FALLBACK = '/groups';

/**
 * The last in-app entry point, kept for this document only: a full page load
 * starts fresh, like `navigation-history`.
 */
let lastBackHref: string | null = null;

/** Test-only: module state outlives a test. */
export function resetGroupFinderBackHref(): void {
  lastBackHref = null;
}

/**
 * Same-site paths only, and never a finder or group detail page: a detail page
 * links back to the finder, so treating it as "where you came from" would
 * bounce the visitor between the two.
 */
function toBackHref(href: string | null): string | null {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return null;
  const [pathname] = href.split(/[?#]/);
  if (pathname === '/group-finder' || pathname.startsWith('/group-finder/')) {
    return null;
  }
  return href;
}

/**
 * The compact finder header's Back target (CFDP-4609): the previous page on our
 * site, else About groups. Someone who opened a shared link or came from a
 * search engine stays on the site instead of leaving it.
 *
 * `previousHref` is the in-app route this document navigated from
 * (`getPreviousNavigationHref`); `referrer` covers a full page load from
 * another page on our site, since site nav links are plain `<a>` tags.
 */
export function resolveGroupFinderBackHref(
  previousHref: string | null,
  referrer: string,
  origin: string,
): string {
  const fromHistory = toBackHref(previousHref);
  if (fromHistory) {
    lastBackHref = fromHistory;
    return fromHistory;
  }
  // Back from a group detail page: keep the entry point found on the way in.
  if (lastBackHref) return lastBackHref;

  if (referrer) {
    try {
      const url = new URL(referrer);
      if (url.origin === origin) {
        const fromReferrer = toBackHref(
          `${url.pathname}${url.search}${url.hash}`,
        );
        if (fromReferrer) return fromReferrer;
      }
    } catch {
      // Not a URL, so not a referrer.
    }
  }

  return GROUP_FINDER_BACK_FALLBACK;
}
