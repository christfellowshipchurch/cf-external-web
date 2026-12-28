import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

import { Eyebrow } from '../components/eyebrow.component';
import { IMAGE_BASE } from '../maxwell-mentorship.data';

const items: {
  title: string;
  cardClassName: string;
  iconClassName: string;
  icon: ReactNode;
}[] = [
  {
    title: '11 monthly one-hour live calls with John',
    cardClassName: 'md:-rotate-[1.5deg]',
    iconClassName: 'bg-ocean text-black',
    icon: (
      <>
        <rect x='3' y='5' width='18' height='16' rx='3' />
        <path d='M8 3v4M16 3v4M3 10h18' />
      </>
    ),
  },
  {
    title: 'Live Q&A time with John on every call',
    cardClassName: 'md:mt-[18px] md:shadow-[0_24px_48px_rgba(0,79,113,.24)]',
    iconClassName: 'bg-tangerine text-black',
    icon: (
      <>
        <path d='M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.5A8 8 0 1 1 21 12z' />
        <path d='M9 10h6M9 14h4' />
      </>
    ),
  },
  {
    title: 'Access to recordings and notes from the monthly calls',
    cardClassName: 'md:rotate-[1.5deg]',
    iconClassName: 'bg-lemon text-black',
    icon: (
      <>
        <rect x='3' y='4' width='18' height='14' rx='3' />
        <path d='M10 9l5 3-5 3z' />
        <path d='M8 21h8' />
      </>
    ),
  },
  {
    title: 'A year of learning and growth alongside other leaders',
    cardClassName: 'md:mt-2.5 md:-rotate-1',
    iconClassName: 'bg-navy text-white',
    icon: (
      <>
        <circle cx='9' cy='8' r='3.5' />
        <circle cx='17' cy='9' r='2.5' />
        <path d='M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 14.7c2.6-.2 4.9 1.2 5.5 4.3' />
      </>
    ),
  },
];

export function WhatsIncluded() {
  return (
    <section className='flex flex-col gap-12 px-5 pb-12 pt-16 md:px-16 md:pb-18 md:pt-24'>
      <div className='flex max-w-[700px] flex-col gap-3.5'>
        <Eyebrow className='text-ocean'>What’s included</Eyebrow>
        <h2 className='text-[34px] font-extrabold leading-[1.05] tracking-[-1px] md:text-5xl md:leading-[1.05]'>
          A year of learning and growth, together.
        </h2>
      </div>
      <div className='flex flex-wrap items-stretch gap-10'>
        <ul className='grid min-w-0 flex-[1_1_520px] grid-cols-1 items-start gap-4 sm:grid-cols-2 md:gap-6'>
          {items.map((item) => (
            <li
              key={item.title}
              className={cn(
                'flex min-w-0 flex-col gap-5 rounded-[28px] bg-white p-[22px] shadow-[0_12px_28px_rgba(0,79,113,.16)] md:p-[30px]',
                item.cardClassName,
              )}
            >
              <div
                className={cn(
                  'flex size-[60px] items-center justify-center rounded-[20px]',
                  item.iconClassName,
                )}
              >
                <svg
                  width='30'
                  height='30'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'
                >
                  {item.icon}
                </svg>
              </div>
              <p className='text-[22px] font-extrabold leading-tight'>
                {item.title}
              </p>
            </li>
          ))}
        </ul>
        <div className='mt-2.5 min-h-[260px] min-w-0 flex-[1_1_100%] rotate-[1.5deg] overflow-hidden rounded-[28px] shadow-[0_12px_28px_rgba(0,79,113,.16)] md:relative md:min-h-[440px] md:flex-[1_1_380px]'>
          <img
            src={`${IMAGE_BASE}/video-call.webp`}
            alt='A laptop on a wooden table showing a video call with a grid of smiling participants, next to a green ceramic mug'
            loading='lazy'
            className='h-[260px] w-full object-cover object-[68%_50%] md:absolute md:inset-0 md:h-full'
          />
        </div>
      </div>
    </section>
  );
}
