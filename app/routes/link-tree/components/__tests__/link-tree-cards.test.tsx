import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, it, expect } from 'vitest';
import { GridCard } from '../resource-grid.component';
import { ListCard } from '../resource-list.component';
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
