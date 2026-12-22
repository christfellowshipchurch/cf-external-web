import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithRouter, screen } from '~/test-utils/render';
import type { GroupType } from '~/routes/group-finder/types';

const algolia = vi.hoisted(() => ({
  hits: [] as unknown[],
  configure: vi.fn(),
}));

vi.mock('react-instantsearch', () => ({
  InstantSearch: ({ children }: { children: React.ReactNode }) => children,
  Configure: (props: unknown) => {
    algolia.configure(props);
    return null;
  },
  useHits: () => ({ items: algolia.hits }),
}));
vi.mock('~/lib/create-search-client', () => ({ createSearchClient: vi.fn() }));
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useLoaderData: () => ({ algoliaIndexes: { groups: 'groups' } }),
}));
vi.mock('~/components/resource-carousel', () => ({
  CardCarousel: ({
    resources,
    CardComponent,
  }: {
    resources: { objectID: string }[];
    CardComponent: React.ComponentType<{ resource: unknown }>;
  }) =>
    resources.map((resource) => (
      <CardComponent key={resource.objectID} resource={resource} />
    )),
}));

import { RelatedGroupsPartial } from '../related-groups.partial';

const group = (id: string, title = `Group ${id}`) =>
  ({
    objectID: id,
    groupGuid: `GUID-${id}`,
    title,
    topics: ['Sports'],
  }) as unknown as GroupType;

const Card = ({ hit, theme }: { hit: GroupType; theme?: string }) => (
  <p data-testid='card' data-theme={theme}>
    {hit.objectID}
  </p>
);

function renderRelated(hits: GroupType[]) {
  algolia.hits = hits;
  const current = group('1', 'Men’s Golf');
  renderWithRouter(
    <RelatedGroupsPartial
      topics={current.topics}
      currentGroup={current}
      title='You might also like'
      HitComponent={Card}
    />,
  );
}

describe('RelatedGroupsPartial for Groups Finder 2.0', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('leaves out the group itself but keeps another group with the same name', () => {
    renderRelated([group('1', 'Men’s Golf'), group('2', 'Men’s Golf')]);

    expect(screen.getAllByTestId('card').map((c) => c.textContent)).toEqual([
      '2',
    ]);
  });

  it('shows six groups, with neighbors in different colors', () => {
    renderRelated(['2', '3', '4', '5', '6', '7', '8'].map((id) => group(id)));

    const themes = screen
      .getAllByTestId('card')
      .map((card) => card.dataset.theme);
    expect(themes).toHaveLength(6);
    expect(new Set(themes.slice(0, 4)).size).toBe(4);
    themes.forEach((theme, i) => expect(theme).not.toBe(themes[i + 1]));
  });

  it('hides the section when the only result is the group itself', () => {
    renderRelated([group('1')]);

    expect(screen.queryByText('You might also like')).not.toBeInTheDocument();
  });
});
