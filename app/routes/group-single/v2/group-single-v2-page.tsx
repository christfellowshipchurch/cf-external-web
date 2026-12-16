import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router';

import { useStickyTopBelowNavbarOffsetPx } from '~/hooks/use-sticky-top-below-navbar';
import type { icons } from '~/lib/icons';
import { cn, withRockGetImageSizing } from '~/lib/utils';
import Icon from '~/primitives/icon';
import type { GroupType } from '~/routes/group-finder/types';
import {
  GroupHitV2,
  NewGroupBadge,
} from '~/routes/group-finder/v2/components/group-hit-v2.component';
import { useGroupFinderCopy } from '~/routes/group-finder/v2/group-finder-copy';
import {
  type GroupSize,
  groupSizeRangeLabel,
} from '~/routes/group-finder/v2/group-size';

import { GroupFAQV2 } from './components/group-faq-v2.component';
import { GroupInterestSent } from './components/group-interest-sent.component';
import {
  GroupInterestSheet,
  type InterestSent,
} from './components/group-interest-sheet.component';
import { useGroupSearchBackUrl } from '../group-single-back-url';
import type { LoaderReturnType } from '../loader';
import { GroupNotFound } from '../group-single-page';
import { RelatedGroupsPartial } from '../partials/related-groups.partial';
import {
  AREA_MAP_HEIGHT,
  AREA_MAP_WIDTH,
  formatCampusLabel,
  formatGroupCardSchedule,
  formatLeaderNames,
  formatMeetingDate,
  formatMeetingTime,
  getCampusPagePath,
  getGlanceTiles,
  getGroupAreaLabel,
  getGroupDetailTags,
  getGroupDistanceLabel,
  getGroupPrivacyNote,
  isOnlineCampus,
  isOnlineGroup,
  type GlanceTile,
  type GroupAreaMap,
} from './group-detail-v2';
import { useShareGroup } from './use-share-group';

/**
 * Every icon on this page comes from the site's set (`~/lib/icons`) as the
 * closest match; most differ from the Figma icons. Whether to add the Figma
 * icons to the set is an open design question.
 */
type IconName = keyof typeof icons;

const INK = 'text-[#0b2e44]';
const MUTED = 'text-[#5e6670]';
const EYEBROW = 'text-xs font-extrabold uppercase tracking-[0.08em]';
const SECTION_HEADING = cn(
  'text-[28px] md:text-[36px] font-extrabold leading-[1.15] tracking-[-0.18px]',
  INK,
);

const TILE_STYLES: Record<GlanceTile['key'], { bg: string; icon: IconName }> = {
  when: { bg: 'bg-[#ddf3fa]', icon: 'calendarAlt' },
  who: { bg: 'bg-[#a9ddf3]', icon: 'group' },
  kids: { bg: 'bg-[#f3f6f9]', icon: 'happy' },
  language: { bg: 'bg-[#ddf3fa]', icon: 'globe' },
};

const FIRST_TIME: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'coffee',
    title: 'Come as you are',
    body: 'Casual clothes, no prep needed. Just bring yourself.',
  },
  {
    icon: 'seat',
    title: 'We’ll save you a seat',
    body: 'Quick introductions, then we dive in. Nobody puts you on the spot.',
  },
  {
    icon: 'heart',
    title: 'No pressure',
    body: 'Try it a couple of times before deciding if it’s your group.',
  },
];

function leaderPhotoUrl(uri: string | undefined, size: number) {
  return uri
    ? withRockGetImageSizing(uri, { maxwidth: size, maxheight: size })
    : '';
}

function Chip({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span
      className={cn(
        'flex items-center gap-2 rounded-full bg-[#e6f4fa] py-2 pl-3 pr-3.5 text-[15px] font-bold leading-[1.2]',
        INK,
      )}
    >
      <Icon name={icon} size={18} color='currentColor' />
      {children}
    </span>
  );
}

function PillButton({
  icon,
  label,
  onClick,
  to,
  floating = false,
}: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  to?: string;
  floating?: boolean;
}) {
  const className = cn(
    'flex items-center justify-center gap-2 rounded-full text-[15px] font-bold',
    INK,
    floating
      ? 'size-11 bg-white shadow-[0_2px_8px_rgba(0,26,46,0.2)]'
      : 'border-[1.5px] border-[#d9e2e8] py-2.5 pl-3.5 pr-[18px] hover:bg-[#f3f6f9]',
  );
  const content = (
    <>
      <Icon name={icon} size={floating ? 22 : 18} color='currentColor' />
      <span className={floating ? 'sr-only' : undefined}>{label}</span>
    </>
  );
  return to ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : (
    <button type='button' onClick={onClick} className={className}>
      {content}
    </button>
  );
}

/** Portals to `body` so `position: fixed` is not trapped by transformed ancestors. */
function MobileStickyBar({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useLayoutEffect(() => setMounted(true), []);
  const bar = (
    <div className='fixed inset-x-0 bottom-[var(--cookie-banner-height,0px)] z-30 flex transition-[bottom] duration-300 ease-in-out motion-reduce:transition-none items-center justify-between gap-4 border-t border-[#d9e2e8] bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] shadow-[0_-4px_24px_rgba(0,0,0,0.06)] lg:hidden'>
      {children}
    </div>
  );
  return mounted ? createPortal(bar, document.body) : null;
}

/**
 * A leader's photo, or a person icon when there is no photo or it fails to
 * load. A photo can fail before hydration, when `onError` isn't attached yet,
 * so the effect also checks for an image that already finished broken.
 */
function LeaderPhoto({
  src,
  alt,
  className,
  style,
  iconSize,
}: {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  iconSize: number;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (!src || failed) {
    return (
      <span
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        style={style}
        className={cn(
          'flex shrink-0 items-center justify-center bg-[#ddf3fa] text-[#0092bc]',
          className,
        )}
      >
        <Icon name='user' size={iconSize} color='currentColor' />
      </span>
    );
  }
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      style={style}
      className={cn('shrink-0 object-cover', className)}
    />
  );
}

/**
 * Map of the area around the group: a dashed circle of at least 1 km radius for
 * homes and unknown places, a pin only for churches and public places. The
 * image comes from our own route, so no map key reaches the browser.
 */
function AreaMap({ map }: { map: GroupAreaMap }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [map.src]);

  if (failed) return null;
  return (
    <div
      className='relative bg-[#e8ecee]'
      style={{ aspectRatio: `${AREA_MAP_WIDTH} / ${AREA_MAP_HEIGHT}` }}
    >
      <img
        ref={ref}
        src={map.src}
        alt=''
        loading='lazy'
        onError={() => setFailed(true)}
        className='absolute inset-0 size-full'
      />
      {map.areaRadius ? (
        <svg
          viewBox={`0 0 ${AREA_MAP_WIDTH} ${AREA_MAP_HEIGHT}`}
          aria-hidden
          className='absolute inset-0 size-full'
        >
          <circle
            data-testid='group-area-circle'
            cx={AREA_MAP_WIDTH / 2}
            cy={AREA_MAP_HEIGHT / 2}
            r={map.areaRadius}
            fill='#0092bc'
            fillOpacity={0.2}
            stroke='#0092bc'
            strokeWidth={3}
            strokeDasharray='7 6'
            vectorEffect='non-scaling-stroke'
          />
        </svg>
      ) : (
        <span data-testid='group-area-pin'>
          <Icon
            name='mapFilled'
            size={40}
            color='#0092bc'
            className='absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full drop-shadow'
          />
        </span>
      )}
    </div>
  );
}

function LeaderFaces({ hit, size }: { hit: GroupType; size: 48 | 72 }) {
  const photos = (hit.leaders ?? [])
    .map((leader) => ({
      name: leader.firstName,
      src: leaderPhotoUrl(leader.photo?.sources?.[0]?.uri, size * 3),
    }))
    .filter((p) => p.src)
    .slice(0, 3);
  if (!photos.length) return null;
  return (
    <div className='flex shrink-0'>
      {photos.map((photo, i) => (
        <LeaderPhoto
          key={`${photo.src}-${i}`}
          src={photo.src}
          alt={photo.name}
          iconSize={size / 2}
          style={{ width: size, height: size }}
          className={cn(
            'rounded-full border-[3px] border-white',
            i > 0 && '-ml-3.5',
          )}
        />
      ))}
    </div>
  );
}

/** Online groups' stand-in for the area map: video badge, then how to join. */
function OnlineMeetingPanel({ privacyNote }: { privacyNote: string }) {
  return (
    <>
      <div className='flex flex-col items-center gap-3 bg-[#e6f4fa] px-5 pt-7 pb-6 text-center xl:flex-1 xl:justify-center xl:py-10'>
        <span className='flex size-[84px] items-center justify-center rounded-full bg-white text-[#0092bc] drop-shadow-[0_8px_10px_rgba(0,77,115,0.15)]'>
          <Icon name='video' size={40} color='currentColor' />
        </span>
        <p className='text-xl xl:text-[26px] font-extrabold leading-[1.2]'>
          Meets by video call
        </p>
        <p className={cn('text-sm xl:text-base leading-[1.45]', MUTED)}>
          Join from anywhere. Camera on or off, your call.
        </p>
      </div>
      <div className='flex flex-col gap-2 px-5 pt-1 pb-[18px] xl:px-7 xl:pt-5 xl:pb-7'>
        <p className='flex items-center gap-2 font-bold leading-[1.4]'>
          <Icon
            name='globe'
            size={18}
            color='currentColor'
            className='text-[#0092bc]'
          />
          No drive needed
        </p>
        <p
          className={cn('flex items-start gap-2 text-sm leading-[1.4]', MUTED)}
        >
          <Icon
            name='link'
            size={16}
            color='currentColor'
            className='mt-0.5 shrink-0'
          />
          {privacyNote}
        </p>
      </div>
    </>
  );
}

/**
 * In-person group with no meeting location in Rock: no map, area or distance
 * (Figma "Where card · No coordinates"). Takes the map's place on desktop.
 */
function NoLocationPanel({ hit }: { hit: GroupType }) {
  const copy = useGroupFinderCopy();
  return (
    <div className='flex flex-col items-center gap-3 bg-[#e6f4fa] px-5 pt-7 pb-6 text-center xl:flex-1 xl:justify-center xl:py-10'>
      <span className='flex size-[84px] items-center justify-center rounded-full bg-white text-[#0092bc] drop-shadow-[0_8px_10px_rgba(0,77,115,0.15)]'>
        <Icon name='mapFilled' size={40} color='currentColor' />
      </span>
      <p className='text-xl xl:text-[26px] font-extrabold leading-[1.2]'>
        {copy.detail.meetsInPerson}
      </p>
      <p className={cn('text-sm xl:text-base leading-[1.45]', MUTED)}>
        {copy.detail.leadersShareWhere(
          formatLeaderNames(hit.leaders),
          hit.leaders?.length ?? 0,
        )}
      </p>
    </div>
  );
}

export function GroupSingleV2Content({
  hit,
  nextMeetingDate,
  groupSize = null,
  areaMap = null,
  formStartedAt,
}: {
  hit: GroupType;
  nextMeetingDate: string | null;
  /** Member range; null hides it (read failed or unknown). */
  groupSize?: GroupSize | null;
  areaMap?: GroupAreaMap | null;
  /** Server time the page loaded, for the I'm interested form's bot check. */
  formStartedAt: number;
}) {
  const backUrl = useGroupSearchBackUrl();
  const [searchParams] = useSearchParams();
  const { share, copied } = useShareGroup(hit.title);
  const stickyTopPx = useStickyTopBelowNavbarOffsetPx();

  const groupId = String(hit.groupId ?? hit.objectID);
  const online = isOnlineGroup(hit);
  const cover = hit.coverImage?.sources?.[0]?.uri ?? '';
  const leaders = (hit.leaders ?? []).filter((l) => l.firstName || l.lastName);
  const leaderNames = formatLeaderNames(leaders);
  const campusLabel = formatCampusLabel(hit.campusName);
  const campusPath = getCampusPagePath(hit.campusName);
  // Online groups can belong to a physical campus, so check the campus itself.
  const onlineCampus = isOnlineCampus(hit.campusName);
  const area = getGroupAreaLabel(hit);
  const distance = getGroupDistanceLabel(hit, searchParams.get('from'));
  const schedule = formatGroupCardSchedule(hit.meetingDay, hit.meetingTime);
  const time = formatMeetingTime(hit.meetingTime);
  const tags = getGroupDetailTags(hit);
  const tiles = getGlanceTiles(hit);
  const privacyNote = getGroupPrivacyNote(hit);
  const summary = hit.summary?.trim();
  const sizeRange = groupSize ? groupSizeRangeLabel(groupSize) : null;
  const isNewGroup = groupSize === 'new';
  // In person with no coordinates and no city or church campus to name.
  const noLocation =
    !online &&
    !area &&
    (typeof hit._geoloc?.lat !== 'number' ||
      typeof hit._geoloc?.lng !== 'number');
  const showWhere = online || noLocation || !!area || !!campusLabel;
  const whenTile = tiles.find((t) => t.key === 'when');
  const hasFaces = (hit.leaders ?? []).some((l) => l.photo?.sources?.[0]?.uri);
  // The route reuses this component across groups, so remember which one was sent.
  const [sentTo, setSentTo] = useState<
    (InterestSent & { groupId: string }) | null
  >(null);
  const sent = sentTo?.groupId === groupId ? sentTo : null;

  useEffect(() => {
    if (sent) window.scrollTo({ top: 0 });
  }, [sent]);

  const interestButton = (className: string) => (
    <GroupInterestSheet
      groupId={groupId}
      campus={hit.campusName ?? ''}
      leaderNames={leaderNames}
      faces={hasFaces ? <LeaderFaces hit={hit} size={48} /> : null}
      online={online}
      formStartedAt={formStartedAt}
      triggerClassName={className}
      onSent={(details) => setSentTo({ ...details, groupId })}
    />
  );

  const shareButton = (floating: boolean) => (
    <PillButton
      icon='shareArrow'
      label={copied ? 'Link copied' : 'Share'}
      onClick={() => void share()}
      floating={floating}
    />
  );

  if (sent) {
    return (
      <GroupInterestSent
        title={hit.title}
        leaderNames={leaderNames}
        sent={sent}
        faces={hasFaces ? <LeaderFaces hit={hit} size={72} /> : null}
        online={online}
        // "Tuesdays at 6 PM" -> "Tuesday at 6 PM"
        schedule={schedule.replace(/^(\w+day)s\b/, '$1')}
        backUrl={backUrl}
        shareLabel={copied ? 'Link copied' : 'Share this group'}
        onShare={() => void share()}
        onBack={() => setSentTo(null)}
      />
    );
  }

  return (
    <section className={cn('flex flex-col bg-white pb-24 lg:pb-0', INK)}>
      {copied ? (
        <p
          role='status'
          aria-live='polite'
          className='pointer-events-none fixed bottom-[calc(7rem+var(--cookie-banner-height,0px))] left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#0b2e44] px-4 py-2 text-sm font-semibold text-white shadow-md'
        >
          Link copied
        </p>
      ) : null}

      {/* Mobile hero: cover with floating Back and Share */}
      <div className='relative md:hidden'>
        {cover ? (
          <img
            src={cover}
            alt=''
            className='aspect-[4/3] w-full object-cover'
          />
        ) : (
          <div className='h-20 w-full bg-[#ddf3fa]' />
        )}
        <div className='absolute inset-x-4 top-4 flex justify-between'>
          <PillButton
            icon='arrowBack'
            label='Back to results'
            to={backUrl}
            floating
          />
          {shareButton(true)}
        </div>
      </div>

      {/* Desktop top bar and cover */}
      <div className='content-padding hidden md:block'>
        <div className='mx-auto flex max-w-screen-content flex-col gap-0'>
          <div className='flex items-center justify-between pt-7 pb-5'>
            <PillButton icon='arrowBack' label='Back to results' to={backUrl} />
            {shareButton(false)}
          </div>
          {cover ? (
            <div className='relative h-[clamp(280px,33vw,480px)] overflow-hidden rounded-[28px]'>
              <img src={cover} alt='' className='size-full object-cover' />
              {area || online ? (
                <span className='absolute bottom-5 left-5 flex items-center gap-2 rounded-full bg-white py-2 pl-3 pr-4 text-[15px] font-bold shadow-[0_2px_4px_rgba(0,26,46,0.18)]'>
                  <Icon
                    name={online ? 'globe' : 'mapFilled'}
                    size={18}
                    color='currentColor'
                  />
                  {online ? 'Online · video call' : area}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className='content-padding'>
        <div className='mx-auto flex max-w-screen-content gap-12 xl:gap-[72px] pt-6 pb-16 md:pt-12 md:pb-20'>
          <div className='@container flex min-w-0 flex-1 flex-col gap-14 md:gap-[72px]'>
            {/* Title block */}
            <div className='flex flex-col gap-[18px]'>
              <h1 className='text-[36px] md:text-[64px] font-extrabold leading-[1.02] tracking-[-0.96px] break-words'>
                {hit.title}
              </h1>
              <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <LeaderFaces hit={hit} size={48} />
                {leaderNames ? (
                  <p className='text-lg leading-[1.4]'>
                    <span className={cn('font-medium', MUTED)}>Led by </span>
                    <span className='font-bold'>{leaderNames}</span>
                  </p>
                ) : null}
                {campusLabel ? (
                  <span className='flex items-center gap-2 rounded-full border-[1.5px] border-[#005f80] py-2 pl-3 pr-4 font-bold text-[#005f80]'>
                    <Icon name='usersSolid' size={20} color='currentColor' />
                    {campusLabel}
                  </span>
                ) : null}
              </div>
              {schedule || distance || online || groupSize ? (
                <div className='flex flex-wrap gap-2.5'>
                  {schedule ? <Chip icon='calendarAlt'>{schedule}</Chip> : null}
                  {distance ? <Chip icon='mapFilled'>{distance}</Chip> : null}
                  {online ? <Chip icon='globe'>Online</Chip> : null}
                  {sizeRange ? <Chip icon='user'>{sizeRange}</Chip> : null}
                  {isNewGroup ? (
                    <NewGroupBadge className='text-[15px]' />
                  ) : null}
                </div>
              ) : null}
              {isNewGroup ? (
                <div className='flex items-center gap-3.5 rounded-[18px] bg-[#0b3a52] p-4 md:p-5'>
                  <span className='flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1d5a78] text-[#8fd8f2]'>
                    <Icon name='star' size={22} color='currentColor' />
                  </span>
                  <div className='flex flex-col gap-0.5'>
                    <p className='text-[17px] font-extrabold leading-[1.25] text-white'>
                      You’d be one of the first
                    </p>
                    <p className='text-sm leading-[1.45] text-[#cfe3ec]'>
                      {nextMeetingDate
                        ? `Next meeting ${formatMeetingDate(nextMeetingDate)}. `
                        : ''}
                      Get in at the start, when everyone’s new.
                    </p>
                  </div>
                </div>
              ) : null}
              {summary ? (
                <p className='whitespace-pre-line text-lg md:text-xl leading-[1.6]'>
                  {summary}
                </p>
              ) : null}
              {tags.length ? (
                <ul className='flex flex-wrap gap-2.5'>
                  {tags.map((tag) => (
                    <li
                      key={tag}
                      className='rounded-full border-[1.5px] border-[#0b2e44] px-3.5 py-1.5 text-[15px] font-semibold'
                    >
                      {tag}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {/* Where you'll meet & who you'll belong to (area only, never an address) */}
            {showWhere ? (
              <div className='flex flex-col gap-5'>
                <h2 className={cn(EYEBROW, 'text-[#0092bc] xl:sr-only')}>
                  {online ? 'How' : 'Where'} you’ll meet &amp; who you’ll belong
                  to
                </h2>
                <div className='flex flex-col overflow-hidden rounded-[24px] border border-[#d9e2e8] shadow-[0_12px_32px_rgba(0,26,46,0.14)] xl:grid xl:grid-cols-[524fr_380fr] xl:gap-6 xl:overflow-visible xl:border-0 xl:shadow-none'>
                  <div className='flex flex-1 flex-col bg-white xl:overflow-hidden xl:rounded-[24px] xl:border xl:border-[#d9e2e8] xl:shadow-[0_12px_32px_rgba(0,26,46,0.14)]'>
                    {online ? (
                      <OnlineMeetingPanel privacyNote={privacyNote} />
                    ) : noLocation ? (
                      <NoLocationPanel hit={hit} />
                    ) : (
                      <>
                        {areaMap ? <AreaMap map={areaMap} /> : null}
                        <div className='flex flex-col gap-3 p-6 xl:p-7'>
                          <p
                            className={cn(
                              EYEBROW,
                              'flex items-center gap-2 text-[#0092bc]',
                            )}
                          >
                            <Icon
                              name='mapFilled'
                              size={18}
                              color='currentColor'
                            />
                            Where you’ll meet
                          </p>
                          <p className='text-[26px] font-extrabold leading-[1.2]'>
                            {area ?? 'Location shared after you connect'}
                          </p>
                          {distance ? (
                            <p className='flex items-center gap-2 text-[17px] font-bold'>
                              <Icon name='car' size={20} color='currentColor' />
                              About {distance.replace(' away', '')} from you
                            </p>
                          ) : null}
                          <p
                            className={cn(
                              'flex items-start gap-2 text-[15px] leading-[1.5]',
                              MUTED,
                            )}
                          >
                            <Icon
                              name='lockAlt'
                              size={18}
                              color='currentColor'
                              className='mt-0.5 shrink-0'
                            />
                            {privacyNote}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                  {/* Campus band: icon beside the copy on mobile, a tall card on desktop */}
                  {campusLabel ? (
                    <div className='flex items-center gap-3.5 bg-[#0b3a52] px-5 py-[18px] text-white xl:flex-col xl:items-start xl:rounded-[24px] xl:p-8'>
                      <span className='flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1d5a78] text-ocean xl:size-16'>
                        <Icon
                          name='usersSolid'
                          size={24}
                          color='currentColor'
                          className='xl:size-[34px]'
                        />
                      </span>
                      <div className='flex min-w-0 flex-1 flex-col gap-0.5 xl:gap-3.5'>
                        <p
                          className={cn(
                            EYEBROW,
                            'text-[11px] text-[#9fc9dc] xl:text-xs xl:text-[#8fd8f2]',
                          )}
                        >
                          <span className='xl:hidden'>
                            Part of the community at
                          </span>
                          <span className='hidden xl:inline'>
                            Who you’ll belong to
                          </span>
                        </p>
                        <p className='text-lg xl:text-[28px] font-extrabold leading-[1.25] xl:leading-[1.18]'>
                          {campusLabel}
                        </p>
                        <p className='text-[13px] leading-[1.35] text-[#cfe3ec] xl:hidden'>
                          {onlineCampus
                            ? 'Our online church community, for people anywhere'
                            : 'Where this group worships and serves together'}
                        </p>
                        <p className='hidden leading-[1.55] text-[#cfe3ec] xl:block'>
                          The church community this group is part of. It’s where
                          you’ll worship and serve together
                          {area && !online
                            ? ', wherever the group meets.'
                            : '.'}
                        </p>
                      </div>
                      {campusPath ? (
                        <Link
                          to={campusPath}
                          className='mt-auto hidden items-center gap-1.5 pt-2 font-bold hover:underline xl:flex'
                        >
                          About this campus
                          <Icon
                            name='arrowRight'
                            size={18}
                            color='currentColor'
                          />
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* At a glance */}
            <div className='flex flex-col gap-5'>
              <h2 className={SECTION_HEADING}>At a glance</h2>
              <div className='-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 @3xl:grid-cols-4'>
                {tiles.map((tile) => (
                  <div
                    key={tile.key}
                    className={cn(
                      'flex w-[60vw] max-w-[240px] shrink-0 snap-start flex-col gap-2.5 rounded-[24px] p-[22px] md:w-auto md:max-w-none',
                      TILE_STYLES[tile.key].bg,
                    )}
                  >
                    <span className='flex size-11 items-center justify-center rounded-full bg-white text-[#0092bc]'>
                      <Icon
                        name={TILE_STYLES[tile.key].icon}
                        size={22}
                        color='currentColor'
                      />
                    </span>
                    <p className={cn(EYEBROW, 'text-[#7a8791]')}>
                      {tile.label}
                    </p>
                    <p className='text-2xl font-extrabold leading-[1.2]'>
                      {tile.title}
                    </p>
                    {tile.detail ? (
                      <p className={cn('text-sm leading-[1.4]', MUTED)}>
                        {tile.detail}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Meet your leaders (bios are Tier 2) */}
            {leaders.length ? (
              <div className='flex flex-col gap-5'>
                <h2 className={SECTION_HEADING}>
                  {leaders.length === 1
                    ? 'Meet your leader'
                    : 'Meet your leaders'}
                </h2>
                <ul className='grid gap-4 md:grid-cols-2 md:gap-5'>
                  {leaders.map((leader, i) => {
                    const src = leaderPhotoUrl(
                      leader.photo?.sources?.[0]?.uri,
                      360,
                    );
                    return (
                      <li
                        key={`${leader.id}-${i}`}
                        className='flex items-center gap-4 md:gap-5 md:rounded-[24px] md:bg-[#f3f6f9] md:p-5'
                      >
                        <LeaderPhoto
                          src={src}
                          alt=''
                          iconSize={32}
                          className={cn(
                            'size-14 rounded-full md:h-[140px] md:w-[120px] md:rounded-[18px]',
                            src &&
                              'md:border-[1.5px] md:border-white md:shadow-[0_6px_14px_rgba(0,26,46,0.2)]',
                            src && (i % 2 ? 'md:-rotate-2' : 'md:rotate-2'),
                          )}
                        />
                        <p className='text-lg md:text-[22px] font-extrabold leading-[1.25]'>
                          {leader.firstName} {leader.lastName}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {/* Your first time: static copy */}
            <div className='flex flex-col gap-5'>
              <div className='flex flex-col gap-2'>
                <p className={cn(EYEBROW, 'text-[#0092bc]')}>What to expect</p>
                <h2 className={SECTION_HEADING}>Your first time</h2>
              </div>
              <ul className='grid gap-4 md:grid-cols-3'>
                {FIRST_TIME.map((card) => (
                  <li
                    key={card.title}
                    className='flex gap-3 rounded-[24px] border-[1.5px] border-[#d9e2e8] p-5 md:flex-col md:p-6'
                  >
                    <span className='flex size-12 shrink-0 items-center justify-center rounded-full bg-[#e6f4fa] text-[#0092bc]'>
                      <Icon name={card.icon} size={24} color='currentColor' />
                    </span>
                    <div className='flex flex-col gap-1.5'>
                      <p className='text-lg md:text-xl font-extrabold leading-[1.25]'>
                        {card.title}
                      </p>
                      <p className={cn('leading-[1.5]', MUTED)}>{card.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* FAQ: the shared questions, in the new style */}
            <div className='flex flex-col gap-5'>
              <h2 className={SECTION_HEADING}>Questions</h2>
              <GroupFAQV2 />
            </div>
          </div>

          {/* Desktop sticky summary card */}
          <aside className='hidden w-[340px] shrink-0 lg:block xl:w-[440px]'>
            <div
              className={cn(
                'sticky flex flex-col gap-[18px] rounded-[28px] border border-[#d9e2e8] bg-white p-7 shadow-[0_20px_24px_rgba(0,26,46,0.16)] transition-[top] duration-300',
              )}
              // Keep a gap below the navbar, or below the screen edge when it hides.
              style={{ top: stickyTopPx + 24 }}
            >
              {nextMeetingDate || whenTile ? (
                <div className='flex flex-col gap-1'>
                  {nextMeetingDate ? (
                    <>
                      <p className={cn(EYEBROW, 'text-[#0092bc]')}>
                        Next meeting
                      </p>
                      <p className='text-2xl font-extrabold leading-[1.2]'>
                        {formatMeetingDate(nextMeetingDate)}
                        {time ? ` · ${time}` : ''}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className={cn(EYEBROW, 'text-[#0092bc]')}>When</p>
                      <p className='text-2xl font-extrabold leading-[1.2]'>
                        {whenTile?.title}
                      </p>
                    </>
                  )}
                  {whenTile?.detail ? (
                    <p className={cn('text-[15px] font-medium', MUTED)}>
                      {nextMeetingDate ? `${whenTile.title} · ` : ''}
                      {whenTile.detail}
                    </p>
                  ) : null}
                  <div className='mt-[14px] h-px bg-[#d9e2e8]' />
                </div>
              ) : null}
              {[
                online
                  ? {
                      icon: 'globe' as IconName,
                      title: 'Online',
                      body: 'Video link after you connect',
                    }
                  : area
                    ? {
                        icon: 'mapFilled' as IconName,
                        title: area,
                        body: [
                          distance ? `About ${distance}` : '',
                          'address after you connect',
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      }
                    : null,
                campusLabel
                  ? {
                      icon: 'usersSolid' as IconName,
                      title: campusLabel,
                      body: 'The church community this group belongs to',
                    }
                  : null,
              ]
                .filter(
                  (
                    row,
                  ): row is { icon: IconName; title: string; body: string } =>
                    !!row,
                )
                .map((row) => (
                  <div key={row.title} className='flex items-start gap-3'>
                    <span className='flex size-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#e6f4fa] text-[#0092bc]'>
                      <Icon name={row.icon} size={20} color='currentColor' />
                    </span>
                    <div className='flex flex-col'>
                      <p className='font-bold leading-[1.3]'>{row.title}</p>
                      <p className={cn('text-[13px] leading-[1.35]', MUTED)}>
                        {row.body}
                      </p>
                    </div>
                  </div>
                ))}
              {interestButton('h-[58px] w-full text-lg')}
              <p className='text-center text-[13px] font-medium text-[#7a8791]'>
                No sign-in needed. {leaderNames || 'The leaders'} will reach out
                to you.
              </p>
              <a
                href='mailto:groups@christfellowship.church'
                className='flex flex-col rounded-2xl bg-[#f3f6f9] px-4 py-3.5 text-sm font-bold leading-[1.4] hover:bg-[#e6f4fa]'
              >
                <span>Questions first?</span>
                <span className='text-[#0092bc]'>Talk to our groups team</span>
              </a>
            </div>
          </aside>
        </div>
      </div>

      <RelatedGroupsPartial
        topics={hit.topics}
        language={hit.language}
        currentGroupName={hit.title}
        title='You might also like'
        HitComponent={GroupHitV2}
      />

      {/* Mobile sticky interest bar */}
      <MobileStickyBar>
        <div className='min-w-0'>
          <p className='truncate font-extrabold'>{schedule || hit.title}</p>
          <p className={cn('truncate text-sm', MUTED)}>
            {[
              isNewGroup ? 'New group' : sizeRange,
              online
                ? 'Online'
                : (area?.replace(/^(Near|At) /, '') ?? campusLabel),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {interestButton('h-12 shrink-0 text-base')}
      </MobileStickyBar>
    </section>
  );
}

export function GroupSingleV2Page({
  loaderData,
}: {
  loaderData: LoaderReturnType;
}) {
  const { group, nextMeetingDate, groupSize, areaMap, formStartedAt } =
    loaderData;
  return group ? (
    <GroupSingleV2Content
      hit={group}
      nextMeetingDate={nextMeetingDate}
      groupSize={groupSize}
      areaMap={areaMap}
      formStartedAt={formStartedAt}
    />
  ) : (
    <GroupNotFound />
  );
}
