import { Link, useLocation } from 'react-router';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';
import { useGroupFinderCopy } from '../group-finder-copy';

/** Links to Talk to our team, passing this search so the form can include it. */
function TalkToOurTeamButton({ className }: { className?: string }) {
  const { pathname, search } = useLocation();
  const copy = useGroupFinderCopy();
  return (
    <Link
      to={talkToTeamHref(pathname + search)}
      className={cn(
        'inline-flex h-[52px] items-center justify-center gap-2 rounded-[10px] bg-ocean px-[26px] text-base font-bold leading-[1.3] text-white transition-colors hover:bg-navy',
        className,
      )}
    >
      {copy.noResults.talkToTeam}
      <Icon name='arrowRight' size={18} color='white' />
    </Link>
  );
}

/** Stand-in for the team faces until real groups-team photos are supplied. */
function GroupsTeamAvatar() {
  return (
    <span className='flex size-[52px] shrink-0 items-center justify-center rounded-full border-[3px] border-white bg-[#e6f4fa] text-ocean'>
      <Icon name='group' size={26} color='currentColor' />
    </span>
  );
}

/**
 * Empty state for a search or filter combo with no hits (CFDP-4689, from the
 * prototype; Figma's "Search – no results" copy is older): the message
 * first, with "Adjust filters", then "We can help you look" with the Talk to
 * our team card ("Search – Desktop · no results", Figma 3604-4835).
 */
export function GroupFinderNoResults({
  query,
  onAdjustFilters,
}: {
  query?: string;
  onAdjustFilters: () => void;
}) {
  const copy = useGroupFinderCopy();
  const trimmedQuery = query?.trim();

  return (
    <div className='flex flex-col gap-6 md:gap-10'>
      <div className='flex flex-col items-center gap-2.5 px-2 pt-4 text-center md:flex-row md:gap-6 md:px-0 md:pt-0 md:text-left'>
        <span className='flex size-[88px] shrink-0 items-center justify-center rounded-full bg-[#e6f4fa] text-ocean md:size-24'>
          <Icon name='search' size={44} color='currentColor' />
        </span>
        <div className='flex flex-col gap-1.5 md:flex-1'>
          <h2 className='text-2xl font-extrabold leading-[1.2] text-[#0b2e44] md:text-4xl md:leading-[1.15]'>
            {trimmedQuery
              ? copy.noResults.forQuery(trimmedQuery)
              : copy.noResults.forFilters}
          </h2>
          <p className='text-base leading-[1.45] text-[#5e6670] md:text-lg md:leading-[1.3]'>
            {trimmedQuery
              ? copy.noResults.checkSpelling
              : copy.noResults.tryAnother}
          </p>
        </div>
        <button
          type='button'
          onClick={onAdjustFilters}
          className='mt-2 h-12 shrink-0 rounded-[10px] border-[1.5px] border-ocean bg-white px-6 text-base font-bold leading-[1.3] text-ocean transition-colors hover:bg-[#e6f4fa] md:mt-0'
        >
          {copy.results.adjustFilters}
        </button>
      </div>

      {/* "No-fit help" (Figma 3604-4951) with the ticket's newer copy. */}
      <div className='flex flex-col gap-3.5 rounded-[20px] bg-[#e6f4fa] px-4 pb-4 pt-6 md:px-7 md:pb-7'>
        <h3 className='text-[22px] font-extrabold leading-[1.2] text-[#0b2e44] md:text-[28px]'>
          {copy.noResults.letUsHelp}
        </h3>
        <div className='flex flex-col gap-3 rounded-2xl bg-white p-5 drop-shadow-[0px_10px_12px_rgba(0,51,77,0.1)]'>
          <div className='flex items-center gap-3'>
            <GroupsTeamAvatar />
            <div className='flex flex-col gap-px leading-[1.3]'>
              <p className='text-sm font-bold text-ocean'>
                {copy.noResults.team}
              </p>
              <p className='text-[13px] text-[#5e6670]'>
                {copy.noResults.replies}
              </p>
            </div>
          </div>
          <p className='text-[22px] font-extrabold leading-[1.2] text-[#0b2e44]'>
            {copy.noResults.talkToTeam}
          </p>
          <p className='text-[15px] leading-[1.45] text-[#5e6670]'>
            {copy.noResults.letUsHelpBody}
          </p>
          <TalkToOurTeamButton className='w-full md:w-fit' />
        </div>
      </div>
    </div>
  );
}

/** "Not finding the right fit?" strip shown under the results. */
export function GroupFinderHelpStrip() {
  const copy = useGroupFinderCopy();
  return (
    <div className='flex flex-col items-start gap-4 rounded-[20px] bg-[#e6f4fa] p-5 md:flex-row md:items-center md:gap-6 md:px-7'>
      <GroupsTeamAvatar />
      <div className='flex flex-col gap-1 md:flex-1'>
        <p className='text-[22px] font-extrabold leading-[1.2] text-[#0b2e44]'>
          {copy.noResults.notFinding}
        </p>
        <p className='text-[15px] leading-[1.45] text-[#5e6670]'>
          {copy.noResults.talkToTeamBody}
        </p>
      </div>
      <TalkToOurTeamButton className='w-full shrink-0 md:w-fit' />
    </div>
  );
}
