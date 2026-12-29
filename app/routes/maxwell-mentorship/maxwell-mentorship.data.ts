import { ROCK_PUBLIC_SITE_ORIGIN } from '~/lib/rock-config';

export const REGISTER_ANCHOR = '#register';

export const REGISTRATION_URL = `${ROCK_PUBLIC_SITE_ORIGIN}/Registration?RegistrationInstanceId=1671`;

export const IMAGE_BASE = '/assets/images/maxwell-mentorship';

export const reelPhotos = [
  {
    src: `${IMAGE_BASE}/graduates-hugging.webp`,
    alt: 'Graduates hugging outside the church',
    className: '-rotate-[1.5deg]',
  },
  {
    src: `${IMAGE_BASE}/student-laptop.webp`,
    alt: 'A student smiling at his laptop',
    className: 'rotate-1 mt-3.5',
  },
  {
    src: `${IMAGE_BASE}/graduates-aisle.webp`,
    alt: 'Graduates processing down the aisle',
    className: '-rotate-1 mt-1',
  },
  {
    src: `${IMAGE_BASE}/students-group.webp`,
    alt: 'A group of students smiling at a table',
    className: 'rotate-[1.5deg] mt-4',
  },
  {
    src: `${IMAGE_BASE}/student-laughing.webp`,
    alt: 'A student laughing in an SEU shirt',
    className: '-rotate-1',
  },
  {
    src: `${IMAGE_BASE}/students-table.webp`,
    alt: 'Students talking around a table',
    className: 'rotate-[1.5deg] mt-3',
  },
  {
    src: `${IMAGE_BASE}/graduates-ceremony.webp`,
    alt: 'Graduates watching the commencement ceremony',
    className: '-rotate-[1.5deg] mt-1',
  },
  {
    src: `${IMAGE_BASE}/students-commons.webp`,
    alt: 'Students gathered in the commons',
    className: 'rotate-1 mt-3.5',
  },
];
