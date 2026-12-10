import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { cn } from '~/lib/utils';
import { Button } from '~/primitives/button/button.primitive';

/**
 * The banner's height while it shows, set on `<html>` so fixed bottom bars
 * (the group detail interest bar) can sit above it instead of under it.
 */
const HEIGHT_VAR = '--cookie-banner-height';

/** Matches `duration-300` on the banner and the group detail interest bar. */
const SLIDE_MS = 300;

interface CookieConsentProps {
  isVisible: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function CookieConsent({
  isVisible,
  onAccept,
  onDecline,
}: CookieConsentProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Stays mounted while it slides out after a choice.
  const [isMounted, setIsMounted] = useState(isVisible);
  const [isOnScreen, setIsOnScreen] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setIsMounted(true);
      return;
    }
    setIsOnScreen(false);
    const timer = setTimeout(() => setIsMounted(false), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [isVisible]);

  // Slide in, and publish the height until a choice is made. Clearing it
  // then lets bars resting on the banner slide down alongside it.
  useEffect(() => {
    const banner = ref.current;
    if (!banner || !isVisible) return;
    const frame = requestAnimationFrame(() => setIsOnScreen(true));
    const root = document.documentElement;
    const observer = new ResizeObserver(() =>
      root.style.setProperty(HEIGHT_VAR, `${banner.offsetHeight}px`),
    );
    observer.observe(banner);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      root.style.removeProperty(HEIGHT_VAR);
    };
  }, [isVisible, isMounted]);

  if (!isMounted) return null;

  return (
    <div
      ref={ref}
      role='dialog'
      aria-labelledby='cookie-consent-title'
      inert={!isVisible}
      className={cn(
        'fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg transition-transform duration-300 ease-in-out motion-reduce:transition-none z-50',
        isOnScreen ? 'translate-y-0' : 'translate-y-full',
      )}
    >
      <div className='max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8'>
        <div className='flex flex-col sm:flex-row items-center justify-between gap-4'>
          <div className='flex-1'>
            <h2
              id='cookie-consent-title'
              className='text-base font-semibold text-gray-900'
            >
              Cookie Settings
            </h2>
            <p className='mt-1 text-sm text-gray-600'>
              We use optional analytics cookies to understand how our website is
              used and improve your experience. You can allow or reject
              analytics cookies. Necessary site features will continue to work
              either way.{' '}
              <Link
                to='/privacy-policy'
                className='underline text-ocean hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ocean'
              >
                Learn more in our Privacy Policy.
              </Link>
            </p>
          </div>
          <div className='flex gap-3'>
            <Button onClick={onDecline} intent='secondary' size='sm'>
              Reject analytics
            </Button>
            <Button onClick={onAccept} intent='secondary' size='sm'>
              Allow analytics
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
