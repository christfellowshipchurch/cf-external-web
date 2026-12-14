import type { ActionFunctionArgs } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { fetchDefinedValues } from '~/lib/.server/rock-defined-values';
import { launchRockWorkflow } from '~/lib/.server/rock-workflow';
import { action, loader } from '~/routes/api.help-me-find-a-group';

vi.mock('~/lib/.server/rock-workflow', () => ({
  launchRockWorkflow: vi.fn(),
}));

vi.mock('~/lib/.server/rock-campuses', () => ({
  fetchCampuses: vi.fn(),
}));

vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValues: vi.fn(),
}));

const runLoader = () =>
  loader({
    request: new Request('http://localhost/api/help-me-find-a-group'),
    params: {},
    context: {},
  } as Parameters<typeof loader>[0]);

describe('help me find a group loader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('returns the campus and hub options', async () => {
    vi.mocked(fetchCampuses).mockResolvedValue([
      { guid: 'campus-guid', name: 'Palm Beach Gardens' },
    ]);
    vi.mocked(fetchDefinedValues).mockResolvedValue([
      { guid: 'hub-guid', value: 'Men' },
    ]);

    await expect(runLoader()).resolves.toEqual({
      campuses: [{ guid: 'campus-guid', name: 'Palm Beach Gardens' }],
      hubs: [{ guid: 'hub-guid', value: 'Men' }],
    });
  });

  // A thrown loader error crashed the modal (the hubs read 500'd in production).
  it('returns an error for the form instead of throwing when Rock fails', async () => {
    vi.mocked(fetchCampuses).mockResolvedValue([]);
    vi.mocked(fetchDefinedValues).mockRejectedValue(
      new Error('Rock v2 POST failed: 500'),
    );

    const result = (await runLoader()) as { error?: string };

    expect(result.error).toMatch(/couldn.t load this form/);
    expect(result).not.toHaveProperty('campuses');
  });
});

const createValidRequest = (overrides?: {
  includeComments?: boolean;
  hubs?: string[];
  omitField?: string;
}) => {
  const formData = new FormData();
  const fields: Record<string, string> = {
    FirstName: 'Test',
    LastName: 'Person',
    EmailAddress: 'test@example.com',
    PhoneNumber: '5555555555',
    Campus: 'campus-guid-123',
    Type: 'In Person',
  };

  for (const [key, value] of Object.entries(fields)) {
    if (overrides?.omitField !== key) {
      formData.set(key, value);
    }
  }

  const hubs = overrides?.hubs ?? ['hub-guid-1', 'hub-guid-2'];
  for (const hub of hubs) {
    formData.append('Hub', hub);
  }

  if (overrides?.includeComments) {
    formData.set('Comments', 'Looking for a small group');
  }

  return new Request('http://localhost/api/help-me-find-a-group', {
    method: 'POST',
    body: formData,
  });
};

async function parseActionResult(result: unknown) {
  if (result instanceof Response) {
    return { status: result.status, data: await result.json() };
  }

  if (
    result &&
    typeof result === 'object' &&
    'type' in result &&
    result.type === 'DataWithResponseInit'
  ) {
    const typedResult = result as unknown as {
      data: { error?: string; success?: boolean };
      init?: { status?: number };
    };

    return {
      status: typedResult.init?.status,
      data: typedResult.data,
    };
  }

  throw new Error('Unexpected action result');
}

describe('help me find a group action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(launchRockWorkflow).mockResolvedValue(undefined);
  });

  it('rejects missing required fields', async () => {
    const result = await action({
      request: createValidRequest({ omitField: 'FirstName' }),
    } as ActionFunctionArgs);

    const { status, data: body } = await parseActionResult(result);

    expect(status).toBe(400);
    expect(body.error).toBe('Please fill in all required fields.');
    expect(launchRockWorkflow).not.toHaveBeenCalled();
  });

  it('rejects empty Hub selection', async () => {
    const result = await action({
      request: createValidRequest({ hubs: [] }),
    } as ActionFunctionArgs);

    const { status, data: body } = await parseActionResult(result);

    expect(status).toBe(400);
    expect(body.error).toBe('Please select at least one area.');
    expect(launchRockWorkflow).not.toHaveBeenCalled();
  });

  it('launches workflow type 419 with comma-separated Hub GUIDs', async () => {
    await action({
      request: createValidRequest(),
    } as ActionFunctionArgs);

    expect(launchRockWorkflow).toHaveBeenCalledWith({
      workflowTypeId: '419',
      workflowName: 'Help Me Find a Group',
      body: expect.objectContaining({
        Hub: 'hub-guid-1,hub-guid-2',
      }),
    });
  });

  it('includes LaunchSource and SendingFormName', async () => {
    await action({
      request: createValidRequest(),
    } as ActionFunctionArgs);

    expect(launchRockWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          LaunchSource: 'app',
          SendingFormName: 'CFDP App Help Me Find a Group',
        }),
      }),
    );
  });

  it('includes Comments when provided', async () => {
    await action({
      request: createValidRequest({ includeComments: true }),
    } as ActionFunctionArgs);

    expect(launchRockWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          Comments: 'Looking for a small group',
        }),
      }),
    );
  });

  it('omits Comments when empty', async () => {
    await action({
      request: createValidRequest(),
    } as ActionFunctionArgs);

    const call = vi.mocked(launchRockWorkflow).mock.calls[0][0];
    expect(call.body).not.toHaveProperty('Comments');
  });

  it('returns success on Rock success', async () => {
    const result = await action({
      request: createValidRequest(),
    } as ActionFunctionArgs);

    const { status, data: body } = await parseActionResult(result);

    expect(status).toBe(200);
    expect(body).toEqual({ success: true });
  });

  it('returns 400 when the workflow launch fails', async () => {
    vi.mocked(launchRockWorkflow).mockRejectedValue(
      new Error('Rock v2 failed'),
    );

    const result = await action({
      request: createValidRequest(),
    } as ActionFunctionArgs);

    const { status, data: body } = await parseActionResult(result);

    expect(status).toBe(400);
    expect(body.error).toBe('Something went wrong. Please try again.');
  });
});
