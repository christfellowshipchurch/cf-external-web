import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useLoaderData,
  useLocation,
  useSearchParams,
} from 'react-router';

import { VideoModal } from '~/components/modals/video-modal';
import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import { toPublicRockUrl } from '~/lib/rock-config';
import type { ButtonProps } from '~/primitives/button/button.primitive';
import Icon from '~/primitives/icon';
import type { LatLng } from '~/routes/group-finder/v2/components/campus-control.component';
import { useShareGroup } from '~/routes/group-single/v2/use-share-group';

import { getClassFinderBackUrl } from '../../class-finder-back-url';
import { saveCampus } from '../../v2/saved-campus';
import { ClassNotFound } from '../class-single-page';
import {
  CLASS_SINGLE_FILTER_PARAMS,
  parseClassSingleUrlState,
} from '../class-single-url-state';
import OnDemandCard from '../components/on-demand-card.component';
import type { LoaderReturnType } from '../loader';
import {
  getBoxCampuses,
  getSessionBox,
  getStartingCampus,
} from './class-session-box';
import {
  NO_SESSION_FILTERS,
  type SessionFilters,
  getStartingFilters,
} from './class-sessions';
import { type ClassSummaryItem, getClassSummary } from './class-summary';
import { ClassFAQV2 } from './components/class-faq-v2.component';
import { ClassGroups } from './components/class-groups.component';
import { ClassSessionBox } from './components/class-session-box.component';
import { ClassSessionList } from './components/class-session-list.component';
import { ClassSignUpBar } from './components/class-sign-up-bar.component';
import { ClassSignUpProvider } from './components/class-sign-up-sheet.component';

const EYEBROW =
  'text-[13px] font-extrabold uppercase leading-[1.2] tracking-[0.8px]';
/** Round buttons on the photo, on phones. */
const FLOATING_BUTTON =
  'flex size-11 items-center justify-center rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.2)]';
const PILL_BUTTON =
  'flex items-center gap-2 rounded-full border border-[#d9e2e8] bg-white py-[11px] pl-3.5 pr-[22px] text-[15px] font-bold leading-[1.2] transition-colors hover:bg-[#f3f6f9]';

const BACK_LABEL = 'Back to Classes and Workshops';

const SUMMARY_ICONS: Record<ClassSummaryItem['label'], keyof typeof icons> = {
  Topic: 'book',
  Format: 'map',
  Language: 'globe',
  Locations: 'church',
};

/** Opens the trailer. `VideoModal` sends its own look and label; this has the design's. */
function TrailerButton({
  intent: _intent,
  className: _className,
  children: _children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type='button'
      className='absolute bottom-[18px] left-4 flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm font-bold leading-[1.2] shadow-[0_2px_4px_rgba(0,0,0,0.2)] transition-colors hover:bg-[#e6f4fa] min-[900px]:bottom-5 min-[900px]:left-5'
    >
      <span className='flex size-[30px] items-center justify-center rounded-full bg-ocean text-white'>
        <Icon name='play' size={20} color='currentColor' />
      </span>
      Class Trailer
    </button>
  );
}

function ClassSummaryBox({ items }: { items: ClassSummaryItem[] }) {
  if (items.length === 0) return null;
  return (
    <dl className='grid grid-cols-2 gap-x-4 rounded-3xl bg-[#f3f6f9] px-4 py-1 min-[1200px]:grid-cols-4'>
      {items.map(({ label, value }) => (
        <div
          key={label}
          className='border-[#dde3e8] py-3.5 [&:nth-child(n+3)]:border-t min-[1200px]:[&:nth-child(n+3)]:border-t-0'
        >
          <dt className='text-[11px] font-extrabold uppercase leading-[1.2] tracking-[0.9px] text-[#5e6670]'>
            <span className='mb-1.5 flex size-[30px] items-center justify-center rounded-full bg-[#daeaf1] text-navy'>
              <Icon
                name={SUMMARY_ICONS[label]}
                size={16}
                color='currentColor'
              />
            </span>
            {label}
          </dt>
          <dd className='mt-[7px] text-[15px] font-bold leading-[1.3]'>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The location shared in the finder, which its class cards pass along. */
function readSharedLocation(state: unknown): LatLng | null {
  const location = (state as { location?: Partial<LatLng> | null } | null)
    ?.location;
  return typeof location?.lat === 'number' && typeof location.lng === 'number'
    ? { lat: location.lat, lng: location.lng }
    : null;
}

function ClassSingleV2Content() {
  const {
    heroTitle,
    heroSummary,
    heroCoverImageUri,
    classTrailer,
    discussionGuideUrl,
    onDemandUrl,
    groupHits,
    isWorkshop,
    classTopic,
    classFacts,
    sessions,
    savedCampus,
    campuses,
    onDemandSummary,
    isInterestEnabled,
    classDefinedValueGuid,
  } = useLoaderData<LoaderReturnType>();
  // Kept from arrival, whatever later changes the URL or its state.
  const { state } = useLocation();
  const [backUrl] = useState(() => getClassFinderBackUrl(state));
  const { share, copied } = useShareGroup(heroTitle);
  const shareLabel = copied ? 'Link copied' : 'Share';
  const hasPhotoArea = Boolean(heroCoverImageUri || classTrailer);

  // The link and the cookie, which the server sees too, so nothing changes
  // after the first paint.
  const [searchParams, setSearchParams] = useSearchParams();
  const [linkFilters] = useState(
    () => parseClassSingleUrlState(searchParams).refinementList,
  );
  const boxCampuses = getBoxCampuses(campuses, sessions);
  const [campus, setCampus] = useState(() =>
    getStartingCampus(boxCampuses, linkFilters?.campus, savedCampus),
  );
  const [sessionFilters, setSessionFilters] = useState(() =>
    getStartingFilters(sessions, linkFilters, savedCampus),
  );
  // After the first paint: the server can't see this state when a page reloads.
  const [location, setLocation] = useState<LatLng | null>(null);
  useEffect(
    () => setLocation((current) => current ?? readSharedLocation(state)),
    [state],
  );

  const box = getSessionBox({
    sessions,
    // Null means the index has no sessions for the class.
    availability: classFacts === null ? 'none' : classFacts?.availability,
    hasOnDemandLink: Boolean(onDemandUrl),
    campus,
    campuses: boxCampuses,
    location,
  });
  const boxRef = useRef<HTMLElement>(null);

  // Goes up with every choice, so a slow location can't undo a newer one.
  const choiceCount = useRef(0);
  const changeFilters = (filters: SessionFilters) => {
    choiceCount.current += 1;
    setSessionFilters(filters);
  };

  const changeCampus = (name: string) => {
    setCampus(name);
    saveCampus(name);
    // All campuses when the class doesn't meet there.
    changeFilters(getStartingFilters(sessions, {}, name));
    // On a reload, the link's filters would win over the campus just picked.
    if (CLASS_SINGLE_FILTER_PARAMS.some((param) => searchParams.has(param))) {
      setSearchParams(
        (params) => {
          CLASS_SINGLE_FILTER_PARAMS.forEach((param) => params.delete(param));
          return params;
        },
        { replace: true, preventScrollReset: true, state },
      );
    }
  };

  const seeSessions = (format: 'all' | 'online') => {
    changeFilters({ ...NO_SESSION_FILTERS, format });
    const list = document.getElementById('sessions');
    list?.scrollIntoView();
    list?.focus({ preventScroll: true });
  };

  return (
    <div className='flex flex-col bg-white text-[#0b2e44]'>
      {copied ? (
        <p
          role='status'
          className='pointer-events-none fixed bottom-[calc(2rem+var(--cookie-banner-height,0px))] left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#0b2e44] px-4 py-2 text-sm font-semibold text-white shadow-md'
        >
          Link copied
        </p>
      ) : null}

      <section className='min-[900px]:px-12'>
        <div className='relative mx-auto max-w-[1240px]'>
          <div className='absolute inset-x-4 top-4 z-10 flex justify-between min-[900px]:hidden'>
            <Link
              to={backUrl}
              aria-label={BACK_LABEL}
              className={FLOATING_BUTTON}
            >
              <Icon name='chevronLeft' size={21} color='currentColor' />
            </Link>
            <button
              type='button'
              onClick={() => void share()}
              aria-label={shareLabel}
              className={FLOATING_BUTTON}
            >
              <Icon name='shareArrow' size={21} color='currentColor' />
            </button>
          </div>
          <div className='hidden justify-between py-6 min-[900px]:flex'>
            <Link to={backUrl} className={PILL_BUTTON}>
              <Icon name='chevronLeft' size={18} color='currentColor' />
              {BACK_LABEL}
            </Link>
            <button
              type='button'
              onClick={() => void share()}
              className={PILL_BUTTON}
            >
              <Icon name='shareArrow' size={18} color='currentColor' />
              {shareLabel}
            </button>
          </div>

          <div
            className={cn(
              'min-[900px]:grid min-[900px]:items-start min-[900px]:gap-10 min-[900px]:pb-16 min-[1200px]:gap-[72px]',
              hasPhotoArea &&
                'min-[900px]:grid-cols-[minmax(0,648fr)_minmax(0,520fr)]',
            )}
          >
            {hasPhotoArea ? (
              <div className='relative aspect-[5/4] max-h-[420px] w-full overflow-hidden rounded-b-[32px] bg-[#daeaf1] min-[900px]:order-2 min-[900px]:mt-4 min-[900px]:aspect-[13/10] min-[900px]:rounded-[32px]'>
                {heroCoverImageUri ? (
                  <img
                    src={heroCoverImageUri}
                    alt=''
                    className='size-full object-cover'
                  />
                ) : null}
                {classTrailer ? (
                  <VideoModal
                    wistiaId={classTrailer}
                    ModalButton={TrailerButton}
                    videoClassName='w-full h-full rounded-lg'
                  />
                ) : null}
              </div>
            ) : (
              // Room for the floating Back and Share buttons.
              <div className='h-[76px] min-[900px]:hidden' />
            )}

            <div className='flex min-w-0 flex-col px-4 pb-8 pt-[22px] min-[900px]:p-0'>
              {classTopic || isWorkshop ? (
                <p className={cn(EYEBROW, 'mb-1.5 text-ocean')}>
                  {[classTopic, isWorkshop && 'Workshop']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
              <h1 className='text-[34px] font-extrabold leading-[1.08] tracking-[-0.02em] break-words min-[900px]:text-[48px] min-[1200px]:text-[60px]'>
                {heroTitle}
              </h1>
              {heroSummary ? (
                <>
                  <h2 className={cn(EYEBROW, 'mt-[18px] text-[#5e6670]')}>
                    What to Expect
                  </h2>
                  <p className='mt-2.5 whitespace-pre-line text-[17px] leading-[1.5] text-[#5e6670] min-[900px]:text-[19px]'>
                    {heroSummary}
                  </p>
                </>
              ) : null}
              {discussionGuideUrl ? (
                <a
                  href={discussionGuideUrl}
                  className={cn(PILL_BUTTON, 'mt-4 w-fit pl-[22px]')}
                >
                  Discussion Guide
                </a>
              ) : null}
              <div className='mt-4'>
                <ClassSummaryBox
                  items={getClassSummary({
                    topic: classTopic,
                    isWorkshop,
                    facts: classFacts,
                    hasOnDemandLink: Boolean(onDemandUrl),
                  })}
                />
              </div>
              {box ? (
                <div className='mt-3.5'>
                  <ClassSessionBox
                    ref={boxRef}
                    box={box}
                    sessionCount={sessions.length}
                    isWorkshop={isWorkshop}
                    campus={campus}
                    campuses={boxCampuses}
                    onCampusChange={changeCampus}
                    location={location}
                    onLocationChange={setLocation}
                    choiceCount={choiceCount}
                    onSeeSessions={seeSessions}
                    onDemandUrl={toPublicRockUrl(onDemandUrl)}
                    onDemandSummary={onDemandSummary}
                    isInterestEnabled={isInterestEnabled}
                    classValueGuid={classDefinedValueGuid}
                    finderUrl={backUrl}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {sessions.length > 0 ? (
        <ClassSessionList
          sessions={sessions}
          filters={sessionFilters}
          onFiltersChange={changeFilters}
          location={location}
          isWorkshop={isWorkshop}
        />
      ) : null}
      {/* Today's card, until the team decides how to show a class that has both. */}
      {sessions.length > 0 && onDemandUrl ? (
        <section className='bg-[#f3f6f9] px-4 py-8 min-[900px]:px-12 min-[900px]:py-[72px]'>
          <div className='mx-auto flex max-w-[1240px] flex-col gap-4'>
            <h2 className='text-2xl font-extrabold leading-[1.4]'>
              Take It Anytime
            </h2>
            <OnDemandCard
              title={heroTitle}
              image={heroCoverImageUri}
              link={toPublicRockUrl(onDemandUrl)}
            />
          </div>
        </section>
      ) : null}
      <ClassGroups groups={groupHits} />
      <ClassFAQV2 isWorkshop={isWorkshop} finderUrl={backUrl} />
      {box?.kind === 'at-campus' ? (
        <ClassSignUpBar session={box.session} boxRef={boxRef} />
      ) : null}
    </div>
  );
}

/**
 * Class page for classes and workshops (CFDP-4699), with the session box and
 * phone sign-up bar (CFDP-4700).
 */
export function ClassSingleV2Page() {
  const { classHit, classUrl, heroTitle, formStartedAt } =
    useLoaderData<LoaderReturnType>();
  if (!classHit) return <ClassNotFound />;
  return (
    <ClassSignUpProvider
      key={classUrl}
      classTitle={heroTitle}
      formStartedAt={formStartedAt}
    >
      <ClassSingleV2Content />
    </ClassSignUpProvider>
  );
}
