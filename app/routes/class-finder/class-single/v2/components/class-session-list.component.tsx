import { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import {
  type LatLng,
  milesBetween,
  roundMiles,
} from '~/routes/group-finder/v2/components/campus-control.component';

import { classCampusLabel } from '../../../v2/class-filter-chips';
import {
  type ClassSession,
  type SessionFilters,
  type SessionFormat,
  filterSessions,
  getSessionCampuses,
  getSessionLanguages,
} from '../class-sessions';
import { ClassSignUp } from './class-sign-up.component';
import { MenuSelect } from './menu-select.component';

/** Sessions shown before "Show {n} more sessions". */
const FIRST_SESSIONS = 4;

const FORMATS: { value: SessionFormat; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'in-person', label: 'In person' },
  { value: 'online', label: 'Online' },
];

const FOCUS_RING =
  'has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-ocean';

const sessionsLabel = (count: number) =>
  `${count} ${count === 1 ? 'session' : 'sessions'}`;

function SessionCard({
  session,
  location,
}: {
  session: ClassSession;
  location: LatLng | null;
}) {
  const { when, dates, campus, isOnline, geo, language } = session;
  const place = isOnline ? 'Online' : classCampusLabel(campus);
  const miles =
    location && geo ? roundMiles(milesBetween(location, geo)) : null;

  return (
    <div className='flex h-full flex-col gap-2.5 rounded-3xl bg-white p-[18px] shadow-[0_6px_16px_rgba(0,53,77,0.1)]'>
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          <h3 className='text-lg font-extrabold leading-[1.25]'>{when}</h3>
          <p className='text-sm leading-[1.2] text-[#5e6670]'>{dates}</p>
        </div>
        <ClassSignUp session={session} place={place} />
      </div>
      {place ? (
        <p className='flex items-center gap-1.5 text-sm font-bold leading-[1.35]'>
          <Icon
            name={isOnline ? 'globe' : 'map'}
            size={15}
            color='currentColor'
            className='shrink-0 text-ocean'
          />
          {miles === null ? place : `${place} · ${miles} mi`}
        </p>
      ) : null}
      <ul className='mt-auto flex flex-wrap gap-1.5 text-[13px] font-semibold leading-[1.2]'>
        {language ? (
          <li className='rounded-full bg-[#daeaf1] px-2.5 py-1 text-navy'>
            {language}
          </li>
        ) : null}
        <li className='rounded-full bg-[#f3f6f9] px-2.5 py-1 text-[#5e6670]'>
          {isOnline ? 'Online' : 'In Person'}
        </li>
      </ul>
    </div>
  );
}

/**
 * "Choose a session" (CFDP-4701). The page holds the filters, because the
 * session box changes them too.
 */
export function ClassSessionList({
  sessions,
  filters,
  onFiltersChange,
  location,
  isWorkshop,
}: {
  sessions: ClassSession[];
  filters: SessionFilters;
  onFiltersChange: (filters: SessionFilters) => void;
  /** Where the visitor is, once they share it. */
  location: LatLng | null;
  isWorkshop: boolean;
}) {
  const [showsAll, setShowsAll] = useState(false);
  const firstNewRef = useRef<HTMLDivElement>(null);

  // "Show more" goes away once it's used, so move focus to what it added.
  useEffect(() => {
    if (showsAll) firstNewRef.current?.focus({ preventScroll: true });
  }, [showsAll]);

  const changeFilters = (change: Partial<SessionFilters>) => {
    onFiltersChange({ ...filters, ...change });
    setShowsAll(false);
  };

  const matching = filterSessions(sessions, filters);
  const shown = showsAll ? matching : matching.slice(0, FIRST_SESSIONS);
  const hiddenCount = matching.length - shown.length;

  return (
    <section
      id='sessions'
      tabIndex={-1}
      className='outline-none min-[900px]:scroll-mt-20 bg-[#f3f6f9] px-4 py-8 min-[900px]:px-12 min-[900px]:py-[72px]'
    >
      <div className='mx-auto max-w-[1240px]'>
        <h2 className='text-[28px] font-extrabold leading-[1.2] tracking-[-0.01em] min-[900px]:text-[40px]'>
          {isWorkshop ? 'Choose a date' : 'Choose a session'}
        </h2>

        <div className='mt-3 flex flex-col gap-3 min-[900px]:mt-5 min-[900px]:flex-row min-[900px]:flex-wrap min-[900px]:items-center min-[900px]:gap-x-4'>
          <div
            className={cn(
              'relative flex h-[55px] items-center gap-2.5 rounded-full border border-[#ccc] bg-white px-[18px] transition-colors hover:border-ocean min-[900px]:w-[300px]',
              FOCUS_RING,
            )}
          >
            <Icon
              name='map'
              size={20}
              color='currentColor'
              className='shrink-0 text-ocean'
            />
            <span aria-hidden className='min-w-0 flex-1'>
              <span className='block text-[11px] font-extrabold uppercase leading-[1.2] tracking-[0.7px] text-[#5e6670]'>
                Campus
              </span>
              <span className='block truncate text-[15px] font-bold leading-[1.2]'>
                {filters.campus
                  ? classCampusLabel(filters.campus)
                  : 'All campuses'}
              </span>
            </span>
            <Icon
              name='chevronDown'
              size={20}
              color='currentColor'
              className='shrink-0 text-ocean'
            />
            <MenuSelect
              label='Campus'
              anyLabel='All campuses'
              value={filters.campus}
              options={getSessionCampuses(sessions).map((campus) => ({
                value: campus,
                label: classCampusLabel(campus),
              }))}
              onChange={(campus) => changeFilters({ campus })}
              className='inset-0 size-full'
            />
          </div>

          <div
            role='group'
            aria-label='Format'
            className='grid h-[52px] grid-cols-3 gap-1 rounded-full border border-[#d9e2e8] bg-white p-1 min-[900px]:w-[360px]'
          >
            {FORMATS.map(({ value, label }) => (
              <button
                key={value}
                type='button'
                aria-pressed={filters.format === value}
                onClick={() => changeFilters({ format: value })}
                className='rounded-full text-[15px] font-bold leading-[1.2] text-[#5e6670] transition-colors hover:bg-[#f3f6f9] aria-pressed:bg-navy aria-pressed:text-white'
              >
                {label}
              </button>
            ))}
          </div>

          <div className='flex flex-1 items-center justify-between gap-6 min-[900px]:justify-end'>
            <p
              aria-live='polite'
              className='text-sm font-semibold leading-[1.2] text-[#5e6670]'
            >
              {sessionsLabel(matching.length)}
            </p>
            <div
              className={cn(
                'relative flex items-center gap-3 rounded-sm text-[15px] font-bold leading-[1.2] text-ocean',
                FOCUS_RING,
              )}
            >
              <span aria-hidden>{filters.language ?? 'Any language'}</span>
              <Icon name='chevronDown' size={17} color='currentColor' />
              <MenuSelect
                label='Language'
                anyLabel='Any language'
                value={filters.language}
                options={getSessionLanguages(sessions).map((language) => ({
                  value: language,
                  label: language,
                }))}
                onChange={(language) => changeFilters({ language })}
                className='inset-x-0 -inset-y-3 w-full'
              />
            </div>
          </div>
        </div>

        {matching.length === 0 ? (
          <div className='mt-3 rounded-3xl bg-white px-[18px] py-8 text-center min-[900px]:mt-5'>
            <h3 className='text-lg font-extrabold leading-[1.25]'>
              No sessions match
            </h3>
            <p className='mt-1 text-[15px] leading-[1.4] text-[#5e6670]'>
              Try All campuses or another format.
            </p>
          </div>
        ) : (
          <ul className='mt-3 grid gap-3 min-[900px]:mt-5 min-[900px]:grid-cols-2 min-[900px]:gap-5'>
            {shown.map((session, index) => (
              <li key={session.id} className='min-w-0'>
                <div
                  ref={index === FIRST_SESSIONS ? firstNewRef : undefined}
                  tabIndex={index === FIRST_SESSIONS ? -1 : undefined}
                  className='h-full outline-none'
                >
                  <SessionCard session={session} location={location} />
                </div>
              </li>
            ))}
          </ul>
        )}

        {hiddenCount > 0 ? (
          <button
            type='button'
            onClick={() => setShowsAll(true)}
            className='mx-auto mt-3 flex h-[50px] w-full items-center justify-center rounded-full border border-ocean bg-white px-8 font-bold leading-[1.2] text-ocean transition-colors hover:bg-[#e6f4fa] min-[900px]:mt-5 min-[900px]:w-fit'
          >
            Show {hiddenCount} more {hiddenCount === 1 ? 'session' : 'sessions'}
          </button>
        ) : null}
      </div>
    </section>
  );
}
