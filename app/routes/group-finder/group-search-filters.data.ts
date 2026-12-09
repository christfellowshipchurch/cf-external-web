import type { SearchFilterDesktopItem } from '~/components/finders/search-filters';
import type {
  FilterPopupData,
  FilterPopupSection,
} from '~/components/finders/search-filters/filter-popup.component';

/** Desktop popover + mobile overflow sheet title (pill label remains “More”). */
export const GROUP_FINDER_MORE_POPUP_TITLE = 'More Filters';

type Coordinates = {
  lat: number | null;
  lng: number | null;
} | null;

export type GroupSearchDesktopFilterOpts = {
  coordinates: Coordinates;
  setCoordinates: (coordinates: Coordinates) => void;
  locationSource: 'zip' | 'gps' | null;
  onLocationKind: (kind: 'zip' | 'gps' | null) => void;
  /**
   * Groups Finder 2.0 controls. When set, they replace the meeting type and
   * ZIP/GPS rows (Location) and the campus dropdown (People).
   */
  v2Sections?: {
    distance: GroupFinderCustomSection;
    campus: GroupFinderCustomSection;
  };
};

type GroupFinderCustomSection = Pick<
  FilterPopupSection,
  'render' | 'hasCustomSelection' | 'resetCustom'
>;

/** Desktop / compact filter definitions (same sections as legacy `DesktopGroupFilters`). */
export function getGroupSearchDesktopFilters(
  opts: GroupSearchDesktopFilterOpts,
): SearchFilterDesktopItem[] {
  return [
    {
      id: 'location',
      label: 'Location',
      popupTitle: 'Location',
      icon: 'map',
      data: {
        showFooter: true,
        content: opts.v2Sections
          ? [{ attribute: 'meetingType', ...opts.v2Sections.distance }]
          : [
              {
                title: 'I want to meet...',
                attribute: 'meetingType',
                isMeetingType: true,
              },
              // Zip/distance rows render location inputs, not refinement items; the
              // attribute is a placeholder for the popup hooks. It must be one this
              // popup already owns (`meetingType`) so campus selections (People)
              // don't count toward — or get cleared by — the Location pill.
              {
                title: 'Filter by zip code',
                attribute: 'meetingType',
                isLocation: true,
                coordinates: opts.coordinates,
                setCoordinates: opts.setCoordinates,
                locationSource: opts.locationSource,
                onLocationKind: opts.onLocationKind,
              },
              {
                title: 'Filter by distance',
                attribute: 'meetingType',
                isCurrentLocation: true,
                coordinates: opts.coordinates,
                setCoordinates: opts.setCoordinates,
                locationSource: opts.locationSource,
                onLocationKind: opts.onLocationKind,
              },
            ],
      },
    },
    {
      id: 'people',
      label: 'People',
      popupTitle: 'People',
      icon: 'user',
      data: {
        showFooter: true,
        content: [
          {
            title: 'I want to join a group for...',
            attribute: 'groupFor',
          },
          {
            title: 'I want to meet people who are...',
            attribute: 'peopleWhoAre',
          },
          opts.v2Sections
            ? { attribute: 'campusName', ...opts.v2Sections.campus }
            : {
                title: 'I want to meet people who attend...',
                attribute: 'campusName',
                isDropdown: true,
              },
          {
            title: 'Your Age',
            attribute: 'minMaxAge',
            input: true,
            inputPlaceholder: 'Enter your Age',
            isAgeRange: true,
          },
        ],
      },
    },
    {
      id: 'topics',
      label: 'Topics',
      popupTitle: 'Topics',
      icon: 'bookOpen',
      data: {
        showFooter: true,
        content: [
          { title: 'Spiritual Growth', attribute: 'topics' },
          { title: 'Life & Support', attribute: 'topics' },
          { title: 'Community & Fun', attribute: 'topics' },
        ],
      },
    },
    {
      id: 'more',
      label: 'More',
      popupTitle: GROUP_FINDER_MORE_POPUP_TITLE,
      icon: 'sliderAlt',
      data: {
        showFooter: true,
        content: [
          {
            title: 'Meeting Days',
            attribute: 'meetingDay',
            isWeekdays: true,
          },
          {
            title: 'Meeting Frequency',
            attribute: 'meetingFrequency',
          },
          {
            title: 'Child Care',
            attribute: 'adultsOnly',
            checkboxLayout: 'horizontal',
            checkbox: true,
          },
          { title: 'Language', attribute: 'language' },
        ],
      },
    },
  ];
}

/** Narrow mobile / tablet “More” overflow: topic bands + meeting days, frequency, child care, language. */
export function getGroupFinderMoreOverflowFilterData(
  opts: GroupSearchDesktopFilterOpts,
): FilterPopupData {
  const desktop = getGroupSearchDesktopFilters(opts);
  const topics = desktop.find((f) => f.id === 'topics')!.data;
  const more = desktop.find((f) => f.id === 'more')!.data;
  return {
    showFooter: false,
    content: [...topics.content, ...more.content],
  };
}

/** Tablet/desktop full “all filters” card: location, people, topics, more. */
export function getGroupFinderTabletFiltersPanelData(
  opts: GroupSearchDesktopFilterOpts,
): FilterPopupData {
  const desktop = getGroupSearchDesktopFilters(opts);
  const location = desktop.find((f) => f.id === 'location')!.data.content;
  const people = desktop.find((f) => f.id === 'people')!.data.content;
  const tail = getGroupFinderMoreOverflowFilterData(opts).content;
  return {
    showFooter: false,
    content: [...location, ...people, ...tail],
  };
}
