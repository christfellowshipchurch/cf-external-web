import { DefinedValueGuids } from '~/lib/rock-config';

import { TTL } from './cache-utils';
import { fetchDefinedValueByGuid } from './rock-defined-values';
import { parseRockDateTime } from './rock-datetime';

type RemindMeFormValue = {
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
    const setting = await fetchDefinedValueByGuid<RemindMeFormValue>(
      DefinedValueGuids.groupFinderRemindMeForm,
      { fields: ['Guid', 'IsActive'], attributes: 'simple', ttl: TTL.SHORT },
    );
    if (!setting?.isActive) return false;

    const from = readBound(setting.attributeValues?.showFrom?.value);
    const until = readBound(setting.attributeValues?.showUntil?.value);
    if (from && now < from) return false;
    if (until && now > until) return false;
    return true;
  } catch (error) {
    console.error('[group-finder] Remind Me setting fetch failed', error);
    return false;
  }
}
