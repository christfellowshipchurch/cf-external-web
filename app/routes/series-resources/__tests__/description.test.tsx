import { createRoutesStub, RouterContextProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchContentItems } from '~/lib/.server/rock-content-items';
import {
  fetchDefinedValues,
  fetchDefinedValuesByAttribute,
} from '~/lib/.server/rock-defined-values';
import { render, screen } from '~/test-utils/render';
import { loader } from '../loader';
import { meta } from '../meta';
import { SeriesResourcesPage } from '../series-resources-page';

vi.mock('~/lib/.server/rock-content-items', () => ({
  fetchContentItems: vi.fn(),
}));

vi.mock('~/lib/.server/rock-defined-values', () => ({
  fetchDefinedValues: vi.fn(),
  fetchDefinedValuesByAttribute: vi.fn(),
}));

const guid = 'c7f9ee33-2e21-4d3f-8c1f-c73bf9a42d43';
const series = {
  guid,
  value: 'Just Jesus',
  description: 'Legacy description',
  attributeValues: {
    coverImage: { value: guid },
    richTextDescription: {
      value:
        '<p>First &amp; <strong>bold</strong>.</p><p>Second paragraph.</p><script>Hidden script</script>',
      valueFormatted: 'Formatted attribute summary',
    },
  },
};

const loadSeries = (path: string) => {
  const url = new URL(`https://example.com/series-resources/${path}`);

  return loader({
    params: { path },
    request: new Request(url),
    url,
    pattern: '/series-resources/:path',
    context: new RouterContextProvider(),
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchContentItems).mockResolvedValue([]);
  vi.mocked(fetchDefinedValues).mockResolvedValue([series]);
  vi.mocked(fetchDefinedValuesByAttribute).mockResolvedValue(series);
});

describe('Message Series description', () => {
  it.each(['just-jesus', guid])(
    'renders sanitized Rock rich text at /series-resources/%s',
    async (path) => {
      const data = await loadSeries(path);
      const Stub = createRoutesStub([
        {
          path: '/series-resources/:path',
          loader: () => data,
          Component: SeriesResourcesPage,
          HydrateFallback: () => null,
        },
      ]);
      const pathname = '/series-resources/' + path;
      const { container } = render(<Stub initialEntries={[pathname]} />);

      expect(
        await screen.findByText('bold', { selector: 'strong' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Second paragraph.', { selector: 'p' }),
      ).toBeInTheDocument();
      expect(screen.queryByText('Legacy description')).not.toBeInTheDocument();
      expect(container.querySelector('script')).toBeNull();
      expect(
        meta({
          loaderData: data,
          location: {
            pathname,
            search: '',
            hash: '',
            state: null,
            key: 'test',
          },
          params: { path },
          matches: [],
        }),
      ).toContainEqual({
        name: 'description',
        content: 'First & bold. Second paragraph.',
      });
    },
  );

  it('ignores the legacy description when the new attribute is missing', async () => {
    vi.mocked(fetchDefinedValues).mockResolvedValue([
      { ...series, attributeValues: {} },
    ]);

    expect((await loadSeries(guid)).series.descriptionHtml).toBe('');
  });
});
