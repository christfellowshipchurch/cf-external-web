import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loader } from '../loader';

const load = (path: string) =>
  loader({
    request: new Request(`http://localhost${path}`),
    params: {},
    context: {},
  } as unknown as Parameters<typeof loader>[0]);

const fromFinder = (finderUrl: string) =>
  load(`/groups/talk-to-our-team?${new URLSearchParams({ from: finderUrl })}`);

describe('/groups/talk-to-our-team loader', () => {
  let saved: string | undefined;

  beforeEach(() => {
    saved = process.env.GROUP_FINDER_V2;
    process.env.GROUP_FINDER_V2 = 'true';
  });

  afterEach(() => {
    if (saved === undefined) delete process.env.GROUP_FINDER_V2;
    else process.env.GROUP_FINDER_V2 = saved;
  });

  it('sends people to the finder while GROUP_FINDER_V2 is off', () => {
    process.env.GROUP_FINDER_V2 = 'false';

    let thrown: unknown;
    try {
      load('/groups/talk-to-our-team');
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(302);
    expect((thrown as Response).headers.get('Location')).toBe('/group-finder');
  });

  it('turns the finder search into chips and goes back to that search', () => {
    const finderUrl =
      '/group-finder?q=bible&lat=26.8&lng=-80.1&place=Palm+Beach+Gardens&radius=10&topics=Sports';

    const result = fromFinder(finderUrl);

    expect(result.searchChips).toEqual([
      '“bible”',
      'Within 10 mi of Palm Beach Gardens',
      'Sports',
    ]);
    expect(result.backHref).toBe(finderUrl);
    expect(result.backLabel).toBe('Back to groups');
  });

  it('goes back to the class finder search without sending it as chips', () => {
    const finderUrl = '/class-finder?q=peace&campus=Boynton+Beach';

    expect(fromFinder(finderUrl)).toMatchObject({
      searchChips: [],
      backHref: finderUrl,
      backLabel: 'Back to classes',
    });
  });

  it.each([
    ['another site', 'https://evil.example/group-finder?q=x'],
    ['a protocol-relative URL', '//evil.example/group-finder'],
    ['another page', '/group-finder-notify?q=x'],
    ['a class page', '/class-finder/freedom'],
  ])('ignores %s in from', (_label, from) => {
    const result = fromFinder(from);

    expect(result.searchChips).toEqual([]);
    expect(result.backHref).toBe('/groups');
  });
});
