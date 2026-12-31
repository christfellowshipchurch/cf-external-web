import type { ReactNode } from 'react';
import { Link } from 'react-router';

import type { icons } from '~/lib/icons';
import { cn, withRockGetImageSizing } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import type { LatLng } from '~/routes/group-finder/v2/components/campus-control.component';

import {
  getDateLine,
  getPlaceLine,
  getWorkshopLabel,
} from '../class-card-lines';
import type { ClassCard as ClassCardData } from '../matching-classes';

/** Photos show at up to 400px wide, so 800px covers 2x screens. */
const PHOTO_SIZING = {
  maxwidth: 800,
  maxheight: 800,
  quality: 80,
  format: 'jpg',
} as const;

/** A class or workshop in the finder: when and where to take it next (CFDP-4697). */
export function ClassCard({
  card,
  campuses,
  miles,
  location,
  now,
  fromClassFinderUrl,
}: {
  card: ClassCardData;
  /** The picked campus, if any. */
  campuses?: string[];
  /** Miles to the class's campus, once the visitor shares a location. */
  miles: number | null;
  /** Where the visitor is, so the class page can show miles too. */
  location: LatLng | null;
  now: Date;
  fromClassFinderUrl: string;
}) {
  const { hit, facts } = card;
  const workshopLabel = getWorkshopLabel(facts);
  const dateLine = getDateLine(card, now);
  const placeLine = getPlaceLine(card, { campuses, miles });
  const badges = [
    ...facts.formats,
    ...facts.languages.filter((language) => language === 'Español'),
  ];

  return (
    <Link
      to={{
        pathname: `/class-finder/${encodeURIComponent(hit.pathName)}`,
        // The class page starts on it, even if it came from a link and isn't saved.
        search:
          campuses?.length === 1
            ? `?${new URLSearchParams({ campus: campuses[0] })}`
            : '',
      }}
      state={{ fromClassFinder: fromClassFinderUrl, location }}
      className='flex h-full flex-col overflow-hidden rounded-3xl border border-[#eef1f3] bg-white shadow-[0px_6px_16px_0px_rgba(0,53,77,0.1)] transition-transform duration-300 hover:-translate-y-0.5'
    >
      <img
        src={withRockGetImageSizing(
          hit.coverImage.sources[0].uri,
          PHOTO_SIZING,
        )}
        alt=''
        loading='lazy'
        decoding='async'
        className='h-[190px] w-full shrink-0 object-cover min-[900px]:h-[200px]'
      />
      <div className='flex flex-1 flex-col px-5 pb-5 pt-[18px] min-[900px]:px-[22px] min-[900px]:pb-[22px] min-[900px]:pt-5'>
        <p className='text-[13px] font-extrabold leading-[1.2] tracking-[0.8px] text-ocean'>
          <span className='uppercase'>{hit.topic}</span>
          {workshopLabel && (
            <span className='font-semibold text-[#5e6670]'>
              {' '}
              · {workshopLabel}
            </span>
          )}
        </p>
        <h2 className='mt-[7px] text-[19px] font-extrabold leading-[1.2] text-[#0b2e44] min-[900px]:text-2xl'>
          {hit.title}
        </h2>
        <div className='mt-2.5 flex flex-col gap-[7px] text-base leading-[1.35] text-[#5e6670] min-[900px]:mt-[9px] min-[900px]:gap-2 min-[900px]:text-[15px]'>
          <CardLine icon='calendar'>
            <span
              className={cn(
                card.availability !== 'none' && 'font-bold text-[#0b2e44]',
                dateLine.isThisWeek && 'text-ocean',
              )}
            >
              {dateLine.text}
            </span>
          </CardLine>
          {placeLine && <CardLine icon='map'>{placeLine}</CardLine>}
          {card.availability === 'none' && (
            <CardLine icon='bell'>
              <span className='font-bold text-ocean'>I am interested</span>
            </CardLine>
          )}
        </div>
        {(facts.isWorkshop || badges.length > 0) && (
          <ul className='mt-auto flex flex-wrap gap-1.5 pt-4 text-sm font-semibold leading-[1.2] text-navy'>
            {facts.isWorkshop && (
              <li className='rounded-full bg-navy px-3 py-[5px] font-bold text-white'>
                Workshop
              </li>
            )}
            {badges.map((badge) => (
              <li
                key={badge}
                className='rounded-full bg-navy-subdued px-3 py-[5px]'
              >
                {badge}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Link>
  );
}

function CardLine({
  icon,
  children,
}: {
  icon: keyof typeof icons;
  children: ReactNode;
}) {
  return (
    <p className='flex items-start gap-2'>
      <Icon
        name={icon}
        size={18}
        color='currentColor'
        className='mt-px shrink-0 self-start! text-ocean'
      />
      <span className='min-w-0'>{children}</span>
    </p>
  );
}
