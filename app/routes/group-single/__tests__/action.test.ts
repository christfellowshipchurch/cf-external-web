import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findOrCreateRockPersonForSignup,
  launchClassSignupWorkflow,
  launchGroupSignupWorkflow,
  resolveGroupClassSignupTarget,
  updateRockPersonCampusForSignup,
} from '~/lib/.server/rock-signup';
import { FORM_STARTED_AT_FIELD, HONEYPOT_FIELD } from '~/lib/bot-protection';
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
    request: new Request('http://localhost/group-finder/GUID-1', {
      method: 'POST',
      body,
    }),
    params: { path: 'GUID-1' },
    context: {},
  } as never) as Promise<Response>;
}

const rockWasCalled = () =>
  vi.mocked(findOrCreateRockPersonForSignup).mock.calls.length +
  vi.mocked(launchGroupSignupWorkflow).mock.calls.length +
  vi.mocked(launchClassSignupWorkflow).mock.calls.length;

describe('group detail I’m interested action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(resolveGroupClassSignupTarget).mockResolvedValue('group');
    vi.mocked(findOrCreateRockPersonForSignup).mockResolvedValue('77');
    vi.mocked(updateRockPersonCampusForSignup).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends Rock the same signup as the current form', async () => {
    const response = await submit();

    expect(await response.json()).toEqual({ success: true });
    expect(findOrCreateRockPersonForSignup).toHaveBeenCalledWith({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phoneNumber: '(561) 555-0142',
    });
    expect(updateRockPersonCampusForSignup).toHaveBeenCalledWith(
      '77',
      'Port St. Lucie',
    );
    expect(launchGroupSignupWorkflow).toHaveBeenCalledWith('4321', '77', {
      contactPreference: undefined,
      interestNote: undefined,
    });
    expect(launchClassSignupWorkflow).not.toHaveBeenCalled();
  });

  it.each([
    ['the honeypot is filled', { [HONEYPOT_FIELD]: 'spam.example' }],
    ['it was sent too fast', { [FORM_STARTED_AT_FIELD]: String(Date.now()) }],
    ['the start time is missing', { [FORM_STARTED_AT_FIELD]: '' }],
  ])(
    'looks sent to a bot but never reaches Rock when %s',
    async (_, fields) => {
      const response = await submit(fields);

      expect(await response.json()).toEqual({ success: true });
      expect(rockWasCalled()).toBe(0);
    },
  );

  it.each([
    ['a 9-digit phone', { phoneNumber: '561-555-014' }],
    ['an email with no domain', { email: 'jane@example' }],
    ['a blank last name', { lastName: '   ' }],
  ])('rejects %s before reaching Rock', async (_, fields) => {
    const response = await submit(fields);

    expect(response.status).toBe(400);
    expect(rockWasCalled()).toBe(0);
  });

  it('returns the signup failure without saying it was sent', async () => {
    vi.mocked(resolveGroupClassSignupTarget).mockRejectedValue(
      new Error('Invalid signup group'),
    );

    const response = await submit();

    expect(response.status).toBe(400);
    expect(launchGroupSignupWorkflow).not.toHaveBeenCalled();
  });
});
