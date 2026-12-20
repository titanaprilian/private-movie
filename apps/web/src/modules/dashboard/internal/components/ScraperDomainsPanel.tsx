import { CheckCircle2, Globe, Loader2, Save, XCircle } from 'lucide-react';
import { ChunkyButton } from '@/components/ui/chunky-button';
import { ChunkyInput } from '@/components/ui/chunky-input';
import {
  formatProviderLabel,
  useScraperDomains,
  type ProviderTestState,
} from '../hooks/useScraperDomains';
import type { ScraperProvider } from '../api';

function TestResultBadge({
  provider,
  state,
}: {
  provider: ScraperProvider;
  state: ProviderTestState | undefined;
}) {
  if (!state || state.status !== 'done') return null;
  const { result } = state;

  if (result.ok) {
    return (
      <div
        data-testid={`scraper-domain-test-result-${provider}`}
        className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-300 bg-[var(--green-soft)] px-2.5 py-1 font-sans text-xs font-bold text-[var(--green)] dark:border-emerald-800 dark:bg-emerald-950/40"
      >
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        <span>Reachable</span>
        {result.statusCode !== null && (
          <span className="font-mono">{result.statusCode}</span>
        )}
        <span className="font-mono">{result.latencyMs} ms</span>
      </div>
    );
  }

  return (
    <div
      data-testid={`scraper-domain-test-result-${provider}`}
      className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-red-300 bg-red-100 px-2.5 py-1 font-sans text-xs font-bold text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-400"
    >
      <XCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span>Unreachable</span>
      {result.statusCode !== null && (
        <span className="font-mono">{result.statusCode}</span>
      )}
      {result.latencyMs > 0 && (
        <span className="font-mono">{result.latencyMs} ms</span>
      )}
      {result.error && (
        <span className="break-all font-semibold">· {result.error}</span>
      )}
    </div>
  );
}

export function ScraperDomainsPanel() {
  const {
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
  } = useScraperDomains();

  return (
    <section
      aria-labelledby="scraper-domains-heading"
      data-testid="scraper-domains-section"
    >
      <h2
        id="scraper-domains-heading"
        className="font-display text-xl font-extrabold tracking-tight text-[var(--ink)]"
      >
        Scraper Domains
      </h2>
      <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        {domainsQuery.isLoading ? (
          <div
            data-testid="scraper-domains-loading"
            aria-busy="true"
            aria-label="Loading scraper domains"
            className="space-y-3"
          >
            <div className="h-11 rounded-2xl bg-[var(--surface-raised)] animate-pulse" />
            <div className="h-11 rounded-2xl bg-[var(--surface-raised)] animate-pulse" />
          </div>
        ) : domainsQuery.isError ? (
          <div
            role="alert"
            data-testid="scraper-domains-error"
            className="flex flex-wrap items-center justify-between gap-3 font-sans text-sm font-semibold text-[var(--ink)]"
          >
            <span>Failed to load scraper domain configuration.</span>
            <ChunkyButton
              variant="outline"
              size="sm"
              data-testid="scraper-domains-retry"
              onClick={handleRetry}
            >
              Try again
            </ChunkyButton>
          </div>
        ) : providers.length === 0 ? (
          <p
            data-testid="scraper-domains-empty"
            className="font-sans text-sm font-semibold text-[var(--muted)]"
          >
            No scraper providers configured.
          </p>
        ) : (
          <div className="space-y-4">
            {providers.map((provider) => {
              const label = formatProviderLabel(provider);
              const value =
                drafts[provider] ?? domainsQuery.data?.[provider] ?? '';
              const error = errors[provider];
              const isSaving = Boolean(savingProviders[provider]);
              const testState = testStates[provider];
              const isTesting = testState?.status === 'testing';
              const inputId = `scraper-domain-input-${provider}`;
              const errorId = `scraper-domain-error-${provider}`;

              return (
                <div
                  key={provider}
                  data-testid={`scraper-domain-row-${provider}`}
                  className="flex flex-col gap-2"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label
                      htmlFor={inputId}
                      className="flex w-28 shrink-0 items-center gap-2 font-sans text-sm font-extrabold text-[var(--ink)]"
                    >
                      <Globe
                        aria-hidden="true"
                        className="h-4 w-4 text-[var(--muted)]"
                      />
                      {label}
                    </label>
                    <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                      <ChunkyInput
                        id={inputId}
                        type="url"
                        value={value}
                        onChange={(e) => handleChange(provider, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSave(provider);
                          }
                        }}
                        placeholder={`https://${provider === 'otakudesu' ? 'otakudesu.show' : 'dramula.com'}`}
                        aria-invalid={error ? 'true' : undefined}
                        aria-describedby={error ? errorId : undefined}
                        data-testid={`scraper-domain-input-${provider}`}
                        className="min-w-0 flex-1 font-mono text-xs sm:text-sm"
                      />
                      <div className="flex shrink-0 items-center gap-2">
                        <ChunkyButton
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isTesting}
                          onClick={() => void handleTest(provider)}
                          aria-label={`Test ${label} domain`}
                          data-testid={`scraper-domain-test-${provider}`}
                        >
                          {isTesting ? (
                            <Loader2
                              aria-hidden="true"
                              className="h-4 w-4 animate-spin"
                            />
                          ) : null}
                          {isTesting ? 'Testing…' : 'Test'}
                        </ChunkyButton>
                        <ChunkyButton
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isSaving}
                          onClick={() => handleSave(provider)}
                          aria-label={`Save ${label} domain`}
                          data-testid={`scraper-domain-save-${provider}`}
                        >
                          {isSaving ? (
                            <Loader2
                              aria-hidden="true"
                              className="h-4 w-4 animate-spin"
                            />
                          ) : (
                            <Save aria-hidden="true" className="h-4 w-4" />
                          )}
                          {isSaving ? 'Saving…' : 'Save'}
                        </ChunkyButton>
                      </div>
                    </div>
                  </div>
                  {(error || testState?.status === 'done') && (
                    <div className="flex flex-wrap items-center gap-2 sm:pl-[7.5rem]">
                      {error && (
                        <p
                          id={errorId}
                          role="alert"
                          data-testid={`scraper-domain-error-${provider}`}
                          className="font-sans text-xs font-bold text-[var(--red)]"
                        >
                          {error}
                        </p>
                      )}
                      <TestResultBadge provider={provider} state={testState} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
