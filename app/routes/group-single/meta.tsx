import type { MetaFunction } from 'react-router';
import { loader } from './loader';
import type { LoaderReturnType } from './loader';
import { createMeta } from '~/lib/meta-utils';

const SHARE_IMAGE_WIDTH = 1200;
const SHARE_IMAGE_HEIGHT = 630;

/**
 * The group's cover photo cropped by Rock to 1200×630 JPEG, the size link
 * previews (iMessage, Facebook, Slack) expect. Undefined when the group has no
 * Rock photo, so createMeta falls back to the site default image.
 */
function groupShareImage(coverUri: string | undefined): string | undefined {
  if (!coverUri || !/GetImage\.ashx/i.test(coverUri)) return undefined;
  try {
    const url = new URL(coverUri);
    url.protocol = 'https:';
    url.searchParams.set('width', String(SHARE_IMAGE_WIDTH));
    url.searchParams.set('height', String(SHARE_IMAGE_HEIGHT));
    url.searchParams.set('mode', 'crop');
    // Rock only shrinks by default; a 1080px-wide portrait came back 1080×630.
    url.searchParams.set('scale', 'both');
    url.searchParams.set('format', 'jpg');
    return url.toString();
  } catch {
    return undefined;
  }
}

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
  // Groups Finder 2.0 flag (GROUP_FINDER_V2): per-group share image.
  const image = data.groupFinderV2
    ? groupShareImage(data.group.coverImage?.sources?.[0]?.uri)
    : undefined;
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
      { property: 'og:image:width', content: String(SHARE_IMAGE_WIDTH) },
      { property: 'og:image:height', content: String(SHARE_IMAGE_HEIGHT) },
    );
  }
  return tags;
};
