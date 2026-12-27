import React from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  ErrorBar,
} from 'recharts';
import type { SimulationResult, DecisionWindow, CityInfo, SweepResult } from '../types';
import { STRATEGY_COLORS, STRATEGY_LABELS } from '../types';
import { SectionHeading } from './ui';

const GRID_COLOR = 'rgba(234, 229, 217, 0.08)';
const TOOLTIP_STYLE = {
  backgroundColor: '#1E1D1A',
  border: '1px solid rgba(234, 229, 217, 0.22)',
  borderRadius: 2,
  fontSize: 12,
};
const TOOLTIP_LABEL = { color: '#EAE5D9', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 };

// ── Chart 1: Demand & Effective Supply Over Time ─────────────────────────────
export function DemandSupplyTimeline({
  decisions,
  strategyName = 'P',
}: {
  decisions: DecisionWindow[];
  strategyName?: string;
}) {
  if (!decisions || decisions.length === 0) {
    return (
      <div className="py-8 text-[13px] text-[#8C8678] border-y border-[var(--rb-line)]">
        No decision window time-series available.
      </div>
    );
  }

  const timelineData = decisions.map((d) => ({
    time: `${d.t}m`,
    actual: Number(d.actual.reduce<number>((a, v) => a + (v ?? 0), 0).toFixed(1)),
    forecast: Number(d.forecast.reduce<number>((a, v) => a + (v ?? 0), 0).toFixed(1)),
    effSupply: Number(d.eff_supply.reduce<number>((a, v) => a + (v ?? 0), 0).toFixed(1)),
    idle: d.idle.reduce<number>((a, v) => a + v, 0),
  }));

  return (
    <div>
      <SectionHeading sub={`System-wide demand vs effective supply across windows (${STRATEGY_LABELS[strategyName] ?? strategyName}).`}>
        Demand &amp; Effective Supply Over Time
      </SectionHeading>

      <ResponsiveContainer width="100%" height={270}>
        <LineChart data={timelineData} margin={{ top: 10, right: 20, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis dataKey="time" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#8C8678', fontSize: 11 }} />
          <YAxis stroke="rgba(234,229,217,0.16)" tick={{ fill: '#8C8678', fontSize: 11 }} width={40} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL}
            formatter={(value: unknown, name: unknown) => [`${value}`, String(name)]}
          />
          <Legend wrapperStyle={{ paddingTop: 12, fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="actual"
            name="Actual demand"
            stroke="#C85A44"
            strokeWidth={2}
            dot={{ r: 3, fill: '#C85A44' }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="forecast"
            name="Forecast demand"
            stroke="#B3AC9E"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="effSupply"
            name="Effective supply"
            stroke="#D69A36"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#D69A36' }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="idle"
            name="Idle drivers"
            stroke="#6E8CA8"
            strokeWidth={1.5}
            strokeDasharray="2 3"
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Chart 2: Predicted Demand & Shortage Risk by Zone ────────────────────────
export function ZoneDemandRiskChart({
  city,
  decision,
  windowIndex,
}: {
  city: CityInfo;
  decision: DecisionWindow | null;
  windowIndex: number;
}) {
  if (!decision) {
    return (
      <div className="py-8 text-[13px] text-[#8C8678] border-y border-[var(--rb-line)]">
        No decision data for window {windowIndex}.
      </div>
    );
  }

  const zoneData = city.ids.map((id, idx) => ({
    zone: id,
    forecast: Number((decision.forecast[idx] ?? 0).toFixed(1)),
    effSupply: Number((decision.eff_supply[idx] ?? 0).toFixed(1)),
    riskPct: Number(((decision.risk[idx] ?? 0) * 100).toFixed(1)),
  }));

  return (
    <div>
      <SectionHeading
        sub={`Window ${windowIndex} (t=${decision.t}m). Bars use request/driver count on left axis; line uses shortage probability (%) on right axis.`}
      >
        Zone Demand, Effective Supply &amp; Shortage Risk
      </SectionHeading>

      <ResponsiveContainer width="100%" height={290}>
        <ComposedChart data={zoneData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis
            dataKey="zone"
            stroke="rgba(234,229,217,0.16)"
            tick={{ fill: '#8C8678', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
          />
          <YAxis
            yAxisId="left"
            stroke="rgba(234,229,217,0.16)"
            tick={{ fill: '#8C8678', fontSize: 11 }}
            width={36}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 100]}
            stroke="rgba(234,229,217,0.16)"
            tick={{ fill: '#8C8678', fontSize: 11 }}
            tickFormatter={(v) => `${v}%`}
            width={42}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL}
            formatter={(value: unknown, name: unknown) => {
              const s = String(name);
              if (s.includes('risk')) return [`${value}%`, s];
              return [`${value}`, s];
            }}
          />
          <Legend wrapperStyle={{ paddingTop: 12, fontSize: 12 }} />
          <Bar yAxisId="left" dataKey="forecast" name="Forecast demand" fill="#6E8CA8" radius={[1, 1, 0, 0]} isAnimationActive={false} />
          <Bar yAxisId="left" dataKey="effSupply" name="Effective supply" fill="#7FA682" radius={[1, 1, 0, 0]} isAnimationActive={false} />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="riskPct"
            name="Shortage risk (%)"
            stroke="#C85A44"
            strokeWidth={2}
            dot={{ r: 3, fill: '#C85A44' }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Chart 3: Service Rate & Average Wait Across Strategies ───────────────────
export function ServiceWaitComparison({ result }: { result: SimulationResult }) {
  const strategies = Object.keys(result.strategies);

  const getMetric = (s: string, metric: string): number => {
    if (result.mode === 'batch' && result.summary) {
      const row = result.summary.find((r) => r.strategy === s && r.metric === metric);
      if (row && row.mean !== null) return row.mean;
    }
    return (result.strategies[s]?.metrics[metric] as number) ?? 0;
  };

  const chartData = strategies.map((s) => ({
    strategy: s,
    label: s,
    serviceRate: Number((getMetric(s, 'service_rate') * 100).toFixed(1)),
    avgWait: Number(getMetric(s, 'avg_wait_min').toFixed(2)),
  }));

  const maxWait = Math.max(...chartData.map((d) => d.avgWait), 1);

  return (
    <div>
      <SectionHeading
        sub="Separate axes: bars show service rate (%) on left; line shows mean wait for served requests (min) on right."
      >
        Service Rate vs. Average Wait
      </SectionHeading>

      <ResponsiveContainer width="100%" height={290}>
        <ComposedChart data={chartData} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis dataKey="label" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#EAE5D9', fontSize: 12 }} />
          <YAxis
            yAxisId="left"
            domain={[0, 100]}
            stroke="rgba(234,229,217,0.16)"
            tick={{ fill: '#8C8678', fontSize: 11 }}
            tickFormatter={(v) => `${v}%`}
            width={44}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, Math.ceil(maxWait * 1.25)]}
            stroke="rgba(234,229,217,0.16)"
            tick={{ fill: '#8C8678', fontSize: 11 }}
            tickFormatter={(v) => `${v}m`}
            width={40}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL}
            labelFormatter={(lbl) => STRATEGY_LABELS[String(lbl)] ?? String(lbl)}
            formatter={(value: unknown, name: unknown) => {
              const s = String(name);
              return [s.includes('Service') ? `${value}%` : `${value} min`, s];
            }}
          />
          <Legend
            wrapperStyle={{ paddingTop: 12, fontSize: 12 }}
          />
          <Bar
            yAxisId="left"
            dataKey="serviceRate"
            name="Service rate (%)"
            fill="#D69A36"
            radius={[1, 1, 0, 0]}
            barSize={54}
            isAnimationActive={false}
          >
            {chartData.map((entry) => (
              <Cell key={entry.strategy} fill={STRATEGY_COLORS[entry.strategy] ?? '#8C8678'} />
            ))}
          </Bar>
          <Line
            yAxisId="right"
            type="linear"
            dataKey="avgWait"
            name="Avg wait (min)"
            stroke="#EAE5D9"
            strokeWidth={2}
            connectNulls
            dot={{ r: 4.5, fill: '#171715', stroke: '#EAE5D9', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Chart 4: Empty Travel Distance & Cost Breakdown ──────────────────────────
export function EmptyTravelCostChart({ result }: { result: SimulationResult }) {
  const strategies = Object.keys(result.strategies);

  const getMetric = (s: string, metric: string): number => {
    if (result.mode === 'batch' && result.summary) {
      const row = result.summary.find((r) => r.strategy === s && r.metric === metric);
      if (row && row.mean !== null) return row.mean;
    }
    return (result.strategies[s]?.metrics[metric] as number) ?? 0;
  };

  const kmData = strategies.map((s) => ({
    label: s,
    pickupKm: Math.round(getMetric(s, 'empty_km_pickup')),
    repositionKm: Math.round(getMetric(s, 'empty_km_reposition')),
  }));

  const costData = strategies.map((s) => ({
    label: s,
    relocCost: Math.round(getMetric(s, 'relocation_cost_est')),
    totalEmptyCost: Math.round(getMetric(s, 'empty_cost_est')),
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
      <div>
        <SectionHeading sub="Pickup travel vs proactive repositioning (unloaded km).">
          Empty Travel Distance (km)
        </SectionHeading>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={kmData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis dataKey="label" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#EAE5D9', fontSize: 12 }} />
            <YAxis stroke="rgba(234,229,217,0.16)" tick={{ fill: '#8C8678', fontSize: 11 }} width={42} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL}
              formatter={(v: unknown, name: unknown) => [`${Number(v).toLocaleString('en-IN')} km`, String(name)]}
              labelFormatter={(lbl) => STRATEGY_LABELS[String(lbl)] ?? String(lbl)}
            />
            <Legend wrapperStyle={{ paddingTop: 10, fontSize: 12 }} />
            <Bar dataKey="pickupKm" name="Pickup empty km" stackId="km" fill="#5D5A52" barSize={46} isAnimationActive={false} />
            <Bar dataKey="repositionKm" name="Repositioning km" stackId="km" fill="#D69A36" radius={[1, 1, 0, 0]} barSize={46} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div>
        <SectionHeading sub="Model assumption: ₹8 per empty km (not a commercial tariff).">
          Estimated Empty-Travel Cost (₹)
        </SectionHeading>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={costData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis dataKey="label" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#EAE5D9', fontSize: 12 }} />
            <YAxis
              stroke="rgba(234,229,217,0.16)"
              tick={{ fill: '#8C8678', fontSize: 11 }}
              tickFormatter={(v) => `₹${v}`}
              width={52}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL}
              formatter={(v: unknown, name: unknown) => [`₹${Number(v).toLocaleString('en-IN')}`, String(name)]}
              labelFormatter={(lbl) => STRATEGY_LABELS[String(lbl)] ?? String(lbl)}
            />
            <Legend wrapperStyle={{ paddingTop: 10, fontSize: 12 }} />
            <Bar dataKey="relocCost" name="Repositioning cost" fill="#D69A36" radius={[1, 1, 0, 0]} barSize={28} isAnimationActive={false} />
            <Bar dataKey="totalEmptyCost" name="Total empty cost" fill="#6E8CA8" radius={[1, 1, 0, 0]} barSize={28} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Chart 5: Batch 95% Confidence Intervals ──────────────────────────────────
export function BatchCIChart({
  result,
  metricKey = 'service_rate',
  metricLabel = 'Service rate',
}: {
  result: SimulationResult;
  metricKey?: string;
  metricLabel?: string;
}) {
  if (result.mode !== 'batch' || !result.summary) return null;

  const strategies = [...new Set(result.summary.map((r) => r.strategy))];
  const isRate = metricKey === 'service_rate';
  const factor = isRate ? 100 : 1;

  const chartData = strategies
    .map((s) => {
      const row = result.summary!.find((r) => r.strategy === s && r.metric === metricKey);
      if (!row || row.mean === null) return null;
      const meanVal = row.mean * factor;
      const loVal = row.ci_low !== null ? row.ci_low * factor : meanVal;
      const hiVal = row.ci_high !== null ? row.ci_high * factor : meanVal;
      return {
        strategy: s,
        label: s,
        mean: Number(meanVal.toFixed(2)),
        ciLo: Number(loVal.toFixed(2)),
        ciHi: Number(hiVal.toFixed(2)),
        rawLo: row.ci_low !== null ? loVal.toFixed(2) : null,
        rawHi: row.ci_high !== null ? hiVal.toFixed(2) : null,
      };
    })
    .filter(Boolean) as {
    strategy: string;
    label: string;
    mean: number;
    ciLo: number;
    ciHi: number;
    rawLo: string | null;
    rawHi: string | null;
  }[];

  const allHi = Math.max(...chartData.map((d) => d.ciHi), 1);
  const allLo = Math.min(...chartData.map((d) => d.ciLo), 0);
  const span = Math.max(allHi - allLo, 1);
  const yMin = isRate ? Math.max(0, Math.floor((allLo - span * 0.6) / 5) * 5) : Math.max(0, Math.floor(allLo - span * 0.4));
  const yMax = isRate ? Math.min(100, Math.ceil((allHi + span * 0.4) / 5) * 5) : Math.ceil(allHi + span * 0.3);

  return (
    <div>
      <SectionHeading sub={`Mean ± 95% t-interval across ${result.n_runs} matched-seed runs.`}>
        {metricLabel} — Repeated-Run Confidence Intervals
      </SectionHeading>
      <ResponsiveContainer width="100%" height={270}>
        <BarChart data={chartData} margin={{ top: 18, right: 20, left: 0, bottom: 8 }}>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis dataKey="label" stroke="rgba(234,229,217,0.16)" tick={{ fill: '#EAE5D9', fontSize: 12 }} />
          <YAxis
            domain={[yMin, yMax]}
            stroke="rgba(234,229,217,0.16)"
            tick={{ fill: '#8C8678', fontSize: 11 }}
            tickFormatter={(v) => (isRate ? `${v}%` : String(v))}
            width={48}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL}
            labelFormatter={(lbl) => STRATEGY_LABELS[String(lbl)] ?? String(lbl)}
            formatter={(value: unknown, _name: unknown, item: { payload?: { rawLo: string | null; rawHi: string | null } }) => {
              const p = item?.payload;
              const u = isRate ? '%' : '';
              return [
                `${value}${u}${p?.rawLo && p?.rawHi ? `  [95% CI: ${p.rawLo}${u}, ${p.rawHi}${u}]` : ''}`,
                'Mean',
              ];
            }}
          />
          <Bar
            dataKey="mean"
            barSize={52}
            isAnimationActive={false}
            shape={(props: unknown) => {
              const p = props as {
                x: number;
                y: number;
                width: number;
                height: number;
                payload: { strategy: string; mean: number; ciLo: number; ciHi: number };
                background?: { y: number; height: number };
              };
              const { x, y, width, height, payload } = p;
              const fill = STRATEGY_COLORS[payload.strategy] ?? '#8C8678';
              const cx = x + width / 2;
              const pxPerUnit = payload.mean > yMin && height > 0 ? height / (payload.mean - yMin) : 0;
              const yHi = pxPerUnit > 0 ? y - (payload.ciHi - payload.mean) * pxPerUnit : y;
              const yLo = pxPerUnit > 0 ? y + (payload.mean - payload.ciLo) * pxPerUnit : y;
              const capW = 10;
              return (
                <g>
                  <rect x={x} y={y} width={width} height={Math.max(0, height)} fill={fill} fillOpacity={0.85} />
                  {pxPerUnit > 0 && payload.ciHi >= payload.ciLo && (
                    <g stroke="#EAE5D9" strokeWidth={1.75}>
                      <line x1={cx} y1={yHi} x2={cx} y2={yLo} />
                      <line x1={cx - capW} y1={yHi} x2={cx + capW} y2={yHi} />
                      <line x1={cx - capW} y1={yLo} x2={cx + capW} y2={yLo} />
                    </g>
                  )}
                </g>
              );
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Chart 6: Multi-Scenario Sweep with Real 95% CI Error Bars ────────────────
export function SweepCIChart({
  result,
  selectedMetric,
}: {
  result: SweepResult;
  selectedMetric: 'service_rate' | 'avg_wait';
}) {
  const CORE = ['B0', 'B1', 'B2', 'P'];
  const chartData = result.cases.map((c) => {
    const entry: Record<string, string | number | null> = { scenario: c.label };
    CORE.forEach((s) => {
      const d = c.strategies[s];
      if (!d) return;
      if (selectedMetric === 'service_rate') {
        entry[s] = d.service_rate_mean !== null ? Number((d.service_rate_mean * 100).toFixed(2)) : null;
        entry[`${s}_err`] =
          d.service_rate_mean !== null && d.service_rate_ci_high !== null
            ? Number(((d.service_rate_ci_high - d.service_rate_mean) * 100).toFixed(2))
            : 0;
      } else {
        entry[s] = d.avg_wait_mean !== null ? Number(d.avg_wait_mean.toFixed(2)) : null;
        entry[`${s}_err`] =
          d.avg_wait_mean !== null && d.avg_wait_ci_high !== null
            ? Number((d.avg_wait_ci_high - d.avg_wait_mean).toFixed(2))
            : 0;
      }
    });
    return entry;
  });

  return (
    <ResponsiveContainer width="100%" height={360}>
      <BarChart data={chartData} margin={{ top: 14, right: 20, left: 0, bottom: 56 }}>
        <CartesianGrid stroke={GRID_COLOR} vertical={false} />
        <XAxis
          dataKey="scenario"
          stroke="rgba(234,229,217,0.16)"
          tick={{ fill: '#B3AC9E', fontSize: 10 }}
          angle={-24}
          textAnchor="end"
          interval={0}
          height={68}
        />
        <YAxis
          stroke="rgba(234,229,217,0.16)"
          tick={{ fill: '#8C8678', fontSize: 11 }}
          tickFormatter={(v) => (selectedMetric === 'service_rate' ? `${v}%` : `${v}m`)}
          width={48}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={TOOLTIP_LABEL}
          formatter={(v: unknown, name: unknown) => [
            selectedMetric === 'service_rate'
              ? `${Number(v ?? 0).toFixed(1)}%`
              : `${Number(v ?? 0).toFixed(2)} min`,
            STRATEGY_LABELS[String(name)] ?? String(name),
          ]}
        />
        <Legend wrapperStyle={{ paddingTop: 12, fontSize: 12 }} formatter={(s) => STRATEGY_LABELS[s] ?? s} />
        {CORE.map((s) => (
          <Bar key={s} dataKey={s} fill={STRATEGY_COLORS[s]} radius={[1, 1, 0, 0]} isAnimationActive={false}>
            <ErrorBar dataKey={`${s}_err`} width={4} strokeWidth={1.25} stroke="#EAE5D9" direction="y" zIndex={600} />
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
