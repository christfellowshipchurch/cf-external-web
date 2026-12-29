import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

import { RegisterLink } from '../components/register-link.component';
import { REGISTER_ANCHOR } from '../maxwell-mentorship.data';

const TOP_THRESHOLD = 24;
const DIRECTION_THRESHOLD = 6;

/** Fixed header: hides on scroll down, returns on scroll up. */
export function MentorshipHeader() {
  const [isHidden, setIsHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const { scrollY } = window;
      const delta = scrollY - lastScrollY.current;
      const isAtTop = scrollY < TOP_THRESHOLD;

      setIsScrolled(!isAtTop);
      if (isAtTop) {
        setIsHidden(false);
      } else if (Math.abs(delta) > DIRECTION_THRESHOLD) {
        setIsHidden(delta > 0);
      } else {
        return;
      }
      lastScrollY.current = scrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 bg-white transition duration-300 has-focus-visible:translate-y-0 motion-reduce:transition-none',
        isHidden && '-translate-y-[110%]',
        isScrolled && 'shadow-[0_6px_16px_rgba(0,79,113,.10)]',
      )}
    >
      <div className='mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-5 md:h-24 md:px-16'>
        <img
          src='/cf-logo-ocean.svg'
          alt='Christ Fellowship Church'
          width={103}
          height={44}
          className='h-12 w-auto'
        />
        <RegisterLink
          href={REGISTER_ANCHOR}
          className='px-6 py-2.5 text-base shadow-[0_6px_16px_rgba(0,79,113,.10)] md:px-8 md:text-lg'
        />
      </div>
    </header>
  );
}
