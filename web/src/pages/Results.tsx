import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { EmptyState, PageHeader, SectionHeading, Spinner, StrategyMark, Tabs } from '../components/ui';
import { BatchCIChart } from '../components/AnalyticalCharts';
import Methodology from './Methodology';
import type { SimulationResult } from '../types';
import { STRATEGY_COLORS, STRATEGY_LABELS, STRATEGY_SHORT, MODEL_ASSUMPTIONS } from '../types';

interface ResultsPageProps {
  result: SimulationResult | null;
  loading: boolean;
}

const KEY_METRICS = [
  { key: 'service_rate', label: 'Service rate', higherBetter: true, format: (v: number) => `${(v * 100).toFixed(1)}%` },
  { key: 'avg_wait_min', label: 'Average wait', higherBetter: false, format: (v: number) => `${v.toFixed(2)} min` },
  { key: 'empty_km_total', label: 'Total empty travel', higherBetter: false, format: (v: number) => `${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })} km` },
  { key: 'relocation_cost_est', label: 'Est. relocation cost', higherBetter: false, format: (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
];

function parseBold(text: string): React.ReactNode {
  return text.split(/\*\*(.*?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="text-[#EAE5D9] font-medium">{part}</strong> : part,
  );
}

// Safe comparison helper — prevents "-Infinity% behind" when best value is 0
function describeGap(
  pVal: number | null,
  bestVal: number | null,
  bestKey: string,
  metricKey: string,
  higherBetter: boolean,
): string {
  if (pVal === null || bestVal === null) return '—';
  if (bestKey === 'P') return 'Best in run';
  const diff = pVal - bestVal;
  if (Math.abs(diff) < 1e-6) return 'Tied with best';

  if (metricKey === 'service_rate') {
    return `${(diff * 100).toFixed(2)} pp vs ${bestKey}`;
  }
  if (metricKey === 'avg_wait_min') {
    return `${diff > 0 ? '+' : ''}${diff.toFixed(2)} min vs ${bestKey}`;
  }
  if (metricKey === 'relocation_cost_est') {
    return `${diff > 0 ? '+' : ''}₹${Math.abs(diff).toLocaleString('en-IN', { maximumFractionDigits: 0 })} vs ${bestKey}`;
  }
  if (bestVal === 0) {
    return `${diff > 0 ? '+' : ''}${diff.toFixed(0)} vs 0`;
  }
  const pct = (diff / Math.abs(bestVal)) * 100;
  const label = higherBetter ? (pct < 0 ? 'lower' : 'higher') : (pct > 0 ? 'higher' : 'lower');
  return `${Math.abs(pct).toFixed(1)}% ${label} vs ${bestKey}`;
}

export default function ResultsPage({ result, loading }: ResultsPageProps) {
  const [subTab, setSubTab] = useState<'report' | 'methodology'>('report');

  if (loading && !result) {
    return (
      <div className="py-24 flex items-center gap-3 text-[#D69A36]">
        <Spinner size={20} />
        <span className="font-mono text-[13px]">Preparing research report</span>
      </div>
    );
  }

  return (
    <div className="rb-enter flex flex-col gap-8">
      <PageHeader
        title="Results"
        summary="Empirical findings, honest trade-off discussion, and full model methodology for academic review."
        meta={
          result
            ? result.mode === 'batch'
              ? `${result.n_runs}-seed batch · starting seed ${result.seed}`
              : `Single run · seed ${result.seed}`
            : 'Methodology available'
        }
      />

      <Tabs
        tabs={[
          { id: 'report', label: 'Findings & report' },
          { id: 'methodology', label: 'Method & assumptions' },
        ]}
        active={subTab}
        onChange={(id) => setSubTab(id as 'report' | 'methodology')}
      />

      {subTab === 'methodology' ? (
        <Methodology />
      ) : !result ? (
        <EmptyState
          message="No simulation results yet"
          sub="Run a simulation to populate the research report, or switch to Method & assumptions to inspect the model."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Sticky Academic Section Index */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-24 border-l border-[var(--rb-line)] pl-4 space-y-2.5 text-[13px]">
            <a href="#findings" className="block text-[#B3AC9E] hover:text-[#D69A36] transition-colors">1. Executive findings</a>
            <a href="#outcomes" className="block text-[#B3AC9E] hover:text-[#D69A36] transition-colors">2. Outcome ledger</a>
            <a href="#charts" className="block text-[#B3AC9E] hover:text-[#D69A36] transition-colors">3. Visual evidence</a>
            <a href="#tradeoffs" className="block text-[#B3AC9E] hover:text-[#D69A36] transition-colors">4. Trade-off analysis</a>
            <a href="#limitations" className="block text-[#B3AC9E] hover:text-[#D69A36] transition-colors">5. Limitations</a>
          </aside>

          {/* Right Editorial Monograph Column */}
          <article className="lg:col-span-9 flex flex-col gap-12 max-w-3xl">
            {(() => {
              const strategies = Object.keys(result.strategies);
              const getVal = (s: string, metric: string): number | null => {
                if (result.mode === 'batch' && result.summary) {
                  const row = result.summary.find((r) => r.strategy === s && r.metric === metric);
                  return row?.mean ?? null;
                }
                return (result.strategies[s]?.metrics[metric] as number) ?? null;
              };
              const getBest = (metric: string, higherBetter: boolean): string => {
                let best = strategies[0];
                let bestVal = higherBetter ? -Infinity : Infinity;
                for (const s of strategies) {
                  const v = getVal(s, metric);
                  if (v === null) continue;
                  if ((higherBetter && v > bestVal) || (!higherBetter && v < bestVal)) {
                    best = s;
                    bestVal = v;
                  }
                }
                return best;
              };

              const pSr = getVal('P', 'service_rate');
              const b0Sr = getVal('B0', 'service_rate');
              const pCost = getVal('P', 'relocation_cost_est');
              const b0Cost = getVal('B0', 'relocation_cost_est');
              const bestSr = getBest('service_rate', true);

              const serviceRateData = strategies.map((s) => ({
                strategy: s,
                label: s,
                value: Number(((getVal(s, 'service_rate') ?? 0) * 100).toFixed(1)),
              }));
              const emptyKmData = strategies.map((s) => ({
                strategy: s,
                label: s,
                value: Math.round(getVal(s, 'empty_km_total') ?? 0),
              }));

              return (
                <>
                  {/* 1. Executive Findings */}
                  <section id="findings" className="scroll-mt-24">
                    <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9] mb-4">
                      1. Executive findings
                    </h2>
                    <p className="text-[15px] text-[#B3AC9E] leading-relaxed">
                      Under this {result.mode === 'batch' ? `${result.n_runs}-seed batch` : 'single-seed'} run
                      on a {result.city.rows}×{result.city.cols} synthetic grid,{' '}
                      <strong className="text-[#EAE5D9] font-medium">
                        {STRATEGY_LABELS[bestSr] ?? bestSr}
                      </strong>{' '}
                      recorded the highest service rate at{' '}
                      <span className="font-mono text-[#D69A36]">
                        {((getVal(bestSr, 'service_rate') ?? 0) * 100).toFixed(1)}%
                      </span>
                      .{' '}
                      {bestSr === 'P'
                        ? 'RideBalance outperformed all three baselines on request fulfillment.'
                        : `RideBalance (P) reached ${((pSr ?? 0) * 100).toFixed(1)}% — results are reported directly without tuning the simulator to favor the proposed method.`}
                    </p>
                    {result.mode === 'single' && (
                      <p className="text-[13px] text-[#8C8678] mt-3 pl-3.5 border-l border-[#D69A36]/60">
                        Single-run outcomes carry high seed variance. Run a batch of ≥ 5 seeds on the Statistics tab before drawing inferential conclusions.
                      </p>
                    )}
                  </section>

                  {/* 2. Outcome Ledger (replaces 4 repetitive cards + fixes -Infinity%) */}
                  <section id="outcomes" className="scroll-mt-24">
                    <SectionHeading sub="Best observed strategy for each headline metric compared directly with RideBalance (P).">
                      2. Best performer per metric
                    </SectionHeading>
                    <div className="overflow-x-auto">
                      <table className="w-full text-[13px]">
                        <thead>
                          <tr className="border-b border-[var(--rb-line-strong)]">
                            <th className="text-left py-2.5 pr-4 font-medium text-[#B3AC9E]">Metric</th>
                            <th className="text-left py-2.5 px-3 font-medium text-[#B3AC9E]">Best</th>
                            <th className="text-right py-2.5 px-3 font-mono text-[#8C8678]">Best value</th>
                            <th className="text-right py-2.5 px-3 font-mono text-[#D69A36]">P value</th>
                            <th className="text-right py-2.5 pl-3 font-mono text-[#8C8678]">Comparison</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--rb-line)]">
                          {KEY_METRICS.map((m) => {
                            const best = getBest(m.key, m.higherBetter);
                            const bestVal = getVal(best, m.key);
                            const pVal = getVal('P', m.key);
                            return (
                              <tr key={m.key} className="hover:bg-[#1E1D1A]/70">
                                <td className="py-3 pr-4 text-[#EAE5D9]">{m.label}</td>
                                <td className="py-3 px-3">
                                  <StrategyMark code={best} label={STRATEGY_SHORT[best] ?? best} />
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-[#EAE5D9] tabular-nums">
                                  {bestVal !== null ? m.format(bestVal) : '—'}
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-[#D69A36] tabular-nums">
                                  {pVal !== null ? m.format(pVal) : '—'}
                                </td>
                                <td className="py-3 pl-3 text-right font-mono text-[12px] text-[#8C8678] whitespace-nowrap">
                                  {describeGap(pVal, bestVal, best, m.key, m.higherBetter)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* 3. Visual Evidence */}
                  <section id="charts" className="scroll-mt-24 flex flex-col gap-8">
                    <h2 className="font-display text-[28px] leading-tight text-[#EAE5D9] -mb-2">
                      3. Visual evidence
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                      <div>
                        <SectionHeading>Service rate (%)</SectionHeading>
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={serviceRateData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                            <CartesianGrid stroke="rgba(234,229,217,0.08)" vertical={false} />
                            <XAxis dataKey="label" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#EAE5D9', fontSize: 11 }} />
                            <YAxis domain={[0, 100]} stroke="rgba(234,229,217,0.16)" tick={{ fill: '#8C8678', fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={42} />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#1E1D1A', border: '1px solid rgba(234,229,217,0.22)', borderRadius: 2 }}
                              formatter={(v: unknown) => [`${Number(v ?? 0).toFixed(1)}%`, 'Service rate']}
                            />
                            <Bar dataKey="value" barSize={38} radius={[1, 1, 0, 0]} isAnimationActive={false}>
                              {serviceRateData.map((d) => (
                                <Cell key={d.strategy} fill={STRATEGY_COLORS[d.strategy]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div>
                        <SectionHeading>Total empty travel (km)</SectionHeading>
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={emptyKmData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                            <CartesianGrid stroke="rgba(234,229,217,0.08)" vertical={false} />
                            <XAxis dataKey="label" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#EAE5D9', fontSize: 11 }} />
                            <YAxis stroke="rgba(234,229,217,0.16)" tick={{ fill: '#8C8678', fontSize: 11 }} width={42} />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#1E1D1A', border: '1px solid rgba(234,229,217,0.22)', borderRadius: 2 }}
                              formatter={(v: unknown) => [`${Number(v ?? 0).toLocaleString('en-IN')} km`, 'Empty travel']}
                            />
                            <Bar dataKey="value" barSize={38} radius={[1, 1, 0, 0]} isAnimationActive={false}>
                              {emptyKmData.map((d) => (
                                <Cell key={d.strategy} fill={STRATEGY_COLORS[d.strategy]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <BatchCIChart result={result} metricKey="service_rate" metricLabel="Service rate" />
                  </section>

                  {/* 4. Trade-off Analysis */}
                  <section id="tradeoffs" className="scroll-mt-24">
                    <SectionHeading>4. RideBalance vs. stay-put baseline</SectionHeading>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[14px] text-[#B3AC9E] leading-relaxed">
                      <p>
                        RideBalance achieved{' '}
                        <span className="font-mono text-[#EAE5D9]">{pSr !== null ? `${(pSr * 100).toFixed(1)}%` : '—'}</span>{' '}
                        service rate vs{' '}
                        <span className="font-mono text-[#EAE5D9]">{b0Sr !== null ? `${(b0Sr * 100).toFixed(1)}%` : '—'}</span>{' '}
                        for B0 ({pSr !== null && b0Sr !== null ? `${((pSr - b0Sr) * 100) >= 0 ? '+' : ''}${((pSr - b0Sr) * 100).toFixed(2)} pp` : '—'}).
                        When fleet capacity is tight across the entire grid, repositioning redistributes shortages rather than creating new drivers.
                      </p>
                      <p>
                        Estimated repositioning spend was{' '}
                        <span className="font-mono text-[#D69A36]">₹{(pCost ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>{' '}
                        for P vs{' '}
                        <span className="font-mono text-[#EAE5D9]">₹{(b0Cost ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>{' '}
                        for B0 (computed using the ₹{MODEL_ASSUMPTIONS.relocCostPerKm}/km model parameter, not real market pricing).
                      </p>
                    </div>

                    {result.explanation && result.explanation.length > 0 && (
                      <div className="mt-6 pt-5 border-t border-[var(--rb-line)] space-y-2">
                        {result.explanation.map((line, i) => (
                          <p key={i} className={`text-[13px] leading-relaxed ${line.startsWith('-') ? 'text-[#B3AC9E] pl-4' : 'text-[#EAE5D9]'}`}>
                            {parseBold(line)}
                          </p>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* 5. Limitations */}
                  <section id="limitations" className="scroll-mt-24 pt-6 border-t border-[var(--rb-line)]">
                    <h2 className="font-display text-[28px] leading-tight text-[#EAE5D9] mb-4">
                      5. Limitations &amp; validity scope
                    </h2>
                    <ul className="space-y-2 text-[14px] text-[#B3AC9E] list-disc pl-5 leading-relaxed">
                      <li>All demand, driver positions, and travel times are synthetic; no real Ola, Uber, or TLC data is connected.</li>
                      <li>On a small grid, baselines and RideBalance can produce narrow gaps; differences reflect one stochastic model only.</li>
                      <li>Driver acceptance ({(MODEL_ASSUMPTIONS.acceptanceProb * 100).toFixed(0)}%) and economics (₹{MODEL_ASSUMPTIONS.valuePerRequest}/request, ₹{MODEL_ASSUMPTIONS.relocCostPerKm}/km, ₹{MODEL_ASSUMPTIONS.idleCostPerWindow}/idle window) are documented assumptions.</li>
                      <li>Manhattan grid distances, fixed base speed, and 15-minute decision intervals simplify real urban dispatch.</li>
                    </ul>
                    <button
                      onClick={() => setSubTab('methodology')}
                      className="btn-ghost mt-5 text-[13px]"
                    >
                      Read complete method &amp; assumptions
                    </button>
                  </section>
                </>
              );
            })()}
          </article>
        </div>
      )}
    </div>
  );
}
