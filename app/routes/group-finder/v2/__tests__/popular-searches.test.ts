import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  countPopularSearch,
  POPULAR_SEARCH_COUNT_PATH,
  toPopularSearchTerm,
} from '../popular-searches';

describe('toPopularSearchTerm', () => {
  it('counts filter tags and the static chips under their English value', () => {
    expect(toPopularSearchTerm('  bible   STUDY ')).toBe('Bible Study');
    expect(toPopularSearchTerm('Men')).toBe('Men');
    expect(toPopularSearchTerm('moms')).toBe('Moms');
    expect(toPopularSearchTerm('empty nesters')).toBe('Empty Nesters');
  });

  it('counts an approved synonym toward the tag it finds', () => {
    expect(toPopularSearchTerm('guys')).toBe('Men');
    expect(toPopularSearchTerm('Fitness')).toBe('Sports');
    expect(toPopularSearchTerm('husband')).toBe('Marriage');
  });

  it('counts a Spanish word toward its English tag', () => {
    expect(toPopularSearchTerm('oración')).toBe('Prayer');
    expect(toPopularSearchTerm('Hombres')).toBe('Men');
  });

  it('counts singular, possessive and half-tag forms that only the counter knows', () => {
    expect(toPopularSearchTerm('man')).toBe('Men');
    expect(toPopularSearchTerm("Men's")).toBe('Men');
    expect(toPopularSearchTerm('women’s')).toBe('Women');
    expect(toPopularSearchTerm('Woman')).toBe('Women');
    expect(toPopularSearchTerm('activity')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('hobbies')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('Activity/Hobby')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('pasatiempo')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('Actividades')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('Actividad/Pasatiempo')).toBe('Activity/Hobby');
  });

  it('counts hobbies toward Activity/Hobby and outdoor sports toward Sports', () => {
    expect(toPopularSearchTerm('Knitting')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('board games')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('Mah-Jongg')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('dancing')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('fotografia')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('Repostería')).toBe('Activity/Hobby');
    expect(toPopularSearchTerm('pickleball')).toBe('Sports');
    expect(toPopularSearchTerm('hiking')).toBe('Sports');
    expect(toPopularSearchTerm('walking')).toBe('Sports');
    expect(toPopularSearchTerm('esquí acuático')).toBe('Sports');
  });

  it('leaves movies and dinner groups uncounted', () => {
    expect(toPopularSearchTerm('movies')).toBeNull();
    expect(toPopularSearchTerm('dinner')).toBeNull();
  });

  it('never counts names, free text or words that say nothing', () => {
    expect(toPopularSearchTerm('marcus')).toBeNull();
    expect(toPopularSearchTerm('men bible study')).toBeNull();
    expect(toPopularSearchTerm('Anyone')).toBeNull();
    expect(toPopularSearchTerm('')).toBeNull();
    expect(toPopularSearchTerm('a'.repeat(200))).toBeNull();
  });
});

describe('countPopularSearch', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the known term, not what was typed', () => {
    countPopularSearch('guys');
    expect(fetchMock).toHaveBeenCalledWith(
      POPULAR_SEARCH_COUNT_PATH,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ term: 'Men' }),
        keepalive: true,
      }),
    );
  });

  it('sends nothing for a search that is not a known word', () => {
    countPopularSearch('marcus');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('swallows a failed request', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(() => countPopularSearch('Prayer')).not.toThrow();
    await Promise.resolve();
  });
});
