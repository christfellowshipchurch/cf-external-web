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
    const COVER =
      'http://cloudfront.christfellowship.church/GetImage.ashx?guid=c0e0776b-f85a-489b-a676-c7304525b87b';

    function imagesFor(groupFinderV2: boolean, coverUri: string) {
      const tags = metaFor({
        group: {
          title: 'Advent Study',
          summary: 'An Advent study.',
          coverImage: { sources: [{ uri: coverUri }] },
        },
        isPublic: true,
        groupFinderV2,
      } as LoaderReturnType);
      const content = (key: string) =>
        tags?.find(
          (entry) =>
            ('property' in entry && entry.property === key) ||
            ('name' in entry && entry.name === key),
        );
      return {
        og: (content('og:image') as { content: string }).content,
        twitter: (content('twitter:image') as { content: string }).content,
        width: content('og:image:width'),
      };
    }

    it("uses the group's cover photo cropped to 1200×630 over https", () => {
      const { og, twitter, width } = imagesFor(true, COVER);
      const url = new URL(og);

      expect(url.origin).toBe('https://cloudfront.christfellowship.church');
      expect(url.searchParams.get('guid')).toBe(
        'c0e0776b-f85a-489b-a676-c7304525b87b',
      );
      expect(url.searchParams.get('width')).toBe('1200');
      expect(url.searchParams.get('height')).toBe('630');
      expect(url.searchParams.get('mode')).toBe('crop');
      expect(url.searchParams.get('scale')).toBe('both');
      expect(url.searchParams.get('format')).toBe('jpg');
      expect(twitter).toBe(og);
      expect(width).toMatchObject({ content: '1200' });
    });

    it('falls back to the site default when the group has no photo', () => {
      const { og, twitter, width } = imagesFor(true, '');

      expect(og).toMatch(/\/assets\/images\/metadata_image\.jpg$/);
      expect(twitter).toBe(og);
      expect(width).toBeUndefined();
    });

    it('keeps the site default with GROUP_FINDER_V2 off', () => {
      const { og, width } = imagesFor(false, COVER);

      expect(og).toMatch(/\/assets\/images\/metadata_image\.jpg$/);
      expect(width).toBeUndefined();
    });
  });
});
