import type { Coordinates } from './country-coordinates';

/** `coverImage` shape from Algolia volunteer index records. */
export interface VolunteerCoverImage {
  sources: { uri: string }[];
}

export interface VolunteerLocation {
  street: string;
  city: string;
  state: string;
  zip: string;
}

/** One volunteer opportunity hit from the Algolia volunteer index. */
export interface Volunteer {
  objectID: string;
  groupId: number;
  groupGuid: string;
  title: string;
  coverImage: VolunteerCoverImage;
  /**
   * Image URL of the group's **Event Type** Defined Value, used as the cover
   * image fallback when `coverImage` has no group photo. Indexed from Rock.
   */
  eventTypeImageUrl?: string;
  summary: string;
  campusList: string[];
  eventDateStr: string;
  eventTimeStr: string;
  eventEndDateStr: string;
  eventEndTimeStr: string;
  category: string;
  checkInLocation: string;
  location: VolunteerLocation;
  opportunityType: string[];
  spotsLeft: number;

  // Missing in Algolia index
  missionsUrl: string;
  contactName: string;
  contactEmail: string;
}

export type VolunteerList = Volunteer[];

export type Trip = {
  id: number;
  title: string;
  description: string;
  image: string;
  country: string;
  tripDate: string;
  missionsUrl: string;
  coordinates?: Coordinates;
};

export type CommunityCard = {
  title: string;
  image: string;
  ctas: { label: string; href: string }[];
};

export type RegionCard = {
  title: string;
  image: string;
  spotsLeft: number;
  description: string;
  location: string;
  date: string;
  time: string;
  href: string;
};

export interface VolunteerAtChurchResource {
  name: string;
  description: string;
  tag: string;
  image: string;
  pathname: string;
  theme?: 'christmas';
}

export interface VolunteerFeaturedEvent {
  title: string;
  subtitle: string;
  description: string;
  url: string;
  imageUrl: string;
}
