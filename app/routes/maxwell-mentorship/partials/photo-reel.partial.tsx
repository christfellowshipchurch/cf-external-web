import { cn } from '~/lib/utils';

import { Eyebrow } from '../components/eyebrow.component';
import { reelPhotos } from '../maxwell-mentorship.data';

export function PhotoReel() {
  return (
    <section className='flex flex-col gap-7 pt-14 md:pt-18'>
      <div className='mx-auto w-full max-w-[1440px] px-5 md:px-16'>
        <Eyebrow as='h2' className='text-ocean'>
          Christ Fellowship Southeastern University
        </Eyebrow>
      </div>
      <div className='group overflow-hidden pb-9 pt-5 motion-reduce:overflow-x-auto'>
        {/* Two copies of the photos: the track slides by half its width, then loops. */}
        <div className='flex w-max animate-photo-reel items-start gap-6 pl-6 group-hover:[animation-play-state:paused] motion-reduce:animate-none'>
          {[false, true].map((isCopy) =>
            reelPhotos.map((photo) => (
              <div
                key={`${photo.src}-${isCopy}`}
                aria-hidden={isCopy || undefined}
                className={cn(
                  'h-[200px] w-[270px] flex-none overflow-hidden rounded-[28px] shadow-[0_12px_28px_rgba(0,79,113,.16)] sm:h-[250px] sm:w-[360px]',
                  photo.className,
                )}
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading='lazy'
                  className='size-full object-cover'
                />
              </div>
            )),
          )}
        </div>
      </div>
    </section>
  );
}
