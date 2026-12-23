import { formatCampusLabel } from '~/routes/group-finder/v2/group-campuses';

import {
  CLASS_FILTER_ATTRIBUTES,
  type ClassFilterAttribute,
  type ClassFilters,
} from './class-finder-v2-url-state';

export type ClassFilterChip = {
  attribute: ClassFilterAttribute;
  value: string;
  label: string;
};

/** Values that read differently on the site. */
const VALUE_LABELS: Partial<
  Record<ClassFilterAttribute, Record<string, string>>
> = {
  format: {
    'In Person': 'In person',
    Virtual: 'Online',
    'On Demand': 'On demand',
  },
  time: { workshop: 'Workshops', class: 'Classes' },
  language: { Spanish: 'Español' },
};

/** The class designs name a campus without "Campus": "Okeechobee". */
const campusLabel = (campus: string) =>
  formatCampusLabel(campus, { short: true }).replace(/ Campus$/, '');

/** One chip per applied filter. Their count is the number on the Filters button. */
export function getClassFilterChips(
  filters: ClassFilters = {},
): ClassFilterChip[] {
  return CLASS_FILTER_ATTRIBUTES.flatMap((attribute) =>
    (filters[attribute] ?? []).map((value) => ({
      attribute,
      value,
      label:
        attribute === 'campus'
          ? campusLabel(value)
          : (VALUE_LABELS[attribute]?.[value] ?? value),
    })),
  );
}

/** Adds the value, or takes it out if it's already picked. */
export function toggleClassFilter(
  filters: ClassFilters,
  { attribute, value }: Pick<ClassFilterChip, 'attribute' | 'value'>,
): ClassFilters {
  const { [attribute]: values = [], ...rest } = filters;
  const next = values.includes(value)
    ? values.filter((v) => v !== value)
    : [...values, value];
  return next.length > 0 ? { ...rest, [attribute]: next } : rest;
}
