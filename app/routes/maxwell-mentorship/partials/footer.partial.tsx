import { useCookieConsent } from '~/providers/cookie-consent-provider';

/** Replaces the site footer, so it keeps the privacy links that live there. */
export function MentorshipFooter() {
  const { openConsent } = useCookieConsent();

  return (
    <footer className='flex flex-col items-center justify-between gap-4 px-5 pb-8 text-center text-sm text-[#3D6B82] md:flex-row md:px-16 md:pb-10'>
      <img
        src='/cf-logo-ocean.svg'
        alt='Christ Fellowship Church'
        width={103}
        height={44}
        className='h-10 w-auto'
      />
      <div className='flex flex-col items-center gap-2 md:items-end'>
        <p>The Maxwell Mentorship Roundtable · Beginning February 2027</p>
        <div className='flex gap-4'>
          <a href='/privacy-policy' className='underline hover:text-navy'>
            Privacy Policy
          </a>
          <button
            type='button'
            onClick={openConsent}
            className='cursor-pointer underline hover:text-navy'
          >
            Cookie Settings
          </button>
        </div>
      </div>
    </footer>
  );
}
