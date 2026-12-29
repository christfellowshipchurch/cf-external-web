import { cn } from '~/lib/utils';

import { Eyebrow } from '../components/eyebrow.component';
import { IMAGE_BASE } from '../maxwell-mentorship.data';

const collage = [
  {
    src: `${IMAGE_BASE}/graduates-hugging.webp`,
    alt: 'Two Southeastern University graduates in caps and gowns laughing and hugging',
    className:
      'left-0 top-0 w-4/5 -rotate-2 shadow-[0_12px_28px_rgba(0,79,113,.16)]',
    imageClassName: 'aspect-[3/2]',
  },
  {
    src: `${IMAGE_BASE}/student-laughing.webp`,
    alt: 'A smiling student in an SEU shirt at a table',
    className:
      'right-0 top-[170px] w-[62%] rotate-2 shadow-[0_24px_48px_rgba(0,79,113,.24)]',
    imageClassName: 'aspect-[4/3] object-[55%_50%]',
  },
  {
    src: `${IMAGE_BASE}/student-laptop.webp`,
    alt: 'A student smiling at his laptop in front of the SEU Christ Fellowship wall',
    className:
      'bottom-0 left-[6%] w-[52%] -rotate-1 shadow-[0_12px_28px_rgba(0,79,113,.16)]',
    imageClassName: 'aspect-[4/3] object-[55%_50%]',
  },
];

export function Impact() {
  return (
    <section className='mx-3 mt-14 flex flex-wrap items-stretch overflow-hidden rounded-[28px] bg-lemon md:mx-8 md:mt-18 md:rounded-[40px]'>
      <div className='flex min-w-0 flex-[1_1_480px] flex-col items-center justify-center gap-[18px] px-6 pb-2 pt-10 text-center md:items-start md:px-14 md:py-16 md:text-left'>
        <Eyebrow as='h2'>Your participation makes an impact</Eyebrow>
        <p className='text-[72px] font-extrabold leading-none tracking-[-3px] sm:text-[88px] md:text-[128px]'>
          100%
        </p>
        <p className='max-w-[560px] text-[22px] font-semibold leading-normal'>
          of the proceeds from The Maxwell Mentorship Roundtable go toward
          raising up the next generation of leaders to impact our world for
          Jesus. These funds will support a range of education and
          next-generation leadership initiatives, including Christ Fellowship
          Southeastern University.
        </p>
      </div>
      <div className='flex min-w-0 flex-[1_1_380px] items-center p-6 md:py-10 md:pr-12'>
        <div className='relative h-[400px] w-full md:h-[520px]'>
          {collage.map((photo) => (
            <div
              key={photo.src}
              className={cn(
                'absolute overflow-hidden rounded-[28px]',
                photo.className,
              )}
            >
              <img
                src={photo.src}
                alt={photo.alt}
                loading='lazy'
                className={cn('w-full object-cover', photo.imageClassName)}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
