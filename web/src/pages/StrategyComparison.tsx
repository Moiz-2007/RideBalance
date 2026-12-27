import React, { useState } from 'react';
import { EmptyState, PageHeader, SectionHeading, Spinner, StrategyMark, Tabs } from '../components/ui';
import { EmptyTravelCostChart, ServiceWaitComparison } from '../components/AnalyticalCharts';
import type { SimulationResult } from '../types';
import { STRATEGY_COLORS, STRATEGY_SHORT } from '../types';

interface StrategyComparisonProps {
  result: SimulationResult | null;
  loading: boolean;
}

const TABLE_METRICS = [
  { key: 'service_rate', label: 'Service rate', format: (v: number) => `${(v * 100).toFixed(1)}%`, higherBetter: true },
  { key: 'requests_served', label: 'Requests served', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: true },
  { key: 'requests_unserved', label: 'Unserved requests', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: false },
  { key: 'avg_wait_min', label: 'Avg wait (min)', format: (v: number) => v.toFixed(2), higherBetter: false },
  { key: 'empty_km_pickup', label: 'Empty km: pickup', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: false },
  { key: 'empty_km_reposition', label: 'Empty km: repositioning', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: false },
  { key: 'empty_km_total', label: 'Empty km: total', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: false },
  { key: 'moves_made', label: 'Repositioning moves made', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: null },
  { key: 'moves_recommended', label: 'Moves recommended', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: null },
  { key: 'redundant_moves', label: 'Redundant moves', format: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), higherBetter: false },
  { key: 'idle_in_hot_zones_avg', label: 'Idle in hot zones (avg)', format: (v: number) => v.toFixed(2), higherBetter: false },
  { key: 'relocation_cost_est', label: 'Est. relocation cost (₹)', format: (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, higherBetter: false },
  { key: 'empty_cost_est', label: 'Est. total empty cost (₹)', format: (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, higherBetter: false },
  { key: 'served_per_empty_km', label: 'Served per empty km', format: (v: number) => v.toFixed(3), higherBetter: true },
];

export default function StrategyComparison({ result, loading }: StrategyComparisonProps) {
  const [activeTab, setActiveTab] = useState<'tradeoffs' | 'ledger'>('tradeoffs');

  if (loading && !result) {
    return (
      <div className="py-24 flex items-center gap-3 text-[#D69A36]">
        <Spinner size={20} />
        <span className="font-mono text-[13px]">Computing strategy comparison</span>
      </div>
    );
  }

  if (!result) {
    return (
      <EmptyState
        message="No comparison data available"
        sub="Run a simulation to compare B0, B1, B2, and RideBalance (P) under matched conditions."
      />
    );
  }

  const strategies = Object.keys(result.strategies);
  const isBatch = result.mode === 'batch';

  const getVal = (s: string, metric: string): number | null => {
    if (isBatch && result.summary) {
      const row = result.summary.find((r) => r.strategy === s && r.metric === metric);
      if (row) return row.mean;
    }
    return (result.strategies[s]?.metrics[metric] as number) ?? null;
  };

  const findBest = (metric: string, higherBetter: boolean | null): string | null => {
    if (higherBetter === null) return null;
    let best: string | null = null;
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

  const baselines = strategies.filter((s) => s !== 'P');
  const pSr = getVal('P', 'service_rate');
  const pWait = getVal('P', 'avg_wait_min');
  const pKm = getVal('P', 'empty_km_total');
  const pCost = getVal('P', 'relocation_cost_est');

  return (
    <div className="rb-enter flex flex-col gap-10">
      <PageHeader
        title="Comparison"
        summary="Evaluate service fulfillment, waiting time, empty travel distance, and assumed repositioning cost across all four strategies on identical demand draws."
        meta={isBatch ? `${result.n_runs}-run mean` : `Single run · seed ${result.seed}`}
      />

      <Tabs
        tabs={[
          { id: 'tradeoffs', label: 'Trade-off visuals' },
          { id: 'ledger', label: 'Full data ledger' },
        ]}
        active={activeTab}
        onChange={(id) => setActiveTab(id as 'tradeoffs' | 'ledger')}
      />

      {activeTab === 'tradeoffs' && (
        <div className="flex flex-col gap-12">
          {/* Asymmetric Trade-off Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-8 min-w-0">
              <ServiceWaitComparison result={result} />
            </div>

            <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[var(--rb-line)] pt-6 lg:pt-0 lg:pl-8 flex flex-col gap-5">
              <div className="pb-3 border-b border-[var(--rb-line)]">
                <h3 className="text-[15px] font-medium text-[#EAE5D9]">
                  RideBalance (P) differentials
                </h3>
                <p className="text-[12px] text-[#8C8678] mt-1">
                  Positive service-rate delta favors P; negative wait/km/cost delta favors P.
                </p>
              </div>

              <div className="flex flex-col gap-5">
                {baselines.map((b) => {
                  const bSr = getVal(b, 'service_rate');
                  const bWait = getVal(b, 'avg_wait_min');
                  const bKm = getVal(b, 'empty_km_total');
                  const bCost = getVal(b, 'relocation_cost_est');

                  const dSr = pSr !== null && bSr !== null ? (pSr - bSr) * 100 : null;
                  const dWait = pWait !== null && bWait !== null ? pWait - bWait : null;
                  const dKm = pKm !== null && bKm !== null ? pKm - bKm : null;
                  const dCost = pCost !== null && bCost !== null ? pCost - bCost : null;

                  return (
                    <div key={b} className="pb-4 border-b border-[var(--rb-line)] last:border-b-0">
                      <div className="mb-2.5">
                        <StrategyMark code={b} label={`vs ${STRATEGY_SHORT[b] ?? b}`} />
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[12px]">
                        <span className="text-[#8C8678]">Service</span>
                        <span
                          className={`text-right ${
                            dSr === null ? 'text-[#8C8678]' : dSr > 0 ? 'text-[#7FA682]' : dSr < 0 ? 'text-[#D97B68]' : 'text-[#EAE5D9]'
                          }`}
                        >
                          {dSr === null ? '—' : `${dSr >= 0 ? '+' : ''}${dSr.toFixed(2)} pp`}
                        </span>

                        <span className="text-[#8C8678]">Avg wait</span>
                        <span
                          className={`text-right ${
                            dWait === null ? 'text-[#8C8678]' : dWait < 0 ? 'text-[#7FA682]' : dWait > 0 ? 'text-[#D97B68]' : 'text-[#EAE5D9]'
                          }`}
                        >
                          {dWait === null ? '—' : `${dWait >= 0 ? '+' : ''}${dWait.toFixed(2)} min`}
                        </span>

                        <span className="text-[#8C8678]">Empty km</span>
                        <span className="text-right text-[#B3AC9E]">
                          {dKm === null ? '—' : `${dKm >= 0 ? '+' : ''}${dKm.toFixed(0)} km`}
                        </span>

                        <span className="text-[#8C8678]">Reloc. cost</span>
                        <span className="text-right text-[#B3AC9E]">
                          {dCost === null ? '—' : `${dCost >= 0 ? '+' : ''}₹${dCost.toFixed(0)}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>
          </div>

          {/* Empty Distance & Cost Breakdown */}
          <div className="pt-8 border-t border-[var(--rb-line)]">
            <EmptyTravelCostChart result={result} />
          </div>

          {/* Strategy Logic Key (compact horizontal strip) */}
          <div className="pt-8 border-t border-[var(--rb-line)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-[13px]">
            <div>
              <StrategyMark code="B0" label="Stay put" />
              <p className="text-[#8C8678] mt-1.5 leading-snug">No repositioning. Zero relocation cost reference.</p>
            </div>
            <div>
              <StrategyMark code="B1" label="Demand-only" />
              <p className="text-[#8C8678] mt-1.5 leading-snug">Matches forecast shares; ignores cost and uncertainty.</p>
            </div>
            <div>
              <StrategyMark code="B2" label="Cost-aware" />
              <p className="text-[#8C8678] mt-1.5 leading-snug">Point-forecast net value minus km cost; no en-route supply.</p>
            </div>
            <div>
              <StrategyMark code="P" label="RideBalance" />
              <p className="text-[#8C8678] mt-1.5 leading-snug">En-route arrival probabilities, Poisson uncertainty, idle penalty.</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ledger' && (
        <div>
          <SectionHeading
            sub={`Values reflect ${isBatch ? `means over ${result.n_runs} runs` : `single run (seed ${result.seed})`}. Dot marks best value in each row.`}
          >
            Complete 14-Metric Strategy Ledger
          </SectionHeading>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[var(--rb-line-strong)]">
                  <th className="text-left py-3 pr-4 font-medium text-[#B3AC9E]">Metric</th>
                  <th className="text-left py-3 px-3 font-mono text-[11px] font-normal text-[#8C8678]">Direction</th>
                  {strategies.map((s) => (
                    <th
                      key={s}
                      className="text-right py-3 px-3 font-mono font-medium"
                      style={{ color: STRATEGY_COLORS[s] ?? '#EAE5D9' }}
                    >
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rb-line)]">
                {TABLE_METRICS.map((tm) => {
                  const best = findBest(tm.key, tm.higherBetter);
                  return (
                    <tr key={tm.key} className="hover:bg-[#1E1D1A]/70 transition-colors">
                      <td className="py-3 pr-4 text-[#EAE5D9]">{tm.label}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#8C8678] whitespace-nowrap">
                        {tm.higherBetter === true ? 'higher' : tm.higherBetter === false ? 'lower' : 'count'}
                      </td>
                      {strategies.map((s) => {
                        const v = getVal(s, tm.key);
                        const isBest = best === s;
                        return (
                          <td
                            key={s}
                            className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                              isBest ? 'text-[#EAE5D9] font-medium' : 'text-[#B3AC9E]'
                            }`}
                          >
                            <span className="inline-flex items-center justify-end gap-1.5">
                              {isBest && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: STRATEGY_COLORS[s] ?? '#D69A36' }}
                                />
                              )}
                              <span>{v === null ? '—' : tm.format(v)}</span>
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-[#8C8678] mt-4">
            Cost rows (₹) use the assumed model weights (₹150 served value, ₹8 per empty km). Not commercial fares.
          </p>
        </div>
      )}
    </div>
  );
}
