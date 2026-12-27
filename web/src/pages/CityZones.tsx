import React, { useState } from 'react';
import LeafletCityMap from '../components/LeafletCityMap';
import { EmptyState, PageHeader, SectionHeading, Select, Slider, Spinner } from '../components/ui';
import { DemandSupplyTimeline, ZoneDemandRiskChart } from '../components/AnalyticalCharts';
import type { SimulationResult } from '../types';
import { ROLE_COLORS, STRATEGY_LABELS } from '../types';

interface CityZonesPageProps {
  result: SimulationResult | null;
  loading: boolean;
  decisionInterval: number;
}

export default function CityZonesPage({
  result,
  loading,
  decisionInterval,
}: CityZonesPageProps) {
  const [selectedStrategy, setSelectedStrategy] = useState('P');
  const [windowIndex, setWindowIndex] = useState(0);

  if (loading && !result) {
    return (
      <div className="py-24 flex items-center gap-3 text-[#D69A36]">
        <Spinner size={20} />
        <span className="font-mono text-[13px]">Loading spatial grid</span>
      </div>
    );
  }

  if (!result) {
    return (
      <EmptyState
        message="No spatial simulation loaded"
        sub="Run a simulation to inspect zone demand, effective supply, shortage risk, and repositioning flows."
      />
    );
  }

  const strategies = Object.keys(result.strategies);
  const activeKey = result.strategies[selectedStrategy] ? selectedStrategy : strategies[0];
  const decisions = result.strategies[activeKey]?.decisions ?? [];
  const safeWindow = Math.min(windowIndex, Math.max(0, decisions.length - 1));
  const currentDecision = decisions[safeWindow] ?? null;

  return (
    <div className="rb-enter flex flex-col gap-10">
      <PageHeader
        title="City & Demand"
        summary="Inspect zone-level forecast demand, effective supply, Poisson shortage probability, and accepted repositioning vectors."
        meta={`${result.city.rows}×${result.city.cols} grid · ${result.city.n_zones} zones · seed ${result.seed}`}
      />

      {/* Inline Spatial Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end pb-6 border-b border-[var(--rb-line)]">
        <div className="md:col-span-4">
          <Select
            label="Strategy"
            value={activeKey}
            onChange={(v) => {
              setSelectedStrategy(v);
              setWindowIndex(0);
            }}
            options={strategies.map((s) => ({ value: s, label: STRATEGY_LABELS[s] ?? s }))}
          />
        </div>
        <div className="md:col-span-8">
          {decisions.length > 1 ? (
            <Slider
              label="Decision window"
              value={safeWindow}
              min={0}
              max={decisions.length - 1}
              step={1}
              onChange={setWindowIndex}
              format={(v) => {
                const t = decisions[v]?.t ?? v * decisionInterval;
                return `W${v} · t=${t}–${t + decisionInterval} min`;
              }}
            />
          ) : (
            <p className="font-mono text-[12px] text-[#8C8678]">Single decision window available.</p>
          )}
        </div>
      </div>

      {/* Dominant Map + Docked Inspector */}
      <LeafletCityMap
        city={result.city}
        decisions={decisions}
        strategy={activeKey}
        windowIndex={safeWindow}
        onWindowChange={setWindowIndex}
        decisionInterval={decisionInterval}
        defaultMode="risk"
      />

      {/* Connected Spatial Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-10 pt-4 border-t border-[var(--rb-line)]">
        <DemandSupplyTimeline decisions={decisions} strategyName={activeKey} />
        <ZoneDemandRiskChart city={result.city} decision={currentDecision} windowIndex={safeWindow} />
      </div>

      {/* Zone Land-Use Directory */}
      <section className="pt-2">
        <SectionHeading sub="Deterministic zone roles assigned outward from the grid centre.">
          Zone Land-Use Directory
        </SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border-t border-[var(--rb-line)] pt-5 gap-6">
          {Object.entries(result.city.roles).map(([role, indices]) => (
            <div key={role} className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[13px] text-[#EAE5D9] capitalize font-medium">
                <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: ROLE_COLORS[role] ?? '#45433D' }} />
                <span>{role}</span>
                <span className="font-mono text-[11px] text-[#8C8678] ml-auto">
                  {(indices as number[]).length}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-2.5 gap-y-1 font-mono text-[12px] text-[#B3AC9E]">
                {(indices as number[]).map((idx) => (
                  <span key={idx}>{result.city.ids[idx]}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
