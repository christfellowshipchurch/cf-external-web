import type { MouseEvent } from 'react';

import { Icon } from '~/primitives/icon/icon';

import type { ClassFilterChip } from '../class-filter-chips';

export function FilterCountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      aria-hidden
      className='flex size-[22px] shrink-0 items-center justify-center rounded-full bg-ocean text-sm font-extrabold leading-none text-white'
    >
      {count}
    </span>
  );
}

/**
 * Full-width Filters button with a hint, or the number of filters once some
 * are on, and a removable chip for each one below it (CFDP-4696).
 */
export function ClassFinderFiltersBar({
  chips,
  onRemoveChip,
  onOpenFilters,
}: {
  chips: ClassFilterChip[];
  onRemoveChip: (chip: ClassFilterChip) => void;
  onOpenFilters: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <div className='flex flex-col gap-2.5 pt-3 min-[900px]:pt-7'>
      <button
        type='button'
        onClick={onOpenFilters}
        aria-haspopup='dialog'
        aria-label={
          chips.length > 0 ? `Filters, ${chips.length} applied` : 'Filters'
        }
        className='flex h-[54px] w-full items-center gap-2.5 rounded-2xl bg-[#e6f4fa] px-[18px] text-[#0b2e44] transition-colors hover:bg-[#d3eaf3] min-[900px]:h-[62px] min-[900px]:px-6'
      >
        <Icon
          name='slider'
          size={20}
          color='currentColor'
          className='shrink-0'
        />
        <span className='text-lg font-extrabold leading-[1.2]'>Filters</span>
        {chips.length > 0 ? (
          <FilterCountBadge count={chips.length} />
        ) : (
          <span className='truncate text-sm text-[#5e6670]'>
            Campus, topic, time, language
          </span>
        )}
      </button>
      {chips.length > 0 && (
        <ul aria-label='Applied filters' className='flex flex-wrap gap-1.5'>
          {chips.map((chip) => (
            <li key={`${chip.attribute}:${chip.value}`} className='max-w-full'>
              <button
                type='button'
                onClick={() => onRemoveChip(chip)}
                aria-label={`Remove ${chip.label}`}
                className='flex h-7 max-w-full items-center gap-2.5 rounded-full border border-ocean bg-white px-[11px] text-[13px] font-bold text-ocean transition-colors hover:bg-[#e6f4fa]'
              >
                <span className='truncate'>{chip.label}</span>
                <Icon
                  name='x'
                  size={14}
                  color='currentColor'
                  className='shrink-0'
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
