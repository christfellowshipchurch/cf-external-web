/**
 * Campus names, tags, notes and order for Groups Finder 2.0, shared by the
 * cards, the Filters campus list and any form that lists campuses. Rock and
 * Algolia keep the raw campus name; only what people read changes here.
 */

const ESPANOL_PREFIX = /^Christ Fellowship (?=Español)/;

/** Where a campus is, for names people mix up. Keyed by raw campus name. */
const CAMPUS_NOTES: Record<string, string> = {
  Jupiter: 'Indiantown Rd',
  'Palm Beach Gardens': 'Northlake Blvd',
  Trinity: 'Palm Beach Gardens · Military Trl',
};

/** "Online", "Online (CF Everywhere)", "Christ Fellowship Online" or "CF Everywhere". */
export function isOnlineCampus(campusName: string | null | undefined): boolean {
  return /\b(online|everywhere)\b/i.test(campusName?.trim() ?? '');
}

export function isEspanolCampus(
  campusName: string | null | undefined,
): boolean {
  return campusName?.includes('Español') ?? false;
}

/**
 * Austin's Figma note: always say "Campus". "Port St. Lucie" -> "Port St.
 * Lucie Campus", and both online names -> "Christ Fellowship Online".
 * `short`, for card pills and filter chips, drops "Christ Fellowship":
 * "Español Royal Palm Beach Campus" and "CF Online".
 */
export function formatCampusLabel(
  campusName: string,
  { short = false }: { short?: boolean } = {},
): string {
  const name = campusName?.trim() ?? '';
  if (isOnlineCampus(name)) {
    return short ? 'CF Online' : 'Christ Fellowship Online';
  }
  if (!name || /\bcampus\b/i.test(name)) return name;
  return `${short ? name.replace(ESPANOL_PREFIX, '') : name} Campus`;
}

/** Name in a campus list, where the Español tag sits next to it: "Español Royal Palm Beach". */
export function campusListLabel(campusName: string): string {
  return isEspanolCampus(campusName)
    ? campusName.trim().replace(ESPANOL_PREFIX, '')
    : formatCampusLabel(campusName);
}

export function campusListNote(campusName: string): string | null {
  return CAMPUS_NOTES[campusName.trim()] ?? null;
}

/** List order: alphabetical by label, online last. */
export function compareCampuses(a: string, b: string): number {
  return (
    Number(isOnlineCampus(a)) - Number(isOnlineCampus(b)) ||
    campusListLabel(a).localeCompare(campusListLabel(b))
  );
}
