import { formatCampusLabel } from '~/routes/group-finder/v2/group-campuses';

import { CLASS_FINDER_FACET_ATTRIBUTES } from '../finder/components/build-class-finder-algolia-search';

export type ClassRefinements = Record<string, string[]>;

export type ClassFilterChip = {
  attribute: string;
  value: string;
  label: string;
};

/** Index values that read differently on the site. */
const VALUE_LABELS: Record<string, Record<string, string>> = {
  language: { Spanish: 'Español' },
  format: { 'In Person': 'In person', Virtual: 'Online' },
};

/** The class designs name a campus without "Campus": "Okeechobee". */
const campusLabel = (campus: string) =>
  formatCampusLabel(campus, { short: true }).replace(/ Campus$/, '');

/** One chip per applied filter. Their count is the number on the Filters button. */
export function getClassFilterChips(
  refinements: ClassRefinements = {},
): ClassFilterChip[] {
  return CLASS_FINDER_FACET_ATTRIBUTES.flatMap((attribute) =>
    (refinements[attribute] ?? []).map((value) => ({
      attribute,
      value,
      label:
        attribute === 'campus'
          ? campusLabel(value)
          : (VALUE_LABELS[attribute]?.[value] ?? value),
    })),
  );
}

export function withoutClassFilter(
  refinements: ClassRefinements = {},
  { attribute, value }: ClassFilterChip,
): ClassRefinements {
  const { [attribute]: values = [], ...rest } = refinements;
  const kept = values.filter((v) => v !== value);
  return kept.length > 0 ? { ...rest, [attribute]: kept } : rest;
}
