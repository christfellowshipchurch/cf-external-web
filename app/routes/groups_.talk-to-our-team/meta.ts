import type { MetaFunction } from 'react-router';
import { createMeta } from '~/lib/meta-utils';

export const meta: MetaFunction = () => {
  return createMeta({
    title: 'Talk to our team',
    description:
      'Tell us a little about you. A real person from our groups team will reach out and help you find a group that fits.',
    path: '/groups/talk-to-our-team',
  });
};
