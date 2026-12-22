import type { GroupFinderUrlState } from '../group-finder-url-state';
import { formatCampusLabel } from './components/group-hit-v2.component';
import { GROUP_FINDER_COPY, type GroupFinderCopy } from './group-finder-copy';
import { isNoLimitRadius, getGroupFinderRadius } from './hard-search-params';

/** One button in the filter panel: an Algolia facet value and what it reads as. */
export type GroupFilterOption = { value: string; label: string };

/** "A group for" grid (Figma 3599-1084), `groupFor` facet. */
export const GROUP_FOR_OPTIONS: GroupFilterOption[] = [
  { value: 'Men', label: 'Men' },
  { value: 'Women', label: 'Women' },
  { value: 'Anyone', label: 'Anyone' },
  { value: 'Couples', label: 'Couples' },
];

/**
 * "I want to meet people who are" (`peopleWhoAre`). Figma's labels are
 * singular; the last three values are in Algolia but not in Figma.
 */
export const PEOPLE_WHO_ARE_OPTIONS: GroupFilterOption[] = [
  { value: 'Single', label: 'Single' },
  { value: 'Engaged', label: 'Engaged' },
  { value: 'Married', label: 'Married' },
  { value: 'Parents', label: 'Parent' },
  { value: 'Divorced', label: 'Divorced' },
  { value: 'New Believers', label: 'New Believer' },
  { value: 'Professionals', label: 'Professional' },
  { value: 'Young Adults', label: 'Young Adult' },
  { value: 'Empty Nesters', label: 'Empty Nester' },
];

export const LANGUAGE_OPTIONS: GroupFilterOption[] = [
  { value: 'English', label: 'English' },
  { value: 'Spanish', label: 'Español' },
  { value: 'Other', label: 'Other' },
];

/** Child care, on the `adultsOnly` facet ("True" / "False"). */
export const CHILD_CARE_OPTIONS: GroupFilterOption[] = [
  { value: 'False', label: 'Kids welcome' },
  { value: 'True', label: 'Adults only' },
];

/** Day buttons read M T W T F S S; the label is for chips and screen readers. */
export const MEETING_DAY_OPTIONS: GroupFilterOption[] = [
  { value: 'Monday', label: 'Monday' },
  { value: 'Tuesday', label: 'Tuesday' },
  { value: 'Wednesday', label: 'Wednesday' },
  { value: 'Thursday', label: 'Thursday' },
  { value: 'Friday', label: 'Friday' },
  { value: 'Saturday', label: 'Saturday' },
  { value: 'Sunday', label: 'Sunday' },
];

export const MEETING_FREQUENCY_OPTIONS: GroupFilterOption[] = [
  { value: 'Weekly', label: 'Weekly' },
  { value: 'Bi-Weekly', label: 'Twice a month' },
  { value: 'Monthly', label: 'Monthly' },
];

/**
 * Time of day (`meetingTimeOfDay`, CFDP-4623). George's sync sets it from the
 * meeting time: Morning before noon, Afternoon noon to 4:59 PM, Evening from
 * 5 PM. Records with no time read `unknown`, which has no tile.
 */
export const MEETING_TIME_OF_DAY_OPTIONS: GroupFilterOption[] = [
  { value: 'Morning', label: 'Morning' },
  { value: 'Afternoon', label: 'Afternoon' },
  { value: 'Evening', label: 'Evening' },
];

/** Interests (`topics`) in Figma's three bands, using only the tags Rock has today. */
export const TOPIC_BANDS: { title: string; options: GroupFilterOption[] }[] = [
  {
    title: 'Spiritual growth',
    options: ['Bible Study', 'Prayer', 'Message Discussion'].map(asOption),
  },
  {
    title: 'Life & support',
    options: ['Marriage', 'Parenting', 'Finances'].map(asOption),
  },
  {
    title: 'Community & fun',
    options: [
      'Friendship',
      'Activity/Hobby',
      'Book Club',
      'Sports',
      'Podcast',
      'Watch Party',
    ].map(asOption),
  },
];

function asOption(value: string): GroupFilterOption {
  return { value, label: value };
}

/** Facets the panel owns, in the order their chips are listed. */
const CHIP_ATTRIBUTES: { attribute: string; options: GroupFilterOption[] }[] = [
  { attribute: 'groupFor', options: GROUP_FOR_OPTIONS },
  { attribute: 'peopleWhoAre', options: PEOPLE_WHO_ARE_OPTIONS },
  { attribute: 'language', options: LANGUAGE_OPTIONS },
  { attribute: 'adultsOnly', options: CHILD_CARE_OPTIONS },
  { attribute: 'meetingDay', options: MEETING_DAY_OPTIONS },
  { attribute: 'meetingFrequency', options: MEETING_FREQUENCY_OPTIONS },
  { attribute: 'meetingTimeOfDay', options: MEETING_TIME_OF_DAY_OPTIONS },
  { attribute: 'topics', options: TOPIC_BANDS.flatMap((band) => band.options) },
];

/** An applied filter and the URL change that removes it. */
export type AppliedFilterChip = {
  key: string;
  label: string;
  remove: Partial<GroupFinderUrlState>;
};

/**
 * The applied filter chips, in panel order. Their count is the Filters badge.
 * The search query is not a filter, so it never shows here.
 */
export function getAppliedFilterChips(
  urlState: GroupFinderUrlState,
  copy: GroupFinderCopy = GROUP_FINDER_COPY.en,
): AppliedFilterChip[] {
  const chips: AppliedFilterChip[] = [];
  const refinements = urlState.refinementList ?? {};

  if (urlState.onlineOnly) {
    chips.push({
      key: 'onlineOnly',
      label: copy.chips.onlineOnly,
      remove: { onlineOnly: undefined },
    });
  } else if (urlState.lat != null && urlState.lng != null) {
    const radius = getGroupFinderRadius(urlState);
    const place = urlState.place ?? copy.chips.yourLocation;
    chips.push({
      key: 'distance',
      label: isNoLimitRadius(radius)
        ? copy.chips.anyDistance(place)
        : copy.chips.within(radius, place),
      remove: {
        lat: undefined,
        lng: undefined,
        place: undefined,
        radius: undefined,
      },
    });
  }

  const campus = refinements.campusName?.[0];
  if (campus) {
    const { campusName: _drop, ...rest } = refinements;
    const label = formatCampusLabel(campus, { short: true });
    chips.push({
      key: 'campus',
      label: urlState.campusOnly ? copy.chips.onlyCampus(label) : label,
      remove: { refinementList: rest, campusOnly: undefined },
    });
  }

  // Panel facets first, then any other facet in the URL (such as an old
  // finder link's `meetingType`), so every filter that applies can be removed.
  const rank = (attribute: string) => {
    const i = CHIP_ATTRIBUTES.findIndex((c) => c.attribute === attribute);
    return i === -1 ? CHIP_ATTRIBUTES.length : i;
  };
  const attributes = Object.keys(refinements)
    .filter((attribute) => attribute !== 'campusName')
    .sort((a, b) => rank(a) - rank(b));
  for (const attribute of attributes) {
    const options = CHIP_ATTRIBUTES[rank(attribute)]?.options ?? [];
    for (const value of refinements[attribute]) {
      chips.push({
        key: `${attribute}:${value}`,
        label: copy.optionLabel(
          options.find((o) => o.value === value) ?? { value, label: value },
        ),
        remove: {
          refinementList: {
            ...refinements,
            [attribute]: refinements[attribute].filter((v) => v !== value),
          },
        },
      });
    }
  }

  if (urlState.age?.trim()) {
    chips.push({
      key: 'age',
      label: copy.chips.age(urlState.age.trim()),
      remove: { age: undefined },
    });
  }

  return chips;
}
