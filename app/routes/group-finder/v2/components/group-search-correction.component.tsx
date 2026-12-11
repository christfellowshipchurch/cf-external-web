/**
 * "Showing results for Bible · Search instead for bibel" above the results
 * when Algolia corrected a typo (Rule 6, Figma 3604-3865 and 3604-4637).
 */
export function GroupSearchCorrection({
  correctedQuery,
  query,
  onSearchInstead,
}: {
  correctedQuery: string;
  query: string;
  /** Reruns the search as typed, with typo tolerance off. */
  onSearchInstead: () => void;
}) {
  return (
    <div className='mb-4 flex flex-col gap-1 md:mb-6'>
      <p className='text-base leading-[1.3] text-[#0b2e44] md:text-xl'>
        Showing results for{' '}
        <strong className='font-extrabold'>{correctedQuery}</strong>
      </p>
      <p className='text-sm leading-[1.3] text-[#5e6670] md:text-base'>
        Search instead for{' '}
        <button
          type='button'
          onClick={onSearchInstead}
          aria-label={`Search instead for ${query}`}
          className='rounded-sm font-bold text-ocean underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ocean'
        >
          {query}
        </button>
      </p>
    </div>
  );
}
