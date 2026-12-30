import { cn } from '~/lib/utils';

import type { ClassSession } from '../class-sessions';
import { useClassSignUp } from './class-sign-up-sheet.component';

export const OCEAN_BUTTON =
  'flex items-center justify-center rounded-full bg-ocean font-bold leading-[1.2] text-white transition-colors hover:bg-navy';

const SIZES = {
  small: cn(OCEAN_BUTTON, 'h-[42px] shrink-0 px-[18px] text-[15px]'),
  /** Fills the session box. */
  large: cn(OCEAN_BUTTON, 'h-[50px] w-full px-6 text-base'),
};

/** Opens our form, or the session's own registration page. */
export function ClassSignUp({
  session,
  place,
  size = 'small',
}: {
  session: ClassSession;
  place: string;
  size?: keyof typeof SIZES;
}) {
  const openSignUp = useClassSignUp();
  const { registrationUrl, groupId, when } = session;
  // Says which session, for people who hear the buttons one by one.
  const label = (
    <>
      Sign up
      <span className='sr-only'>
        : {when}, {place}
      </span>
    </>
  );
  if (registrationUrl) {
    return (
      <a
        href={registrationUrl}
        target='_blank'
        rel='noopener noreferrer'
        className={SIZES[size]}
      >
        {label}
      </a>
    );
  }
  if (!groupId) return null;
  return (
    <button
      type='button'
      aria-haspopup='dialog'
      onClick={(event) => openSignUp(session, event.currentTarget)}
      className={SIZES[size]}
    >
      {label}
    </button>
  );
}
