import { Link } from 'react-router';
import { cn } from '~/lib/utils';
import { CollectionItem } from '~/routes/page-builder/types';
import { isImageOnlyCard } from './card-layout';

/** `tiled`: on md+ every card's image is the same 16:9 tile. */
export const GridCard = ({
  resource,
  tiled = false,
}: {
  resource: CollectionItem;
  tiled?: boolean;
}) => {
  const imageOnly = isImageOnlyCard(resource);

  return (
    <li className='bg-white rounded-lg shadow-sm flex overflow-hidden border border-neutral-lighter hover:scale-[1.02] transition-all duration-300'>
      <Link
        to={resource.pathname}
        prefetch='intent'
        target={resource.pathname?.includes('http') ? '_blank' : undefined}
        rel={
          resource.pathname?.includes('http')
            ? 'noopener noreferrer'
            : undefined
        }
        className={cn(
          'flex flex-col w-full',
          tiled && imageOnly && 'md:h-full',
        )}
        aria-label={resource.name}
      >
        <img
          src={resource.image}
          alt={resource.name}
          className={cn(
            imageOnly
              ? 'aspect-video object-cover w-full'
              : 'aspect-3/2 object-cover max-h-48',
            tiled && 'md:aspect-video md:max-h-none md:w-full',
            // Image-only tile: the image fills the tile (cropping its sides) so every tile is the same size.
            tiled && imageOnly && 'md:h-full md:aspect-auto',
          )}
          loading='lazy'
        />
        {!imageOnly && (
          <div
            className={cn(
              'flex flex-col px-4 py-3 md:px-6 md:py-4 text-left',
              tiled && 'md:px-4 md:py-3',
            )}
          >
            {!resource.hideCardTitle && (
              <h3 className='font-bold text-pretty text-lg text-text-primary line-clamp-2 sm:line-clamp-1'>
                {resource.name}
              </h3>
            )}
            <p className='text-sm text-text-secondary mt-1 line-clamp-2'>
              {resource.summary}
            </p>
          </div>
        )}
      </Link>
    </li>
  );
};

export const ResourceGrid = ({
  resources,
  title,
}: {
  resources: CollectionItem[];
  title: string;
}) => {
  // One image-only card makes the whole grid equal image tiles on md+.
  const tiled = resources.some(isImageOnlyCard);

  return (
    <div className='flex flex-col gap-4 w-full mt-4'>
      <h2 className='heading-h5 font-bold'>{title}</h2>
      <ul
        className={cn(
          'grid grid-cols-1 sm:grid-cols-2 gap-4 w-full',
          tiled && 'md:grid-cols-3',
        )}
      >
        {resources.map((resource) => (
          <GridCard key={resource.id} resource={resource} tiled={tiled} />
        ))}
      </ul>
    </div>
  );
};
