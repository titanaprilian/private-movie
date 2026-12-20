import {
  createTestQueryClient,
  renderWithProviders,
  screen,
  waitFor,
} from '../../utils';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { setAccessToken } from '@/lib/api';
import { DashboardView } from '@/modules/dashboard';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    className,
    ...rest
  }: {
    children: React.ReactNode;
    to: string;
    params?: Record<string, string>;
    className?: string;
  }) => {
    let href = to;
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        href = href.replace(`$${key}`, value);
      }
    }
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    );
  },
  useNavigate: () => vi.fn(),
  useParams: () => ({}),
}));

const dashboardPayload = {
  data: {
    catalog: {
      totalSeries: 12,
      ongoingSeriesCount: 3,
      featuredSeriesCount: 4,
      totalSeasons: 15,
      totalEpisodes: 240,
      totalGenres: 8,
    },
    storage: {
      totalUsedBytes: 10737418240,
      totalLimitBytes: 107374182400,
      percentUsed: 10,
      providerCount: 2,
    },
    scheduler: {
      isEnabled: false,
      isExecuting: false,
      intervalMinutes: 30,
      lastRunAt: null,
      lastRunResult: null,
      nextRunAt: null,
    },
    ongoingSeasons: [],
    recentSeries: [],
  },
};

const domainsPayload = {
  data: {
    otakudesu: 'https://otakudesu.show',
    dramula: 'https://dramula.com',
  },
};

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe('ScraperDomainsPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAccessToken('test-access-token');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input);
      if (url.includes('/admin/scraper-domains')) {
        return new Response(JSON.stringify(domainsPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setAccessToken(null);
  });

  it('renders alongside SchedulerPanel with populated otakudesu and dramula values', async () => {
    renderWithProviders(<DashboardView />);

    expect(
      await screen.findByTestId('scheduler-controls-section')
    ).toBeInTheDocument();
    expect(
      await screen.findByTestId('scraper-domains-section')
    ).toBeInTheDocument();

    const otakudesuInput = await screen.findByTestId(
      'scraper-domain-input-otakudesu'
    );
    const dramulaInput = await screen.findByTestId(
      'scraper-domain-input-dramula'
    );

    expect(otakudesuInput).toHaveValue('https://otakudesu.show');
    expect(dramulaInput).toHaveValue('https://dramula.com');
  });

  it('shows a loading skeleton while fetching scraper domains', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input);
      if (url.includes('/admin/scraper-domains')) {
        return new Promise<Response>(() => {
          // Keep scraper domains query loading
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    renderWithProviders(<DashboardView />);
    const loading = await screen.findByTestId('scraper-domains-loading');
    expect(loading).toHaveAttribute('aria-busy', 'true');
  });

  it('shows an error state with retry button when fetching scraper domains fails', async () => {
    let domainCalls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input);
      if (url.includes('/admin/scraper-domains')) {
        domainCalls += 1;
        if (domainCalls === 1) {
          return new Response(
            JSON.stringify({ message: 'Domain config unavailable' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify(domainsPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const { user } = renderWithProviders(<DashboardView />);
    const errorBox = await screen.findByTestId('scraper-domains-error');
    expect(errorBox).toHaveAttribute('role', 'alert');

    const retryBtn = screen.getByTestId('scraper-domains-retry');
    await user.click(retryBtn);

    expect(
      await screen.findByTestId('scraper-domain-input-otakudesu')
    ).toHaveValue('https://otakudesu.show');
  });

  it('validates http(s) bare origin client-side and prevents saving invalid values', async () => {
    const patchCalls: Array<{ url: string; body: unknown }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = requestUrl(input);
      if (url.includes('/admin/scraper-domains') && init?.method === 'PATCH') {
        patchCalls.push({
          url,
          body: init.body ? JSON.parse(String(init.body)) : undefined,
        });
        return new Response(JSON.stringify(domainsPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/admin/scraper-domains')) {
        return new Response(JSON.stringify(domainsPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const { user } = renderWithProviders(<DashboardView />);
    const input = await screen.findByTestId('scraper-domain-input-otakudesu');
    const saveBtn = screen.getByTestId('scraper-domain-save-otakudesu');

    await user.clear(input);
    await user.type(input, 'ftp://otakudesu.show');
    await user.click(saveBtn);

    const errorEl = await screen.findByTestId('scraper-domain-error-otakudesu');
    expect(errorEl).toHaveTextContent(/http: and https:/i);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(patchCalls).toHaveLength(0);

    await user.clear(input);
    await user.type(input, 'https://otakudesu.show/anime');
    await user.click(saveBtn);
    const pathErrorEl = await screen.findByTestId(
      'scraper-domain-error-otakudesu'
    );
    expect(pathErrorEl).toHaveTextContent(/bare origin without a path/i);
    expect(patchCalls).toHaveLength(0);
  });

  it('saves a valid normalized origin via PATCH and invalidates scraper domains cache', async () => {
    const patchBodies: Array<Record<string, string>> = [];
    let currentDomains = { ...domainsPayload.data };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = requestUrl(input);
      if (url.includes('/admin/scraper-domains') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as Record<string, string>;
        patchBodies.push(body);
        currentDomains = { ...currentDomains, ...body };
        return new Response(JSON.stringify({ data: currentDomains }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/admin/scraper-domains')) {
        return new Response(JSON.stringify({ data: currentDomains }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const queryClient = createTestQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const { user } = renderWithProviders(<DashboardView />, { queryClient });

    const input = await screen.findByTestId('scraper-domain-input-otakudesu');
    const saveBtn = screen.getByTestId('scraper-domain-save-otakudesu');

    await user.clear(input);
    await user.type(input, 'https://otakudesu.new/');
    await user.click(saveBtn);

    await waitFor(() => {
      expect(patchBodies).toEqual([{ otakudesu: 'https://otakudesu.new' }]);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['admin-scraper-domains'],
      });
    });
    await waitFor(() => {
      expect(input).toHaveValue('https://otakudesu.new');
    });
  });

  it('tests connectivity non-blockingly and displays status code, latency, and error details', async () => {
    let resolveTest!: (value: Response) => void;
    const testGate = new Promise<Response>((resolve) => {
      resolveTest = resolve;
    });
    const testBodies: Array<Record<string, unknown>> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = requestUrl(input);
      if (
        url.includes('/admin/scraper-domains/test') &&
        init?.method === 'POST'
      ) {
        testBodies.push(JSON.parse(String(init.body)));
        return testGate;
      }
      if (url.includes('/admin/scraper-domains')) {
        return new Response(JSON.stringify(domainsPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const { user } = renderWithProviders(<DashboardView />);
    const input = await screen.findByTestId('scraper-domain-input-otakudesu');
    const testBtn = screen.getByTestId('scraper-domain-test-otakudesu');
    const saveBtn = screen.getByTestId('scraper-domain-save-otakudesu');

    await user.clear(input);
    await user.type(input, 'https://otakudesu.alt');
    await user.click(testBtn);

    await waitFor(() => {
      expect(testBodies).toEqual([
        { provider: 'otakudesu', baseUrl: 'https://otakudesu.alt' },
      ]);
    });
    expect(testBtn).toBeDisabled();
    expect(saveBtn).not.toBeDisabled();

    resolveTest(
      new Response(
        JSON.stringify({
          data: {
            ok: true,
            statusCode: 200,
            latencyMs: 142,
            error: null,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const status = await screen.findByTestId(
      'scraper-domain-test-result-otakudesu'
    );
    expect(status).toHaveTextContent(/reachable/i);
    expect(status).toHaveTextContent('200');
    expect(status).toHaveTextContent('142 ms');
  });

  it('displays unreachable error details when a domain test fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = requestUrl(input);
      if (
        url.includes('/admin/scraper-domains/test') &&
        init?.method === 'POST'
      ) {
        return new Response(
          JSON.stringify({
            data: {
              ok: false,
              statusCode: 503,
              latencyMs: 280,
              error: 'Service unavailable',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/admin/scraper-domains')) {
        return new Response(JSON.stringify(domainsPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(dashboardPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const { user } = renderWithProviders(<DashboardView />);
    const testBtn = await screen.findByTestId('scraper-domain-test-dramula');
    await user.click(testBtn);

    const status = await screen.findByTestId(
      'scraper-domain-test-result-dramula'
    );
    expect(status).toHaveTextContent(/unreachable/i);
    expect(status).toHaveTextContent('503');
    expect(status).toHaveTextContent('280 ms');
    expect(status).toHaveTextContent('Service unavailable');
  });
});
