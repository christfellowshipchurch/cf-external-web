import type { ActionFunctionArgs } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findOrCreateRockPersonForSignup,
  launchClassSignupWorkflow,
  launchGroupSignupWorkflow,
  resolveGroupClassSignupTarget,
  updateRockPersonCampusForSignup,
} from '~/lib/.server/rock-signup';
import { action } from './action';

vi.mock('~/lib/.server/rock-signup', () => ({
  findOrCreateRockPersonForSignup: vi.fn(),
  launchClassSignupWorkflow: vi.fn(),
  launchGroupSignupWorkflow: vi.fn(),
  resolveGroupClassSignupTarget: vi.fn(),
  updateRockPersonCampusForSignup: vi.fn(),
}));

const mockFindOrCreateRockPersonForSignup = vi.mocked(
  findOrCreateRockPersonForSignup,
);
const mockLaunchClassSignupWorkflow = vi.mocked(launchClassSignupWorkflow);
const mockLaunchGroupSignupWorkflow = vi.mocked(launchGroupSignupWorkflow);
const mockResolveGroupClassSignupTarget = vi.mocked(
  resolveGroupClassSignupTarget,
);
const mockUpdateRockPersonCampusForSignup = vi.mocked(
  updateRockPersonCampusForSignup,
);

const createRequest = (
  campus = 'campus-guid-1',
  extra: Record<string, string> = {},
) => {
  const formData = new FormData();
  formData.set('firstName', 'Jane');
  formData.set('lastName', 'Doe');
  formData.set('phoneNumber', '5615550123');
  formData.set('email', 'jane@example.com');
  formData.set('groupId', 'group-1');
  if (campus) formData.set('campus', campus);
  for (const [key, value] of Object.entries(extra)) formData.set(key, value);

  return new Request('http://localhost/group-finder', {
    method: 'POST',
    body: formData,
  });
};

describe('group finder action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveGroupClassSignupTarget.mockResolvedValue('group');
    mockFindOrCreateRockPersonForSignup.mockResolvedValue('person-1');
    mockUpdateRockPersonCampusForSignup.mockResolvedValue(undefined);
    mockLaunchClassSignupWorkflow.mockResolvedValue(undefined);
    mockLaunchGroupSignupWorkflow.mockResolvedValue(undefined);
  });

  it('rejects signup without campus because group follow-up needs campus context', async () => {
    const response = (await action({
      request: createRequest(''),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Missing required fields' });
    expect(mockFindOrCreateRockPersonForSignup).not.toHaveBeenCalled();
    expect(mockLaunchGroupSignupWorkflow).not.toHaveBeenCalled();
  });

  it('continues signup when required campus is present', async () => {
    const response = (await action({
      request: createRequest(),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(mockFindOrCreateRockPersonForSignup).toHaveBeenCalledOnce();
    expect(mockUpdateRockPersonCampusForSignup).toHaveBeenCalledWith(
      'person-1',
      'campus-guid-1',
    );
    expect(mockResolveGroupClassSignupTarget).toHaveBeenCalledWith('group-1');
    // The current form sends no contact choice or note, so neither reaches Rock.
    expect(mockLaunchGroupSignupWorkflow).toHaveBeenCalledWith(
      'group-1',
      'person-1',
      { contactPreference: undefined, interestNote: undefined },
    );
    expect(mockLaunchClassSignupWorkflow).not.toHaveBeenCalled();
  });

  it('signs up "I don’t have one yet" without changing the Rock campus (CFDP-4691)', async () => {
    const response = (await action({
      request: createRequest('none'),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(200);
    expect(mockUpdateRockPersonCampusForSignup).not.toHaveBeenCalled();
    expect(mockLaunchGroupSignupWorkflow).toHaveBeenCalledOnce();
  });

  it.each(['Text', 'Email'])(
    'passes the %s choice and the trimmed note to the group workflow',
    async (contactPreference) => {
      const response = (await action({
        request: createRequest('campus-guid-1', {
          contactPreference,
          interestNote: '  Is childcare available?  ',
        }),
      } as ActionFunctionArgs)) as Response;

      expect(response.status).toBe(200);
      expect(mockLaunchGroupSignupWorkflow).toHaveBeenCalledWith(
        'group-1',
        'person-1',
        { contactPreference, interestNote: 'Is childcare available?' },
      );
    },
  );

  it.each(['', '   '])(
    'leaves out a blank note (%j) so Rock never stores one',
    async (interestNote) => {
      await action({
        request: createRequest('campus-guid-1', {
          contactPreference: 'Text',
          interestNote,
        }),
      } as ActionFunctionArgs);

      expect(mockLaunchGroupSignupWorkflow).toHaveBeenCalledWith(
        'group-1',
        'person-1',
        { contactPreference: 'Text', interestNote: undefined },
      );
    },
  );

  it.each([
    ['an unknown contact choice', { contactPreference: 'Call' }],
    ['a note over 500 characters', { interestNote: 'a'.repeat(501) }],
  ])('rejects %s before touching Rock', async (_, extra) => {
    const response = (await action({
      request: createRequest('campus-guid-1', extra),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(400);
    expect(mockFindOrCreateRockPersonForSignup).not.toHaveBeenCalled();
    expect(mockLaunchGroupSignupWorkflow).not.toHaveBeenCalled();
  });

  it('keeps class signups on workflow 654, without the contact choice', async () => {
    mockResolveGroupClassSignupTarget.mockResolvedValue('class');

    const response = (await action({
      request: createRequest('campus-guid-1', {
        contactPreference: 'Email',
        interestNote: 'Hi',
      }),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(200);
    expect(mockLaunchClassSignupWorkflow).toHaveBeenCalledWith(
      'group-1',
      'person-1',
    );
    expect(mockLaunchGroupSignupWorkflow).not.toHaveBeenCalled();
  });

  it('rejects an invalid target before changing the person or campus', async () => {
    mockResolveGroupClassSignupTarget.mockRejectedValue(
      new Error('Invalid signup group'),
    );

    const response = (await action({
      request: createRequest(),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Something went wrong. Please try again.',
    });
    expect(mockFindOrCreateRockPersonForSignup).not.toHaveBeenCalled();
    expect(mockUpdateRockPersonCampusForSignup).not.toHaveBeenCalled();
    expect(mockLaunchGroupSignupWorkflow).not.toHaveBeenCalled();
    expect(mockLaunchClassSignupWorkflow).not.toHaveBeenCalled();
  });

  it('does not launch the workflow when the campus update fails', async () => {
    mockUpdateRockPersonCampusForSignup.mockRejectedValue(
      new Error('Campus not found in Rock'),
    );

    const response = (await action({
      request: createRequest(),
    } as ActionFunctionArgs)) as Response;

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Something went wrong. Please try again.',
    });
    expect(mockLaunchGroupSignupWorkflow).not.toHaveBeenCalled();
    expect(mockLaunchClassSignupWorkflow).not.toHaveBeenCalled();
  });
});
