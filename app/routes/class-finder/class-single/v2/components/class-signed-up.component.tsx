import { type ComponentRef, useEffect, useRef } from 'react';
import { Link } from 'react-router';

import Icon from '~/primitives/icon';

import { getNextDay } from '../class-session-box';
import {
  type ClassSession,
  getNextTime,
  getSessionPlace,
} from '../class-sessions';

/**
 * "You're signed up!" (CFDP-4702). It replaces the class page at the same URL,
 * so nothing the person typed ends up in a link.
 *
 * Workflow 654 emails the address Rock already has for the person, which may
 * not be the one they typed, so the copy names no address. The design's "It's
 * saved in My Groups & Classes" is left out: My Groups doesn't list classes.
 */
export function ClassSignedUp({
  classTitle,
  session,
  finderUrl,
}: {
  classTitle: string;
  session: ClassSession;
  finderUrl: string;
}) {
  const headingRef = useRef<ComponentRef<'h1'>>(null);
  // The form closes and the page swaps, so move the view and focus to the news.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className='bg-white px-4 pb-14 pt-10 text-center text-[#0b2e44] min-[900px]:pb-[106px] min-[900px]:pt-20'>
      <div className='mx-auto flex max-w-[540px] flex-col items-center'>
        <span className='flex size-[72px] items-center justify-center rounded-full bg-[#2bb673] text-white'>
          <Icon name='check' size={36} color='currentColor' />
        </span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className='mt-3.5 text-[32px] font-extrabold leading-[1.1] outline-none'
        >
          You&rsquo;re signed up!
        </h1>
        <p className='mt-5 max-w-[325px] leading-[1.5] text-[#5e6670]'>
          {session.next ? `See you ${getNextDay(session)} for ` : 'See you at '}
          <strong className='font-bold'>{classTitle}</strong>.
        </p>
        <p className='mt-4 max-w-[325px] leading-[1.5] text-[#5e6670]'>
          You&rsquo;ll receive a confirmation email, and we&rsquo;ll follow up
          with details.
        </p>
        <div className='mt-6 flex w-full gap-3 rounded-[20px] bg-[#f3f6f9] p-5 text-left text-[15px] leading-[1.45]'>
          <span className='flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#daeaf1] text-ocean'>
            <Icon
              name={session.isOnline ? 'globe' : 'map'}
              size={19}
              color='currentColor'
            />
          </span>
          <div className='min-w-0'>
            <p className='font-bold'>
              {[getNextTime(session), getSessionPlace(session)]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p>
              {session.when} · {session.dates}
            </p>
          </div>
        </div>
        <Link
          to={finderUrl}
          className='mt-4 flex h-[50px] w-full items-center justify-center rounded-full bg-ocean font-bold leading-[1.2] text-white transition-colors hover:bg-navy'
        >
          Back to Classes and Workshops
        </Link>
      </div>
    </section>
  );
}
