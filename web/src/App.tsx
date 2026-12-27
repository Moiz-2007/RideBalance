import React, { useState, useEffect } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { api } from './api';
import type { SimRequest, SimulationResult } from './types';
import Overview from './pages/Overview';
import CityZonesPage from './pages/CityZones';
import SimulationPage from './pages/Simulation';
import StrategyComparison from './pages/StrategyComparison';
import StatisticsPage from './pages/Statistics';
import ResultsPage from './pages/Results';
import { ErrorBox, Spinner } from './components/ui';

type NavPage =
  | 'overview'
  | 'city'
  | 'simulation'
  | 'comparison'
  | 'statistics'
  | 'results';

interface NavGroup {
  group: string;
  items: { id: NavPage; label: string }[];
}

// 3 logical groups preserving all 6 core functional views
const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Observe',
    items: [
      { id: 'overview', label: 'Overview' },
      { id: 'city', label: 'City & Demand' },
    ],
  },
  {
    group: 'Experiment',
    items: [
      { id: 'simulation', label: 'Simulation' },
      { id: 'comparison', label: 'Comparison' },
    ],
  },
  {
    group: 'Evidence',
    items: [
      { id: 'statistics', label: 'Statistics' },
      { id: 'results', label: 'Results' },
    ],
  },
];

const SCENARIO_SHORT_LABELS: Record<string, string> = {
  school: 'School dismissal',
  office: 'Office commute',
  event: 'Stadium event',
  rain: 'Rain',
  transit: 'Transit disruption',
};

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Simulation configuration state (source of truth shared with Simulation view)
  const [nZones, setNZones] = useState(16);
  const [nDrivers, setNDrivers] = useState(60);
  const [durationMin, setDurationMin] = useState(120);
  const [decisionInterval, setDecisionInterval] = useState(15);
  const [demandIntensity, setDemandIntensity] = useState(0.5);
  const [seed, setSeed] = useState(42);
  const [activeScenarios, setActiveScenarios] = useState<Record<string, number>>({});
  const [combineMode, setCombineMode] = useState<'multiplicative' | 'additive'>('multiplicative');
  const [nRuns, setNRuns] = useState(1);

  const runSimulation = async (overrides?: Partial<SimRequest>) => {
    setLoading(true);
    setError(null);

    const scenariosPayload = Object.entries(activeScenarios).map(([name, severity]) => ({
      name,
      severity,
    }));

    const payload: SimRequest = {
      n_zones: overrides?.n_zones ?? nZones,
      n_drivers: overrides?.n_drivers ?? nDrivers,
      duration_min: overrides?.duration_min ?? durationMin,
      decision_interval: overrides?.decision_interval ?? decisionInterval,
      demand_intensity: overrides?.demand_intensity ?? demandIntensity,
      seed: overrides?.seed ?? seed,
      scenarios: overrides?.scenarios ?? scenariosPayload,
      combine_mode: overrides?.combine_mode ?? combineMode,
      strategies: ['B0', 'B1', 'B2', 'P'],
      n_runs: overrides?.n_runs ?? nRuns,
    };

    try {
      const res = await api.simulate(payload);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed to run.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api
      .getDefaults()
      .then((cfg) => {
        const defaultZones = cfg?.defaults?.n_zones ? Number(cfg.defaults.n_zones) : 16;
        setNZones(defaultZones);
        runSimulation({ n_zones: defaultZones });
      })
      .catch(() => {
        runSimulation();
      });
  }, []);

  const activeScenarioKeys = Object.keys(activeScenarios);
  const scenarioLabel =
    activeScenarioKeys.length === 0
      ? 'base demand'
      : activeScenarioKeys.length === 5
        ? 'all 5 scenarios combined'
        : activeScenarioKeys.map((k) => SCENARIO_SHORT_LABELS[k] ?? k).join(' + ');

  const navigate = (page: string) => {
    setActivePage(page as NavPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunBatch = (runs: number) => {
    setNRuns(runs);
    runSimulation({ n_runs: runs });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#171715] text-[#EAE5D9]">
      {/* ── Top Editorial Navigation Bar (3 Logical Groups) ── */}
      <header className="sticky top-0 z-50 h-16 bg-[#171715]/95 backdrop-blur-md border-b border-[var(--rb-line)]">
        <div className="max-w-[1420px] h-full mx-auto px-5 md:px-10 flex items-center justify-between gap-6">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="flex items-center gap-3 shrink-0 cursor-pointer group"
          >
            <span className="w-7 h-7 bg-[#EAE5D9] text-[#171715] font-mono text-[12px] font-semibold tracking-tight grid place-items-center transition-colors group-hover:bg-[#D69A36]">
              RB
            </span>
            <span className="text-[15px] font-medium tracking-[-0.01em] text-[#EAE5D9]">
              RideBalance
            </span>
          </button>

          {/* Desktop Grouped Navigation */}
          <nav className="hidden lg:flex items-center gap-7 min-w-0" aria-label="Primary">
            {NAV_GROUPS.map((grp, gi) => (
              <div key={grp.group} className="flex items-center gap-5">
                {gi > 0 && <span className="w-px h-4 bg-[var(--rb-line-strong)]" aria-hidden="true" />}
                <div className="flex items-center gap-4">
                  {grp.items.map((item) => {
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`relative h-16 inline-flex items-center text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
                          isActive ? 'text-[#EAE5D9] font-medium' : 'text-[#8C8678] hover:text-[#EAE5D9]'
                        }`}
                      >
                        {item.label}
                        {isActive && (
                          <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#D69A36]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Primary Action + Mobile Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => runSimulation()}
              disabled={loading}
              className="btn-primary py-2 px-4 text-[11px]"
            >
              {loading ? (
                <>
                  <Spinner size={13} />
                  <span>Running</span>
                </>
              ) : (
                <>
                  <span>Run Simulation</span>
                  <ArrowUpRight size={13} />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden w-9 h-9 grid place-items-center border border-[var(--rb-line-strong)] text-[#EAE5D9] cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Sheet */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[var(--rb-line-strong)] bg-[#141412] px-5 py-5 space-y-5">
            {NAV_GROUPS.map((grp) => (
              <div key={grp.group}>
                <div className="font-mono text-[11px] text-[#8C8678] mb-2">{grp.group}</div>
                <div className="flex flex-col border-t border-[var(--rb-line)] divide-y divide-[var(--rb-line)]">
                  {grp.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`text-left py-2.5 text-[14px] cursor-pointer ${
                        activePage === item.id ? 'text-[#D69A36] font-medium' : 'text-[#EAE5D9]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </header>

      {/* Error Bar */}
      {error && (
        <div className="max-w-[1420px] w-full mx-auto px-5 md:px-10 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <ErrorBox message={error} />
            </div>
            <button
              onClick={() => setError(null)}
              className="text-[#8C8678] hover:text-[#EAE5D9] p-1 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ── Main Content Stage ── */}
      <main className="flex-1 w-full max-w-[1420px] mx-auto px-5 md:px-10 py-8 md:py-10">
        {activePage === 'overview' && (
          <Overview
            result={result}
            loading={loading}
            onNavigate={navigate}
            onRunSimulation={() => runSimulation()}
            scenarioLabel={scenarioLabel}
          />
        )}

        {activePage === 'city' && (
          <CityZonesPage
            result={result}
            loading={loading}
            decisionInterval={decisionInterval}
          />
        )}

        {activePage === 'simulation' && (
          <SimulationPage
            config={{
              nZones,
              setNZones,
              nDrivers,
              setNDrivers,
              durationMin,
              setDurationMin,
              decisionInterval,
              setDecisionInterval,
              demandIntensity,
              setDemandIntensity,
              seed,
              setSeed,
              activeScenarios,
              setActiveScenarios,
              combineMode,
              setCombineMode,
              nRuns,
              setNRuns,
            }}
            result={result}
            loading={loading}
            onRun={() => runSimulation()}
            onNavigate={navigate}
          />
        )}

        {activePage === 'comparison' && (
          <StrategyComparison result={result} loading={loading} />
        )}

        {activePage === 'statistics' && (
          <StatisticsPage
            result={result}
            loading={loading}
            onRunBatch={handleRunBatch}
          />
        )}

        {activePage === 'results' && (
          <ResultsPage result={result} loading={loading} />
        )}
      </main>

      {/* ── Minimal Editorial Footer with Attribution ── */}
      <footer className="border-t border-[var(--rb-line)] mt-8">
        <div className="max-w-[1420px] mx-auto px-5 md:px-10 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#8C8678]">
          <div>
            <span className="text-[#B3AC9E]">RideBalance</span> · Risk-aware fleet repositioning simulator · Built by Abdul Moiz (VIT Vellore)
          </div>
          <div className="font-mono text-[11px]">
            Synthetic simulation prototype · Not connected to live Ola/Uber data
          </div>
        </div>
      </footer>
    </div>
  );
}
