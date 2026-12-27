import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  ErrorBox,
  LedgerRow,
  PageHeader,
  SectionHeading,
  Select,
  Slider,
  Spinner,
  Tabs,
} from '../components/ui';
import { SweepCIChart } from '../components/AnalyticalCharts';
import { api } from '../api';
import type { SimulationResult, SweepResult } from '../types';
import { MODEL_ASSUMPTIONS, STRATEGY_COLORS } from '../types';

const CORE_STRATEGIES = ['B0', 'B1', 'B2', 'P'];

const SCENARIO_META: { id: string; label: string; desc: string }[] = [
  { id: 'school', label: 'School / college dismissal', desc: 'Local surge at school zone (t=50%) and neighbours.' },
  { id: 'office', label: 'Office commute peaks', desc: 'Broad peak across residential or business zones.' },
  { id: 'event', label: 'Sports, concerts & festivals', desc: 'Sharp dispersal spike at the stadium zone (t=60%).' },
  { id: 'rain', label: 'Weather change (rain)', desc: '+35% global demand and −30% travel speed at 1×.' },
  { id: 'transit', label: 'Public-transport disruption', desc: 'Ramped surge at station zone (t=20%).' },
];

export interface SimConfigState {
  nZones: number;
  setNZones: (v: number) => void;
  nDrivers: number;
  setNDrivers: (v: number) => void;
  durationMin: number;
  setDurationMin: (v: number) => void;
  decisionInterval: number;
  setDecisionInterval: (v: number) => void;
  demandIntensity: number;
  setDemandIntensity: (v: number) => void;
  seed: number;
  setSeed: (v: number) => void;
  activeScenarios: Record<string, number>;
  setActiveScenarios: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  combineMode: 'multiplicative' | 'additive';
  setCombineMode: (v: 'multiplicative' | 'additive') => void;
  nRuns: number;
  setNRuns: (v: number) => void;
}

interface SimulationPageProps {
  config: SimConfigState;
  result: SimulationResult | null;
  loading: boolean;
  onRun: () => void;
  onNavigate: (page: string) => void;
}

function parseBold(text: string): React.ReactNode {
  return text.split(/\*\*(.*?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="text-[#EAE5D9] font-medium">{part}</strong> : part,
  );
}

export default function SimulationPage({
  config,
  result,
  loading,
  onRun,
  onNavigate,
}: SimulationPageProps) {
  const [subTab, setSubTab] = useState<'run' | 'sweep'>('run');

  // Scenario sweep state
  const [sweepRuns, setSweepRuns] = useState(5);
  const [sweepSeverity, setSweepSeverity] = useState(1.0);
  const [sweepLoading, setSweepLoading] = useState(false);
  const [sweepError, setSweepError] = useState<string | null>(null);
  const [sweepResult, setSweepResult] = useState<SweepResult | null>(null);
  const [sweepMetric, setSweepMetric] = useState<'service_rate' | 'avg_wait'>('service_rate');

  const gridCols = Math.ceil(Math.sqrt(config.nZones));
  const gridRows = Math.ceil(config.nZones / gridCols);
  const hours = (config.durationMin / 60).toFixed(1);
  const activeScenarioKeys = Object.keys(config.activeScenarios);

  const toggleScenario = (id: string) => {
    config.setActiveScenarios((prev) => {
      const next = { ...prev };
      if (id in next) delete next[id];
      else next[id] = 1.0;
      return next;
    });
  };

  const setScenarioSeverity = (id: string, sev: number) => {
    config.setActiveScenarios((prev) => ({ ...prev, [id]: sev }));
  };

  const runSweep = async () => {
    setSweepLoading(true);
    setSweepError(null);
    try {
      const res = await api.scenarioSweep({
        n_zones: config.nZones,
        n_drivers: config.nDrivers,
        duration_min: config.durationMin,
        decision_interval: config.decisionInterval,
        demand_intensity: config.demandIntensity,
        seed: config.seed,
        n_runs: sweepRuns,
        severity: sweepSeverity,
        strategies: CORE_STRATEGIES,
      });
      setSweepResult(res);
    } catch (err) {
      setSweepError(err instanceof Error ? err.message : 'Scenario sweep failed.');
    } finally {
      setSweepLoading(false);
    }
  };

  return (
    <div className="rb-enter flex flex-col gap-8">
      <PageHeader
        title="Simulation"
        summary="Configure the synthetic city, fleet capacity, overlapping demand shocks, and batch size. Run one matched experiment or sweep all five scenarios."
        meta={`${gridRows}×${gridCols} grid · ${config.nDrivers} drivers · ${activeScenarioKeys.length} shock${activeScenarioKeys.length === 1 ? '' : 's'}`}
      />

      <Tabs
        tabs={[
          { id: 'run', label: 'Experiment configuration' },
          { id: 'sweep', label: 'Multi-scenario sweep' },
        ]}
        active={subTab}
        onChange={(id) => setSubTab(id as 'run' | 'sweep')}
      />

      {subTab === 'run' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: City, Fleet & Scenario Builder */}
          <div className="lg:col-span-8 flex flex-col gap-10">
            {/* City & Fleet */}
            <section>
              <SectionHeading sub="All four strategies execute on the identical grid, driver initialization, and request draws.">
                City &amp; Fleet Parameters
              </SectionHeading>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-7 pt-2">
                <div className="flex flex-col gap-2">
                  <Slider
                    label="City zones"
                    value={config.nZones}
                    min={4}
                    max={36}
                    step={1}
                    onChange={config.setNZones}
                    format={(v) => `${v} (${Math.ceil(v / Math.ceil(Math.sqrt(v)))}×${Math.ceil(Math.sqrt(v))})`}
                  />
                  <div className="flex gap-3 font-mono text-[11px] text-[#8C8678]">
                    {[9, 16, 25, 36].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => config.setNZones(preset)}
                        className={`cursor-pointer hover:text-[#EAE5D9] ${
                          config.nZones === preset ? 'text-[#D69A36] underline underline-offset-4' : ''
                        }`}
                      >
                        {preset} zones
                      </button>
                    ))}
                  </div>
                </div>

                <Slider
                  label="Fleet size (drivers)"
                  value={config.nDrivers}
                  min={15}
                  max={150}
                  step={5}
                  onChange={config.setNDrivers}
                  format={(v) => `${v} drivers`}
                />

                <Slider
                  label="Simulation duration"
                  value={config.durationMin}
                  min={60}
                  max={240}
                  step={30}
                  onChange={config.setDurationMin}
                  format={(v) => `${v} min (${hours} h)`}
                />

                <Slider
                  label="Decision interval"
                  value={config.decisionInterval}
                  min={5}
                  max={30}
                  step={5}
                  onChange={config.setDecisionInterval}
                  format={(v) => `${v} min`}
                />

                <Slider
                  label="Base demand intensity"
                  value={config.demandIntensity}
                  min={0.2}
                  max={1.5}
                  step={0.1}
                  onChange={config.setDemandIntensity}
                  format={(v) => `${v.toFixed(1)} req/min/zone`}
                />

                <div className="grid grid-cols-2 gap-4 items-end">
                  <label className="flex flex-col gap-1.5">
                    <span className="label">Random seed</span>
                    <input
                      type="number"
                      min={0}
                      value={config.seed}
                      onChange={(e) => config.setSeed(Math.max(0, Number(e.target.value) || 0))}
                      className="rb-input font-mono"
                    />
                  </label>
                  <Slider
                    label="Batch runs"
                    value={config.nRuns}
                    min={1}
                    max={15}
                    step={1}
                    onChange={config.setNRuns}
                    format={(v) => (v === 1 ? '1 (single)' : `${v} seeds`)}
                  />
                </div>
              </div>
            </section>

            {/* Overlapping Scenario Selector */}
            <section>
              <SectionHeading
                sub="Enable one or more synthetic shocks. Combining multiple scenarios overlaps their demand multipliers."
                action={
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => config.setActiveScenarios({})}
                      className="text-[#8C8678] hover:text-[#EAE5D9] cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        config.setActiveScenarios({
                          school: 1.0,
                          office: 1.0,
                          event: 1.0,
                          rain: 1.0,
                          transit: 1.0,
                        })
                      }
                      className="text-[#D69A36] hover:text-[#E2AA4A] cursor-pointer"
                    >
                      Enable all 5
                    </button>
                  </div>
                }
              >
                Demand Scenarios
              </SectionHeading>

              <div className="border-t border-[var(--rb-line)] divide-y divide-[var(--rb-line)]">
                {SCENARIO_META.map((sc) => {
                  const enabled = sc.id in config.activeScenarios;
                  const sev = config.activeScenarios[sc.id] ?? 1.0;
                  return (
                    <div
                      key={sc.id}
                      className={`py-4 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_200px] gap-4 items-center transition-colors ${
                        enabled ? 'bg-[#D69A36]/[0.035] px-3 -mx-3' : ''
                      }`}
                    >
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => toggleScenario(sc.id)}
                          className="mt-1 accent-[#D69A36] cursor-pointer shrink-0"
                        />
                        <span className="min-w-0">
                          <span className={`block text-[14px] ${enabled ? 'text-[#EAE5D9] font-medium' : 'text-[#B3AC9E]'}`}>
                            {sc.label}
                          </span>
                          <span className="block text-[12px] text-[#8C8678] mt-0.5">{sc.desc}</span>
                        </span>
                      </label>

                      {enabled ? (
                        <Slider
                          label="Severity"
                          value={sev}
                          min={0.5}
                          max={3.0}
                          step={0.25}
                          onChange={(v) => setScenarioSeverity(sc.id, v)}
                          format={(v) => `${v.toFixed(2)}×`}
                        />
                      ) : (
                        <span className="font-mono text-[11px] text-[#8C8678] sm:text-right">Inactive</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeScenarioKeys.length > 1 && (
                <div className="mt-5 flex flex-wrap items-center gap-4 text-[13px]">
                  <span className="text-[#8C8678]">Overlap mode:</span>
                  {(['multiplicative', 'additive'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => config.setCombineMode(mode)}
                      className={`font-mono text-[12px] pb-0.5 border-b cursor-pointer capitalize ${
                        config.combineMode === mode
                          ? 'text-[#D69A36] border-[#D69A36]'
                          : 'text-[#8C8678] border-transparent hover:text-[#EAE5D9]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                  <span className="text-[12px] text-[#8C8678]">(capped at 12× baseline)</span>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Execution Rail + Explicit Model Assumptions */}
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[var(--rb-line)] pt-6 lg:pt-0 lg:pl-8 flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <div className="text-[15px] font-medium text-[#EAE5D9]">Execute experiment</div>
              <p className="text-[13px] text-[#8C8678] leading-relaxed">
                {config.nRuns >= 5
                  ? `Runs ${config.nRuns} matched seeds per strategy and computes 95% t-intervals and paired tests.`
                  : 'Runs a single matched seed across B0, B1, B2, and P. Set batch runs ≥ 5 for confidence intervals.'}
              </p>
              <button
                onClick={onRun}
                disabled={loading}
                className="btn-primary w-full py-3"
              >
                {loading ? (
                  <>
                    <Spinner size={14} />
                    <span>Computing</span>
                  </>
                ) : (
                  <>
                    <span>Run Simulation</span>
                    <ArrowUpRight size={14} />
                  </>
                )}
              </button>

              {result && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-[12px]">
                  <button onClick={() => onNavigate('overview')} className="btn-ghost text-[12px]">
                    Overview
                  </button>
                  <button onClick={() => onNavigate('comparison')} className="btn-ghost text-[12px]">
                    Comparison
                  </button>
                  <button onClick={() => onNavigate('statistics')} className="btn-ghost text-[12px]">
                    Statistics
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="text-[13px] font-medium text-[#EAE5D9] pb-2 border-b border-[var(--rb-line)] mb-1">
                Model cost &amp; physics assumptions
              </div>
              <p className="text-[12px] text-[#8C8678] mb-2 leading-snug">
                Fixed backend defaults in <span className="font-mono text-[#B3AC9E]">ridebalance/config.py</span> — not empirical tariffs.
              </p>
              <LedgerRow label="Served request value" value={`₹${MODEL_ASSUMPTIONS.valuePerRequest}`} />
              <LedgerRow label="Relocation cost" value={`₹${MODEL_ASSUMPTIONS.relocCostPerKm}/km`} />
              <LedgerRow label="Idle driver penalty" value={`₹${MODEL_ASSUMPTIONS.idleCostPerWindow}/win`} />
              <LedgerRow label="Driver acceptance prob." value={`${(MODEL_ASSUMPTIONS.acceptanceProb * 100).toFixed(0)}%`} />
              <LedgerRow label="Max wait before drop" value={`${MODEL_ASSUMPTIONS.maxWaitMin} min`} />
              <LedgerRow label="Max move distance" value={`${MODEL_ASSUMPTIONS.maxMoveCells} cells`} />
              <LedgerRow label="Free-flow speed" value={`${MODEL_ASSUMPTIONS.baseSpeedKmph} km/h`} />
            </div>
          </aside>
        </div>
      )}

      {subTab === 'sweep' && (
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-end pb-6 border-b border-[var(--rb-line)]">
            <div className="md:col-span-4">
              <Slider
                label="Repeated runs per scenario"
                value={sweepRuns}
                min={2}
                max={20}
                step={1}
                onChange={setSweepRuns}
                format={(v) => `${v} runs`}
              />
            </div>
            <div className="md:col-span-4">
              <Slider
                label="Shared scenario severity"
                value={sweepSeverity}
                min={0.25}
                max={3.0}
                step={0.25}
                onChange={setSweepSeverity}
                format={(v) => `${v.toFixed(2)}×`}
              />
            </div>
            <div className="md:col-span-4 flex md:justify-end">
              <button onClick={runSweep} disabled={sweepLoading} className="btn-primary">
                {sweepLoading ? (
                  <>
                    <Spinner size={14} />
                    <span>Running sweep</span>
                  </>
                ) : (
                  <>
                    <span>Run Scenario Sweep</span>
                    <ArrowUpRight size={14} />
                  </>
                )}
              </button>
            </div>
          </div>

          {sweepError && <ErrorBox message={sweepError} />}

          {sweepResult ? (
            <div className="flex flex-col gap-10">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-[15px] font-medium text-[#EAE5D9]">
                    Cross-scenario robustness (mean ± 95% CI)
                  </h2>
                  <p className="text-[13px] text-[#8C8678] mt-1">
                    Evaluates baseline, each of the 5 scenarios independently, and all 5 combined at {sweepSeverity.toFixed(2)}× severity.
                  </p>
                </div>
                <Select
                  label="Metric"
                  value={sweepMetric}
                  onChange={(v) => setSweepMetric(v as 'service_rate' | 'avg_wait')}
                  options={[
                    { value: 'service_rate', label: 'Service rate (%)' },
                    { value: 'avg_wait', label: 'Avg wait (min)' },
                  ]}
                  className="w-48"
                />
              </div>

              <SweepCIChart result={sweepResult} selectedMetric={sweepMetric} />

              <div className="overflow-x-auto border-t border-[var(--rb-line)]">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--rb-line-strong)]">
                      <th className="text-left py-3 pr-4 font-medium text-[#B3AC9E]">Scenario</th>
                      {CORE_STRATEGIES.map((s) => (
                        <th
                          key={s}
                          className="text-right py-3 px-3 font-mono font-medium"
                          style={{ color: STRATEGY_COLORS[s] }}
                        >
                          {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--rb-line)]">
                    {sweepResult.cases.map((c) => (
                      <tr key={c.case} className="hover:bg-[#1E1D1A]/70">
                        <td className="py-3 pr-4 text-[#EAE5D9]">{c.label}</td>
                        {CORE_STRATEGIES.map((s) => {
                          const d = c.strategies[s];
                          if (!d || d.service_rate_mean === null) {
                            return <td key={s} className="py-3 px-3 text-right font-mono text-[#8C8678]">—</td>;
                          }
                          return (
                            <td key={s} className="py-3 px-3 text-right font-mono text-[12px]">
                              <span className="text-[#EAE5D9]">{(d.service_rate_mean * 100).toFixed(1)}%</span>
                              {d.service_rate_ci_low !== null && d.service_rate_ci_high !== null && (
                                <span className="block text-[11px] text-[#8C8678]">
                                  [{(d.service_rate_ci_low * 100).toFixed(1)}, {(d.service_rate_ci_high * 100).toFixed(1)}]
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

              {sweepResult.explanation.length > 0 && (
                <div className="pt-4 border-t border-[var(--rb-line)] space-y-2 max-w-3xl">
                  <h3 className="text-[14px] font-medium text-[#EAE5D9] mb-2">Automated interpretation</h3>
                  {sweepResult.explanation.map((line, i) => (
                    <p key={i} className={`text-[13px] leading-relaxed ${line.startsWith('-') ? 'text-[#B3AC9E] pl-4' : 'text-[#EAE5D9]'}`}>
                      {parseBold(line)}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            !sweepLoading && (
              <div className="py-12 text-[14px] text-[#8C8678] max-w-xl leading-relaxed">
                A sweep runs all four strategies across baseline, school dismissal, office commute,
                sports/events, rain, transit disruption, and all five combined using the current city
                size ({config.nZones} zones) and fleet ({config.nDrivers} drivers).
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
