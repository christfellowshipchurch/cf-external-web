import type { MetaFunction } from 'react-router';
import { createMeta } from '~/lib/meta-utils';

export const meta: MetaFunction = () => {
  return createMeta({
    title: 'About Groups',
    description:
      'Groups are where people at Christ Fellowship do life together. Study, pray, and show up for each other, near you or online.',
    path: '/groups',
  });
};
