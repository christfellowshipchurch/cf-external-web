import { Link } from 'react-router';
import { cn } from '~/lib/utils';
import { CollectionItem } from '~/routes/page-builder/types';
import { isImageOnlyCard } from './card-layout';

/** `tiled`: on md+ the card is an image tile with its text underneath. */
export const ListCard = ({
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
          'flex w-full',
          tiled && 'md:flex-col',
          tiled && imageOnly && 'md:h-full',
        )}
        aria-label={resource.name}
      >
        <img
          src={resource.image}
          alt={resource.name}
          className={cn(
            'aspect-video object-cover',
            imageOnly ? 'w-full' : 'max-w-32',
            tiled && 'md:w-full md:max-w-none',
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
              <h3 className='font-bold text-lg text-text-primary line-clamp-2 sm:line-clamp-1'>
                {resource.name}
              </h3>
            )}
            <p className='text-sm text-text-secondary mt-1 line-clamp-1'>
              {resource.summary}
            </p>
          </div>
        )}
      </Link>
    </li>
  );
};

export const ResourceList = ({
  resources,
  title,
}: {
  resources: CollectionItem[];
  title: string;
}) => {
  // One image-only card makes the whole list equal image tiles on md+, so it doesn't tower over the rows.
  const tiled = resources.some(isImageOnlyCard);

  return (
    <div className='flex flex-col gap-4 w-full mt-4'>
      <h2 className='heading-h5 font-bold'>{title}</h2>
      <ul
        className={cn(
          'flex flex-col gap-4 w-full',
          tiled && 'md:grid md:grid-cols-3',
        )}
      >
        {resources.map((resource) => (
          <ListCard key={resource.id} resource={resource} tiled={tiled} />
        ))}
      </ul>
    </div>
  );
};
