import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';

/**
 * A photo slot on the About groups page. Final photos come from Austin; until
 * a slot has a `src`, it shows a tinted placeholder of the same size.
 */
export function Photo({
  src,
  alt = '',
  className,
}: {
  src?: string;
  alt?: string;
  className?: string;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading='lazy'
        className={cn('object-cover', className)}
      />
    );
  }

  return (
    <div
      aria-hidden
      className={cn(
        'flex items-center justify-center bg-[#d6ebf3] text-ocean/40',
        className,
      )}
    >
      <Icon name='group' size={40} color='currentColor' />
    </div>
  );
}
