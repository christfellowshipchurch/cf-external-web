const PORT_ST_LUCIE = /^port\s+(?:saint|st)\b\.?\s*lucie$/i;

/**
 * City people read, from a group's `meetingLocation` ("City, FL 33458").
 * Rock keeps the address as it was typed, so Port St. Lucie arrives spelled
 * several ways; show the spelling its campus uses.
 */
export function formatMeetingCity(
  meetingLocation: string | null | undefined,
): string {
  const city = (meetingLocation ?? '').split(',')[0].trim();
  return PORT_ST_LUCIE.test(city) ? 'Port St. Lucie' : city;
}
