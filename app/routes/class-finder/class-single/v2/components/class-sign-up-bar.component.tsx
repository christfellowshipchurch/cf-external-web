import { type RefObject, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '~/lib/utils';

import { classCampusLabel } from '../../../v2/class-filter-chips';
import { getNextLabel } from '../class-session-box';
import type { ClassSession } from '../class-sessions';
import { ClassSignUp } from './class-sign-up.component';

/**
 * Phones: the session box's session, once the box has scrolled away (CFDP-4700).
 * It rests on the cookie banner while that shows. It stays mounted when hidden,
 * so its sign-up form can't close when the page moves behind it.
 */
export function ClassSignUpBar({
  session,
  boxRef,
}: {
  session: ClassSession;
  boxRef: RefObject<HTMLElement | null>;
}) {
  const [isMounted, setIsMounted] = useState(false);
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setIsShown(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      // Everything below the screen counts as on it. Otherwise a jump from above
      // the box to below it, like "See all", isn't reported.
      { rootMargin: '0px 0px 100000px 0px' },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [boxRef]);

  if (!isMounted) return null;
  const place = classCampusLabel(session.campus);
  // In `body`, so an ancestor with a transform can't trap `position: fixed`.
  return createPortal(
    <div
      data-testid='sign-up-bar'
      inert={!isShown}
      className={cn(
        'fixed inset-x-0 bottom-[var(--cookie-banner-height,0px)] z-30 flex items-center justify-between gap-4 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-3 text-[#0b2e44] shadow-[0_-6px_18px_rgba(11,46,68,0.1)] transition-[bottom,translate,visibility] duration-300 ease-in-out motion-reduce:transition-none min-[900px]:hidden',
        !isShown && 'invisible translate-y-full',
      )}
    >
      <div className='min-w-0'>
        <p className='text-[15px] font-extrabold leading-[1.2]'>
          {getNextLabel(session)}
        </p>
        <p className='truncate text-[13px] leading-[1.2] text-[#5e6670]'>
          {place}
        </p>
      </div>
      <ClassSignUp session={session} place={place} />
    </div>,
    document.body,
  );
}
