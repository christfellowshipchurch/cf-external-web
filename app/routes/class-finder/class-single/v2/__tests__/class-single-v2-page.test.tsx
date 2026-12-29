import { createRoutesStub, useSearchParams } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { render, screen, userEvent, within } from '~/test-utils/render';

// Stands in for today's session filters, which CFDP-4701 replaces. Like them,
// it writes the URL without passing the router state on.
vi.mock('../../partials/upcoming-sections.partial', () => ({
  ClassSingleUpcomingSearch: () => {
    const [params, setSearchParams] = useSearchParams();
    return (
      <button
        type='button'
        onClick={() => setSearchParams({ campus: 'Stuart' }, { replace: true })}
      >
        {`Filter: ${params.get('campus') ?? 'none'}`}
      </button>
    );
  },
}));

import type { LoaderReturnType } from '../../loader';
import { ClassSingleV2Page } from '../class-single-v2-page';

const group = {
  objectID: 'g1',
  groupGuid: 'GUID-1',
  title: 'Vero My God My Money Group',
  groupFor: 'Anyone',
  meetingDay: 'Monday',
  meetingTime: '7:30PM EST',
  topics: ['Finances'],
  campusName: 'Vero Beach',
};

async function renderPage(
  overrides: Record<string, unknown> = {},
  state?: unknown,
) {
  const loaderData = {
    classHit: { classType: 'My God, My Money' },
    groupHits: [],
    heroTitle: 'My God, My Money',
    heroSummary: '',
    heroCoverImageUri: '',
    classTrailer: '',
    discussionGuideUrl: '',
    onDemandUrl: '',
    isWorkshop: false,
    classTopic: '',
    classFacts: undefined,
    groupFinderV2: true,
    ...overrides,
  } as unknown as LoaderReturnType;
  const Stub = createRoutesStub([
    {
      path: '/class-finder/:path',
      Component: ClassSingleV2Page,
      loader: () => loaderData,
      HydrateFallback: () => null,
    },
  ]);
  render(
    <Stub
      initialEntries={[{ pathname: '/class-finder/my-god-my-money', state }]}
    />,
  );
  await screen.findByRole('heading', { level: loaderData.classHit ? 1 : 2 });
}

const headings = () =>
  screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const questions = () =>
  screen
    .getAllByRole('group')
    .map((el) => el.querySelector('summary')?.textContent);

describe('ClassSingleV2Page', () => {
  it('hides every section the class has nothing for', async () => {
    await renderPage();

    expect(headings()).toEqual(['Class FAQs']);
    expect(screen.queryByText('Class Trailer')).not.toBeInTheDocument();
    expect(screen.queryByText('Discussion Guide')).not.toBeInTheDocument();
    expect(screen.queryByText('Topic')).not.toBeInTheDocument();
  });

  it('shows the trailer, description and matching groups', async () => {
    await renderPage({
      heroSummary: 'Money can be stressful.',
      classTrailer: 'wistia-id',
      groupHits: [group, { ...group, objectID: 'g2', groupGuid: 'GUID-2' }],
    });

    expect(headings()).toEqual([
      'What to Expect',
      'Join a Group',
      'Class FAQs',
    ]);
    expect(
      screen.getByRole('button', { name: 'Class Trailer' }),
    ).toBeInTheDocument();
    const cards = screen.getAllByRole('link', { name: /View group/ });
    expect(cards.map((card) => card.getAttribute('href'))).toEqual([
      '/group-finder/GUID-1',
      '/group-finder/GUID-2',
    ]);
    expect(within(cards[0]).getByText('Mon 7:30 PM ET')).toBeInTheDocument();
  });

  it('labels a workshop and answers what one is first', async () => {
    await renderPage({ isWorkshop: true, classTopic: 'Finances' });

    expect(screen.getAllByText('Finances · Workshop')).toHaveLength(2);
    expect(questions()).toEqual([
      'What Is a Workshop?',
      'What Are Classes?',
      'Where Do Classes Meet?',
      'What Types of Classes Are Available?',
      'Is Childcare Provided?',
    ]);
  });

  it('goes back to the search the visitor came from, even after filtering sessions', async () => {
    const from = '/class-finder?campus=Jupiter&topic=Finances';
    await renderPage({}, { fromClassFinder: from });
    await userEvent.click(screen.getByRole('button', { name: 'Filter: none' }));
    await screen.findByRole('button', { name: 'Filter: Stuart' });

    for (const link of screen.getAllByRole('link', {
      name: 'Back to Classes and Workshops',
    })) {
      expect(link).toHaveAttribute('href', from);
    }
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute(
      'href',
      `/groups/talk-to-our-team?${new URLSearchParams({ from })}`,
    );
  });

  it('shows the not-found message for an unknown class', async () => {
    await renderPage({ classHit: null });

    expect(headings()).toEqual(['Class Not Found']);
  });
});
