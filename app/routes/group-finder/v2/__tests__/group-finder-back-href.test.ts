import { beforeEach, describe, expect, it } from 'vitest';

import {
  resetGroupFinderBackHref,
  resolveGroupFinderBackHref,
} from '../group-finder-back-href';

const origin = 'https://www.christfellowship.church';

describe('resolveGroupFinderBackHref', () => {
  beforeEach(() => {
    resetGroupFinderBackHref();
  });

  it('goes back to the page on our site the visitor navigated from', () => {
    expect(resolveGroupFinderBackHref('/groups?ref=hero', '', origin)).toBe(
      '/groups?ref=hero',
    );
    expect(
      resolveGroupFinderBackHref('/locations/palm-beach-gardens', '', origin),
    ).toBe('/locations/palm-beach-gardens');
  });

  it('uses a same-site referrer after a full page load', () => {
    expect(
      resolveGroupFinderBackHref(null, `${origin}/about?x=1#top`, origin),
    ).toBe('/about?x=1#top');
  });

  it('sends visitors from a shared link or search to About groups', () => {
    expect(resolveGroupFinderBackHref(null, '', origin)).toBe('/groups');
    expect(
      resolveGroupFinderBackHref(null, 'https://www.google.com/', origin),
    ).toBe('/groups');
  });

  it('never goes back to a group detail page, which would bounce between the two', () => {
    expect(
      resolveGroupFinderBackHref(
        '/group-finder/maya-s-morning-walk',
        '',
        origin,
      ),
    ).toBe('/groups');
    expect(
      resolveGroupFinderBackHref(
        '/group-finder/maya-s-morning-walk',
        `${origin}/volunteer`,
        origin,
      ),
    ).toBe('/volunteer');
  });

  it('keeps the entry point after a round trip through a group detail page', () => {
    expect(resolveGroupFinderBackHref('/about', '', origin)).toBe('/about');
    expect(
      resolveGroupFinderBackHref(
        '/group-finder/maya-s-morning-walk',
        'https://www.google.com/',
        origin,
      ),
    ).toBe('/about');
  });
});
