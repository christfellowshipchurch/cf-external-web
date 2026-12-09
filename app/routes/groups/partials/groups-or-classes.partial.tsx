import { Link } from 'react-router';

import { SectionTitle } from '~/components';
import Icon from '~/primitives/icon';

import { Photo } from '../components/photo.component';

const options = [
  {
    title: 'Groups',
    image: '/assets/images/groups/groups.webp',
    alt: 'A large group posing together outdoors',
    description:
      'The same people, meeting regularly to grow together. Find one near you or online.',
    linkText: 'Find a group',
    to: '/group-finder',
    background: 'bg-[#d9eef6]',
  },
  {
    title: 'Classes',
    image: '/assets/images/groups/classes.webp',
    alt: 'A class talking around a table with laptops',
    description:
      'A set number of weeks, learning one topic together. Start and finish as a class.',
    linkText: 'Browse classes',
    to: '/class-finder',
    background: 'bg-[#eaf5fb]',
  },
];

export function GroupsOrClasses() {
  return (
    <section className='content-padding py-6 md:py-16'>
      <div className='mx-auto flex max-w-screen-content flex-col gap-5 md:gap-10'>
        <div className='flex flex-col gap-4 md:gap-6'>
          <SectionTitle sectionTitle='groups & classes' />
          <h2 className='text-2xl font-extrabold leading-[1.2] text-text-primary md:text-[40px] lg:text-[48px]'>
            Groups or classes?
          </h2>
        </div>
        <ul className='grid gap-3 md:gap-8 lg:grid-cols-2'>
          {options.map((option) => (
            <li
              key={option.title}
              className={`flex items-center gap-4 rounded-2xl p-2.5 md:gap-6 md:p-3 ${option.background}`}
            >
              <Photo
                src={option.image}
                alt={option.alt}
                className='size-[88px] shrink-0 rounded-xl md:size-[168px]'
              />
              <div className='flex flex-col gap-1 py-1 pr-2 md:gap-2 md:pr-6'>
                <h3 className='text-lg font-extrabold leading-[1.3] text-text-primary md:text-2xl'>
                  {option.title}
                </h3>
                <p className='text-sm leading-[1.5] text-[#5e6670] md:text-base'>
                  {option.description}
                </p>
                <Link
                  to={option.to}
                  className='inline-flex items-center gap-2 text-sm font-bold text-ocean hover:text-navy md:text-base'
                >
                  {option.linkText}
                  <Icon name='arrowRight' size={16} color='currentColor' />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
