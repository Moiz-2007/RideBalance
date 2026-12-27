import React from 'react';
import { MODEL_ASSUMPTIONS } from '../types';

export default function Methodology() {
  return (
    <div className="max-w-3xl flex flex-col gap-10">
      <section className="pb-8 border-b border-[var(--rb-line)]">
        <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9] mb-3">
          1. Synthetic city &amp; zones
        </h2>
        <div className="text-[14px] text-[#B3AC9E] space-y-3 leading-relaxed">
          <p>
            The city is a synthetic grid (not real geography). At 16 zones, it forms a 4×4 grid
            (<span className="font-mono text-[#EAE5D9]">Z00–Z15</span>) constructed by{' '}
            <span className="font-mono text-[#D69A36]">ridebalance/city.py</span>.
          </p>
          <p>Zone roles are assigned deterministically outward from the centre:</p>
          <ul className="space-y-1.5 text-[13px] list-disc pl-5">
            <li><span className="text-[#EAE5D9] font-medium">Business</span> (1–2 central zones) — base demand weight <span className="font-mono">1.4×</span></li>
            <li><span className="text-[#EAE5D9] font-medium">Station</span> (1 hub near centre) — weight <span className="font-mono">1.3×</span></li>
            <li><span className="text-[#EAE5D9] font-medium">School</span> (1 peripheral zone) — weight <span className="font-mono">0.9×</span></li>
            <li><span className="text-[#EAE5D9] font-medium">Stadium</span> (1 zone far from school) — weight <span className="font-mono">0.7×</span></li>
            <li><span className="text-[#EAE5D9] font-medium">Residential</span> (remaining zones) — weight <span className="font-mono">1.0×</span></li>
          </ul>
          <p>Weights are normalized to mean 1 so base intensity equals average requests per zone per minute.</p>
        </div>
      </section>

      <section className="pb-8 border-b border-[var(--rb-line)]">
        <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9] mb-3">
          2. Demand generation
        </h2>
        <div className="text-[14px] text-[#B3AC9E] space-y-3 leading-relaxed">
          <p>Requests are drawn minute by minute from a Poisson–log-normal process:</p>
          <pre className="bg-[#141412] border border-[var(--rb-line)] p-4 font-mono text-[12px] text-[#EAE5D9] overflow-x-auto leading-relaxed">
{`rate[t,z]     = demand_intensity * base_weight[z] * scenario_mult[t,z]
shock[w,z]    ~ LogNormal(mean=1, sigma=${MODEL_ASSUMPTIONS.demandShockSigma.toFixed(2)})
requests[t,z] ~ Poisson(rate[t,z] * shock[window(t), z])`}
          </pre>
          <p>
            Active scenarios combine multiplicatively by default (product of <span className="font-mono">1 + effect</span>,
            capped at <span className="font-mono">12×</span>). Strategies receive a noisy log-normal forecast
            (<span className="font-mono">sigma={MODEL_ASSUMPTIONS.forecastSigma.toFixed(2)}</span>), not ground truth.
          </p>
        </div>
      </section>

      <section className="pb-8 border-b border-[var(--rb-line)]">
        <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9] mb-4">
          3. Repositioning strategies
        </h2>
        <div className="space-y-5 text-[14px] text-[#B3AC9E] leading-relaxed">
          <div>
            <h3 className="text-[#EAE5D9] font-medium">B0 — Stay put</h3>
            <p className="mt-1">Zero repositioning. Drivers stay where their last trip ended.</p>
          </div>
          <div>
            <h3 className="text-[#EAE5D9] font-medium">B1 — Demand-only heatmap</h3>
            <p className="mt-1">
              Targets idle counts proportional to forecast demand share. Ignores travel cost, en-route supply, and forecast uncertainty.
            </p>
          </div>
          <div>
            <h3 className="text-[#EAE5D9] font-medium">B2 — Cost-aware heatmap</h3>
            <p className="mt-1">
              Greedily accepts moves while point-forecast service gain minus empty-km cost exceeds zero. Ignores uncertainty and previously dispatched en-route drivers.
            </p>
          </div>
          <div>
            <h3 className="text-[#D69A36] font-medium">P — RideBalance</h3>
            <p className="mt-1 mb-3">
              Uses effective supply, Monte Carlo Poisson–log-normal demand uncertainty, relocation cost, and expected idle oversupply penalty:
            </p>
            <pre className="bg-[#141412] border border-[var(--rb-line)] p-4 font-mono text-[12px] text-[#EAE5D9] overflow-x-auto leading-relaxed">
{`eff_supply[z] = idle[z] + sum P(en-route driver arrives before deadline)
D[z]          ~ Poisson(forecast[z] * LogNormal(1, forecast_sigma))
shortage_risk = P(D[z] > eff_supply[z])
service_gain  = V * (E_served(dst; +p) - E_served(src; -1))
oversupply    = c_idle * (p - (E_min(D_b, S_b+p) - E_min(D_b, S_b)))
net_benefit   = service_gain - (c_km * dist_km) - oversupply`}
            </pre>
          </div>
        </div>
      </section>

      <section className="pb-8 border-b border-[var(--rb-line)]">
        <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9] mb-4">
          4. Key simulation parameters
        </h2>
        <div className="divide-y divide-[var(--rb-line)] text-[13px]">
          {[
            ['decision_interval', '15 min default — frequency of repositioning decisions'],
            ['max_pickup_cells', '1 cell — maximum driver-to-rider pickup radius'],
            ['max_wait_min', `${MODEL_ASSUMPTIONS.maxWaitMin} min — queue wait limit before timeout`],
            ['max_move_cells', `${MODEL_ASSUMPTIONS.maxMoveCells} cells — longest permitted relocation`],
            ['max_move_fraction', `${MODEL_ASSUMPTIONS.maxMoveFraction} — idle fleet cap per decision window`],
            ['acceptance_prob', `${MODEL_ASSUMPTIONS.acceptanceProb} — driver compliance assumption`],
            ['km_per_cell', `${MODEL_ASSUMPTIONS.kmPerCell} km — synthetic distance between zone centres`],
            ['base_speed_kmph', `${MODEL_ASSUMPTIONS.baseSpeedKmph} km/h — free-flow speed (lower in rain)`],
            ['value_per_request', `₹${MODEL_ASSUMPTIONS.valuePerRequest} — assumed served-request weight`],
            ['reloc_cost_per_km', `₹${MODEL_ASSUMPTIONS.relocCostPerKm} — assumed empty-km cost weight`],
            ['idle_cost_per_window', `₹${MODEL_ASSUMPTIONS.idleCostPerWindow} — assumed idle opportunity cost`],
          ].map(([k, v]) => (
            <div key={k} className="py-2.5 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-1 sm:gap-6">
              <span className="font-mono text-[#D69A36] text-[12px]">{k}</span>
              <span className="text-[#B3AC9E]">{v}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-[32px] leading-tight text-[#EAE5D9] mb-3">
          5. Statistical inference &amp; limits
        </h2>
        <ul className="space-y-2 text-[14px] text-[#B3AC9E] list-disc pl-5 leading-relaxed">
          <li>Matched seeds isolate strategy behavior from demand randomness across repeated runs.</li>
          <li>95% confidence intervals use the Student t-distribution (<span className="font-mono">mean ± t × sd/√n</span>).</li>
          <li>For <span className="font-mono">n ≥ 8</span>, Shapiro–Wilk normality on paired differences selects Wilcoxon signed-rank or paired t-test.</li>
          <li>Holm correction is applied across the three baselines for the pre-specified primary metric (service rate) only.</li>
          <li>Results are directional evidence within a synthetic model, not claims about live commercial ride-hailing fleets.</li>
        </ul>
      </section>
    </div>
  );
}
