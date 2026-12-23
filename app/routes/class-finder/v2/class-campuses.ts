import {
  type LatLng,
  milesBetween,
} from '~/routes/group-finder/v2/components/campus-control.component';
import {
  isEspanolCampus,
  isOnlineCampus,
} from '~/routes/group-finder/v2/group-campuses';

export type ClassCampus = { name: string; geo: LatLng | null };

export type LocationRecord = {
  campusName?: string;
  /** Place in the `/locations` list. A number, or a number as text. */
  order?: number | string;
  _geoloc?: Partial<LatLng>;
};

/**
 * The campuses in the locations index, in `/locations` order. Online is left
 * out: the panel has its own Online button, and the design's list doesn't show
 * it (CFDP-4698).
 */
export function toClassCampuses(records: LocationRecord[]): ClassCampus[] {
  const place = ({ order }: LocationRecord) => {
    const value = Number.parseInt(String(order), 10);
    return Number.isNaN(value) ? Number.MAX_SAFE_INTEGER : value;
  };
  return [...records]
    .sort((a, b) => place(a) - place(b))
    .flatMap(({ campusName, _geoloc: { lat, lng } = {} }) => {
      const name = campusName?.trim();
      if (!name || isOnlineCampus(name)) return [];
      const hasGeo = Number.isFinite(lat) && Number.isFinite(lng);
      return [{ name, geo: hasGeo ? { lat: lat!, lng: lng! } : null }];
    });
}

/** Adds the miles from a shared location and puts the nearest campus first. */
export function withMiles(
  campuses: ClassCampus[],
  location: LatLng | null,
): (ClassCampus & { miles: number | null })[] {
  return campuses
    .map((campus) => ({
      ...campus,
      miles: location && campus.geo ? milesBetween(location, campus.geo) : null,
    }))
    .sort((a, b) =>
      location ? (a.miles ?? Infinity) - (b.miles ?? Infinity) : 0,
    );
}

/**
 * The campus to pick for a shared location. Español campuses share a site with
 * another campus or sit next to one, so people choose those from the list.
 */
export function getNearestCampus(
  campuses: ClassCampus[],
  location: LatLng,
): string | null {
  const nearest = withMiles(campuses, location).find(
    ({ name, miles }) => miles !== null && !isEspanolCampus(name),
  );
  return nearest?.name ?? null;
}
