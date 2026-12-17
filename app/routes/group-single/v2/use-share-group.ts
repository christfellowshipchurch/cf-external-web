import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import type { GroupFinderLang } from '~/routes/group-finder/v2/group-finder-copy';

/**
 * Share for the group detail and sent pages (CFDP-4606). Phones and tablets get
 * the native share sheet; desktops copy the link and set `copied` for the
 * "Link copied" message. Desktop Safari and Chrome on Windows also have
 * `navigator.share`, so a coarse pointer, not the API, decides.
 *
 * The link is the bare detail URL: the loader needs only the path, and the
 * query holds the sharer's search filters (`from`), which the link must not
 * carry. A Spanish page shares a Spanish link (CFDP-4667).
 */
export function useShareGroup(title: string, lang: GroupFinderLang = 'en') {
  const { pathname } = useLocation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const share = useCallback(async () => {
    const url = `${window.location.origin}${pathname}${lang === 'es' ? '?lang=es' : ''}`;
    if (
      typeof navigator.share === 'function' &&
      window.matchMedia?.('(pointer: coarse)').matches
    ) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the sheet is not a failure; anything else falls back to copying.
        // A DOMException, which is not always `instanceof Error`.
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return; // clipboard denied
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  }, [lang, pathname, title]);

  return { share, copied };
}
