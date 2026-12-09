import { SectionTitle } from '~/components';

import { Photo } from '../components/photo.component';

const cards = [
  {
    title: 'Study together',
    image: '/assets/images/groups/expect-study.webp',
    alt: 'Friends reading the Bible together over coffee',
    description:
      'Open the Bible with a few friends, coffee in hand, and real questions on the table.',
  },
  {
    title: 'Do life together',
    image: '/assets/images/groups/expect-life.webp',
    alt: 'A group sharing a picnic outdoors',
    description:
      'Meals, hobbies, and the ordinary stuff of life, with people who get it.',
  },
  {
    title: 'Belong',
    image: '/assets/images/groups/expect-belong.webp',
    alt: 'Friends huddled together, smiling down at the camera',
    description:
      'The same faces each week. People who notice when you’re missing.',
  },
];

export function WhatToExpect() {
  return (
    <section className='content-padding bg-gray py-14 md:py-24 lg:py-28'>
      <div className='mx-auto flex max-w-screen-content flex-col gap-6 md:gap-12'>
        <div className='flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-16'>
          <div className='flex flex-col gap-4 md:gap-6'>
            <SectionTitle sectionTitle='what to expect' />
            <h2 className='text-2xl font-extrabold leading-[1.2] text-text-primary md:text-[40px] lg:text-[52px] lg:leading-[1.15]'>
              Small enough to know you.
              <br className='hidden md:block' /> Big enough to grow.
            </h2>
          </div>
          <p className='text-base leading-[1.6] text-[#5e6670] md:text-lg lg:max-w-[560px]'>
            Most groups are 8 to 15 people who meet every week or two, in homes,
            coffee shops, on campus, or online.
          </p>
        </div>
        <ul className='grid gap-4 md:grid-cols-3 md:gap-8'>
          {cards.map((card) => (
            <li
              key={card.title}
              className='flex flex-col gap-4 rounded-2xl border border-[#e3e8ee] bg-white p-2.5 pb-6 md:p-3 md:pb-7'
            >
              <Photo
                src={card.image}
                alt={card.alt}
                className='aspect-[434/300] w-full rounded-xl'
              />
              <div className='flex flex-col gap-2 px-2 md:px-2'>
                <h3 className='text-lg font-extrabold leading-[1.3] text-text-primary md:text-xl'>
                  {card.title}
                </h3>
                <p className='text-sm leading-[1.6] text-[#5e6670] md:text-[15px]'>
                  {card.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
