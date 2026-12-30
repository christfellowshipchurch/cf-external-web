import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  findOrCreateRockPersonForSignup,
  launchClassSignupWorkflow,
  resolveGroupClassSignupTarget,
  updateRockPersonCampusForSignup,
} from '~/lib/.server/rock-signup';
import { FORM_STARTED_AT_FIELD, HONEYPOT_FIELD } from '~/lib/bot-protection';
import { clientAction, shouldRevalidate } from '~/routes/class-finder_.$path';

import { action } from '../action';

vi.mock('~/lib/.server/rock-signup', () => ({
  findOrCreateRockPersonForSignup: vi.fn(),
  launchClassSignupWorkflow: vi.fn(),
  launchGroupSignupWorkflow: vi.fn(),
  resolveGroupClassSignupTarget: vi.fn(),
  updateRockPersonCampusForSignup: vi.fn(),
}));

function submit(overrides: Record<string, string> = {}) {
  const body = new FormData();
  const fields: Record<string, string> = {
    groupId: '4321',
    firstName: 'Jane',
    lastName: 'Doe',
    phoneNumber: '(561) 555-0142',
    email: 'jane@example.com',
    campus: 'Port St. Lucie',
    [HONEYPOT_FIELD]: '',
    [FORM_STARTED_AT_FIELD]: String(Date.now() - 30_000),
    ...overrides,
  };
  Object.entries(fields).forEach(([key, value]) => body.append(key, value));
  return action({
    request: new Request('http://localhost/class-finder/celebrate-recovery', {
      method: 'POST',
      body,
    }),
    params: { path: 'celebrate-recovery' },
    context: {},
  } as never) as Promise<Response>;
}

const expectRockUntouched = () => {
  expect(findOrCreateRockPersonForSignup).not.toHaveBeenCalled();
  expect(launchClassSignupWorkflow).not.toHaveBeenCalled();
};

describe('class sign-up action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(resolveGroupClassSignupTarget).mockResolvedValue('class');
    vi.mocked(findOrCreateRockPersonForSignup).mockResolvedValue('77');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("adds the person to the session's class", async () => {
    const response = await submit();

    expect(await response.json()).toEqual({ success: true });
    expect(updateRockPersonCampusForSignup).toHaveBeenCalledWith(
      '77',
      'Port St. Lucie',
    );
    expect(launchClassSignupWorkflow).toHaveBeenCalledWith('4321', '77');
  });

  it.each([
    ['a blank first name', { firstName: '  ' }],
    ['a blank last name', { lastName: '' }],
    ['an email with no domain', { email: 'jane@example' }],
    ['a 9-digit phone', { phoneNumber: '561-555-014' }],
    // Until the classes team confirms that an email is enough.
    ['no phone', { phoneNumber: '' }],
  ])('rejects %s before reaching Rock', async (_, fields) => {
    expect((await submit(fields)).status).toBe(400);
    expectRockUntouched();
  });

  it('looks sent to a bot but never reaches Rock', async () => {
    const response = await submit({ [HONEYPOT_FIELD]: 'spam.example' });

    expect(await response.json()).toEqual({ success: true });
    expectRockUntouched();
  });

  it("says so when Rock can't sign them up", async () => {
    vi.mocked(launchClassSignupWorkflow).mockRejectedValueOnce(
      new Error('Rock is down'),
    );

    const response = await submit();

    expect(response.status).toBe(400);
    expect(await response.json()).not.toHaveProperty('success');
  });

  it('turns a dropped connection into an error the form can show', async () => {
    const serverAction = () => Promise.reject(new TypeError('Failed to fetch'));

    expect(await clientAction({ serverAction } as never)).toEqual({
      error: expect.any(String),
    });
  });
});

describe('class page refresh', () => {
  const refresh = (nextUrl: string) =>
    shouldRevalidate({
      currentUrl: new URL('http://localhost/class-finder/alpha?campus=Jupiter'),
      nextUrl: new URL(nextUrl, 'http://localhost'),
      // What a sign-up asks for, and it wins while the sign-up is being sent.
      defaultShouldRevalidate: false,
    } as never);

  it('loads the next class, even while a sign-up is being sent', () => {
    expect(refresh('/class-finder/freedom')).toBe(true);
  });

  it('keeps the page when only the filters change', () => {
    expect(refresh('/class-finder/alpha?campus=Stuart')).toBe(false);
  });
});
