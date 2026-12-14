import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RockAPIError } from '../error-types';
import { logFormError } from '../form-error';

describe('logFormError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs the error name and Rock status, never the message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    logFormError('prayer-request', new Error('jane@example.com rejected'));
    logFormError(
      'connect-card',
      new RockAPIError('Email eq jane@example.com', 500),
    );

    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain('jane@example.com');
    expect(spy).toHaveBeenCalledWith('[connect-card] submission failed', {
      name: 'RockAPIError',
      status: 500,
    });
    spy.mockRestore();
  });
});
