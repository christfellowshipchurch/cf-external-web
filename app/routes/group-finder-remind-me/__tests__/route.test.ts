import type { ActionFunctionArgs } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { joinLaunchReminderList } from '~/routes/group-finder-notify/launch-list.server';

import { action, loader } from '../route';

vi.mock('~/routes/group-finder-notify/launch-list.server', () => ({
  joinLaunchReminderList: vi.fn(),
  ROCK_COMMUNICATION_PREFERENCE: { Email: 1, SMS: 2 },
}));

const mockJoin = vi.mocked(joinLaunchReminderList);
const CAMPUS = '0f3a9c2e-1b4d-4e5f-8a6b-7c8d9e0f1a2b';

const post = (fields: Record<string, string>) => {
  const formData = new FormData();
  // A real person took longer than the bot check's minimum.
  formData.set('formStartedAt', String(Date.now() - 60_000));
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return action({
    request: new Request('http://localhost/group-finder-remind-me', {
      method: 'POST',
      body: formData,
    }),
  } as ActionFunctionArgs);
};

const base = { firstName: ' Jane ', lastName: 'Doe', campus: CAMPUS };

describe('Remind me action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    mockJoin.mockResolvedValue({});
  });
  afterEach(() => vi.unstubAllEnvs());

  it('sends only the phone for Text, stored as SMS', async () => {
    const response = await post({
      ...base,
      contactPreference: 'Text',
      phoneNumber: '(561) 555-0142',
      smsConsent: 'yes',
      // Typed before switching tabs; must not reach Rock.
      email: 'jane@example.com',
    });

    expect(await response.json()).toEqual({ success: true });
    expect(mockJoin).toHaveBeenCalledWith({
      campusGuid: CAMPUS,
      person: {
        firstName: 'Jane',
        lastName: 'Doe',
        phoneNumber: '(561) 555-0142',
      },
      communicationPreference: 2,
    });
  });

  it('sends only the email for Email, stored as Email', async () => {
    await post({
      ...base,
      contactPreference: 'Email',
      email: 'jane@example.com',
    });

    expect(mockJoin).toHaveBeenCalledWith(
      expect.objectContaining({
        person: {
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane@example.com',
        },
        communicationPreference: 1,
      }),
    );
  });

  it.each([
    [
      'a short phone',
      { contactPreference: 'Text', phoneNumber: '561555', smsConsent: 'yes' },
    ],
    ['a bad email', { contactPreference: 'Email', email: 'jane@example' }],
    [
      'no first name',
      { contactPreference: 'Email', email: 'jane@example.com', firstName: '' },
    ],
    [
      'Text without the SMS agreement',
      { contactPreference: 'Text', phoneNumber: '5615550142' },
    ],
    [
      'no campus',
      { contactPreference: 'Email', email: 'jane@example.com', campus: '' },
    ],
    [
      'an unknown choice',
      { contactPreference: 'Fax', email: 'jane@example.com' },
    ],
  ])('rejects %s without reaching Rock', async (_, fields) => {
    const response = await post({ ...base, ...fields });

    expect(response.status).toBe(400);
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('answers a filled honeypot with success but never reaches Rock', async () => {
    const response = await post({
      ...base,
      contactPreference: 'Text',
      phoneNumber: '5615550142',
      smsConsent: 'yes',
      website: 'spam.example',
    });

    expect(await response.json()).toEqual({ success: true });
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('returns an error when Rock fails', async () => {
    mockJoin.mockRejectedValue(new Error('Rock down'));

    const response = await post({
      ...base,
      contactPreference: 'Text',
      phoneNumber: '5615550142',
      smsConsent: 'yes',
    });

    expect(response.status).toBe(502);
  });

  it('is not there with GROUP_FINDER_V2 off', async () => {
    vi.stubEnv('GROUP_FINDER_V2', 'false');

    const error = await post({
      ...base,
      contactPreference: 'Text',
      phoneNumber: '5615550142',
    }).catch((e: unknown) => e);

    expect((error as Response).status).toBe(404);
    expect(mockJoin).not.toHaveBeenCalled();
  });
});

describe('Remind me loader', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('gives the sheet a server start time for the bot check', () => {
    vi.stubEnv('GROUP_FINDER_V2', 'true');
    const before = Date.now();

    const { formStartedAt } = loader();

    expect(formStartedAt).toBeGreaterThanOrEqual(before);
  });

  it('is not there with GROUP_FINDER_V2 off', () => {
    vi.stubEnv('GROUP_FINDER_V2', 'false');

    let thrown: unknown;
    try {
      loader();
    } catch (error) {
      thrown = error;
    }

    expect((thrown as Response).status).toBe(404);
  });
});
