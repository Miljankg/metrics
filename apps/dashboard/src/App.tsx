import { useEffect, useState } from 'react';
import { loadSiteData, type SiteData } from './data.ts';
import { MetricTile } from './MetricTile.tsx';

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SiteData };

const localTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    loadSiteData()
      .then((data) => setState(data ? { status: 'ready', data } : { status: 'empty' }))
      .catch((error: unknown) =>
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        }),
      );
  }, []);

  return (
    <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-4 py-7 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-tight">Engineering metrics</h1>
          {state.status === 'ready' && (
            <p className="m-0 mt-0.5 text-[13.5px] text-ink-2">
              {state.data.manifest.sources.flatMap((s) => s.repos).join(' · ')}
            </p>
          )}
        </div>
        {state.status === 'ready' && (
          <p className="m-0 text-[12.5px] text-muted">
            Data as of {localTime.format(new Date(state.data.manifest.dataAsOf))}
          </p>
        )}
      </header>

      {state.status === 'loading' && <p className="text-sm text-muted">Loading…</p>}
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-bad">
          {state.message}
        </p>
      )}
      {state.status === 'empty' && (
        <p className="text-sm text-ink-2">
          No data yet. Run <code>pnpm metrics collect</code> and <code>pnpm metrics process</code>,
          then reload.
        </p>
      )}
      {state.status === 'ready' && (
        <section
          aria-label="Metrics"
          className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3"
        >
          {state.data.manifest.metrics.map((metric) => (
            <MetricTile
              key={metric.id}
              metric={metric}
              facts={state.data.facts.get(metric.id) ?? []}
              now={new Date()}
            />
          ))}
        </section>
      )}
    </main>
  );
}
