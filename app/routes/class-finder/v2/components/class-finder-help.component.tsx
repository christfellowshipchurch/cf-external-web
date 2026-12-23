import { Link, useLocation } from 'react-router';

import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';

/** No-results message (CFDP-4696). */
export function ClassFinderNoResults({
  onClearFilters,
}: {
  onClearFilters: () => void;
}) {
  return (
    <div className='flex flex-col items-center rounded-3xl bg-white p-6 text-center'>
      <h2 className='text-lg font-bold leading-[1.2] text-[#0b2e44]'>
        No classes match yet
      </h2>
      <p className='mt-2.5 max-w-[305px] text-[15px] leading-[1.45] text-[#5e6670] min-[900px]:max-w-none'>
        Try another campus or topic, or take a class online or on demand.
      </p>
      <button
        type='button'
        onClick={onClearFilters}
        className='mt-2.5 h-[50px] rounded-full border border-ocean bg-white px-[22px] text-base font-bold text-ocean transition-colors hover:bg-[#e6f4fa]'
      >
        Clear filters
      </button>
    </div>
  );
}

/**
 * Help box at the end of the list (CFDP-4696). Contact us passes this search
 * along, so the form's Back link returns to it.
 */
export function ClassFinderHelpBox() {
  const { pathname, search } = useLocation();
  return (
    <div className='flex flex-col gap-4 rounded-3xl bg-navy p-[22px] min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between min-[900px]:px-10 min-[900px]:py-8'>
      <div className='flex flex-col gap-2 min-[900px]:gap-3'>
        <h2 className='text-xl font-bold leading-[1.2] text-white min-[900px]:text-2xl'>
          Need help finding a group or class?
        </h2>
        <p className='text-[15px] leading-[1.2] text-[#d6e7ef]'>
          Call{' '}
          <a href='tel:5617997600' className='hover:underline'>
            (561) 799-7600
          </a>{' '}
          or email{' '}
          <a
            href='mailto:hello@christfellowship.church'
            className='hover:underline'
          >
            hello@christfellowship.church
          </a>
          .
        </p>
      </div>
      <Link
        to={talkToTeamHref(pathname + search)}
        className='flex h-[50px] shrink-0 items-center justify-center rounded-full bg-white px-[22px] text-base font-bold text-[#0b2e44] transition-colors hover:bg-[#e6f4fa]'
      >
        Contact us
      </Link>
    </div>
  );
}
