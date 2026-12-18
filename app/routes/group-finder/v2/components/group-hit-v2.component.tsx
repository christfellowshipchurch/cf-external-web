import { Link } from 'react-router';

import { cn, withRockGetImageSizing } from '~/lib/utils';
import Icon from '~/primitives/icon';
import type { GroupType } from '../../types';
import {
  type GroupCardTagFilters,
  type GroupCardTagState,
  getGroupCardTags,
} from '../group-card-tags';
import {
  GROUP_FINDER_COPY,
  type GroupFinderCopy,
  useGroupFinderCopy,
} from '../group-finder-copy';
import { getGroupSearchMatch } from '../group-search-match';
import { useGroupSize } from '../use-group-size';

const MAX_CARD_PHOTOS = 3;

export type GroupCardTheme = 'light' | 'sky' | 'dark' | 'gray';

const GROUP_CARD_THEMES: GroupCardTheme[] = ['light', 'sky', 'dark', 'gray'];

/** FNV-1a with a murmur3 finish, so similar ids still give unrelated seeds. */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash = Math.imul(hash ^ value.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** One group's theme from its id alone, for its share preview image. */
export function groupThemeFor(id: string): GroupCardTheme {
  return GROUP_CARD_THEMES[hashString(id) % GROUP_CARD_THEMES.length];
}

/**
 * Themes for a list of cards: each run of four gets all four themes in a
 * shuffled order. Seeded by the group ids (not Math.random) so server and
 * client render the same colors. A run never repeats the previous run's order
 * or starts with the color the previous run ended on.
 */
export function groupCardThemesFor(ids: string[]): GroupCardTheme[] {
  const themes: GroupCardTheme[] = [];
  const size = GROUP_CARD_THEMES.length;
  let previousRun: GroupCardTheme[] = [];

  for (let start = 0; start < ids.length; start += size) {
    let seed = hashString(ids.slice(start, start + size).join('|'));
    const run = [...GROUP_CARD_THEMES];
    for (let i = run.length - 1; i > 0; i--) {
      const j = seed % (i + 1);
      seed = Math.floor(seed / (i + 1));
      [run[i], run[j]] = [run[j], run[i]];
    }
    // Of the run's four rotations, at most two clash, so this always ends.
    while (
      run.join() === previousRun.join() ||
      run[0] === previousRun[size - 1]
    ) {
      run.push(run.shift()!);
    }
    previousRun = run;
    themes.push(...run.slice(0, ids.length - start));
  }

  return themes;
}

const THEME_CLASSES: Record<
  GroupCardTheme,
  {
    card: string;
    heading: string;
    body: string;
    accent: string;
    tag: string;
    missingTag: string;
    photoBorder: string;
    /** Search match note ("Led by …"); the Figma's light-blue on dark. */
    matchNote: string;
    /** New group badge background, so it stands out from the card. */
    newBadge: string;
  }
> = {
  light: {
    card: 'bg-[#ddf3fa]',
    heading: 'text-[#0b2e44]',
    body: 'text-[#2c4a5c]',
    accent: 'text-[#007da3] border-[#007da3]',
    tag: 'text-[#0b2e44] border-[#0b2e44]',
    missingTag: 'text-[#5d7383] border-[#7d93a3]',
    photoBorder: 'border-white',
    matchNote: 'text-[#007da3]',
    newBadge: 'bg-white',
  },
  sky: {
    card: 'bg-[#a9ddf3]',
    heading: 'text-[#0b2e44]',
    body: 'text-[#1e3d50]',
    accent: 'text-[#005f80] border-[#005f80]',
    tag: 'text-[#0b2e44] border-[#0b2e44]',
    missingTag: 'text-[#4f6878] border-[#6f8999]',
    photoBorder: 'border-white',
    matchNote: 'text-[#005f80]',
    newBadge: 'bg-[#ddf3fa]',
  },
  dark: {
    card: 'bg-[#0b3a52]',
    heading: 'text-white',
    body: 'text-[#d7e8f0]',
    accent: 'text-[#8fd8f2] border-[#8fd8f2]',
    tag: 'text-white border-white',
    missingTag: 'text-[#a9c3d1] border-[#8fa9b8]',
    photoBorder: 'border-[#f3eee3]',
    matchNote: 'text-[#8fd8f2]',
    newBadge: 'bg-[#ddf3fa]',
  },
  gray: {
    card: 'bg-[#f1f3f4]',
    heading: 'text-[#0b2e44]',
    body: 'text-[#2c4a5c]',
    accent: 'text-[#007da3] border-[#007da3]',
    tag: 'text-[#0b2e44] border-[#0b2e44]',
    missingTag: 'text-[#5d7383] border-[#7d93a3]',
    photoBorder: 'border-white',
    matchNote: 'text-[#007da3]',
    newBadge: 'bg-[#ddf3fa]',
  },
};

/** Screen-reader prefix for each tag state; the check / ✕ icons are hidden. */
function tagStateLabel(state: GroupCardTagState, copy: GroupFinderCopy) {
  if (state === 'match') return copy.card.matchesFilter;
  if (state === 'missing') return copy.card.missesFilter;
  return '';
}

/**
 * Campus label for Groups Finder 2.0 (Austin's Figma note: always say
 * "Campus"): "Port St. Lucie" -> "Port St. Lucie Campus", "Online" and
 * the groups index's "Online (CF Everywhere)" -> "Christ Fellowship Online".
 * `short`, for pills and the campus list, uses shorter names that fit on one
 * line: "CFE Royal Palm", "CFE Palm Beach Gardens" and "CF Online".
 */
/** "Online" or the index's "Online (CF Everywhere)". */
export function isOnlineCampus(campusName: string | null | undefined): boolean {
  return /^online\b/i.test(campusName?.trim() ?? '');
}

export function formatCampusLabel(
  campusName: string,
  { short = false }: { short?: boolean } = {},
): string {
  const name = campusName?.trim() ?? '';
  if (isOnlineCampus(name)) {
    return short ? 'CF Online' : 'Christ Fellowship Online';
  }
  if (short && name.includes('Español')) {
    return SHORT_CAMPUS_LABELS[name] ?? formatGroupHitCampusName(name);
  }
  if (!name || /\bcampus\b|\bonline\b/i.test(name)) return name;
  return `${name} Campus`;
}

/** Short Español campus names (Leo, Dec 11; design can revisit). */
const SHORT_CAMPUS_LABELS: Record<string, string> = {
  'Christ Fellowship Español Royal Palm Beach': 'CFE Royal Palm',
  'Christ Fellowship Español Palm Beach Gardens': 'CFE Palm Beach Gardens',
};

/** Spanish campuses use a long "Christ Fellowship Español …" label; shorten to "CFE …" on cards. */
function formatGroupHitCampusName(campusName: string): string {
  const marker = 'Español';
  const i = campusName.indexOf(marker);
  if (i === -1) return campusName;
  const afterMarker = campusName.slice(i + marker.length).trim();
  return afterMarker ? `CFE ${afterMarker}` : 'CFE';
}

/**
 * City for the location line: the group's own meeting city when set
 * (`meetingLocation` is "City, FL 33458"), else the campus city, else the
 * campus name itself.
 */
function groupHitCityLabel(
  hit: GroupType,
  campusCityByName: Record<string, string>,
): string {
  const meetingCity = (hit.meetingLocation || '').split(',')[0]?.trim();
  if (meetingCity) return meetingCity;
  return (
    campusCityByName[hit.campusName] ?? formatGroupHitCampusName(hit.campusName)
  );
}

/** Whole miles from 10 up, one decimal below (2.4, 12). */
export function roundMiles(meters: number): number {
  const miles = meters / 1609.344;
  return miles < 10 ? Math.round(miles * 10) / 10 : Math.round(miles);
}

/** "2.4 mi away", "12 mi away". */
export function formatDistanceMiles(
  meters: number,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  return copy.card.milesAway(roundMiles(meters));
}

function hasKnownGroupHitGeoloc(
  geoloc: GroupType['_geoloc'],
): geoloc is { lat: number; lng: number } {
  return (
    geoloc != null &&
    typeof geoloc.lat === 'number' &&
    typeof geoloc.lng === 'number' &&
    Number.isFinite(geoloc.lat) &&
    Number.isFinite(geoloc.lng)
  );
}

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/**
 * "7:00 PM" / "19:00" / "6:30pm EST" -> "7 PM" / "7 PM" / "6:30 PM".
 * Unparseable values are returned trimmed, as Rock stores free text here.
 */
export function formatCardTime(raw: string | null | undefined): string {
  const value = (raw ?? '').replace(/\bE[SD]?T\b/g, '').trim();
  const match = value.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return value;

  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  let period = match[3]?.toUpperCase();
  // A 24-hour value wins over a stray AM/PM ("19:00 PM").
  if (!period || hours > 12) {
    period = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
  }
  return minutes
    ? `${hours}:${String(minutes).padStart(2, '0')} ${period}`
    : `${hours} ${period}`;
}

/**
 * "Tuesday" + "6:00 PM" -> "Tuesdays at 6 PM" ("Martes a las 6 PM" in
 * Spanish); drops whichever half is unset.
 */
export function formatGroupCardSchedule(
  meetingDay: string | null | undefined,
  meetingTime: string | null | undefined,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): string {
  const rawDay = (meetingDay ?? '').trim();
  const day = WEEKDAYS.includes(rawDay)
    ? copy.card.days(rawDay)
    : rawDay === 'Not Specified'
      ? ''
      : rawDay;
  const time = formatCardTime(meetingTime);

  // Free-text times ("After service") read badly after "at".
  if (day && time) {
    return `${day}${/^\d/.test(time) ? copy.card.at(time) : ' · '}${time}`;
  }
  return day || time;
}

type CardPhoto = { src: string; alt: string };

/** Leader photos first, then the cover image to fill, up to three. */
function getCardPhotos(hit: GroupType): CardPhoto[] {
  const leaders = Array.isArray(hit.leaders) ? hit.leaders : [];
  const leaderPhotos = leaders.flatMap((leader) => {
    const uri = leader.photo?.sources?.[0]?.uri;
    return uri
      ? [
          {
            src: withRockGetImageSizing(uri, CARD_PHOTO_SIZING),
            alt: leader.firstName,
          },
        ]
      : [];
  });
  // Covers are often multi-megabyte originals; the card shows them at about
  // 130px, so ask Rock for the same small size as the leader photos.
  const cover = hit.coverImage?.sources?.[0]?.uri;
  const coverPhoto = cover
    ? [{ src: withRockGetImageSizing(cover, CARD_PHOTO_SIZING), alt: '' }]
    : [];
  return [...leaderPhotos, ...coverPhoto].slice(0, MAX_CARD_PHOTOS);
}

/**
 * Size and tilt of each photo in the collage, by how many photos there are.
 * Widths are a share of the card so the collage shrinks on narrow cards; the
 * px caps are the Figma sizes.
 */
const COLLAGE_LAYOUTS: Record<number, { photo: string; rotations: string[] }> =
  {
    1: {
      photo: 'w-[65%] max-w-[196px] aspect-[196/150]',
      rotations: ['-rotate-4'],
    },
    2: {
      photo: 'w-[45%] max-w-[134px] aspect-[134/138]',
      rotations: ['-rotate-5', 'rotate-4 -ml-[4%] mt-2'],
    },
    3: {
      photo: 'w-[32%] max-w-[96px] aspect-[96/118]',
      rotations: ['-rotate-6', '-ml-[1%] -mt-4', 'rotate-6 -ml-[1%] mt-4'],
    },
  };

/**
 * Collage photos show at up to 196px wide, so 400px covers 2x screens. JPEG,
 * because Rock ignores `quality` for PNGs, which stayed over 250KB at 400px.
 */
const CARD_PHOTO_SIZING = {
  maxwidth: 400,
  maxheight: 400,
  quality: 80,
  format: 'jpg',
} as const;

function PhotoCollage({
  photos,
  borderClass,
}: {
  photos: CardPhoto[];
  borderClass: string;
}) {
  const layout = COLLAGE_LAYOUTS[photos.length];
  // An empty div, not null, so the card keeps its six grid rows.
  if (!layout) return <div />;

  return (
    <div className='flex w-full items-center justify-center py-3'>
      {photos.map((photo, i) => (
        <img
          key={`${photo.src}-${i}`}
          src={photo.src}
          alt={photo.alt}
          loading='lazy'
          decoding='async'
          className={cn(
            'min-w-0 rounded-[14px] border-[1.5px] object-cover shadow-[0px_6px_14px_0px_rgba(0,26,46,0.22)]',
            layout.photo,
            layout.rotations[i],
            borderClass,
          )}
        />
      ))}
    </div>
  );
}

/**
 * Spec 4's New group badge, shown instead of a member range for 0–5 members.
 * `stacked` puts it on two lines for cards, which are too narrow for one.
 */
export function NewGroupBadge({
  stacked = false,
  className,
}: {
  stacked?: boolean;
  className?: string;
}) {
  const copy = useGroupFinderCopy();
  return (
    <span
      className={cn(
        'flex w-fit items-start gap-1.5 bg-[#ddf3fa] py-2 pl-3 pr-3.5 text-sm font-bold leading-[1.2] text-[#0b2e44]',
        stacked ? 'rounded-[14px]' : 'rounded-full',
        className,
      )}
    >
      <span
        aria-hidden
        className='mt-[0.3em] size-2 shrink-0 rounded-full bg-ocean'
      />
      {stacked ? (
        <span className='flex flex-col'>
          <span>{copy.card.newGroup}</span>
          <span className='font-medium'>{copy.card.justStarting}</span>
        </span>
      ) : (
        `${copy.card.newGroup} · ${copy.card.justStarting}`
      )}
    </span>
  );
}

export function GroupHitV2({
  hit,
  backUrl,
  isGeoSearch = false,
  campusCityByName = {},
  theme = 'light',
  alignRowsInGrid = false,
  selectedTagFilters = {},
  practiceTags,
}: {
  hit: GroupType;
  backUrl?: string;
  isGeoSearch?: boolean;
  campusCityByName?: Record<string, string>;
  theme?: GroupCardTheme;
  /** In a CSS grid, line the card's rows up with the other cards in its grid row. */
  alignRowsInGrid?: boolean;
  /** Picked `groupFor`, `peopleWhoAre` and `topics` values; they set each tag's state. */
  selectedTagFilters?: GroupCardTagFilters;
  /** Topics that never show ✕ (from Rock); the code list when omitted. */
  practiceTags?: readonly string[];
}) {
  const styles = THEME_CLASSES[theme];
  const copy = useGroupFinderCopy();

  // Forward the active Group Search filters (its URL query string) to the detail
  // page as a stateless `from` param, so the back button can restore the filtered
  // results across refreshes and shared links. The language shown carries on
  // as `lang` (CFDP-4667), including from one detail page's related groups to
  // the next. English is explicit too, so a remembered Español doesn't
  // override the English the visitor was looking at.
  const qIndex = backUrl?.indexOf('?') ?? -1;
  const fromSearch = qIndex >= 0 ? backUrl!.slice(qIndex + 1) : '';
  const groupSingleUrl = `/group-finder/${hit.groupGuid}?${
    fromSearch ? `from=${encodeURIComponent(fromSearch)}&` : ''
  }lang=${copy.lang}`;

  // Algolia can return groups with blank-string `_geoloc` (no real coordinates),
  // so only show a distance when geoloc is numeric and a finite geoDistance exists.
  const distanceLabel =
    isGeoSearch &&
    hasKnownGroupHitGeoloc(hit._geoloc) &&
    typeof hit._rankingInfo?.geoDistance === 'number' &&
    Number.isFinite(hit._rankingInfo.geoDistance)
      ? formatDistanceMiles(hit._rankingInfo.geoDistance, copy)
      : null;

  // An online group has no physical location, so it never shows a city or
  // distance, whatever the filters or search mode.
  const meetingType = hit.meetingType?.trim().toLowerCase();
  const isOnline = meetingType === 'virtual' || meetingType === 'online';

  const cityLabel = groupHitCityLabel(hit, campusCityByName);
  const locationLabel = isOnline
    ? copy.card.online
    : distanceLabel
      ? `${cityLabel} · ${distanceLabel}`
      : cityLabel;

  const schedule = formatGroupCardSchedule(
    hit.meetingDay,
    hit.meetingTime,
    copy,
  );
  const photos = getCardPhotos(hit);
  // A topic the search matched turns into a match tag, like a picked filter.
  const searchMatch = getGroupSearchMatch(hit, copy);
  const tags = getGroupCardTags(
    hit,
    searchMatch?.kind === 'topic'
      ? {
          ...selectedTagFilters,
          topics: [...(selectedTagFilters.topics ?? []), ...searchMatch.topics],
        }
      : selectedTagFilters,
    copy,
    practiceTags,
  );
  // Matched by the search but not picked as a filter, for the screen-reader
  // label. Tags carry their shown (maybe Spanish) labels, so compare those.
  const pickedTags = new Set(Object.values(selectedTagFilters).flat());
  const searchOnlyTopics = new Set(
    searchMatch?.kind === 'topic'
      ? searchMatch.topics
          .filter((tag) => !pickedTags.has(tag))
          .map(copy.tagLabel)
      : [],
  );
  const campusLabel = formatCampusLabel(hit.campusName || '', { short: true });
  const groupSize = useGroupSize(hit.groupId);

  return (
    <Link
      prefetch='intent'
      to={groupSingleUrl}
      className={cn(
        // Six rows: where & when, photos, title, summary, tags, footer.
        'group relative grid h-full w-full gap-y-3 rounded-[24px] p-5',
        alignRowsInGrid
          ? 'row-span-6 grid-rows-subgrid'
          : 'grid-rows-[auto_auto_auto_auto_auto_1fr]',
        'transition-transform duration-300 ease-out hover:-translate-y-1',
        styles.card,
      )}
    >
      {/* Where & when: pin = where it meets, globe = online (never the campus) */}
      <div className='flex flex-col gap-0.5'>
        <div className={cn('flex items-center gap-1.5', styles.heading)}>
          <Icon
            name={isOnline ? 'globe' : 'mapFilled'}
            size={18}
            color='currentColor'
          />
          <p className='text-[17px] font-extrabold leading-[1.3]'>
            {locationLabel}
          </p>
        </div>
        {schedule && (
          <p className={cn('text-base font-medium leading-[1.3]', styles.body)}>
            {schedule}
          </p>
        )}
      </div>

      <PhotoCollage photos={photos} borderClass={styles.photoBorder} />

      {/* Title and the search match note share one grid row. */}
      <div className='flex flex-col gap-1.5'>
        <h3
          className={cn(
            'text-[30px] font-extrabold leading-[1.05] tracking-[-0.3px] line-clamp-3 break-words',
            styles.heading,
          )}
        >
          {hit.title}
        </h3>
        {searchMatch && (
          <p
            className={cn(
              'flex items-center gap-1.5 text-[15px] font-bold leading-[1.3]',
              styles.matchNote,
            )}
          >
            <Icon name='searchAlt' size={14} color='currentColor' />
            {searchMatch.note}
          </p>
        )}
      </div>

      {/* Summary and tags always render (even empty) to keep the six grid rows. */}
      <p className={cn('text-[15px] leading-[1.45] line-clamp-3', styles.body)}>
        {hit.summary}
      </p>

      <div className='flex flex-wrap content-start gap-2'>
        {tags.map(({ label, state }) => (
          <span
            key={label}
            className={cn(
              'flex items-center gap-1 rounded-full border-[1.5px] px-3 py-1.5 text-sm font-semibold leading-[1.2]',
              state === 'match' && 'border-ocean bg-ocean text-white',
              state === 'missing' && cn('border-dashed', styles.missingTag),
              state === 'plain' && styles.tag,
            )}
          >
            {state !== 'plain' && (
              <span aria-hidden className='flex'>
                <Icon
                  name={state === 'match' ? 'check' : 'x'}
                  size={14}
                  color='currentColor'
                />
              </span>
            )}
            {tagStateLabel(state, copy) && (
              <span className='sr-only'>
                {state === 'match' && searchOnlyTopics.has(label)
                  ? copy.card.matchesSearch
                  : tagStateLabel(state, copy)}
              </span>
            )}
            {label}
          </span>
        ))}
      </div>

      {/* Footer: campus pill (people icon = campus community), member range, open arrow */}
      <div className='flex flex-col items-start gap-2.5 self-end pr-12'>
        {campusLabel && (
          <span
            className={cn(
              'flex items-center gap-[7px] rounded-full border-[1.5px] py-1.5 pl-2.5 pr-3.5 text-[15px] font-bold leading-[1.3]',
              styles.accent,
            )}
          >
            <Icon name='usersSolid' size={18} color='currentColor' />
            {campusLabel}
          </span>
        )}
        {groupSize === 'new' ? (
          <NewGroupBadge stacked className={styles.newBadge} />
        ) : groupSize ? (
          <p
            className={cn(
              'text-lg font-extrabold leading-[1.3]',
              styles.heading,
            )}
          >
            {copy.card.sizes[groupSize]}
          </p>
        ) : groupSize === undefined && hit.groupId ? (
          // Holds the range's line while it loads, so the card doesn't jump.
          <span
            aria-hidden
            data-testid='group-size-loading'
            className='h-[23px]'
          />
        ) : null}
      </div>
      <span
        aria-hidden
        className='absolute bottom-3 right-3 flex size-11 items-center justify-center rounded-full bg-ocean transition-colors group-hover:bg-navy'
      >
        <Icon name='arrowRight' size={20} color='white' />
      </span>
    </Link>
  );
}
