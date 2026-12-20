import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  SCRAPER_DOMAINS_QUERY_KEY,
  SCRAPER_PROVIDERS,
  scraperDomainsQueryOptions,
  testScraperDomain,
  updateScraperDomains,
  type ScraperDomainsConfig,
  type ScraperProvider,
  type TestScraperDomainResult,
} from '../api';

type OriginValidationResult =
  { ok: true; origin: string } | { ok: false; error: string };

function validateScraperDomainOrigin(raw: string): OriginValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Domain URL cannot be empty' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: `Invalid URL format: ${trimmed}` };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: `Only http: and https: schemes are allowed (got ${parsed.protocol})`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: 'Domain URL must not contain credentials',
    };
  }

  if (parsed.search || trimmed.includes('?')) {
    return {
      ok: false,
      error: 'Domain URL must not contain query parameters',
    };
  }

  if (parsed.hash || trimmed.includes('#')) {
    return {
      ok: false,
      error: 'Domain URL must not contain a fragment',
    };
  }

  if (parsed.pathname && !/^\/+$/.test(parsed.pathname)) {
    return {
      ok: false,
      error: `Domain URL must be a bare origin without a path (got ${parsed.pathname})`,
    };
  }

  return { ok: true, origin: parsed.origin };
}

export type ProviderTestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'done'; result: TestScraperDomainResult };

const PROVIDER_LABELS: Record<ScraperProvider, string> = {
  otakudesu: 'Otakudesu',
  dramula: 'Dramula',
};

export function formatProviderLabel(provider: ScraperProvider): string {
  return PROVIDER_LABELS[provider];
}

export function useScraperDomains() {
  const queryClient = useQueryClient();
  const domainsQuery = useQuery(scraperDomainsQueryOptions());

  const [drafts, setDrafts] = useState<Partial<ScraperDomainsConfig>>({});
  const [errors, setErrors] = useState<
    Partial<Record<ScraperProvider, string>>
  >({});
  const [savingProviders, setSavingProviders] = useState<
    Partial<Record<ScraperProvider, boolean>>
  >({});
  const [testStates, setTestStates] = useState<
    Partial<Record<ScraperProvider, ProviderTestState>>
  >({});

  useEffect(() => {
    if (!domainsQuery.data) return;
    setDrafts((prev) => {
      const next: Partial<ScraperDomainsConfig> = { ...prev };
      for (const provider of SCRAPER_PROVIDERS) {
        if (domainsQuery.data[provider] !== undefined) {
          next[provider] = domainsQuery.data[provider];
        }
      }
      return next;
    });
  }, [domainsQuery.data]);

  const updateMutation = useMutation({
    mutationFn: ({
      provider,
      origin,
    }: {
      provider: ScraperProvider;
      origin: string;
    }) => updateScraperDomains({ [provider]: origin }),
    onMutate: ({ provider }) => {
      setSavingProviders((prev) => ({ ...prev, [provider]: true }));
    },
    onSuccess: (saved, { provider }) => {
      const savedOrigin = saved[provider];
      setDrafts((prev) => ({ ...prev, [provider]: savedOrigin }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next[provider];
        return next;
      });
      queryClient.setQueryData(SCRAPER_DOMAINS_QUERY_KEY, saved);
      queryClient.invalidateQueries({ queryKey: SCRAPER_DOMAINS_QUERY_KEY });
      toast.success(`${formatProviderLabel(provider)} domain saved`);
    },
    onError: (error: Error, { provider }) => {
      const message = error.message || 'Failed to update scraper domain';
      setErrors((prev) => ({ ...prev, [provider]: message }));
      toast.error(message);
    },
    onSettled: (_data, _error, { provider }) => {
      setSavingProviders((prev) => ({ ...prev, [provider]: false }));
    },
  });

  const handleChange = (provider: ScraperProvider, value: string) => {
    setDrafts((prev) => ({ ...prev, [provider]: value }));
    setErrors((prev) => {
      if (!prev[provider]) return prev;
      const next = { ...prev };
      delete next[provider];
      return next;
    });
  };

  const handleSave = (provider: ScraperProvider) => {
    const raw = drafts[provider] ?? domainsQuery.data?.[provider] ?? '';
    const validation = validateScraperDomainOrigin(raw);
    if (!validation.ok) {
      setErrors((prev) => ({ ...prev, [provider]: validation.error }));
      return;
    }
    updateMutation.mutate({ provider, origin: validation.origin });
  };

  const handleTest = async (provider: ScraperProvider) => {
    const raw = drafts[provider] ?? domainsQuery.data?.[provider] ?? '';
    const validation = validateScraperDomainOrigin(raw);
    if (!validation.ok) {
      setErrors((prev) => ({ ...prev, [provider]: validation.error }));
      return;
    }

    setTestStates((prev) => ({ ...prev, [provider]: { status: 'testing' } }));
    try {
      const result = await testScraperDomain({
        provider,
        baseUrl: validation.origin,
      });
      setTestStates((prev) => ({
        ...prev,
        [provider]: { status: 'done', result },
      }));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Connectivity test failed';
      setTestStates((prev) => ({
        ...prev,
        [provider]: {
          status: 'done',
          result: {
            ok: false,
            statusCode: null,
            latencyMs: 0,
            error: message,
          },
        },
      }));
    }
  };

  const handleRetry = () => {
    domainsQuery.refetch();
  };

  const providers = domainsQuery.data
    ? (Object.keys(domainsQuery.data) as ScraperProvider[]).filter(
        (key): key is ScraperProvider =>
          (SCRAPER_PROVIDERS as readonly string[]).includes(key)
      )
    : [];

  return {
    domainsQuery,
    providers,
    drafts,
    errors,
    savingProviders,
    testStates,
    handleChange,
    handleSave,
    handleTest,
    handleRetry,
  };
}
