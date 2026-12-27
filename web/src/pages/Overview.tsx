import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import LeafletCityMap from '../components/LeafletCityMap';
import { LedgerRow, Spinner, StrategyMark } from '../components/ui';
import type { SimulationResult } from '../types';
import { STRATEGY_COLORS, STRATEGY_SHORT, MODEL_ASSUMPTIONS } from '../types';

interface OverviewProps {
  result: SimulationResult | null;
  loading: boolean;
  onNavigate: (page: string) => void;
  onRunSimulation: () => void;
  scenarioLabel: string;
}

function fmt(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined) return '—';
  return v.toLocaleString('en-IN', { maximumFractionDigits: decimals });
}

export default function Overview({
  result,
  loading,
  onNavigate,
  onRunSimulation,
  scenarioLabel,
}: OverviewProps) {
  const [windowIndex, setWindowIndex] = useState(0);

  if (loading && !result) {
    return (
      <div className="py-28 flex flex-col items-start gap-4">
        <div className="flex items-center gap-3 text-[#D69A36]">
          <Spinner size={20} />
          <span className="font-mono text-[13px]">Running initial simulation</span>
        </div>
        <p className="font-display text-[36px] text-[#EAE5D9] leading-tight">
          Evaluating demand and fleet allocations across four strategies.
        </p>
      </div>
    );
  }

  if (!result) {
    return (
      <section className="py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-end border-b border-[var(--rb-line)]">
        <div className="lg:col-span-7">
          <h1 className="font-display text-[52px] md:text-[68px] leading-[0.98] text-[#EAE5D9]">
            Where demand outruns the fleet.
          </h1>
          <p className="text-[15px] text-[#B3AC9E] mt-5 max-w-[54ch] leading-relaxed">
            RideBalance models a synthetic city grid minute by minute to test whether
            risk-aware driver repositioning reduces shortages without excessive empty travel.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button onClick={onRunSimulation} className="btn-primary">
              Run Simulation
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => onNavigate('simulation')} className="btn-ghost">
              Configure scenario first
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 text-[13px] text-[#8C8678] border-t lg:border-t-0 lg:border-l border-[var(--rb-line)] pt-6 lg:pt-0 lg:pl-8 space-y-2">
          <p className="text-[#EAE5D9] font-medium">Synthetic simulation prototype</p>
          <p>
            No live Ola or Uber data is connected. Every demand surge, zone coordinate,
            and cost parameter is generated locally by the Python simulation engine.
          </p>
        </div>
      </section>
    );
  }

  const primaryKey = result.strategies['P'] ? 'P' : Object.keys(result.strategies)[0];
  const primary = result.strategies[primaryKey];
  const m = primary.metrics;
  const decisions = primary.decisions ?? [];
  const safeWindow = Math.min(windowIndex, Math.max(0, decisions.length - 1));
  const currentDec = decisions[safeWindow] ?? null;

  const strategies = Object.keys(result.strategies);

  const getVal = (s: string, metric: string): number | null => {
    if (result.mode === 'batch' && result.summary) {
      const row = result.summary.find((r) => r.strategy === s && r.metric === metric);
      if (row && row.mean !== null) return row.mean;
    }
    return (result.strategies[s]?.metrics[metric] as number) ?? null;
  };

  // Top shortage zones in current window
  const shortageZones = currentDec
    ? currentDec.risk
        .map((r, idx) => ({
          idx,
          id: result.city.ids[idx],
          role: result.city.role_of[idx],
          risk: r ?? 0,
          forecast: currentDec.forecast[idx] ?? 0,
          eff: currentDec.eff_supply[idx] ?? 0,
        }))
        .sort((a, b) => b.risk - a.risk)
        .slice(0, 3)
    : [];

  // Top accepted repositioning moves in current window
  const topMoves = currentDec
    ? currentDec.moves.filter((mv) => mv.accepted).slice(0, 4)
    : [];

  return (
    <div className="rb-enter flex flex-col gap-12">
      {/* ── Above the Fold: Dominant Map (7 cols) + Editorial Summary (5 cols) ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Dominant Visual Centerpiece */}
        <div className="lg:col-span-7 xl:col-span-8 min-w-0">
          <LeafletCityMap
            city={result.city}
            decisions={decisions}
            strategy={primaryKey}
            windowIndex={safeWindow}
            onWindowChange={setWindowIndex}
            compact
            defaultMode="risk"
          />

          <div className="flex flex-wrap items-center justify-between gap-4 mt-3 pt-3 border-t border-[var(--rb-line)]">
            <div className="font-mono text-[11px] text-[#8C8678]">
              Window {safeWindow} of {Math.max(0, decisions.length - 1)} · {primaryKey} RideBalance recommendations
            </div>
            <button
              onClick={() => onNavigate('city')}
              className="btn-ghost text-[12px]"
            >
              Open full spatial explorer
              <ArrowUpRight size={13} />
            </button>
          </div>
        </div>

        {/* Editorial Brief & Outcomes Ledger */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-7 min-w-0">
          <div>
            <h1 className="font-display text-[42px] xl:text-[48px] leading-[1.0] text-[#EAE5D9]">
              Where demand outruns the fleet.
            </h1>
            <p className="text-[14px] text-[#B3AC9E] mt-3 leading-relaxed">
              Synthetic {result.city.rows}×{result.city.cols} city under{' '}
              <span className="text-[#EAE5D9]">{scenarioLabel}</span>.
              Showing {result.mode === 'batch' ? `${result.n_runs}-run mean` : `seed ${result.seed}`} outcomes.
            </p>
          </div>

          {/* One dominant focal outcome + hairline ledger */}
          <div className="pt-5 border-t border-[var(--rb-line-strong)]">
            <div className="flex items-baseline justify-between gap-4 mb-4">
              <span className="text-[13px] text-[#B3AC9E]">RideBalance service rate</span>
              <span className="font-display text-[56px] leading-none text-[#D69A36] tabular-nums">
                {m.service_rate !== null ? `${(m.service_rate * 100).toFixed(1)}%` : '—'}
              </span>
            </div>

            <div className="border-t border-[var(--rb-line)]">
              <LedgerRow
                label="Served / generated"
                value={fmt(m.requests_served)}
                sub={`/ ${fmt(m.requests_generated)}`}
              />
              <LedgerRow
                label="Unserved requests"
                value={fmt(m.requests_unserved)}
                sub={`${fmt(m.unserved_abandoned)} timed out`}
              />
              <LedgerRow
                label="Average wait (served)"
                value={m.avg_wait_min !== null ? m.avg_wait_min.toFixed(2) : '—'}
                sub="min"
              />
              <LedgerRow
                label="Empty travel distance"
                value={fmt(m.empty_km_total)}
                sub={`km (${fmt(m.moves_made)} moves)`}
              />
              <LedgerRow
                label="Est. relocation cost"
                value={`₹${fmt(m.relocation_cost_est)}`}
                sub={`₹${MODEL_ASSUMPTIONS.relocCostPerKm}/km assumed`}
                tooltip="Model assumption used in the net-benefit score, not a commercial tariff."
              />
            </div>
          </div>

          {/* Current Window Operational Snapshot */}
          {shortageZones.length > 0 && (
            <div className="pt-1">
              <div className="flex items-baseline justify-between pb-2 border-b border-[var(--rb-line)] mb-2">
                <span className="text-[12px] font-medium text-[#EAE5D9]">
                  Highest shortage risk (W{safeWindow})
                </span>
                <span className="font-mono text-[11px] text-[#8C8678]">P(demand &gt; supply)</span>
              </div>
              <div className="space-y-1.5">
                {shortageZones.map((z) => (
                  <div key={z.id} className="flex items-baseline justify-between text-[13px] font-mono">
                    <span className="text-[#EAE5D9]">
                      {z.id}{' '}
                      <span className="font-sans text-[12px] text-[#8C8678] capitalize">{z.role}</span>
                    </span>
                    <span className={z.risk >= 0.6 ? 'text-[#D97B68]' : z.risk >= 0.3 ? 'text-[#D69A36]' : 'text-[#7FA682]'}>
                      {(z.risk * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommended Repositioning Moves */}
          <div className="pt-1">
            <div className="flex items-baseline justify-between pb-2 border-b border-[var(--rb-line)] mb-2">
              <span className="text-[12px] font-medium text-[#EAE5D9]">
                Recommended moves (W{safeWindow})
              </span>
              <span className="font-mono text-[11px] text-[#8C8678]">
                {currentDec ? currentDec.moves.filter((mv) => mv.accepted).length : 0} accepted
              </span>
            </div>
            {topMoves.length > 0 ? (
              <div className="space-y-1.5 font-mono text-[12px]">
                {topMoves.map((mv, i) => (
                  <div key={i} className="flex items-baseline justify-between text-[#B3AC9E]">
                    <span>
                      {mv.src_id} → <span className="text-[#EAE5D9]">{mv.dst_id}</span>
                    </span>
                    <span className="text-[#8C8678]">
                      {mv.dist_km.toFixed(1)} km
                      {mv.net_benefit !== null ? ` · +₹${mv.net_benefit.toFixed(0)}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-[#8C8678]">
                No positive net-benefit moves dispatched in this window.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ── Below the Fold: 4-Strategy Horizontal Comparison Strip ── */}
      <section className="pt-8 border-t border-[var(--rb-line)]">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div>
            <h2 className="text-[15px] font-medium text-[#EAE5D9]">
              Matched comparison across strategies
            </h2>
            <p className="text-[13px] text-[#8C8678] mt-1">
              Every strategy evaluates the exact same demand realization, initial fleet, and driver acceptance draws.
            </p>
          </div>
          <button onClick={() => onNavigate('comparison')} className="btn-ghost text-[13px]">
            Inspect trade-offs
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-[var(--rb-line)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--rb-line)]">
          {strategies.map((s) => {
            const sr = getVal(s, 'service_rate');
            const wait = getVal(s, 'avg_wait_min');
            const km = getVal(s, 'empty_km_total');
            const moves = getVal(s, 'moves_made');
            const isFocal = s === 'P';

            return (
              <div
                key={s}
                className={`py-6 sm:px-6 first:sm:pl-0 last:sm:pr-0 flex flex-col gap-3 ${
                  isFocal ? 'bg-[#D69A36]/[0.04] sm:px-6' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <StrategyMark code={s} label={STRATEGY_SHORT[s] ?? s} />
                </div>

                <div
                  className="font-mono text-[30px] leading-none tabular-nums"
                  style={{ color: isFocal ? STRATEGY_COLORS.P : '#EAE5D9' }}
                >
                  {sr !== null ? `${(sr * 100).toFixed(1)}%` : '—'}
                </div>

                <div className="font-mono text-[12px] text-[#8C8678] space-y-1 pt-2 border-t border-[var(--rb-line)]">
                  <div className="flex justify-between">
                    <span>Avg wait</span>
                    <span className="text-[#B3AC9E]">{wait !== null ? `${wait.toFixed(2)} min` : '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Empty travel</span>
                    <span className="text-[#B3AC9E]">{km !== null ? `${fmt(km)} km` : '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Moves</span>
                    <span className="text-[#B3AC9E]">{moves !== null ? fmt(moves) : '—'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
