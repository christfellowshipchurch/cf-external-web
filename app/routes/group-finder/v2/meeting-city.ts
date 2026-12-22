const PORT_ST_LUCIE = /^port\s+(?:saint|st)\b\.?\s*lucie\b/i;

/**
 * City people read, from a group's `meetingLocation` ("City, FL 33458").
 * Rock keeps the address as it was typed, so Port St. Lucie arrives spelled
 * several ways; show the spelling its campus uses.
 */
export function formatMeetingCity(
  meetingLocation: string | null | undefined,
): string {
  const city = (meetingLocation ?? '').split(',')[0].trim();
  return city.replace(PORT_ST_LUCIE, 'Port St. Lucie');
}
