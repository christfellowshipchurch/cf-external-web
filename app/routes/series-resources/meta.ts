import type { MetaFunction } from 'react-router';
import type { loader } from './loader';
import { createMeta } from '~/lib/meta-utils';
import { htmlToPlainText } from '~/lib/text-content';

export const meta: MetaFunction<typeof loader> = ({
  loaderData: data,
  location,
}) => {
  if (!data?.series) {
    return createMeta({
      title: 'Series Resources',
      description:
        'Messages, resources, and events for this series at Christ Fellowship Church.',
    });
  }
  const seriesName = data.series.value ?? 'Series';
  return createMeta({
    title: `${seriesName} – Series Resources`,
    description:
      htmlToPlainText(data.series.descriptionHtml) ||
      `Messages, resources, and events for ${seriesName} at Christ Fellowship Church.`,
    image: data.series.attributeValues.coverImage || undefined,
    path: location.pathname,
  });
};
