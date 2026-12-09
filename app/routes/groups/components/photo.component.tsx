import { cn } from '~/lib/utils';

/** A photo on the About groups page, cropped to fill its slot. */
export function Photo({
  src,
  alt,
  className,
  loading = 'lazy',
}: {
  src: string;
  alt: string;
  className?: string;
  /** `eager` for photos above the fold, such as the hero. */
  loading?: 'lazy' | 'eager';
}) {
  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      className={cn('bg-[#d6ebf3] object-cover', className)}
    />
  );
}
