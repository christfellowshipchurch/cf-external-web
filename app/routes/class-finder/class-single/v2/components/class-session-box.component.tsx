import {
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router';

import { ClassInterestModal } from '~/components/modals/class-interest';
import {
  getCurrentPositionFromUserGesture,
  getGeolocationUserMessage,
} from '~/lib/browser-geolocation';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import {
  type LatLng,
  milesBetween,
  roundMiles,
} from '~/routes/group-finder/v2/components/campus-control.component';

import { type ClassCampus, getNearestCampus } from '../../../v2/class-campuses';
import { classCampusLabel } from '../../../v2/class-filter-chips';
import {
  type SessionBox,
  getNextDay,
  getNextLabel,
} from '../class-session-box';
import type { ClassSession } from '../class-sessions';
import { ClassSignUp, OCEAN_BUTTON } from './class-sign-up.component';
import { MenuSelect } from './menu-select.component';

const FOCUS_RING =
  'has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-ocean';
const TEXT_LINK =
  'text-left text-[15px] font-bold leading-[1.2] text-ocean transition-colors hover:text-navy';
const BIG_BUTTON = cn(OCEAN_BUTTON, 'h-[50px] w-full px-6 text-base');

const EYEBROWS: Record<SessionBox['kind'], string> = {
  pick: 'Find a session near you',
  'at-campus': 'Next session at your campus',
  elsewhere: 'Not offered at your campus right now',
  'on-demand': 'On demand',
  none: 'No current sessions available',
};

type SessionBoxProps = {
  box: SessionBox;
  sessionCount: number;
  isWorkshop: boolean;
  campus: string | null;
  campuses: ClassCampus[];
  onCampusChange: (campus: string) => void;
  /** Where the visitor is, once they share it. */
  location: LatLng | null;
  onLocationChange: (location: LatLng) => void;
  /** Goes up when the visitor picks a campus or changes the list. */
  choiceCount: RefObject<number>;
  /** Show every session in the list, or only the online ones, and go there. */
  onSeeSessions: (format: 'all' | 'online') => void;
  onDemandUrl: string;
  onDemandSummary: string;
  /** Rock's "I'm Interested" toggle for this class. */
  isInterestEnabled: boolean;
  classValueGuid: string;
  finderUrl: string;
  ref?: Ref<HTMLElement>;
};

/** The visitor's best next step, under the class summary (CFDP-4700). */
export function ClassSessionBox({ ref, ...props }: SessionBoxProps) {
  const { box, campus, sessionCount, isWorkshop, onSeeSessions } = props;
  const headingId = useId();
  const changeRef = useRef<HTMLSelectElement>(null);
  const [hasPicked, setHasPicked] = useState(false);

  // The control that had focus can go away with its version of the box.
  useEffect(() => {
    if (hasPicked) changeRef.current?.focus({ preventScroll: true });
  }, [hasPicked, campus]);

  const pickCampus = (name: string) => {
    setHasPicked(true);
    props.onCampusChange(name);
  };

  const headline = getHeadline(box, props);
  const noun = isWorkshop ? 'date' : 'session';

  return (
    <div>
      <section
        ref={ref}
        aria-labelledby={headingId}
        className='rounded-3xl border border-ocean bg-[#e6f4fa] p-5 min-[900px]:px-7 min-[900px]:py-6'
      >
        <p className='text-xs font-extrabold uppercase leading-[1.2] tracking-[1px] text-ocean'>
          {EYEBROWS[box.kind]}
        </p>
        {campus && (box.kind === 'at-campus' || box.kind === 'elsewhere') ? (
          <CampusLine
            {...props}
            campus={campus}
            session={box.kind === 'at-campus' ? box.session : null}
            onCampusChange={pickCampus}
            changeRef={changeRef}
          />
        ) : null}
        <h2
          id={headingId}
          className='mt-2 text-[22px] font-extrabold leading-[1.2]'
        >
          {headline}
        </h2>
        <BoxBody {...props} onCampusChange={pickCampus} />
        <p role='status' className='sr-only'>
          {hasPicked ? `${EYEBROWS[box.kind]}: ${headline}` : ''}
        </p>
      </section>
      {sessionCount > 0 ? (
        <SessionsLink
          onClick={() => onSeeSessions('all')}
          className={cn(
            TEXT_LINK,
            'mt-3.5 inline-flex items-center gap-[18px]',
          )}
        >
          {sessionCount === 1
            ? `See the ${noun}`
            : `See all ${sessionCount} ${noun}s`}
          <Icon name='arrowRight' size={17} color='currentColor' />
        </SessionsLink>
      ) : null}
    </div>
  );
}

function getHeadline(
  box: SessionBox,
  { isInterestEnabled }: SessionBoxProps,
): string {
  switch (box.kind) {
    case 'pick':
      return 'Where would you like to take it?';
    case 'at-campus':
      return getNextLabel(box.session);
    case 'elsewhere':
      return 'Other ways to take it';
    case 'on-demand':
      return 'Start anytime';
    case 'none':
      return isInterestEnabled
        ? 'Want to take this class?'
        : 'Looking for something else?';
  }
}

/** Goes to the list without adding to the history, which Back relies on. */
function SessionsLink({
  onClick,
  className,
  children,
}: {
  onClick: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <a
      href='#sessions'
      onClick={(event) => {
        event.preventDefault();
        onClick();
      }}
      className={className}
    >
      {children}
    </a>
  );
}

const toOptions = (campuses: ClassCampus[]) =>
  campuses
    .map(({ name }) => ({ value: name, label: classCampusLabel(name) }))
    .sort((a, b) => a.label.localeCompare(b.label));

/** "Palm Beach Gardens · 2.4 mi · Change" */
function CampusLine({
  campus,
  campuses,
  session,
  location,
  onCampusChange,
  changeRef,
}: Pick<SessionBoxProps, 'campuses' | 'location' | 'onCampusChange'> & {
  campus: string;
  /** The session at that campus, if there is one. */
  session: ClassSession | null;
  changeRef: Ref<HTMLSelectElement>;
}) {
  const miles =
    location && session?.geo
      ? roundMiles(milesBetween(location, session.geo))
      : null;
  return (
    <div className='mt-2 flex items-start gap-1.5 text-sm font-bold leading-[1.2]'>
      <Icon
        name='map'
        size={15}
        color='currentColor'
        className='mt-px shrink-0 self-start! text-ocean'
      />
      <p>
        {classCampusLabel(campus)}
        {miles === null ? '' : ` · ${miles} mi`}
        <span aria-hidden> ·</span>
      </p>
      <div
        className={cn(
          'relative ml-1 shrink-0 rounded-sm text-ocean transition-colors hover:text-navy',
          FOCUS_RING,
        )}
      >
        <span aria-hidden>Change</span>
        <MenuSelect
          ref={changeRef}
          label='Change campus'
          value={campus}
          options={toOptions(campuses)}
          onChange={(name) => name && onCampusChange(name)}
          className='-inset-x-2 -inset-y-3.5 w-[calc(100%+1rem)]'
        />
      </div>
    </div>
  );
}

const BODY_TEXT = 'mt-2 text-[15px] leading-[1.45] text-[#5e6670]';

function BoxBody(props: SessionBoxProps) {
  const {
    box,
    campus,
    isWorkshop,
    onSeeSessions,
    onDemandUrl,
    onDemandSummary,
    isInterestEnabled,
    classValueGuid,
    finderUrl,
  } = props;

  switch (box.kind) {
    case 'pick':
      return <CampusPicker {...props} hasOnline={box.hasOnline} />;

    case 'at-campus': {
      const { when, dates, language, next, campus: place } = box.session;
      return (
        <>
          <p className={BODY_TEXT}>
            {/* Without a next date, the headline already has the dates. */}
            {[when, next && dates, language].filter(Boolean).join(' · ')}
          </p>
          <div className='mt-[13px]'>
            <ClassSignUp
              session={box.session}
              place={classCampusLabel(place)}
              size='large'
            />
          </div>
        </>
      );
    }

    case 'elsewhere': {
      const { inPerson, isNearest, online } = box;
      return (
        <>
          <div className={BODY_TEXT}>
            {inPerson ? (
              <p>
                {isNearest ? 'Nearest' : 'Next'}:{' '}
                {classCampusLabel(inPerson.campus)}, {getNextDay(inPerson)}
              </p>
            ) : null}
            {online ? <p>Online: {getNextLabel(online)}</p> : null}
          </div>
          <SessionsLink
            onClick={() => onSeeSessions('all')}
            className={cn(BIG_BUTTON, 'mt-[13px]')}
          >
            {isWorkshop ? 'See all dates' : 'See all sessions'}
          </SessionsLink>
          {isInterestEnabled && campus ? (
            <ClassInterestModal classValueGuid={classValueGuid}>
              <button type='button' className={cn(TEXT_LINK, 'mt-2')}>
                I am interested in {classCampusLabel(campus)}
              </button>
            </ClassInterestModal>
          ) : null}
        </>
      );
    }

    case 'on-demand':
      return (
        <>
          {onDemandSummary ? (
            <p className={BODY_TEXT}>{onDemandSummary}</p>
          ) : null}
          <a href={onDemandUrl} className={cn(BIG_BUTTON, 'mt-[13px]')}>
            Register
          </a>
        </>
      );

    case 'none':
      return isInterestEnabled ? (
        <>
          <p className={BODY_TEXT}>
            Express your interest and we&apos;ll let you know when this class is
            offered at a campus near you or online.
          </p>
          <ClassInterestModal classValueGuid={classValueGuid}>
            <button type='button' className={cn(BIG_BUTTON, 'mt-[13px]')}>
              I am interested
            </button>
          </ClassInterestModal>
        </>
      ) : (
        <>
          <p className={BODY_TEXT}>
            This class isn&apos;t scheduled right now. Take a look at our other
            classes and workshops.
          </p>
          <Link to={finderUrl} className={cn(BIG_BUTTON, 'mt-[13px]')}>
            See other classes
          </Link>
        </>
      );
  }
}

function CampusPicker({
  campuses,
  hasOnline,
  onCampusChange,
  onLocationChange,
  choiceCount,
  onSeeSessions,
}: SessionBoxProps & { hasOnline: boolean }) {
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  useEffect(
    () => () => {
      choiceCount.current += 1;
    },
    [choiceCount],
  );

  const pickNearestCampus = () => {
    const choicesBefore = choiceCount.current;
    setIsLocating(true);
    setLocationError(null);
    getCurrentPositionFromUserGesture(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        onLocationChange(here);
        setIsLocating(false);
        if (choiceCount.current !== choicesBefore) return;
        const nearest = getNearestCampus(campuses, here);
        if (nearest) onCampusChange(nearest);
        else setLocationError('We couldn’t find a campus near you.');
      },
      (error) => {
        setIsLocating(false);
        setLocationError(getGeolocationUserMessage(error));
      },
    );
  };

  return (
    <>
      <div
        className={cn(
          'relative mt-2 flex h-[50px] items-center gap-2.5 rounded-full border border-[#ccc] bg-white px-[18px] transition-colors hover:border-ocean',
          FOCUS_RING,
        )}
      >
        <Icon
          name='map'
          size={20}
          color='currentColor'
          className='shrink-0 text-ocean'
        />
        <span aria-hidden className='flex-1 font-bold leading-[1.2]'>
          Choose a campus
        </span>
        <Icon
          name='chevronDown'
          size={20}
          color='currentColor'
          className='shrink-0 text-ocean'
        />
        <MenuSelect
          label='Choose a campus'
          anyLabel='Choose a campus'
          value={null}
          options={toOptions(campuses)}
          onChange={(name) => name && onCampusChange(name)}
          className='inset-0 size-full'
        />
      </div>
      <button
        type='button'
        onClick={pickNearestCampus}
        disabled={isLocating}
        className={cn(
          TEXT_LINK,
          'mt-2 flex items-center gap-1.5 disabled:opacity-60',
        )}
      >
        <Icon
          name='currentLocation'
          size={17}
          color='currentColor'
          className='shrink-0'
        />
        {isLocating ? 'Finding your location…' : 'Use my current location'}
      </button>
      {locationError ? (
        <p role='alert' className='mt-2 text-sm font-medium text-red-600'>
          {locationError} You can still pick a campus from the list.
        </p>
      ) : null}
      {hasOnline ? (
        <SessionsLink
          onClick={() => onSeeSessions('online')}
          className='mt-3.5 flex h-[39px] w-fit items-center gap-1.5 rounded-full border border-[#d9e2e8] bg-white px-[15px] text-[15px] font-semibold leading-[1.2] transition-colors hover:border-ocean'
        >
          <Icon name='globe' size={16} color='currentColor' />
          Online
        </SessionsLink>
      ) : null}
    </>
  );
}
