import type { CollectionItem } from '~/routes/page-builder/types';

/** Title hidden and no summary: the image is the whole card (it often carries the title). */
export const isImageOnlyCard = (resource: CollectionItem) =>
  Boolean(resource.hideCardTitle && !resource.summary);
