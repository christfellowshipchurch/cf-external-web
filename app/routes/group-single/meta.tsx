import type { MetaFunction } from 'react-router';
import { loader } from './loader';
import type { LoaderReturnType } from './loader';
import { createMeta } from '~/lib/meta-utils';

export const meta: MetaFunction<typeof loader> = ({
  loaderData: data,
}: {
  loaderData?: LoaderReturnType;
}) => {
  if (!data || !data.group) {
    return createMeta({
      title: 'Group Not Found',
      description: 'The group you are looking for does not exist.',
    });
  }
  const groupName = data.group.title;
  const summary = data.group.summary ?? '';
  const description =
    summary.length > 157
      ? `${summary.substring(0, 157)}...`
      : summary || 'Join this group at Christ Fellowship Church';
  // Groups Finder 2.0 flag (GROUP_FINDER_V2): the generated share card.
  const image = data.shareImage ?? undefined;
  const tags = createMeta({
    title: groupName,
    description,
    image,
    // Private groups are unlisted: loadable by shared GUID, not by search/crawlers.
    noIndex: data.isPublic === false,
  });
  if (image) {
    // Lets Facebook render the image on the first share, before it fetches it.
    tags.push(
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
    );
  }
  return tags;
};
