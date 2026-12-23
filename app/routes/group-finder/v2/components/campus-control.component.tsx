import { useId, useMemo, useState } from 'react';
import { useRefinementList } from 'react-instantsearch';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';

import {
  campusListLabel,
  campusListNote,
  compareCampuses,
  isEspanolCampus,
  isOnlineCampus,
} from '../group-campuses';
import { useGroupFinderCopy } from '../group-finder-copy';

export type LatLng = { lat: number; lng: number };

/** Straight-line miles between two points (haversine). */
export function milesBetween(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

export function roundMiles(miles: number) {
  return miles < 10 ? Math.round(miles * 10) / 10 : Math.round(miles);
}

/**
 * Campus band (Figma 3602-2423, 3602-3198): pick one campus from the
 * `campusName` facet, and optionally show only that campus's groups.
 * Picking a campus ranks results (Rule 3); the switch makes it a hard limit.
 */
export function GroupFinderCampusControl({
  campusGeoByName,
  startingPoint,
  campusOnly,
  onCampusOnlyChange,
  onClear,
}: {
  campusGeoByName: Record<string, LatLng>;
  startingPoint: LatLng | null;
  campusOnly: boolean;
  onCampusOnlyChange: (campusOnly: boolean) => void;
  /** Drops the campus and the switch in one URL write. */
  onClear: () => void;
}) {
  const copy = useGroupFinderCopy();
  const { items, refine } = useRefinementList({
    attribute: 'campusName',
    limit: 50,
  });
  const [listOpen, setListOpen] = useState(false);
  const [search, setSearch] = useState('');
  const switchId = useId();
  const listId = useId();

  const selected = items.find((item) => item.isRefined)?.value ?? null;

  const campuses = useMemo(() => {
    // Facet values shrink to the picked campus once "Only groups from this
    // campus" is on, so every campus from the locations index is listed too.
    const names = new Set([
      ...items.map((item) => item.value),
      ...Object.keys(campusGeoByName),
    ]);
    const rows = [...names].map((value) => {
      const isOnline = isOnlineCampus(value);
      const geo = campusGeoByName[value];
      const miles =
        !isOnline && geo && startingPoint
          ? milesBetween(startingPoint, geo)
          : null;
      return { value, label: campusListLabel(value), isOnline, miles };
    });
    // Nearest first when a starting point is set; online campuses last.
    return rows.sort(
      (a, b) =>
        Number(a.isOnline) - Number(b.isOnline) ||
        (a.miles ?? Infinity) - (b.miles ?? Infinity) ||
        compareCampuses(a.value, b.value),
    );
  }, [items, campusGeoByName, startingPoint]);

  const query = search.trim().toLowerCase();
  const visible = query
    ? campuses.filter((c) =>
        // The raw name too, so "everywhere" still finds the online campus.
        `${c.value} ${c.label}`.toLowerCase().includes(query),
      )
    : campuses;

  const choose = (value: string) => {
    // Single select: drop the old pick before adding the new one.
    items.forEach((item) => {
      if (item.isRefined && item.value !== value) refine(item.value);
    });
    if (value !== selected) refine(value);
    setListOpen(false);
    setSearch('');
  };

  return (
    <div className='flex w-full min-w-0 flex-col gap-2'>
      {/* "Your campus" card: picked campus, opens the list below */}
      <div className='flex flex-col gap-3 rounded-[18px] bg-[#0B3A52] p-4 text-white'>
        <button
          type='button'
          aria-expanded={listOpen}
          aria-controls={listId}
          onClick={() => setListOpen((open) => !open)}
          className='flex w-full flex-col gap-1.5 text-left'
        >
          <span className='text-[11px] font-extrabold uppercase leading-[1.3] tracking-wider text-[#8FD8F2]'>
            {copy.campus.yourCampus}
          </span>
          <span className='flex w-full items-center gap-2'>
            <Icon name='church' size={20} className='shrink-0' />
            <span className='min-w-0 flex-1 text-[21px] font-extrabold leading-[1.2]'>
              {selected ? campusListLabel(selected) : copy.campus.choose}
            </span>
            <Icon
              name={listOpen ? 'chevronUp' : 'chevronDown'}
              size={20}
              className='shrink-0'
            />
          </span>
        </button>
        <div className='flex items-center justify-between gap-3 border-t border-[#2A5C76] pt-3'>
          <label
            htmlFor={switchId}
            className='text-[15px] font-semibold leading-[1.3]'
          >
            {copy.campus.onlyThisCampus}
          </label>
          <button
            id={switchId}
            type='button'
            role='switch'
            aria-checked={campusOnly}
            disabled={!selected}
            onClick={() => onCampusOnlyChange(!campusOnly)}
            className={cn(
              'relative h-6 w-10 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              campusOnly ? 'bg-ocean' : 'bg-white/30',
            )}
          >
            <span
              className={cn(
                'absolute left-0 top-0.5 size-5 rounded-full bg-white shadow transition-transform',
                campusOnly ? 'translate-x-[18px]' : 'translate-x-0.5',
              )}
            />
          </button>
        </div>
        <p className='text-[13px] leading-[1.4] text-[#A9C7D6]'>
          {copy.campus.differs}
        </p>
      </div>

      {listOpen ? (
        <div
          id={listId}
          className='flex flex-col gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-md'
        >
          <div className='flex min-h-11 items-center gap-2 rounded-full border border-[#DEE0E3] px-3'>
            <Icon
              name='search'
              size={18}
              className='shrink-0 text-text-secondary'
            />
            <input
              type='search'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.campus.search}
              aria-label={copy.campus.search}
              className='min-w-0 flex-1 bg-transparent text-base text-text-primary outline-none placeholder:text-[#909090] md:text-sm'
            />
          </div>
          <ul className='flex max-h-72 flex-col overflow-y-auto'>
            {visible.map((campus) => {
              const isSelected = campus.value === selected;
              const detail = [
                isSelected && copy.campus.yourCampus,
                campus.isOnline
                  ? copy.campus.online
                  : campusListNote(campus.value),
                campus.miles != null &&
                  copy.card.milesAway(roundMiles(campus.miles)),
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <li
                  key={campus.value}
                  className='border-b border-[#E5E7EB] last:border-0'
                >
                  <button
                    type='button'
                    aria-pressed={isSelected}
                    onClick={() => choose(campus.value)}
                    className='flex w-full items-center gap-3 py-2.5 text-left'
                  >
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F8] text-navy',
                        isSelected && 'bg-[#E3F2F8] text-ocean',
                      )}
                    >
                      <Icon
                        name={campus.isOnline ? 'globe' : 'church'}
                        size={18}
                      />
                    </span>
                    <span className='flex min-w-0 flex-1 flex-col'>
                      <span className='flex flex-wrap items-center gap-x-2 gap-y-1'>
                        <span className='text-sm font-semibold text-navy'>
                          {campus.label}
                        </span>
                        {/* The name already says it, so screen readers skip the tag. */}
                        {isEspanolCampus(campus.value) ? (
                          <span
                            aria-hidden
                            className='shrink-0 rounded-full bg-[#E3F2F8] px-2 py-0.5 text-[11px] font-bold text-[#005F80]'
                          >
                            Español
                          </span>
                        ) : null}
                      </span>
                      {detail ? (
                        <span
                          className={cn(
                            'text-xs text-text-secondary',
                            isSelected && 'text-ocean',
                          )}
                        >
                          {detail}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <span className='flex size-5 shrink-0 items-center justify-center rounded-full bg-ocean text-white'>
                        <Icon name='check' size={14} />
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
            {visible.length === 0 ? (
              <li className='py-3 text-sm text-text-secondary'>
                {copy.campus.noMatch(search)}
              </li>
            ) : null}
          </ul>
          {selected ? (
            <button
              type='button'
              onClick={onClear}
              className='self-start text-sm font-semibold text-ocean'
            >
              {copy.campus.clear}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
