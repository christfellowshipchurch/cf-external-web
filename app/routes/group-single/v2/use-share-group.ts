import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import {
  GROUP_FINDER_COPY,
  type GroupFinderLang,
} from '~/routes/group-finder/v2/group-finder-copy';

/** False when the browser blocks both ways of copying. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Embedded browsers and strict settings block the clipboard API but often
    // still allow the older copy command.
    const field = document.createElement('textarea');
    field.value = text;
    field.readOnly = true;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    const focused = document.activeElement as HTMLElement | null;
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      focused?.focus({ preventScroll: true });
    }
  }
}

/**
 * Share for the group detail and sent pages (CFDP-4606). Phones and tablets get
 * the native share sheet; desktops copy the link and set `copied` for the
 * "Link copied" message, or show the link to copy by hand when copying is
 * blocked. Desktop Safari and Chrome on Windows also have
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
    if (!(await copyText(url))) {
      window.prompt(GROUP_FINDER_COPY[lang].detail.copyLink, url);
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  }, [lang, pathname, title]);

  return { share, copied };
}
