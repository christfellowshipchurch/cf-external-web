import { useEffect, type SelectHTMLAttributes } from 'react';
import { useFetcher } from 'react-router';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import type { GroupFinderNotifyLoaderData } from '~/routes/group-finder-notify/loader';
import {
  campusListLabel,
  campusListNote,
  compareCampuses,
} from '~/routes/group-finder/v2/group-campuses';

import { formInputClass } from './form-field.component';

type CampusSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'children' | 'value'
> & {
  value: string;
  /**
   * What an option submits. I'm interested sends the campus name (Rock looks
   * it up by name); the Help Me Find a Group and Remind me actions take its Guid.
   */
  valueKey: 'name' | 'guid';
  /** An option that stays in the list before it loads and after another pick, like a group's own campus. */
  presetOption?: { value: string; name: string };
  invalid?: boolean;
  placeholder?: string;
  /** A last option for people with no campus yet, such as I'm interested's (CFDP-4691). */
  noCampusOption?: { value: string; label: string };
};

/**
 * The active campuses as a select, named, noted and ordered like the Filters
 * campus list (`group-campuses.ts`): "Jupiter Campus · Indiantown Rd",
 * alphabetical, online last. Loads the list once when it mounts. `presetOption` stays an option whether or not the list has it.
 * Use it inside `FormField` with `icon`.
 */
export function CampusSelect({
  value,
  valueKey,
  presetOption,
  invalid = false,
  placeholder = 'Choose a campus',
  noCampusOption,
  className,
  ...selectProps
}: CampusSelectProps) {
  const campusesFetcher = useFetcher<GroupFinderNotifyLoaderData>();

  useEffect(() => {
    campusesFetcher.load('/group-finder-notify');
    // Load the campus list once.
  }, []);

  const byValue = new Map<string, string>();
  for (const option of [
    ...(presetOption ? [presetOption] : []),
    ...(campusesFetcher.data?.campuses ?? []).map((campus) => ({
      value: campus[valueKey],
      name: campus.name,
    })),
  ]) {
    if (option.value && !byValue.has(option.value)) {
      byValue.set(option.value, option.name);
    }
  }
  const options = [...byValue]
    .map(([optionValue, name]) => ({ value: optionValue, name }))
    .sort((a, b) => compareCampuses(a.name, b.name));

  // The browser's own arrow hugs the edge, so draw the Figma chevron, inset
  // like the field's left icon. Both sit in FormField's positioned box; a
  // wrapper here would paint the select over the left icon.
  return (
    <>
      <select
        {...selectProps}
        value={value}
        className={cn(
          formInputClass(invalid, true),
          'cursor-pointer appearance-none pr-12',
          className,
        )}
      >
        <option value=''>{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {[campusListLabel(option.name), campusListNote(option.name)]
              .filter(Boolean)
              .join(' · ')}
          </option>
        ))}
        {noCampusOption ? (
          <option value={noCampusOption.value}>{noCampusOption.label}</option>
        ) : null}
      </select>
      <Icon
        name='chevronDown'
        size={20}
        color='currentColor'
        className='pointer-events-none absolute right-4 top-1/2 -translate-y-1/2'
      />
    </>
  );
}
