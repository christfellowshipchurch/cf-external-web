import { Link } from 'react-router';

import Icon from '~/primitives/icon';

// Same page as the finder's "Host a group" button until there's a dedicated
// form for registering a group that already meets.
const registerGroupUrl =
  '/volunteer/church/cdae1da5-cd92-4d77-bb19-55cdb6ebad27';

export function LeadAGroup() {
  return (
    <section className='content-padding pb-14 pt-6 md:pb-32 md:pt-16'>
      <div className='mx-auto flex max-w-screen-content flex-col gap-5 rounded-[20px] bg-navy px-5 py-7 text-white md:flex-row md:items-center md:justify-between md:gap-10 md:rounded-3xl md:px-12 md:py-14'>
        <div className='flex flex-col gap-2'>
          <p className='text-xs font-bold uppercase tracking-[0.12em] text-ocean-web'>
            For leaders
          </p>
          <h2 className='text-2xl font-extrabold leading-[1.2] md:text-[32px]'>
            Already lead a group?
          </h2>
          <p className='text-sm leading-[1.5] text-white/90 md:text-lg'>
            Register it so people can find it in the group finder.
          </p>
        </div>
        <Link
          to={registerGroupUrl}
          className='inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-7 text-base font-bold text-navy transition-colors hover:bg-[#e6f4fa] md:h-[52px] md:w-fit'
        >
          Register a group
          <Icon name='arrowRight' size={18} color='currentColor' />
        </Link>
      </div>
    </section>
  );
}
