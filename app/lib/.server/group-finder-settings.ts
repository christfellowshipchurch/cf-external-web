import { DefinedValueGuids } from '~/lib/rock-config';

import { TTL } from './cache-utils';
import { fetchDefinedValueByGuid } from './rock-defined-values';
import { parseRockDateTime } from './rock-datetime';

/** A value in Group Finder Settings (defined type 657). */
type SettingValue = {
  isActive?: boolean;
  attributeValues?: {
    showFrom?: { value?: string | null };
    showUntil?: { value?: string | null };
  };
};

/** An optional Rock date bound; blank or unreadable means no bound. */
const readBound = (value: string | null | undefined): Date | null => {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const date = parseRockDateTime(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
};

const fetchSetting = (guid: string) =>
  fetchDefinedValueByGuid<SettingValue>(guid, {
    fields: ['Guid', 'IsActive'],
    attributes: 'simple',
    ttl: TTL.SHORT,
  });

/** Active, and now is inside the optional Show From / Show Until window. */
const isSettingOn = (setting: SettingValue, now: Date): boolean => {
  if (!setting.isActive) return false;
  const from = readBound(setting.attributeValues?.showFrom?.value);
  const until = readBound(setting.attributeValues?.showUntil?.value);
  return !(from && now < from) && !(until && now > until);
};

/**
 * Whether the group finder and /groups show Notify me / Remind me. The groups
 * team sets it on the Groups and Classes Dashboard 2.0 in Rock: the "Remind Me
 * Form" value in Group Finder Settings must be Active, and now must be inside
 * its optional Show From / Show Until window. Hidden when Rock can't be read.
 */
export async function isGroupsRemindMeFormOn(
  now: Date = new Date(),
): Promise<boolean> {
  try {
    const setting = await fetchSetting(
      DefinedValueGuids.groupFinderRemindMeForm,
    );
    return setting !== null && isSettingOn(setting, now);
  } catch (error) {
    console.error('[group-finder] Remind Me setting fetch failed', error);
    return false;
  }
}

/**
 * Whether the 2.0 class finder may pin The Journey: the "Journey Card" value,
 * read like Remind Me. Unlike Remind Me, it shows when the value is missing or
 * Rock can't be read (CFDP-4711).
 */
export async function isJourneyCardOn(
  now: Date = new Date(),
): Promise<boolean> {
  try {
    const setting = await fetchSetting(
      DefinedValueGuids.classFinderJourneyCard,
    );
    return setting === null || isSettingOn(setting, now);
  } catch (error) {
    console.error('[class-finder] Journey card setting fetch failed', error);
    return true;
  }
}
