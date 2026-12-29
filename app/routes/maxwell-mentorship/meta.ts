import type { MetaFunction } from 'react-router';

import { createMeta } from '~/lib/meta-utils';

export const meta: MetaFunction = () =>
  createMeta({
    title: 'The Maxwell Mentorship Roundtable',
    description: 'A year of virtual mentorship with John C. Maxwell.',
    path: '/maxwell-mentorship',
    image: '/assets/images/maxwell-mentorship/hero.webp',
    // Shared by link only. Also keep it out of the sitemap, llms.txt and nav.
    noIndex: true,
  });
