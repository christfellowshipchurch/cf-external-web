import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFormOptions } from '../form-options';

describe('readFormOptions', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('returns the rows the read returns', async () => {
    const rows = [{ guid: 'a', name: 'Palm Beach Gardens' }];

    await expect(readFormOptions('campuses', async () => rows)).resolves.toBe(
      rows,
    );
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('returns [] and logs the label and message when the read throws', async () => {
    const result = await readFormOptions('campuses', async () => {
      throw new Error('Rock v2 POST v2/models/campuses/search failed: 500');
    });

    expect(result).toEqual([]);
    expect(errorSpy).toHaveBeenCalledWith(
      'Form options read failed (campuses):',
      'Rock v2 POST v2/models/campuses/search failed: 500',
    );
  });

  it('returns [] when the read resolves to something other than an array', async () => {
    const result = await readFormOptions(
      'campuses',
      async () => ({ guid: 'a' }) as unknown as { guid: string }[],
    );

    expect(result).toEqual([]);
  });
});
