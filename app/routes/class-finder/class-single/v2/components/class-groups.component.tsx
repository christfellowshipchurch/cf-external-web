import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { type GroupType, splitGroupTopics } from '~/routes/group-finder/types';
import { formatCardTime } from '~/routes/group-finder/v2/components/group-hit-v2.component';

import { classCampusLabel } from '../../../v2/class-filter-chips';

/** "Mon 7:30 PM ET". Leaves out whichever half Rock doesn't have. */
function formatGroupTime({
  meetingDay,
  meetingTime,
}: Pick<GroupType, 'meetingDay' | 'meetingTime'>): string {
  const day =
    !meetingDay || meetingDay === 'Not Specified'
      ? ''
      : meetingDay === 'Daily'
        ? meetingDay
        : meetingDay.slice(0, 3);
  const time = formatCardTime(meetingTime);
  // Rock also holds free text here, like "After service".
  return [day, /^\d/.test(time) ? `${time} ET` : time]
    .filter(Boolean)
    .join(' ');
}

function Badge({
  children,
  className = 'bg-[#f3f6f9] text-[#5e6670]',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'w-fit rounded-full px-2.5 py-1 text-[13px] font-semibold leading-[1.2]',
        className,
      )}
    >
      {children}
    </span>
  );
}

function ClassGroupCard({ group }: { group: GroupType }) {
  const time = formatGroupTime(group);
  const badges = [
    ...splitGroupTopics(group.topics),
    group.campusName ? classCampusLabel(group.campusName) : '',
  ].filter(Boolean);

  return (
    <Link
      to={`/group-finder/${group.groupGuid}`}
      className='flex h-full flex-col gap-2 rounded-3xl border border-[#d9e2e8] bg-white px-5 py-[18px] transition-colors hover:border-ocean'
    >
      {group.groupFor ? (
        <Badge className='bg-[#daeaf1] text-navy'>{group.groupFor}</Badge>
      ) : null}
      <h3 className='text-[19px] font-bold leading-[1.2] break-words'>
        {group.title}
      </h3>
      {time ? (
        <p className='flex items-center gap-1.5 text-sm leading-[1.35] text-[#5e6670]'>
          <Icon name='time' size={15} color='currentColor' />
          {time}
        </p>
      ) : null}
      {badges.length > 0 ? (
        <div className='flex flex-wrap gap-1.5'>
          {badges.map((badge) => (
            <Badge key={badge}>{badge}</Badge>
          ))}
        </div>
      ) : null}
      <span className='mt-auto flex items-center gap-3 text-[15px] font-bold leading-[1.2] text-ocean'>
        View group
        <Icon name='arrowRight' size={17} color='currentColor' />
      </span>
    </Link>
  );
}

/** Groups going through this class (CFDP-4699). Nothing when there are none. */
export function ClassGroups({ groups }: { groups: GroupType[] }) {
  if (groups.length === 0) return null;
  return (
    <section className='px-4 py-8 min-[900px]:px-12 min-[900px]:py-20'>
      <div className='mx-auto max-w-[1240px]'>
        <h2 className='text-[28px] font-extrabold leading-[1.2] tracking-[-0.01em] min-[900px]:text-[40px]'>
          Join a Group
        </h2>
        <ul className='mt-3.5 grid gap-3 min-[900px]:grid-cols-2 min-[900px]:gap-5'>
          {groups.map((group) => (
            <li
              key={group.objectID}
              className='min-w-0 min-[900px]:only:max-w-[520px]'
            >
              <ClassGroupCard group={group} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
