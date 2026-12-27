// Shared types mirroring the Python FastAPI responses

export interface ZoneInfo {
  id: string;
  idx: number;
  role: string;
  row: number;
  col: number;
  base_weight: number;
}

export interface CityInfo {
  n_zones: number;
  rows: number;
  cols: number;
  ids: string[];
  roles: Record<string, number[]>;
  role_of: string[];
  rc: [number, number][];
  base_weight: number[];
  dist_cells: number[][];
}

export interface MoveInfo {
  driver: number;
  src: number;
  src_id: string;
  dst: number;
  dst_id: string;
  dist_km: number;
  accepted: boolean;
  net_benefit: number | null;
  service_gain: number | null;
  reloc_cost: number | null;
  oversupply_penalty: number | null;
}

export interface DecisionWindow {
  window: number;
  t: number;
  forecast: (number | null)[];
  actual: (number | null)[];
  idle: number[];
  incoming: number[];
  eff_supply: (number | null)[];
  risk: (number | null)[];
  moves_in: number[];
  moves_out: number[];
  moves: MoveInfo[];
}

export interface Metrics {
  [key: string]: number | null | undefined;
  requests_generated: number;
  requests_served: number;
  requests_unserved: number;
  unserved_abandoned: number;
  unserved_waiting_at_end: number;
  service_rate: number | null;
  avg_wait_min: number | null;
  empty_km_pickup: number;
  empty_km_reposition: number;
  empty_km_total: number;
  moves_recommended: number;
  moves_made: number;
  redundant_moves: number;
  idle_in_hot_zones_avg: number | null;
  relocation_cost_est: number;
  empty_cost_est: number;
  served_per_empty_km: number | null;
}

export interface StrategyResult {
  strategy: string;
  label: string;
  metrics: Metrics;
  decisions: DecisionWindow[];
}

export interface SummaryRow {
  strategy: string;
  metric: string;
  n: number;
  mean: number | null;
  ci_low: number | null;
  ci_high: number | null;
  sd: number | null;
}

export interface PairedRow {
  metric: string;
  vs: string;
  n: number;
  mean_diff: number | null;
  ci_low: number | null;
  ci_high: number | null;
  effect_size_dz: number | null;
  test: string;
  p: number | null;
  p_holm_primary: number | null;
}

export interface SimulationResult {
  mode: 'single' | 'batch';
  seed: number;
  n_runs: number;
  city: CityInfo;
  strategies: Record<string, StrategyResult>;
  summary?: SummaryRow[];
  paired?: PairedRow[];
  explanation?: string[];
}

export interface SweepScenarioEntry {
  case: string;
  label: string;
  strategies: Record<string, {
    service_rate_mean: number | null;
    service_rate_ci_low: number | null;
    service_rate_ci_high: number | null;
    avg_wait_mean: number | null;
    avg_wait_ci_low: number | null;
    avg_wait_ci_high: number | null;
    n: number;
  }>;
}

export interface SweepResult {
  cases: SweepScenarioEntry[];
  scenario_names: Record<string, string>;
  explanation: string[];
}

export interface ConfigDefaults {
  defaults: Record<string, unknown>;
  strategies: Record<string, string>;
  core_strategies: string[];
  scenarios: Record<string, string>;
  sweep_cases: string[];
  metric_info: Record<string, { label: string; higher_is_better: boolean | null; kind: string }>;
}

export interface SimRequest {
  n_zones?: number;
  n_drivers?: number;
  duration_min?: number;
  decision_interval?: number;
  demand_intensity?: number;
  seed?: number;
  scenarios?: { name: string; severity: number }[];
  combine_mode?: string;
  strategies?: string[];
  n_runs?: number;
}

export interface SweepRequest {
  n_zones?: number;
  n_drivers?: number;
  duration_min?: number;
  decision_interval?: number;
  demand_intensity?: number;
  seed?: number;
  n_runs?: number;
  severity?: number;
  strategies?: string[];
}

// Restrained charcoal / cream / saffron strategy palette
export const STRATEGY_COLORS: Record<string, string> = {
  B0: '#8C8678', // warm stone
  B1: '#C85A44', // terracotta
  B2: '#6E8CA8', // muted slate blue
  P: '#D69A36',  // saffron (RideBalance focal strategy)
};

export const STRATEGY_LABELS: Record<string, string> = {
  B0: 'B0 — Stay put',
  B1: 'B1 — Demand-only heatmap',
  B2: 'B2 — Cost-aware heatmap',
  P: 'P — RideBalance',
};

export const STRATEGY_SHORT: Record<string, string> = {
  B0: 'Stay put',
  B1: 'Demand-only',
  B2: 'Cost-aware',
  P: 'RideBalance',
};

// Harmonized mineral land-use colors for warm charcoal cartography
export const ROLE_COLORS: Record<string, string> = {
  business: '#56728E',
  station: '#B88632',
  school: '#7A6A96',
  stadium: '#A84B3A',
  residential: '#45433D',
};

export const MODEL_ASSUMPTIONS = {
  valuePerRequest: 150,
  relocCostPerKm: 8,
  idleCostPerWindow: 20,
  acceptanceProb: 0.90,
  maxWaitMin: 8,
  maxMoveCells: 3,
  maxMoveFraction: 0.35,
  kmPerCell: 1.5,
  baseSpeedKmph: 24,
  forecastSigma: 0.20,
  demandShockSigma: 0.15,
  travelTimeCv: 0.15,
};
