import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import {
  useInstantSearch,
  useRefinementList,
  useStats,
} from 'react-instantsearch';

import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import type { icons } from '~/lib/icons';
import {
  CHILD_CARE_OPTIONS,
  GROUP_FOR_OPTIONS,
  LANGUAGE_OPTIONS,
  MEETING_DAY_OPTIONS,
  MEETING_FREQUENCY_OPTIONS,
  MEETING_TIME_OF_DAY_OPTIONS,
  type AppliedFilterChip,
  type GroupFilterLists,
  type GroupFilterOption,
} from '../group-filter-options';
import { useGroupFinderCopy } from '../group-finder-copy';
import type { SoftFilterResultFields } from '../soft-filter-search-client';

/**
 * Groups Finder 2.0 "Group filters": a full-screen sheet on mobile and a
 * right-hand panel on desktop (Figma 3599-1084, 3599-1334, 3599-1605).
 * Every pick applies at once; the footer button shows the live count and
 * closes the panel.
 */
export function GroupFiltersPanel({
  open,
  onOpenChange,
  chips,
  onRemoveChip,
  onClearAll,
  distanceControl,
  campusControl,
  ageInput,
  setAgeInput,
  filterLists,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chips: AppliedFilterChip[];
  onRemoveChip: (chip: AppliedFilterChip) => void;
  onClearAll: () => void;
  distanceControl: ReactNode;
  campusControl: ReactNode;
  ageInput: string;
  setAgeInput: (age: string) => void;
  /** Interests and "Meet people who are", from Rock (the loader's `filterLists`). */
  filterLists: GroupFilterLists;
}) {
  const copy = useGroupFinderCopy();
  const t = copy.filtersPanel;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-[500] bg-navy/50 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0 motion-safe:duration-300' />
        {/* Slides up as a sheet on phones and in from the right on desktop. */}
        <Dialog.Content
          aria-describedby={undefined}
          className='fixed inset-0 z-[501] flex flex-col bg-[#F1F5F8] ease-out md:left-auto md:w-[30rem] md:shadow-xl motion-safe:duration-300 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-bottom motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:slide-out-to-bottom md:motion-safe:data-[state=open]:slide-in-from-bottom-0 md:motion-safe:data-[state=closed]:slide-out-to-bottom-0 md:motion-safe:data-[state=open]:slide-in-from-right md:motion-safe:data-[state=closed]:slide-out-to-right'
        >
          <div className='flex items-center gap-3 border-b border-[#E5E7EB] bg-white px-5 py-4'>
            <Dialog.Close aria-label={t.close} className='text-navy'>
              <Icon name='x' size={24} />
            </Dialog.Close>
            <Dialog.Title className='flex-1 text-xl font-extrabold text-navy'>
              {t.title}
            </Dialog.Title>
            <button
              type='button'
              onClick={onClearAll}
              disabled={chips.length === 0}
              className='text-base font-bold text-ocean disabled:opacity-40'
            >
              {copy.filtersBar.clearAll}
            </button>
          </div>

          <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4'>
            {chips.length > 0 ? (
              <div className='flex flex-col gap-2'>
                <p className='text-sm font-semibold text-text-secondary'>
                  {t.applied(chips.length)}
                </p>
                <ul className='flex flex-wrap gap-2'>
                  {chips.map((chip) => (
                    <li key={chip.key}>
                      <button
                        type='button'
                        onClick={() => onRemoveChip(chip)}
                        aria-label={copy.filtersBar.remove(chip.label)}
                        className='inline-flex max-w-full items-center gap-2 rounded-full bg-[#DAEAF1] py-1.5 pl-3.5 pr-3 text-sm font-semibold text-navy'
                      >
                        <span className='truncate'>{chip.label}</span>
                        <Icon name='x' size={16} className='shrink-0' />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <FilterSection icon='map' title={t.whereItMeets}>
              {distanceControl}
            </FilterSection>

            <FilterSection
              icon='group'
              title={t.whoIsInTheGroup}
              subtitle={t.whoSubtitle}
            >
              {campusControl}
              <FacetField label={t.groupFor}>
                <AudienceGrid />
              </FacetField>
              <FacetField label={t.peopleWhoAre}>
                <PillGroup
                  attribute='peopleWhoAre'
                  options={filterLists.peopleWhoAre}
                />
              </FacetField>
              <FacetField label={t.language}>
                <PillGroup attribute='language' options={LANGUAGE_OPTIONS} />
              </FacetField>
              <div className='flex items-center justify-between gap-4'>
                <label htmlFor='group-filters-age' className='flex flex-col'>
                  <span className='text-base font-bold text-navy'>
                    {t.yourAge}
                  </span>
                  <span className='text-sm text-text-secondary'>
                    {t.ageHint}
                  </span>
                </label>
                <input
                  id='group-filters-age'
                  type='text'
                  inputMode='numeric'
                  maxLength={3}
                  placeholder={t.agePlaceholder}
                  value={ageInput}
                  onChange={(e) =>
                    setAgeInput(e.target.value.replace(/\D/g, ''))
                  }
                  className='h-12 w-20 shrink-0 rounded-lg border border-[#DEE0E3] text-center text-base text-navy outline-none placeholder:text-[#9CA3AF] focus:border-ocean'
                />
              </div>
              <FacetField label={t.childCare}>
                <PillGroup
                  attribute='adultsOnly'
                  options={CHILD_CARE_OPTIONS}
                />
              </FacetField>
            </FilterSection>

            <FilterSection
              icon='calendar'
              title={t.schedule}
              subtitle={t.scheduleSubtitle}
            >
              <FacetField label={t.meetingDay}>
                <MeetingDays />
              </FacetField>
              <FacetField label={t.howOften}>
                <TileGroup
                  attribute='meetingFrequency'
                  options={MEETING_FREQUENCY_OPTIONS}
                />
              </FacetField>
              <FacetField label={t.timeOfDay}>
                <TileGroup
                  attribute='meetingTimeOfDay'
                  options={MEETING_TIME_OF_DAY_OPTIONS}
                  optionIcons={TIME_OF_DAY_ICONS}
                />
              </FacetField>
            </FilterSection>

            <FilterSection
              icon='heart'
              title={t.interests}
              subtitle={t.interestsSubtitle}
            >
              {filterLists.topicBands.map((band) => (
                <TopicBand key={band.title} {...band} />
              ))}
            </FilterSection>
          </div>

          <div className='border-t border-[#E5E7EB] bg-white px-4 py-4'>
            <ShowGroupsButton onClick={() => onOpenChange(false)} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Closes the panel. Shows the same count as the results behind it: every
 * group listed, including ones that meet only some picks.
 */
function ShowGroupsButton({ onClick }: { onClick: () => void }) {
  const t = useGroupFinderCopy().filtersPanel;
  const { nbHits } = useStats();
  const { results, status } = useInstantSearch();
  const { closestMatch } = (results ?? {}) as SoftFilterResultFields;
  // Until a first search answers, 0 hits means "not known yet".
  const isUnknown =
    status === 'error' ||
    !results ||
    (results as { __isArtificial?: boolean }).__isArtificial;
  const label = isUnknown
    ? t.showGroups
    : closestMatch || nbHits === 0
      ? t.seeClosestMatch
      : t.showGroupCount(nbHits);
  return (
    <button
      type='button'
      onClick={onClick}
      className='flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-ocean px-6 text-lg font-bold text-white transition-colors hover:bg-navy'
    >
      {label}
      <Icon name='arrowRight' size={20} />
    </button>
  );
}

function FilterSection({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: keyof typeof icons;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className='flex flex-col gap-5 rounded-3xl bg-white p-5'>
      <div className='flex items-center gap-4'>
        <span className='flex size-11 shrink-0 items-center justify-center rounded-full bg-[#E3F2F8] text-ocean'>
          <Icon name={icon} size={22} />
        </span>
        <div className='flex flex-col'>
          <h2 className='text-xl font-extrabold text-navy'>{title}</h2>
          {subtitle ? (
            <p className='text-sm text-text-secondary'>{subtitle}</p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function FacetField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div role='group' aria-label={label} className='flex flex-col gap-3'>
      <p
        aria-hidden
        className='text-xs font-bold uppercase tracking-wider text-[#6B7280]'
      >
        {label}
      </p>
      {children}
    </div>
  );
}

/**
 * Toggle one value of a facet. Reads picks from uiState so values with no hits
 * still show as on. `shown` drops options no group has in Algolia (facet counts
 * ignore the soft picks, so only hard limits such as Online only shrink them);
 * a picked option always stays, and every option shows until results load.
 */
function useFacetToggle(attribute: string) {
  const { items, refine } = useRefinementList({ attribute, limit: 50 });
  const { indexUiState } = useInstantSearch();
  const picked = indexUiState.refinementList?.[attribute] ?? [];
  const isOn = (value: string) => picked.includes(value);
  const shown = (options: GroupFilterOption[]) =>
    items.length === 0
      ? options
      : options.filter(
          (o) => isOn(o.value) || items.some((item) => item.value === o.value),
        );
  return { isOn, toggle: refine, shown };
}

const optionButton =
  'border border-[#DEE0E3] bg-white text-navy transition-colors hover:border-ocean aria-pressed:border-ocean aria-pressed:bg-ocean aria-pressed:text-white';

function PillGroup({
  attribute,
  options,
}: {
  attribute: string;
  options: GroupFilterOption[];
}) {
  const copy = useGroupFinderCopy();
  const { isOn, toggle, shown } = useFacetToggle(attribute);
  return (
    <div className='flex flex-wrap gap-2'>
      {shown(options).map((option) => (
        <button
          key={option.value}
          type='button'
          aria-pressed={isOn(option.value)}
          onClick={() => toggle(option.value)}
          className={cn(
            optionButton,
            'rounded-full px-4 py-2 text-base font-semibold',
          )}
        >
          {copy.optionLabel(option)}
        </button>
      ))}
    </div>
  );
}

/** One Interests band; hidden when no group has any of its topics. */
function TopicBand({
  title,
  options,
}: {
  title: string;
  options: GroupFilterOption[];
}) {
  const copy = useGroupFinderCopy();
  const { shown } = useFacetToggle('topics');
  if (shown(options).length === 0) return null;
  return (
    <FacetField label={copy.tagLabel(title)}>
      <PillGroup attribute='topics' options={options} />
    </FacetField>
  );
}

/** Figma's icon above each Time of day tile (3599-1918). */
const TIME_OF_DAY_ICONS: Record<string, keyof typeof icons> = {
  Morning: 'sunrise',
  Afternoon: 'sun',
  Evening: 'moon',
};

function TileGroup({
  attribute,
  options,
  optionIcons,
}: {
  attribute: string;
  options: GroupFilterOption[];
  /** Icon per option value, shown above its label. */
  optionIcons?: Record<string, keyof typeof icons>;
}) {
  const copy = useGroupFinderCopy();
  const { isOn, toggle, shown } = useFacetToggle(attribute);
  return (
    <div className='grid grid-cols-3 gap-2'>
      {shown(options).map((option) => (
        <button
          key={option.value}
          type='button'
          aria-pressed={isOn(option.value)}
          onClick={() => toggle(option.value)}
          className={cn(
            optionButton,
            'min-h-12 rounded-xl px-2 py-2 text-sm font-bold',
            optionIcons &&
              'flex min-h-[76px] flex-col items-center justify-center gap-1.5',
          )}
        >
          {optionIcons?.[option.value] && (
            <Icon name={optionIcons[option.value]} size={22} />
          )}
          {copy.optionLabel(option)}
        </button>
      ))}
    </div>
  );
}

function MeetingDays() {
  const copy = useGroupFinderCopy();
  const { isOn, toggle, shown } = useFacetToggle('meetingDay');
  return (
    <div className='flex justify-between gap-1'>
      {shown(MEETING_DAY_OPTIONS).map((day) => (
        <button
          key={day.value}
          type='button'
          aria-pressed={isOn(day.value)}
          aria-label={copy.optionLabel(day)}
          onClick={() => toggle(day.value)}
          className={cn(
            optionButton,
            'flex size-10 items-center justify-center rounded-full text-base font-bold',
          )}
        >
          {copy.dayInitial(day.value)}
        </button>
      ))}
    </div>
  );
}

function AudienceGrid() {
  const copy = useGroupFinderCopy();
  const { isOn, toggle, shown } = useFacetToggle('groupFor');
  return (
    <div className='grid grid-cols-4 gap-2'>
      {shown(GROUP_FOR_OPTIONS).map((option) => {
        const on = isOn(option.value);
        return (
          <button
            key={option.value}
            type='button'
            aria-pressed={on}
            onClick={() => toggle(option.value)}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border px-1 py-3 text-sm font-bold transition-colors',
              on
                ? 'border-ocean bg-[#E3F2F8] text-navy'
                : 'border-[#DEE0E3] bg-white text-navy hover:border-ocean',
            )}
          >
            <span
              className={cn(
                'flex size-12 items-center justify-center rounded-full',
                on ? 'bg-ocean text-white' : 'bg-[#E3F2F8] text-navy',
              )}
            >
              <AudienceIcon value={option.value} />
            </span>
            {copy.optionLabel(option)}
          </button>
        );
      })}
    </div>
  );
}

/** Figma's person figures: a body bar for Men, a dress for Women. */
function AudienceIcon({ value }: { value: string }) {
  if (value === 'Anyone') return <Icon name='group' size={26} />;
  if (value === 'Couples') return <Icon name='maleFemale' size={26} />;
  return (
    <svg
      viewBox='0 0 24 24'
      width={26}
      height={26}
      fill='currentColor'
      aria-hidden
    >
      <circle cx='12' cy='5' r='2.75' />
      {value === 'Women' ? (
        <path d='M12 9c-1.6 0-2.6.9-3 2.4L7.2 19h3.3v3h3v-3h3.3L15 11.4C14.6 9.9 13.6 9 12 9Z' />
      ) : (
        <rect x='9' y='9' width='6' height='13' rx='3' />
      )}
    </svg>
  );
}
