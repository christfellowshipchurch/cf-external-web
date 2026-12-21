import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, it, expect } from 'vitest';
import { GridCard, ResourceGrid } from '../resource-grid.component';
import { ListCard, ResourceList } from '../resource-list.component';
import type { CollectionItem } from '~/routes/page-builder/types';

const card: CollectionItem = {
  id: '1',
  contentChannelId: '90',
  contentType: 'REDIRECT_CARD',
  name: 'Session 1',
  summary: 'Conversation starters',
  image: '/session-1.jpg',
  pathname: '/session-1.pdf',
};

describe.each([
  ['GridCard', GridCard],
  ['ListCard', ListCard],
])('%s', (_name, Card) => {
  function renderCard(overrides: Partial<CollectionItem> = {}) {
    return render(
      <MemoryRouter>
        <ul>
          <Card resource={{ ...card, ...overrides }} />
        </ul>
      </MemoryRouter>,
    );
  }

  it('hides the title when hideCardTitle is set, keeping the alt text and link label', () => {
    renderCard({ hideCardTitle: true });
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByAltText('Session 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Session 1' })).toBeInTheDocument();
  });

  it('shows only the full-width image when the title is hidden and there is no summary', () => {
    renderCard({ hideCardTitle: true, summary: '' });
    expect(screen.getByAltText('Session 1')).toHaveClass('w-full');
    expect(screen.queryByText('Conversation starters')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Session 1' })).toBeInTheDocument();
  });

  it('keeps the summary beside the image when only the title is hidden', () => {
    renderCard({ hideCardTitle: true });
    expect(screen.getByText('Conversation starters')).toBeInTheDocument();
    expect(screen.getByAltText('Session 1')).not.toHaveClass('w-full');
  });

  it('shows the title when hideCardTitle is not set', () => {
    renderCard();
    expect(
      screen.getByRole('heading', { name: 'Session 1' }),
    ).toBeInTheDocument();
  });
});

describe.each([
  ['ResourceList', ResourceList],
  ['ResourceGrid', ResourceGrid],
])('%s', (_name, List) => {
  const other: CollectionItem = { ...card, id: '2', name: 'Session 2' };

  function renderList(resources: CollectionItem[]) {
    render(
      <MemoryRouter>
        <List title='Couples Conversation Starters' resources={resources} />
      </MemoryRouter>,
    );
    return screen.getByRole('list');
  }

  it('turns every card into a 3-across tile on md+ when any card is image-only', () => {
    const list = renderList([
      { ...card, hideCardTitle: true, summary: '' },
      other,
    ]);
    expect(list).toHaveClass('md:grid-cols-3');
    expect(screen.getByAltText('Session 1')).toHaveClass('md:h-full');
    expect(screen.getByAltText('Session 2')).toHaveClass('md:w-full');
    expect(
      screen.getByRole('heading', { name: 'Session 2' }),
    ).toBeInTheDocument();
  });

  it('keeps the normal layout when no card is image-only', () => {
    const list = renderList([{ ...card, hideCardTitle: true }, other]);
    expect(list).not.toHaveClass('md:grid-cols-3');
    expect(screen.getByAltText('Session 1')).not.toHaveClass('md:h-full');
    expect(screen.getByAltText('Session 2')).not.toHaveClass('md:w-full');
  });
});
