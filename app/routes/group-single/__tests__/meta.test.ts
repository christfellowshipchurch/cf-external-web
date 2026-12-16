import { describe, expect, it } from 'vitest';

import { meta } from '../meta';
import type { LoaderReturnType } from '../loader';

function metaFor(data: Partial<LoaderReturnType> | undefined) {
  return meta({ loaderData: data } as never);
}

describe('group-single metadata', () => {
  it('noindexes Private groups so a shared leader link is not crawled', () => {
    const robots = metaFor({
      group: { title: 'Private Group', summary: 'A private group.' },
      isPublic: false,
    } as LoaderReturnType)?.find(
      (entry) => 'name' in entry && entry.name === 'robots',
    );

    expect(robots).toMatchObject({ content: 'noindex, nofollow' });
  });

  it('keeps Public groups indexable', () => {
    const robots = metaFor({
      group: { title: 'Public Group', summary: 'A public group.' },
      isPublic: true,
    } as LoaderReturnType)?.find(
      (entry) => 'name' in entry && entry.name === 'robots',
    );

    expect(robots).toMatchObject({ content: 'index, follow' });
  });

  describe('share image', () => {
    const SHARE =
      'https://www.christfellowship.church/api/group-share-image/3C69D26A-B472-4BDC-B7EE-400001AE2C97';

    function tagsFor(shareImage: string | null) {
      const tags = metaFor({
        group: { title: 'Advent Study', summary: 'An Advent study.' },
        isPublic: true,
        shareImage,
      } as LoaderReturnType);
      const find = (key: string) =>
        tags?.find(
          (entry) =>
            ('property' in entry && entry.property === key) ||
            ('name' in entry && entry.name === key),
        ) as { content: string } | undefined;
      return {
        og: find('og:image')?.content,
        twitter: find('twitter:image')?.content,
        width: find('og:image:width')?.content,
        height: find('og:image:height')?.content,
      };
    }

    it("uses the group's generated card at 1200×630", () => {
      expect(tagsFor(SHARE)).toEqual({
        og: SHARE,
        twitter: SHARE,
        width: '1200',
        height: '630',
      });
    });

    it('keeps the site default without a card (flag off)', () => {
      const { og, twitter, width } = tagsFor(null);

      expect(og).toMatch(/\/assets\/images\/metadata_image\.jpg$/);
      expect(twitter).toBe(og);
      expect(width).toBeUndefined();
    });
  });
});
