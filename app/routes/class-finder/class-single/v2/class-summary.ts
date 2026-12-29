import type { ClassFacts, ClassFormat } from '../../v2/class-facts';

export type ClassSummaryItem = {
  label: 'Topic' | 'Format' | 'Language' | 'Locations';
  value: string;
};

/** "5 campuses", "2 campuses + online", "Online, on demand", "To be announced". */
function getLocations(formats: ClassFormat[], campusCount: number): string {
  if (campusCount > 0) {
    const campuses = `${campusCount} campus${campusCount === 1 ? '' : 'es'}`;
    // On demand classes are taken online too.
    return formats.some((format) => format !== 'In person')
      ? `${campuses} + online`
      : campuses;
  }
  if (formats.includes('On demand')) return 'Online, on demand';
  return formats.includes('Online') ? 'Online' : 'To be announced';
}

/**
 * The summary box under a class's description (CFDP-4699). Leaves out what we
 * don't know: a class with nothing scheduled has no format or language, and
 * without `facts` (the index couldn't be read) there are no locations either.
 */
export function getClassSummary({
  topic,
  isWorkshop,
  facts,
  hasOnDemandLink,
}: {
  topic: string;
  isWorkshop: boolean;
  /** Null when the class has no sessions; undefined when we don't know. */
  facts: ClassFacts | null | undefined;
  /** Rock has an on demand sign-up link, which the index can be missing. */
  hasOnDemandLink: boolean;
}): ClassSummaryItem[] {
  const formats = [...(facts?.formats ?? [])];
  if (facts !== undefined && hasOnDemandLink && !formats.includes('On demand'))
    formats.push('On demand');

  const items: ClassSummaryItem[] = [
    {
      label: 'Topic',
      value: [topic, isWorkshop && 'Workshop'].filter(Boolean).join(' · '),
    },
    {
      label: 'Format',
      value: formats
        .map((format, i) => (i === 0 ? format : format.toLowerCase()))
        .join(', '),
    },
    { label: 'Language', value: (facts?.languages ?? []).join(' & ') },
    {
      label: 'Locations',
      value:
        facts === undefined
          ? ''
          : getLocations(formats, facts?.campusCount ?? 0),
    },
  ];
  return items.filter(({ value }) => value);
}
