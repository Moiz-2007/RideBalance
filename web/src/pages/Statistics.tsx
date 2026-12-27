import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { EmptyState, PageHeader, SectionHeading, Select, Spinner } from '../components/ui';
import { BatchCIChart } from '../components/AnalyticalCharts';
import type { SimulationResult } from '../types';
import { STRATEGY_COLORS, STRATEGY_LABELS } from '../types';

interface StatisticsPageProps {
  result: SimulationResult | null;
  loading: boolean;
  onRunBatch: (nRuns: number) => void;
}

const METRICS = [
  { key: 'service_rate', label: 'Service rate', format: (v: number) => `${(v * 100).toFixed(2)}%` },
  { key: 'requests_served', label: 'Requests served', format: (v: number) => v.toFixed(0) },
  { key: 'requests_unserved', label: 'Unserved requests', format: (v: number) => v.toFixed(0) },
  { key: 'avg_wait_min', label: 'Avg wait (min)', format: (v: number) => v.toFixed(2) },
  { key: 'empty_km_total', label: 'Total empty km', format: (v: number) => v.toFixed(0) },
  { key: 'moves_made', label: 'Repositioning moves', format: (v: number) => v.toFixed(0) },
  { key: 'relocation_cost_est', label: 'Est. relocation cost (₹)', format: (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
  { key: 'idle_in_hot_zones_avg', label: 'Idle in hot zones (avg)', format: (v: number) => v.toFixed(2) },
];

function parseBold(text: string): React.ReactNode {
  return text.split(/\*\*(.*?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="text-[#EAE5D9] font-medium">{part}</strong> : part,
  );
}

export default function StatisticsPage({ result, loading, onRunBatch }: StatisticsPageProps) {
  const [selectedMetric, setSelectedMetric] = useState('service_rate');

  if (loading && !result) {
    return (
      <div className="py-24 flex items-center gap-3 text-[#D69A36]">
        <Spinner size={20} />
        <span className="font-mono text-[13px]">Computing statistical estimates</span>
      </div>
    );
  }

  if (!result) {
    return (
      <EmptyState
        message="No statistical data available"
        sub="Run a multi-seed batch simulation to generate 95% confidence intervals and paired tests."
        action={
          <button onClick={() => onRunBatch(5)} disabled={loading} className="btn-primary">
            Run 5-seed batch
            <ArrowUpRight size={14} />
          </button>
        }
      />
    );
  }

  if (result.mode === 'single') {
    return (
      <div className="rb-enter flex flex-col gap-10">
        <PageHeader
          title="Statistics"
          summary="Confidence intervals and paired hypothesis tests require repeated runs across matched seeds."
          meta={`Current: 1 run · seed ${result.seed}`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 flex flex-col gap-5 pb-8 lg:pb-0 lg:pr-8 lg:border-r border-[var(--rb-line)]">
            <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9]">
              One seed is not evidence.
            </h2>
            <p className="text-[14px] text-[#B3AC9E] leading-relaxed">
              Launch a matched-seed batch below. Every strategy runs on the identical set of
              synthetic demand realizations, isolating strategy behavior from stochastic variance.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button onClick={() => onRunBatch(5)} disabled={loading} className="btn-primary">
                {loading ? <><Spinner size={14} /><span>Running</span></> : <><span>Run 5-seed batch</span><ArrowUpRight size={14} /></>}
              </button>
              <button onClick={() => onRunBatch(10)} disabled={loading} className="btn-secondary">
                Run 10-seed batch
              </button>
            </div>
            <p className="text-[12px] text-[#8C8678] leading-snug">
              Shapiro–Wilk normality switching activates at n ≥ 8; below 8 runs, paired t-tests are reported with normality unchecked.
            </p>
          </div>

          <div className="lg:col-span-7 min-w-0">
            <SectionHeading sub="Observed values from the current single seed (no confidence intervals).">
              Single-Run Baseline Values
            </SectionHeading>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--rb-line-strong)]">
                    <th className="text-left py-2.5 pr-4 font-medium text-[#B3AC9E]">Metric</th>
                    {Object.keys(result.strategies).map((s) => (
                      <th key={s} className="text-right py-2.5 px-3 font-mono font-medium" style={{ color: STRATEGY_COLORS[s] }}>
                        {s}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rb-line)]">
                  {METRICS.map((m) => (
                    <tr key={m.key} className="hover:bg-[#1E1D1A]/70">
                      <td className="py-2.5 pr-4 text-[#B3AC9E]">{m.label}</td>
                      {Object.entries(result.strategies).map(([s, r]) => {
                        const v = r.metrics[m.key] as number | null | undefined;
                        return (
                          <td key={s} className="py-2.5 px-3 text-right font-mono text-[#EAE5D9] tabular-nums">
                            {v === null || v === undefined ? '—' : m.format(v)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Batch mode
  const summary = result.summary ?? [];
  const paired = result.paired ?? [];
  const strategies = [...new Set(summary.map((r) => r.strategy))];
  const metaInfo = METRICS.find((m) => m.key === selectedMetric);
  const metricPaired = paired.filter((r) => r.metric === selectedMetric);

  return (
    <div className="rb-enter flex flex-col gap-10">
      <PageHeader
        title="Statistics"
        summary="Repeated-run t-intervals, paired comparisons against RideBalance (P), effect sizes (Cohen's dz), and Holm correction for the primary metric."
        meta={`n=${result.n_runs} matched seeds · starting seed ${result.seed}`}
        action={
          <Select
            value={selectedMetric}
            onChange={setSelectedMetric}
            options={METRICS.map((m) => ({ value: m.key, label: m.label }))}
            className="w-56"
          />
        }
      />

      {/* Error-bar distribution centerpiece */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 min-w-0">
          <BatchCIChart
            result={result}
            metricKey={selectedMetric}
            metricLabel={metaInfo?.label ?? selectedMetric}
          />
        </div>

        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[var(--rb-line)] pt-6 lg:pt-0 lg:pl-8 min-w-0">
          <SectionHeading sub={`Seed-matched differences (P − baseline) for ${metaInfo?.label.toLowerCase()}.`}>
            Paired Hypothesis Tests
          </SectionHeading>
          {metricPaired.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--rb-line-strong)]">
                    <th className="text-left py-2 pr-2 font-medium text-[#B3AC9E]">Baseline</th>
                    <th className="text-right py-2 px-2 font-mono text-[#8C8678]">Diff</th>
                    <th className="text-right py-2 px-2 font-mono text-[#8C8678]">dz</th>
                    <th className="text-right py-2 px-2 font-mono text-[#8C8678]">p</th>
                    <th className="text-right py-2 pl-2 font-mono text-[#8C8678]">Holm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rb-line)] font-mono">
                  {metricPaired.map((r) => (
                    <tr key={r.vs} className="hover:bg-[#1E1D1A]/70">
                      <td className="py-2.5 pr-2 font-sans" style={{ color: STRATEGY_COLORS[r.vs] }}>
                        {STRATEGY_LABELS[r.vs] ?? r.vs}
                        <span className="block font-mono text-[10px] text-[#8C8678]">{r.test}</span>
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right tabular-nums ${
                          r.mean_diff === null
                            ? 'text-[#8C8678]'
                            : r.mean_diff > 0
                              ? 'text-[#7FA682]'
                              : r.mean_diff < 0
                                ? 'text-[#D97B68]'
                                : 'text-[#EAE5D9]'
                        }`}
                      >
                        {r.mean_diff !== null ? `${r.mean_diff > 0 ? '+' : ''}${r.mean_diff.toFixed(4)}` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#B3AC9E] tabular-nums">
                        {r.effect_size_dz !== null ? r.effect_size_dz.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#B3AC9E] tabular-nums">
                        {r.p !== null ? r.p.toFixed(4) : '—'}
                      </td>
                      <td
                        className={`py-2.5 pl-2 text-right tabular-nums ${
                          r.p_holm_primary !== null && r.p_holm_primary < 0.05
                            ? 'text-[#D69A36] font-medium'
                            : 'text-[#8C8678]'
                        }`}
                      >
                        {r.p_holm_primary !== null ? r.p_holm_primary.toFixed(4) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[11px] text-[#8C8678] mt-3 leading-snug">
                Holm correction applies strictly to the pre-specified primary metric (service rate). All other rows are exploratory.
              </p>
            </div>
          ) : (
            <p className="text-[13px] text-[#8C8678]">No paired test records for this metric.</p>
          )}
        </div>
      </div>

      {/* Complete CI Ledger */}
      <section className="pt-4 border-t border-[var(--rb-line)]">
        <SectionHeading sub={`Mean and 95% confidence interval across n=${result.n_runs} matched seeds.`}>
          Complete Interval Summary
        </SectionHeading>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-[var(--rb-line-strong)]">
                <th className="text-left py-2.5 pr-4 font-medium text-[#B3AC9E]">Metric</th>
                {strategies.map((s) => (
                  <th key={s} className="text-right py-2.5 px-3 font-mono font-medium" style={{ color: STRATEGY_COLORS[s] }}>
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rb-line)]">
              {METRICS.map((m) => (
                <tr key={m.key} className="hover:bg-[#1E1D1A]/70">
                  <td className="py-3 pr-4 text-[#EAE5D9]">{m.label}</td>
                  {strategies.map((s) => {
                    const row = summary.find((r) => r.strategy === s && r.metric === m.key);
                    if (!row || row.mean === null) {
                      return <td key={s} className="py-3 px-3 text-right font-mono text-[#8C8678]">—</td>;
                    }
                    return (
                      <td key={s} className="py-3 px-3 text-right font-mono text-[12px] tabular-nums">
                        <span className="text-[#EAE5D9]">{m.format(row.mean)}</span>
                        {row.ci_low !== null && row.ci_high !== null && (
                          <span className="block text-[11px] text-[#8C8678]">
                            [{m.format(row.ci_low)}, {m.format(row.ci_high)}]
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Automated Interpretation */}
      {result.explanation && result.explanation.length > 0 && (
        <section className="pt-6 border-t border-[var(--rb-line)] max-w-3xl space-y-2.5">
          <h3 className="text-[15px] font-medium text-[#EAE5D9] mb-2">Engine-generated interpretation</h3>
          {result.explanation.map((line, i) => (
            <p key={i} className={`text-[14px] leading-relaxed ${line.startsWith('-') ? 'text-[#B3AC9E] pl-4 border-l border-[var(--rb-line-strong)]' : 'text-[#EAE5D9]'}`}>
              {parseBold(line)}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
