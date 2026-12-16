import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm?inline';
import satori from 'satori';

import { withRockGetImageSizing } from '~/lib/utils';
import {
  type GroupCardTheme,
  formatCampusLabel,
  formatCardTime,
  formatGroupCardSchedule,
  groupThemeFor,
} from '~/routes/group-finder/v2/components/group-hit-v2.component';
import type { GroupType } from '~/routes/group-finder/types';
import {
  getGroupAreaLabel,
  isOnlineGroup,
} from '~/routes/group-single/v2/group-detail-v2';
import bold from './fonts/proxima-nova-bold.ttf?inline';
import extrabold from './fonts/proxima-nova-extrabold.ttf?inline';

const SHARE_IMAGE_WIDTH = 1200;
const SHARE_IMAGE_HEIGHT = 630;

/** Colors from the Figma "Share – Link preview" frames, one per card theme. */
const THEMES: Record<
  GroupCardTheme,
  {
    background: string;
    eyebrow: string;
    text: string;
    pill: string;
    bigCircle: string;
    smallCircle: string;
  }
> = {
  light: {
    background: '#ddf3fa',
    eyebrow: '#0092bc',
    text: '#0b2e44',
    pill: '#005f80',
    bigCircle: 'rgba(255,255,255,0.25)',
    smallCircle: 'rgba(0,146,188,0.12)',
  },
  sky: {
    background: '#a9ddf3',
    eyebrow: '#00718f',
    text: '#0b2e44',
    pill: '#005f80',
    bigCircle: 'rgba(255,255,255,0.25)',
    smallCircle: 'rgba(0,146,188,0.12)',
  },
  dark: {
    background: '#0b3a52',
    eyebrow: '#8fd8f2',
    text: '#ffffff',
    pill: '#8fd8f2',
    bigCircle: 'rgba(255,255,255,0.06)',
    smallCircle: 'rgba(0,186,240,0.12)',
  },
  gray: {
    background: '#f1f3f4',
    eyebrow: '#0092bc',
    text: '#0b2e44',
    pill: '#005f80',
    bigCircle: 'rgba(255,255,255,0.25)',
    smallCircle: 'rgba(0,146,188,0.12)',
  },
};

type PhotoLayouts = Record<
  number,
  { width: number; height: number; spots: [number, number, number][] }
>;

/** Photo size and spot in the 430×480 photo area, by photo count (Figma). */
const PHOTO_LAYOUTS: PhotoLayouts = {
  1: { width: 300, height: 330, spots: [[71, 49, -4]] },
  2: {
    width: 230,
    height: 270,
    spots: [
      [11, 80, -5],
      [188, 60, 5],
    ],
  },
  3: {
    width: 180,
    height: 220,
    spots: [
      [11, 140, -6],
      [126, 63, 2],
      [238, 169, 6],
    ],
  },
};

/**
 * Spanish cards (Danny's Figma frame, Dec 15): smaller photos kept above the
 * pill, so the longer "Español … Campus" label can run under them.
 */
const SPANISH_PHOTO_LAYOUTS: PhotoLayouts = {
  1: { width: 220, height: 250, spots: [[150, 30, -4]] },
  2: {
    width: 196,
    height: 228,
    spots: [
      [92, 69, -5],
      [235, 44, 4],
    ],
  },
  3: {
    width: 160,
    height: 190,
    spots: [
      [60, 90, -6],
      [170, 40, 2],
      [270, 100, 6],
    ],
  },
};

/** Weekdays as plurals, as in "Jueves a las 7 PM"; only Saturday and Sunday change. */
const SPANISH_DAYS: Record<string, string> = {
  Monday: 'Lunes',
  Tuesday: 'Martes',
  Wednesday: 'Miércoles',
  Thursday: 'Jueves',
  Friday: 'Viernes',
  Saturday: 'Sábados',
  Sunday: 'Domingos',
};

/** "Jueves a las 7 PM", "Domingos a la 1 PM"; mirrors formatGroupCardSchedule. */
export function formatSpanishSchedule(
  meetingDay: string | null | undefined,
  meetingTime: string | null | undefined,
): string {
  const day = SPANISH_DAYS[(meetingDay ?? '').trim()] ?? '';
  const time = formatCardTime(meetingTime);
  if (day && /^\d/.test(time)) {
    return `${day} ${/^1(\D|$)/.test(time) ? 'a la' : 'a las'} ${time}`;
  }
  return day && time ? `${day} · ${time}` : day || time;
}

const isSpanish = (group: GroupType) => group.language === 'Spanish';

const PHOTO_SIZING = { maxwidth: 600, maxheight: 600, quality: 80 } as const;

const icons = {
  calendar: (color: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 53.16 53.16" fill="none" stroke="${color}" stroke-width="4.87" stroke-linecap="round" stroke-linejoin="round"><path d="M12.18 11.08H40.98C44.04 11.08 46.52 13.55 46.52 16.61V40.98C46.52 44.04 44.04 46.52 40.98 46.52H12.18C9.13 46.52 6.65 44.04 6.65 40.98V16.61C6.65 13.55 9.13 11.08 12.18 11.08Z"/><path d="M6.65 22.15H46.52M17.72 6.65V15.51M35.44 6.65V15.51"/></svg>`,
  pin: (color: string, hole: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 53.16 53.16"><path fill="${color}" d="M26.58 48.73S43.2 33.67 43.2 21.04A16.61 16.61 0 0 0 9.97 21.04C9.97 33.67 26.58 48.73 26.58 48.73Z"/><circle fill="${hole}" cx="26.58" cy="21.05" r="6.2"/></svg>`,
  people: (color: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50.51 50.51" fill="${color}"><circle cx="17.89" cy="16.84" r="7.16"/><path d="M5.26 41.04C5.26 33.46 10.94 28.41 17.89 28.41S30.51 33.46 30.51 41.04Z"/><circle cx="34.72" cy="17.88" r="5.89"/><path d="M32.62 28.62C39.56 28.2 45.25 32.83 45.25 41.03H34.09"/></svg>`,
};

const svgSrc = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const fromDataUrl = (url: string) =>
  Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

let wasmReady: Promise<void> | undefined;

/**
 * The card's area line: the general area only, never the address (Figma share
 * rules, CFDP-4620). "At Jupiter Campus" would repeat the campus pill, so only
 * "Near …" or "Online" shows.
 */
export function shareCardArea(group: GroupType): string | null {
  const spanish = isSpanish(group);
  if (isOnlineGroup(group)) return spanish ? 'En línea' : 'Online';
  const label = getGroupAreaLabel(group);
  if (!label?.startsWith('Near ')) return null;
  return spanish ? label.replace(/^Near /, 'Cerca de ') : label;
}

/** Leader photos, then the cover to fill, up to three (as on the finder card). */
function photoUrls(group: GroupType): string[] {
  const leaders = Array.isArray(group.leaders) ? group.leaders : [];
  return [
    ...leaders.map((leader) => leader.photo?.sources?.[0]?.uri),
    group.coverImage?.sources?.[0]?.uri,
  ]
    .filter((uri): uri is string => !!uri?.trim())
    .slice(0, 3);
}

/** A photo as a data URL, or null when Rock is slow or fails. */
async function loadPhoto(uri: string): Promise<string | null> {
  try {
    const url = withRockGetImageSizing(uri.replace(/^http:/, 'https:'), {
      ...PHOTO_SIZING,
      format: 'jpg',
    });
    const res = await fetch(url, {
      signal: globalThis.AbortSignal.timeout(4000),
    });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    const data = Buffer.from(await res.arrayBuffer()).toString('base64');
    return `data:${type};base64,${data}`;
  } catch {
    return null;
  }
}

function ShareCard({ group, photos }: { group: GroupType; photos: string[] }) {
  const theme = THEMES[groupThemeFor(group.groupGuid)];
  const spanish = isSpanish(group);
  const schedule = (spanish ? formatSpanishSchedule : formatGroupCardSchedule)(
    group.meetingDay,
    group.meetingTime,
  );
  const area = shareCardArea(group);
  const campusName = group.campusName?.trim() ?? '';
  // The Spanish frame spells out "Español Royal Palm Beach Campus".
  const campus =
    spanish && campusName.includes('Español')
      ? `${campusName.replace(/^Christ Fellowship /, '')} Campus`
      : formatCampusLabel(campusName, { short: true });
  const layout = (spanish ? SPANISH_PHOTO_LAYOUTS : PHOTO_LAYOUTS)[
    photos.length
  ];
  const row = { display: 'flex', alignItems: 'center', gap: 18.6 } as const;
  const rowText = {
    fontSize: 53,
    lineHeight: 1.15,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: 588,
  } as const;

  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width: SHARE_IMAGE_WIDTH,
        height: SHARE_IMAGE_HEIGHT,
        backgroundColor: theme.background,
        color: theme.text,
        fontFamily: 'Proxima Nova',
        fontWeight: 800,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 760,
          top: -190,
          width: 600,
          height: 600,
          borderRadius: 300,
          backgroundColor: theme.bigCircle,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -130,
          top: 430,
          width: 460,
          height: 460,
          borderRadius: 230,
          backgroundColor: theme.smallCircle,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 88,
          // Spanish: wide enough for the pill; the title and rows keep to 660px.
          width: spanish ? 1072 : 660,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div style={{ fontSize: 20, letterSpacing: 2, color: theme.eyebrow }}>
          {spanish
            ? 'GRUPOS EN CHRIST FELLOWSHIP'
            : 'GROUPS AT CHRIST FELLOWSHIP'}
        </div>
        <div
          style={{
            fontSize: 64,
            lineHeight: 1,
            letterSpacing: -0.96,
            lineClamp: 2,
            maxWidth: 660,
            display: 'block',
          }}
        >
          {group.title}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 18.6,
            paddingTop: 8,
          }}
        >
          {schedule ? (
            <div style={row}>
              <img
                src={svgSrc(icons.calendar(theme.text))}
                width={53}
                height={53}
              />
              <div style={rowText}>{schedule}</div>
            </div>
          ) : null}
          {area ? (
            <div style={row}>
              <img
                src={svgSrc(icons.pin(theme.text, theme.background))}
                width={53}
                height={53}
              />
              <div style={rowText}>{area}</div>
            </div>
          ) : null}
          {campus ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '16px 34.5px 16px 24px',
                border: `4px solid ${theme.pill}`,
                borderRadius: 999,
                color: theme.pill,
              }}
            >
              <img
                src={svgSrc(icons.people(theme.pill))}
                width={50.5}
                height={50.5}
              />
              <div
                style={{
                  fontSize: 45,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  // English: inside the 660px text column. Spanish: the photos
                  // sit above the pill, so it may run under them.
                  maxWidth: spanish ? 900 : 520,
                }}
              >
                {campus}
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {layout ? (
        <div
          style={{
            position: 'absolute',
            left: 740,
            top: 76,
            width: 430,
            height: 480,
            display: 'flex',
          }}
        >
          {photos.map((src, i) => {
            const [left, top, rotate] = layout.spots[i];
            return (
              <img
                key={i}
                src={src}
                width={layout.width}
                height={layout.height}
                style={{
                  position: 'absolute',
                  left,
                  top,
                  transform: `rotate(${rotate}deg)`,
                  objectFit: 'cover',
                  border: '3px solid #ffffff',
                  borderRadius: 24,
                  boxShadow: '0px 16px 36px 0px rgba(0,26,46,0.28)',
                }}
              />
            );
          })}
        </div>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 564,
          fontSize: 22,
          fontWeight: 700,
          lineHeight: 1.2,
          opacity: 0.85,
        }}
      >
        christfellowship.church/groups
      </div>
    </div>
  );
}

/**
 * Draws a group's share card as a 1200×630 PNG. `complete` is false when a
 * photo failed to load, so the caller can cache the result only briefly.
 */
export async function renderShareCard(
  group: GroupType,
): Promise<{ png: Uint8Array<ArrayBuffer>; complete: boolean }> {
  const urls = photoUrls(group);
  const photos = (await Promise.all(urls.map(loadPhoto))).filter(
    (src): src is string => !!src,
  );
  const svg = await satori(<ShareCard group={group} photos={photos} />, {
    width: SHARE_IMAGE_WIDTH,
    height: SHARE_IMAGE_HEIGHT,
    fonts: [
      { name: 'Proxima Nova', data: fromDataUrl(bold), weight: 700 },
      { name: 'Proxima Nova', data: fromDataUrl(extrabold), weight: 800 },
    ],
  });
  // Dev reloads this module but not the wasm package, which refuses a second
  // init. Any other failure clears the promise so the next request retries.
  wasmReady ??= initWasm(fromDataUrl(resvgWasm)).catch((error: unknown) => {
    if (String(error).includes('Already initialized')) return;
    wasmReady = undefined;
    throw error;
  });
  await wasmReady;
  const png = new Uint8Array(new Resvg(svg).render().asPng());
  return { png, complete: photos.length === urls.length };
}
