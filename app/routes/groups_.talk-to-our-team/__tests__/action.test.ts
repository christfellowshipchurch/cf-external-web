import type { ActionFunctionArgs } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { action } from '../action';

vi.mock('~/lib/.server/rock-workflow', () => ({
  launchRockWorkflow: vi.fn(),
}));

const CAMPUS_GUID = '0cb578f8-1afe-40a3-a73b-9bc99bec6aea';

const send = async (fields: Record<string, string> = {}) => {
  const formData = new FormData();
  const all: Record<string, string> = {
    firstName: ' Jordan ',
    lastName: 'Lee',
    contact: 'jordan@email.com',
    campus: CAMPUS_GUID,
    hopingFor: 'A Bible study on Tuesday nights',
    // Started a minute ago, with the honeypot empty.
    formStartedAt: String(Date.now() - 60_000),
    website: '',
    ...fields,
  };
  for (const [key, value] of Object.entries(all)) formData.set(key, value);
  const result = await action({
    request: new Request('http://localhost/groups/talk-to-our-team', {
      method: 'POST',
      body: formData,
    }),
    params: {},
    context: {},
  } as unknown as ActionFunctionArgs);
  // `data()` wraps a status; a plain object is a 200.
  return result && typeof result === 'object' && 'init' in result
    ? {
        status: (result as { init?: { status?: number } }).init?.status,
        body: (result as { data: unknown }).data,
      }
    : { status: 200, body: result };
};

const launchedBody = () => vi.mocked(launchRockWorkflow).mock.calls[0][0].body;

describe('Talk to our team action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(launchRockWorkflow).mockResolvedValue(undefined);
  });

  it('launches workflow 419 with an email and no phone, Type, Hub or SearchContext', async () => {
    const { status, body } = await send();

    expect(status).toBe(200);
    expect(body).toEqual({ success: true, contact: 'jordan@email.com' });
    expect(launchRockWorkflow).toHaveBeenCalledWith({
      workflowTypeId: '419',
      workflowName: 'Talk to our team',
      body: {
        FirstName: 'Jordan',
        LastName: 'Lee',
        Campus: CAMPUS_GUID,
        EmailAddress: 'jordan@email.com',
        Comments: 'A Bible study on Tuesday nights',
        LaunchSource: 'app',
      },
    });
  });

  it('sends a phone number as PhoneNumber, without a +1, and no EmailAddress', async () => {
    await send({ contact: '+1 561.555.0142' });

    expect(launchedBody()).toMatchObject({ PhoneNumber: '(561) 555-0142' });
    expect(launchedBody()).not.toHaveProperty('EmailAddress');
  });

  it('sends the search as SearchContext only when there is one', async () => {
    await send({
      searchContext: ' Within 10 mi of Palm Beach Gardens · Sports ',
    });
    expect(launchedBody().SearchContext).toBe(
      'Within 10 mi of Palm Beach Gardens · Sports',
    );

    vi.mocked(launchRockWorkflow).mockClear();
    await send({ searchContext: '   ' });
    expect(launchedBody()).not.toHaveProperty('SearchContext');
  });

  it('launches without Comments when the optional note is blank (CFDP-4691)', async () => {
    const { status } = await send({ hopingFor: '   ' });

    expect(status).toBe(200);
    expect(launchedBody()).not.toHaveProperty('Comments');
  });

  it.each([
    ['no last name, so Rock could not match a person', { lastName: ' ' }],
    ['a campus name instead of its Guid', { campus: 'Stuart' }],
    ['a contact that is neither a phone nor an email', { contact: 'jordan' }],
    ['a 9-digit phone number', { contact: '561 555 014' }],
    [
      'an email longer than 254 characters',
      { contact: `${'a'.repeat(250)}@x.com` },
    ],
  ])('rejects %s without launching', async (_label, fields) => {
    const { status } = await send(fields);

    expect(status).toBe(400);
    expect(launchRockWorkflow).not.toHaveBeenCalled();
  });

  it('answers a filled honeypot as sent, without launching', async () => {
    const { body } = await send({ website: 'spam.example' });

    expect(body).toEqual({ success: true, contact: '' });
    expect(launchRockWorkflow).not.toHaveBeenCalled();
  });

  it('tells the form to try again when the launch fails', async () => {
    vi.mocked(launchRockWorkflow).mockRejectedValue(
      new Error('Rock v2 POST failed: 500'),
    );

    const { status, body } = await send();

    expect(status).toBe(502);
    expect(body).toEqual({
      error: 'We couldn’t send that just now. Please try again in a moment.',
    });
  });
});
