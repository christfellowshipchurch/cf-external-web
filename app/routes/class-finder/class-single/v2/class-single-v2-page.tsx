import { useState } from 'react';
import { Link, useLoaderData, useLocation } from 'react-router';

import { VideoModal } from '~/components/modals/video-modal';
import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import type { ButtonProps } from '~/primitives/button/button.primitive';
import Icon from '~/primitives/icon';
import { useShareGroup } from '~/routes/group-single/v2/use-share-group';

import { getClassFinderBackUrl } from '../../class-finder-back-url';
import type { ClassHitType } from '../../types';
import { ClassNotFound } from '../class-single-page';
import type { LoaderReturnType } from '../loader';
import { ClassSingleUpcomingSearch } from '../partials/upcoming-sections.partial';
import { type ClassSummaryItem, getClassSummary } from './class-summary';
import { ClassFAQV2 } from './components/class-faq-v2.component';
import { ClassGroups } from './components/class-groups.component';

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

function ClassSingleV2Content({ hit }: { hit: ClassHitType }) {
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
  } = useLoaderData<LoaderReturnType>();
  // Kept from arrival: using a session filter replaces the URL and its state.
  const { state } = useLocation();
  const [backUrl] = useState(() => getClassFinderBackUrl(state));
  const { share, copied } = useShareGroup(heroTitle);
  const shareLabel = copied ? 'Link copied' : 'Share';
  const hasPhotoArea = Boolean(heroCoverImageUri || classTrailer);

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
            </div>
          </div>
        </div>
      </section>

      {/* Today's sessions and sign-up, until CFDP-4700 and CFDP-4701 replace them. */}
      <ClassSingleUpcomingSearch
        classType={hit.classType?.trim() ?? ''}
        classHeroCoverImageUri={heroCoverImageUri}
        onDemandUrl={onDemandUrl}
      />
      <ClassGroups groups={groupHits} />
      <ClassFAQV2 isWorkshop={isWorkshop} finderUrl={backUrl} />
    </div>
  );
}

/**
 * Class page for classes and workshops (CFDP-4699). CFDP-4700 adds the session
 * box under the summary, and CFDP-4701 the session list.
 */
export function ClassSingleV2Page() {
  const { classHit, classUrl } = useLoaderData<LoaderReturnType>();
  return classHit ? (
    <ClassSingleV2Content key={classUrl} hit={classHit} />
  ) : (
    <ClassNotFound />
  );
}
