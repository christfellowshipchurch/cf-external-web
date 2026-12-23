import * as Dialog from '@radix-ui/react-dialog';
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  getCurrentPositionFromUserGesture,
  getGeolocationUserMessage,
} from '~/lib/browser-geolocation';
import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import { Icon } from '~/primitives/icon/icon';
import {
  type LatLng,
  roundMiles,
} from '~/routes/group-finder/v2/components/campus-control.component';

import {
  type ClassCampus,
  getNearestCampus,
  withMiles,
} from '../class-campuses';
import { toggleClassFilter } from '../class-filter-chips';
import type {
  ClassFilterAttribute,
  ClassFilters,
} from '../class-finder-v2-url-state';

type FilterOption = { value: string; label: string; icon?: keyof typeof icons };

const FORMAT_OPTIONS: FilterOption[] = [
  { value: 'Virtual', label: 'Online', icon: 'globe' },
  { value: 'On Demand', label: 'On demand', icon: 'video' },
];

const TOPIC_OPTIONS: FilterOption[] = [
  'Spiritual Growth',
  'Relationships',
  'Finances',
  'Care & Recovery',
  'Leadership',
].map((topic) => ({ value: topic, label: topic }));

const TIME_OPTIONS: FilterOption[] = [
  { value: 'workshop', label: 'Workshop · 1–2 sessions' },
  { value: 'class', label: 'Class' },
];

const LANGUAGE_OPTIONS: FilterOption[] = [
  { value: 'English', label: 'English' },
  { value: 'Spanish', label: 'Español' },
];

type PanelProps = {
  /** The filters applied to the page. */
  filters: ClassFilters;
  onApply: (filters: ClassFilters) => void;
  /** How many classes these filters would show. Null until the search answers. */
  countClasses: (filters: ClassFilters) => number | null;
  campuses: ClassCampus[];
  /** Where the visitor is, once they share it. */
  location: LatLng | null;
  onLocationChange: (location: LatLng) => void;
};

/**
 * "Filters": a full-screen sheet on phones and a 560px panel on the right on
 * desktop (CFDP-4698). Picks are a draft until "Show {n} results"; closing the
 * panel any other way drops them.
 */
export function ClassFiltersPanel({
  open,
  onOpenChange,
  openerRef,
  ...props
}: PanelProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opened the panel, which gets focus back. */
  openerRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-[500] bg-[#0b1f2c]/50 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0 motion-safe:duration-300' />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // Radix only does this itself for its own Trigger button.
            event.preventDefault();
            openerRef.current?.focus();
          }}
          className='fixed inset-0 z-[501] flex flex-col bg-[#eef3f6] ease-out min-[900px]:left-auto min-[900px]:w-[560px] min-[900px]:shadow-[-20px_0_40px_rgba(0,30,50,0.2)] motion-safe:duration-300 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-bottom motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:slide-out-to-bottom min-[900px]:motion-safe:data-[state=open]:slide-in-from-bottom-0 min-[900px]:motion-safe:data-[state=closed]:slide-out-to-bottom-0 min-[900px]:motion-safe:data-[state=open]:slide-in-from-right min-[900px]:motion-safe:data-[state=closed]:slide-out-to-right'
        >
          {/* Mounts on each opening, so the draft starts from the page's filters. */}
          <PanelScreens {...props} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PanelScreens({
  filters,
  onApply,
  countClasses,
  campuses,
  location,
  onLocationChange,
}: PanelProps) {
  const [draft, setDraft] = useState(filters);
  const [screen, setScreen] = useState<'filters' | 'campuses'>('filters');
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const campusRef = useRef<HTMLButtonElement>(null);
  const hasSwitchedScreen = useRef(false);
  // Goes up when a campus is picked by hand, so a slow location can't undo it.
  const pickCount = useRef(0);

  // The button that had focus goes away with its screen, so move focus along.
  useEffect(() => {
    if (screen === 'campuses') {
      hasSwitchedScreen.current = true;
      backRef.current?.focus();
    } else if (hasSwitchedScreen.current) {
      campusRef.current?.focus();
    }
  }, [screen]);

  const setCampus = (campus: string | null) =>
    setDraft(({ campus: _old, ...rest }) =>
      campus ? { ...rest, campus: [campus] } : rest,
    );

  const pickCampus = (campus: string | null) => {
    pickCount.current += 1;
    setLocationError(null);
    setCampus(campus);
    setScreen('filters');
  };

  const pickNearestCampus = () => {
    const picksBefore = pickCount.current;
    setIsLocating(true);
    setLocationError(null);
    getCurrentPositionFromUserGesture(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        setIsLocating(false);
        onLocationChange(here);
        if (pickCount.current !== picksBefore) return;
        const nearest = getNearestCampus(campuses, here);
        if (nearest) pickCampus(nearest);
        else setLocationError('We couldn’t find a campus near you.');
      },
      (error) => {
        setIsLocating(false);
        setLocationError(getGeolocationUserMessage(error));
      },
    );
  };

  const campus = draft.campus?.[0];
  const campusRows = withMiles(campuses, location);
  const campusMiles = campusRows.find(({ name }) => name === campus)?.miles;
  const locationMessage = locationError && (
    <p role='alert' className='text-sm font-medium text-red-600'>
      {locationError} You can still pick a campus from the list.
    </p>
  );

  if (screen === 'campuses') {
    return (
      <>
        <PanelHeader title='Choose a campus'>
          <button
            ref={backRef}
            type='button'
            aria-label='Back to filters'
            onClick={() => setScreen('filters')}
            className={HEADER_BUTTON}
          >
            <Icon name='chevronLeft' size={24} color='currentColor' />
          </button>
        </PanelHeader>
        <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-4 pb-6 pt-2'>
          <ul>
            <CampusRow
              icon='currentLocation'
              label={
                isLocating
                  ? 'Finding your location…'
                  : 'Use my current location'
              }
              detail='We’ll pick the nearest campus'
              accent
              disabled={isLocating}
              onClick={pickNearestCampus}
            />
            {locationMessage && <li className='py-3'>{locationMessage}</li>}
            <CampusRow
              icon='gridAlt'
              label='Any campus'
              selected={!campus}
              onClick={() => pickCampus(null)}
            />
            {campusRows.map(({ name, miles }) => (
              <CampusRow
                key={name}
                icon='church'
                label={name}
                detail={miles === null ? undefined : milesAway(miles)}
                selected={name === campus}
                onClick={() => pickCampus(name)}
              />
            ))}
          </ul>
        </div>
      </>
    );
  }

  const count = countClasses(draft);
  const pills = (
    attribute: ClassFilterAttribute,
    label: string,
    options: FilterOption[],
  ) => (
    <PillGroup
      label={label}
      options={options}
      picked={draft[attribute]}
      onToggle={(value) =>
        setDraft((current) => toggleClassFilter(current, { attribute, value }))
      }
    />
  );

  return (
    <>
      <PanelHeader
        title='Filters'
        action={
          <button
            type='button'
            onClick={() => {
              pickCount.current += 1;
              setDraft({});
            }}
            disabled={Object.keys(draft).length === 0}
            className='text-[15px] font-bold leading-[1.2] text-ocean disabled:opacity-40'
          >
            Clear all
          </button>
        }
      >
        <Dialog.Close aria-label='Close' className={HEADER_BUTTON}>
          <Icon name='x' size={24} color='currentColor' />
        </Dialog.Close>
      </PanelHeader>

      <div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3'>
        <FilterSection icon='map' title='Where you’ll take it'>
          <button
            ref={campusRef}
            type='button'
            onClick={() => setScreen('campuses')}
            className='flex w-full flex-col gap-[7px] rounded-[18px] bg-[#0b3a52] p-4 text-left text-white'
          >
            <span className='text-[11px] font-extrabold uppercase leading-[1.2] tracking-[0.1em] text-[#8fd8f2]'>
              Campus
            </span>
            <span className='flex w-full items-center gap-3'>
              <Icon name='church' size={24} className='shrink-0' />
              <span className='min-w-0 flex-1 text-xl font-extrabold leading-[1.15]'>
                {campus ?? 'Any campus'}
              </span>
              <Icon name='chevronDown' size={24} className='shrink-0' />
            </span>
          </button>
          <div className='flex flex-col gap-2'>
            <button
              type='button'
              onClick={pickNearestCampus}
              disabled={isLocating}
              className='flex items-center gap-1.5 self-start text-left text-[15px] font-bold leading-[1.2] text-ocean disabled:opacity-60'
            >
              <Icon name='currentLocation' size={17} className='shrink-0' />
              {isLocating
                ? 'Finding your location…'
                : 'Use my location to pick the nearest campus'}
            </button>
            {locationMessage}
            {campus && campusMiles != null && (
              <p role='status' className='text-sm text-[#5e6670]'>
                {campus} is {milesAway(campusMiles)}
              </p>
            )}
          </div>
          <div className='flex flex-col gap-3.5'>
            <p
              aria-hidden
              className='text-xs font-extrabold uppercase leading-[1.2] tracking-[0.08em] text-[#7a8791]'
            >
              Or take it from anywhere
            </p>
            {pills('format', 'Or take it from anywhere', FORMAT_OPTIONS)}
          </div>
        </FilterSection>

        <FilterSection
          icon='heart'
          title='Topic'
          subtitle='What do you want to grow in?'
        >
          {pills('topic', 'Topic', TOPIC_OPTIONS)}
        </FilterSection>

        <FilterSection
          icon='time'
          title='Time commitment'
          subtitle='How much time do you have?'
        >
          {pills('time', 'Time commitment', TIME_OPTIONS)}
        </FilterSection>

        <FilterSection icon='globe' title='Language'>
          {pills('language', 'Language', LANGUAGE_OPTIONS)}
        </FilterSection>
      </div>

      <div className='border-t border-[#d9e2e8] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3'>
        <button
          type='button'
          onClick={() => onApply(draft)}
          className='flex h-[54px] w-full items-center justify-center gap-5 rounded-full bg-ocean px-6 text-[17px] font-bold leading-[1.2] text-white transition-colors hover:bg-navy'
        >
          <span aria-live='polite'>{showResultsLabel(count)}</span>
          <Icon name='arrowRight' size={20} color='currentColor' />
        </button>
      </div>
    </>
  );
}

const milesAway = (miles: number) => `${roundMiles(miles)} mi away`;

function showResultsLabel(count: number | null) {
  if (count === null) return 'Show results';
  if (count === 0) return 'No classes match';
  return `Show ${count} ${count === 1 ? 'result' : 'results'}`;
}

const HEADER_BUTTON =
  'flex size-10 shrink-0 items-center justify-center rounded-full text-[#0b2e44] transition-colors hover:bg-[#e6f4fa]';

function PanelHeader({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  /** The Close or Back button. */
  children: ReactNode;
}) {
  return (
    <div className='flex h-[65px] shrink-0 items-center gap-2.5 border-b border-[#0b2e44] bg-white pl-3 pr-4'>
      {children}
      <Dialog.Title className='flex-1 text-[19px] font-extrabold leading-[1.2] text-[#0b2e44]'>
        {title}
      </Dialog.Title>
      {action}
    </div>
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
    <section className='flex flex-col gap-3.5 rounded-[22px] bg-white p-5'>
      <div className='flex items-center gap-3'>
        <span className='flex size-11 shrink-0 items-center justify-center rounded-full bg-[#e6f4fa] text-ocean'>
          <Icon name={icon} size={22} color='currentColor' />
        </span>
        <div>
          <h3 className='text-xl font-extrabold leading-[1.2] text-[#0b2e44]'>
            {title}
          </h3>
          {subtitle && (
            <p className='text-sm leading-[1.2] text-[#5e6670]'>{subtitle}</p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

function PillGroup({
  label,
  options,
  picked = [],
  onToggle,
}: {
  label: string;
  options: FilterOption[];
  picked?: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div role='group' aria-label={label} className='flex flex-wrap gap-2'>
      {options.map((option) => (
        <button
          key={option.value}
          type='button'
          aria-pressed={picked.includes(option.value)}
          onClick={() => onToggle(option.value)}
          className='flex h-[39px] items-center gap-1.5 rounded-full border border-[#d9e2e8] bg-white px-[15px] text-[15px] font-semibold leading-[1.2] text-[#0b2e44] transition-colors hover:border-ocean aria-pressed:border-ocean aria-pressed:bg-ocean aria-pressed:text-white'
        >
          {option.icon && (
            <Icon name={option.icon} size={16} color='currentColor' />
          )}
          {option.label}
        </button>
      ))}
    </div>
  );
}

function CampusRow({
  icon,
  label,
  detail,
  accent = false,
  selected,
  disabled = false,
  onClick,
}: {
  icon: keyof typeof icons;
  label: string;
  detail?: string;
  accent?: boolean;
  /** Left out for a row that isn't a choice. */
  selected?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li className='border-b border-[#0b2e44]'>
      <button
        type='button'
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
        className='flex min-h-[50px] w-full items-center gap-3.5 px-1 py-[15px] text-left transition-colors hover:bg-[#f3f6f9] disabled:opacity-60'
      >
        <Icon
          name={icon}
          size={20}
          color='currentColor'
          className='shrink-0 text-ocean'
        />
        <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <span
            className={cn(
              'text-base font-bold leading-[1.2]',
              accent ? 'text-ocean' : 'text-[#0b2e44]',
            )}
          >
            {label}
          </span>
          {detail && (
            <span className='text-[13px] leading-[1.2] text-[#5e6670]'>
              {detail}
            </span>
          )}
        </span>
        {selected && (
          <Icon
            name='check'
            size={20}
            color='currentColor'
            className='shrink-0 text-ocean'
          />
        )}
      </button>
    </li>
  );
}
