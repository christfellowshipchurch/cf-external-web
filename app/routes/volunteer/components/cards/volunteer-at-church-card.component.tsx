import { Link } from 'react-router';
import { cn } from '~/lib/utils';
import type { VolunteerAtChurchResource } from '../../types';

export type VolunteerAtChurchCardProps = VolunteerAtChurchResource;

export const VolunteerAtChurchCard = ({
  resource,
}: {
  resource: VolunteerAtChurchCardProps;
}) => {
  // Christmas theme: red card with a serif title, per the Web 3.0 Figma "Christmas Dream Team" card.
  const isChristmas = resource.theme === 'christmas';

  return (
    <Link
      to={resource.pathname}
      prefetch='intent'
      className={cn(
        'flex flex-col rounded-[36px] overflow-hidden w-full max-w-[405px] h-full hover:translate-y-[-4px] transition-all duration-300',
        isChristmas && 'bg-[#9d1f15] border border-[#b79b65]/60',
      )}
    >
      <img
        className={cn(
          'w-full object-cover object-center bg-center',
          isChristmas ? 'h-[192px] shrink-0' : 'h-[164px] max-h-[192px]',
        )}
        src={resource.image}
        alt=''
      />

      <div
        className={cn(
          'flex flex-col justify-between gap-8 size-full',
          isChristmas ? 'px-8 pt-6 pb-8' : 'p-6 pb-8 bg-white',
        )}
      >
        <div className='flex flex-col gap-4 w-full'>
          <div
            className={cn(
              'flex items-center justify-center rounded-full w-fit px-3 py-1',
              isChristmas ? 'bg-[#f2d09d]' : 'bg-ocean-subdued',
            )}
          >
            <p
              className={cn(
                'text-xs font-bold',
                isChristmas
                  ? 'text-[#7a1810] uppercase tracking-[0.6px]'
                  : 'text-[#1C697E]',
              )}
            >
              {resource.tag}
            </p>
          </div>
          <h2
            className={cn(
              isChristmas
                ? 'font-serif font-medium text-[28px] leading-[1.1] text-[#fff7ea]'
                : 'text-navy text-xl font-extrabold leading-none',
            )}
          >
            {resource.name}
          </h2>
          <p
            className={cn(
              'text-sm',
              isChristmas
                ? 'leading-[22.75px] text-[#fff7ea]/85'
                : 'text-[#3F484C]',
            )}
          >
            {resource.description}
          </p>
        </div>
      </div>
    </Link>
  );
};
