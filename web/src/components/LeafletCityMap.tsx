import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  MapContainer,
  Rectangle,
  Polyline,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Play, Pause } from 'lucide-react';
import { ROLE_COLORS, STRATEGY_COLORS } from '../types';
import type { CityInfo, DecisionWindow } from '../types';

export type ColorMode = 'risk' | 'demand' | 'idle' | 'incoming' | 'eff_supply' | 'role';

interface LeafletCityMapProps {
  city: CityInfo;
  decisions: DecisionWindow[];
  strategy: string;
  windowIndex: number;
  onWindowChange?: (idx: number) => void;
  decisionInterval?: number;
  compact?: boolean;
  defaultMode?: ColorMode;
}

const COLOR_MODES: { id: ColorMode; label: string }[] = [
  { id: 'risk', label: 'Shortage risk' },
  { id: 'demand', label: 'Forecast demand' },
  { id: 'eff_supply', label: 'Effective supply' },
  { id: 'idle', label: 'Idle drivers' },
  { id: 'incoming', label: 'En route' },
  { id: 'role', label: 'Land use' },
];

const CELL_SIZE = 100;

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

// Perceptual warm-charcoal -> amber -> cream-gold ramp
function seqColor(value: number, max: number): { fill: string; darkText: boolean } {
  const t = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  let r: number, g: number, b: number;
  if (t < 0.5) {
    const u = t * 2;
    r = Math.round(lerp(37, 138, u));
    g = Math.round(lerp(36, 98, u));
    b = Math.round(lerp(32, 39, u));
  } else {
    const u = (t - 0.5) * 2;
    r = Math.round(lerp(138, 226, u));
    g = Math.round(lerp(98, 178, u));
    b = Math.round(lerp(39, 98, u));
  }
  return { fill: `rgb(${r},${g},${b})`, darkText: t > 0.72 };
}

function riskPalette(risk: number): { fill: string; darkText: boolean } {
  if (risk < 0.3) return { fill: '#3B5440', darkText: false };  // deep muted sage
  if (risk < 0.6) return { fill: '#8F6726', darkText: false };  // muted saffron-ochre
  return { fill: '#993D2D', darkText: false };                  // deep terracotta
}

function getZoneStyle(
  idx: number,
  mode: ColorMode,
  decision: DecisionWindow | null,
  city: CityInfo,
): { fill: string; darkText: boolean } {
  if (mode === 'role') {
    const role = city.role_of[idx];
    return { fill: ROLE_COLORS[role] ?? '#45433D', darkText: false };
  }
  if (!decision) return { fill: '#252420', darkText: false };

  const maxForecast = Math.max(...(decision.forecast.map((v) => v ?? 0)), 1);
  const maxIdle = Math.max(...decision.idle, 1);
  const maxIncoming = Math.max(...decision.incoming, 1);
  const maxEff = Math.max(...(decision.eff_supply.map((v) => v ?? 0)), 1);

  if (mode === 'risk') return riskPalette(decision.risk[idx] ?? 0);
  if (mode === 'demand') return seqColor(decision.forecast[idx] ?? 0, maxForecast);
  if (mode === 'idle') return seqColor(decision.idle[idx], maxIdle);
  if (mode === 'incoming') return seqColor(decision.incoming[idx], maxIncoming);
  if (mode === 'eff_supply') return seqColor(decision.eff_supply[idx] ?? 0, maxEff);
  return { fill: '#252420', darkText: false };
}

function metricValue(idx: number, mode: ColorMode, d: DecisionWindow): string {
  switch (mode) {
    case 'demand':
      return `${(d.forecast[idx] ?? 0).toFixed(1)}`;
    case 'risk':
      return `${((d.risk[idx] ?? 0) * 100).toFixed(0)}%`;
    case 'idle':
      return `${d.idle[idx]}`;
    case 'incoming':
      return `${d.incoming[idx]}`;
    case 'eff_supply':
      return `${(d.eff_supply[idx] ?? 0).toFixed(1)}`;
    default:
      return '';
  }
}

function metricUnit(mode: ColorMode): string {
  switch (mode) {
    case 'demand':
      return 'req forecast';
    case 'risk':
      return 'shortage p';
    case 'idle':
      return 'idle drivers';
    case 'incoming':
      return 'en route';
    case 'eff_supply':
      return 'eff. supply';
    default:
      return '';
  }
}

// ── Bounds controller ──────────────────────────────────────────────────────
function MapController({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap();

  useEffect(() => {
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(bounds, {
        paddingTopLeft: [18, 18],
        paddingBottomRight: [18, 32],
        maxZoom: 2.2,
      });
    };
    fit();
    const t1 = setTimeout(fit, 100);
    const t2 = setTimeout(fit, 300);
    window.addEventListener('resize', fit);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', fit);
    };
  }, [map, bounds]);

  return null;
}

// ── Crisp directional arrowhead marker ─────────────────────────────────────
function ArrowHead({
  from,
  to,
  color,
}: {
  from: [number, number];
  to: [number, number];
  color: string;
}) {
  const map = useMap();
  const arrowRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    const dy = to[0] - from[0];
    const dx = to[1] - from[1];
    const angle = (Math.atan2(dx, dy) * 180) / Math.PI;
    // Place arrowhead neatly at the edge of the destination cell border
    const headLat = to[0];
    const headLng = to[1];

    const icon = L.divIcon({
      html: `<svg width="14" height="14" viewBox="0 0 14 14" style="transform: rotate(${angle}deg); pointer-events: none;">
        <path d="M7,1 L12.5,12 L7,9.2 L1.5,12 Z" fill="${color}" stroke="#141412" stroke-width="1.2"/>
      </svg>`,
      className: '',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });

    const marker = L.marker([headLat, headLng], { icon, interactive: false, zIndexOffset: 850 });
    marker.addTo(map);
    arrowRef.current = marker;

    return () => {
      if (arrowRef.current) map.removeLayer(arrowRef.current);
    };
  }, [map, from, to, color]);

  return null;
}

export default function LeafletCityMap({
  city,
  decisions,
  strategy,
  windowIndex,
  onWindowChange,
  decisionInterval = 15,
  compact = false,
  defaultMode = 'risk',
}: LeafletCityMapProps) {
  const [colorMode, setColorMode] = useState<ColorMode>(defaultMode);
  const [showMoves, setShowMoves] = useState(true);
  const [playing, setPlaying] = useState(false);

  const decision = decisions[windowIndex] ?? null;

  // Auto-select highest-risk zone when entering non-compact explorer
  const highestRiskZone = useMemo(() => {
    if (!decision || decision.risk.length === 0) return 0;
    let bestIdx = 0;
    let bestVal = -1;
    decision.risk.forEach((v, i) => {
      if ((v ?? -1) > bestVal) {
        bestVal = v ?? -1;
        bestIdx = i;
      }
    });
    return bestIdx;
  }, [decision]);

  const [selectedZone, setSelectedZone] = useState<number | null>(null);
  const inspectedIdx = selectedZone !== null && selectedZone < city.n_zones ? selectedZone : highestRiskZone;

  // Optional window playback
  useEffect(() => {
    if (!playing || !onWindowChange || decisions.length <= 1) return;
    const id = window.setInterval(() => {
      onWindowChange((windowIndex + 1) % decisions.length);
    }, 1500);
    return () => window.clearInterval(id);
  }, [playing, windowIndex, decisions.length, onWindowChange]);

  const rows = city.rows;
  const cols = city.cols;
  const totalHeight = rows * CELL_SIZE;
  const totalWidth = cols * CELL_SIZE;

  const bounds = useMemo(
    () => L.latLngBounds([0, 0], [totalHeight, totalWidth]),
    [totalHeight, totalWidth],
  );
  const maxBounds = useMemo(
    () =>
      L.latLngBounds(
        [-CELL_SIZE * 0.2, -CELL_SIZE * 0.2],
        [totalHeight + CELL_SIZE * 0.2, totalWidth + CELL_SIZE * 0.2],
      ),
    [totalHeight, totalWidth],
  );

  const zoneBounds = (row: number, col: number): L.LatLngBoundsExpression => [
    [(rows - row - 1) * CELL_SIZE + 2, col * CELL_SIZE + 2],
    [(rows - row) * CELL_SIZE - 2, (col + 1) * CELL_SIZE - 2],
  ];

  // Aggregate parallel moves and trim endpoints so lines bridge cell borders
  // without crossing over centered zone numbers.
  const moveLines = useMemo(() => {
    if (!decision || !showMoves) return [];
    const grouped = new Map<string, { src: number; dst: number; count: number; totalNet: number }>();
    for (const mv of decision.moves) {
      if (!mv.accepted) continue;
      const key = `${mv.src}-${mv.dst}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalNet += mv.net_benefit ?? 0;
      } else {
        grouped.set(key, { src: mv.src, dst: mv.dst, count: 1, totalNet: mv.net_benefit ?? 0 });
      }
    }
    return Array.from(grouped.values()).map((g) => {
      const [sr, sc] = city.rc[g.src];
      const [dr, dc] = city.rc[g.dst];
      const sLat = (rows - sr - 0.5) * CELL_SIZE;
      const sLng = (sc + 0.5) * CELL_SIZE;
      const dLat = (rows - dr - 0.5) * CELL_SIZE;
      const dLng = (dc + 0.5) * CELL_SIZE;
      const dY = dLat - sLat;
      const dX = dLng - sLng;
      const dist = Math.hypot(dY, dX) || 1;
      // Leave clear margin around each cell center text (radius ~34 units)
      const margin = Math.min(36, dist * 0.34);
      const from: [number, number] = [sLat + (dY / dist) * margin, sLng + (dX / dist) * margin];
      const to: [number, number] = [dLat - (dY / dist) * margin, dLng - (dX / dist) * margin];
      return { ...g, from, to };
    });
  }, [decision, showMoves, city.rc, rows]);

  const acceptedCount = decision ? decision.moves.filter((m) => m.accepted).length : 0;
  const arrowColor = strategy === 'P' ? '#EAE5D9' : STRATEGY_COLORS[strategy] ?? '#EAE5D9';
  const mapHeight = compact ? 450 : 540;

  const zoneMovesOut = decision?.moves.filter((m) => m.accepted && m.src === inspectedIdx) ?? [];
  const zoneMovesIn = decision?.moves.filter((m) => m.accepted && m.dst === inspectedIdx) ?? [];

  const MapStage = (
    <div className="flex flex-col min-w-0">
      {/* Inline Layer & Move Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[var(--rb-line)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {(compact ? COLOR_MODES.slice(0, 3) : COLOR_MODES).map((m) => {
            const active = colorMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setColorMode(m.id)}
                className={`text-[12px] font-mono pb-1 border-b transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#EAE5D9] border-[#D69A36]'
                    : 'text-[#8C8678] border-transparent hover:text-[#EAE5D9]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 text-[12px] font-mono text-[#B3AC9E] cursor-pointer select-none whitespace-nowrap">
          <input
            type="checkbox"
            checked={showMoves}
            onChange={(e) => setShowMoves(e.target.checked)}
            className="accent-[#D69A36] cursor-pointer"
          />
          <span>Flows ({acceptedCount})</span>
        </label>
      </div>

      {/* Cartographic Frame */}
      <div
        className="relative w-full border border-[var(--rb-line)] bg-[#141412] overflow-hidden"
        style={{ height: mapHeight }}
      >
        <MapContainer
          key={`map-${city.n_zones}-${rows}-${cols}-${compact ? 'c' : 'f'}`}
          crs={L.CRS.Simple}
          bounds={bounds}
          maxBounds={maxBounds}
          maxBoundsViscosity={0.85}
          minZoom={-1.5}
          maxZoom={4}
          zoomSnap={0.05}
          zoomDelta={0.25}
          style={{ height: '100%', width: '100%', background: '#141412' }}
          attributionControl={false}
        >
          <MapController bounds={bounds} />

          {city.rc.map(([row, col], idx) => {
            const { fill, darkText } = getZoneStyle(idx, colorMode, decision, city);
            const isSelected = !compact && inspectedIdx === idx;
            const isSevere = decision && (decision.risk[idx] ?? 0) >= 0.6 && colorMode === 'risk';
            const textColor = darkText ? '#141412' : '#EAE5D9';
            const subColor = darkText ? 'rgba(20,20,18,0.68)' : 'rgba(234,229,217,0.72)';

            return (
              <Rectangle
                key={`z-${idx}-${colorMode}-${windowIndex}`}
                bounds={zoneBounds(row, col)}
                pathOptions={{
                  color: isSelected
                    ? '#EAE5D9'
                    : isSevere
                      ? '#E89B8B'
                      : 'rgba(20,20,18,0.85)',
                  weight: isSelected ? 2.5 : isSevere ? 1.5 : 1,
                  fillColor: fill,
                  fillOpacity: isSelected ? 1 : 0.92,
                }}
                eventHandlers={{
                  click: () => setSelectedZone(idx),
                }}
              >
                <Tooltip direction="center" permanent className="zone-tooltip-transparent">
                  <div
                    style={{
                      textAlign: 'center',
                      lineHeight: 1.18,
                      pointerEvents: 'none',
                      width: compact ? 74 : 88,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: compact ? 10 : 11,
                        fontWeight: 600,
                        color: subColor,
                        letterSpacing: '0.06em',
                      }}
                    >
                      {city.ids[idx]}
                    </div>

                    {decision && colorMode !== 'role' ? (
                      <div
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: compact ? 15 : 17,
                          fontWeight: 600,
                          color: textColor,
                          marginTop: 2,
                        }}
                      >
                        {metricValue(idx, colorMode, decision)}
                      </div>
                    ) : (
                      <div
                        style={{
                          fontFamily: "'Geist', sans-serif",
                          fontSize: 12,
                          fontWeight: 500,
                          color: textColor,
                          textTransform: 'capitalize',
                          marginTop: 3,
                        }}
                      >
                        {city.role_of[idx]}
                      </div>
                    )}

                    {decision && (
                      <div
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 9.5,
                          color: subColor,
                          marginTop: 3,
                          letterSpacing: '0.02em',
                        }}
                      >
                        {decision.idle[idx]}i
                        {decision.incoming[idx] > 0 ? ` +${decision.incoming[idx]}` : ''}
                      </div>
                    )}
                  </div>
                </Tooltip>
              </Rectangle>
            );
          })}

          {moveLines.map((ln, i) => (
            <React.Fragment key={`mv-${i}-${windowIndex}`}>
              {/* Subtle dark casing keeps flow readable over borders */}
              <Polyline
                positions={[ln.from, ln.to]}
                pathOptions={{
                  color: '#141412',
                  weight: Math.min(6, 3.2 + ln.count * 0.7),
                  opacity: 0.75,
                }}
                interactive={false}
              />
              <Polyline
                positions={[ln.from, ln.to]}
                pathOptions={{
                  color: arrowColor,
                  weight: Math.min(3.5, 1.8 + ln.count * 0.6),
                  opacity: 0.95,
                }}
                interactive={false}
              />
              <ArrowHead from={ln.from} to={ln.to} color={arrowColor} />
            </React.Fragment>
          ))}
        </MapContainer>

        {/* Quiet corner coordinate tag */}
        <div className="pointer-events-none absolute bottom-2 right-2.5 z-[400] font-mono text-[10px] tracking-[0.03em] text-[#B3AC9E] bg-[#141412]/90 border border-[var(--rb-line)] px-2 py-0.5">
          Synthetic {city.rows}×{city.cols} · CRS.Simple
          <span className="hidden sm:inline"> · not real geography</span>
        </div>
      </div>

      {/* Bottom Legend & Playback Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 text-[12px] text-[#8C8678]">
        {colorMode === 'risk' ? (
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#3B5440]" /> Low (&lt;30%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#8F6726]" /> Moderate (30–60%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#993D2D]" /> High (&gt;60%)
            </span>
            <span className="font-mono text-[11px] text-[#8C8678]">Cell: id / value / idle (+en route)</span>
          </div>
        ) : colorMode === 'role' ? (
          <div className="flex flex-wrap items-center gap-4">
            {Object.entries(ROLE_COLORS).map(([role, color]) => (
              <span key={role} className="inline-flex items-center gap-1.5 capitalize">
                <span className="w-2.5 h-2.5" style={{ backgroundColor: color }} /> {role}
              </span>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span>Low</span>
            <span
              className="w-28 h-2"
              style={{
                background: 'linear-gradient(90deg, #252420 0%, #8A6227 50%, #E2B262 100%)',
              }}
            />
            <span>High ({metricUnit(colorMode)})</span>
          </div>
        )}

        {onWindowChange && decisions.length > 1 && (
          <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#B3AC9E]">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[var(--rb-line-strong)] text-[#EAE5D9] hover:border-[#D69A36] hover:text-[#D69A36] transition-colors cursor-pointer"
            >
              {playing ? <Pause size={11} /> : <Play size={11} />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
            <span>
              W{windowIndex} · t={decision ? decision.t : windowIndex * decisionInterval}–
              {(decision ? decision.t : windowIndex * decisionInterval) + decisionInterval}m
            </span>
          </div>
        )}
      </div>
    </div>
  );

  if (compact) return MapStage;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-8 items-start">
      {MapStage}

      {/* Right Docked Zone Inspector (always populated with highest-risk or selected zone) */}
      <aside className="border-t lg:border-t-0 lg:border-l border-[var(--rb-line)] pt-6 lg:pt-0 lg:pl-7 flex flex-col gap-5">
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[var(--rb-line)]">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5"
                style={{ backgroundColor: ROLE_COLORS[city.role_of[inspectedIdx]] ?? '#45433D' }}
              />
              <span className="font-mono text-[20px] font-medium text-[#EAE5D9]">
                {city.ids[inspectedIdx]}
              </span>
            </div>
            <div className="text-[12px] text-[#8C8678] mt-1 capitalize">
              {city.role_of[inspectedIdx]} zone · row {city.rc[inspectedIdx][0]}, col {city.rc[inspectedIdx][1]}
            </div>
          </div>
          {selectedZone === null && (
            <span className="font-mono text-[10px] text-[#D69A36] uppercase tracking-[0.06em]">
              Peak risk
            </span>
          )}
        </div>

        {decision ? (
          <>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-[#8C8678]">Shortage probability</span>
                <span
                  className="font-mono text-[26px] font-medium tabular-nums"
                  style={{
                    color:
                      (decision.risk[inspectedIdx] ?? 0) >= 0.6
                        ? '#D97B68'
                        : (decision.risk[inspectedIdx] ?? 0) >= 0.3
                          ? '#D69A36'
                          : '#7FA682',
                  }}
                >
                  {((decision.risk[inspectedIdx] ?? 0) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-1 bg-[#252420] mt-2">
                <div
                  className="h-full transition-[width] duration-300"
                  style={{
                    width: `${Math.min(100, (decision.risk[inspectedIdx] ?? 0) * 100)}%`,
                    backgroundColor:
                      (decision.risk[inspectedIdx] ?? 0) >= 0.6
                        ? '#C85A44'
                        : (decision.risk[inspectedIdx] ?? 0) >= 0.3
                          ? '#D69A36'
                          : '#7FA682',
                  }}
                />
              </div>
            </div>

            <div className="flex flex-col text-[13px]">
              {(
                [
                  ['Forecast demand', `${(decision.forecast[inspectedIdx] ?? 0).toFixed(2)} req`],
                  ['Actual demand', `${(decision.actual[inspectedIdx] ?? 0).toFixed(0)} req`],
                  ['Idle drivers', decision.idle[inspectedIdx]],
                  ['Incoming (en route)', decision.incoming[inspectedIdx]],
                  ['Effective supply', (decision.eff_supply[inspectedIdx] ?? 0).toFixed(2)],
                  ['Base demand weight', `${(city.base_weight[inspectedIdx] ?? 1).toFixed(2)}×`],
                  ['Moves out / in', `${decision.moves_out[inspectedIdx]} / ${decision.moves_in[inspectedIdx]}`],
                ] as [string, string | number][]
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between py-2 border-b border-[var(--rb-line)] last:border-b-0"
                >
                  <span className="text-[#8C8678]">{label}</span>
                  <span className="font-mono text-[#EAE5D9] tabular-nums">{val}</span>
                </div>
              ))}
            </div>

            {/* Moves touching this zone */}
            {(zoneMovesIn.length > 0 || zoneMovesOut.length > 0) && (
              <div className="pt-2 border-t border-[var(--rb-line)]">
                <div className="text-[12px] text-[#B3AC9E] font-medium mb-2">
                  Window repositioning activity
                </div>
                <div className="flex flex-col gap-1.5 font-mono text-[11px]">
                  {zoneMovesIn.slice(0, 4).map((mv, i) => (
                    <div key={`in-${i}`} className="flex justify-between text-[#EAE5D9]">
                      <span className="text-[#B3AC9E]">
                        {mv.src_id} → <span className="text-[#D69A36]">{mv.dst_id}</span>
                      </span>
                      <span className="text-[#8C8678]">
                        {mv.dist_km.toFixed(1)} km
                        {mv.net_benefit !== null ? ` · +₹${mv.net_benefit.toFixed(0)}` : ''}
                      </span>
                    </div>
                  ))}
                  {zoneMovesOut.slice(0, 4).map((mv, i) => (
                    <div key={`out-${i}`} className="flex justify-between text-[#EAE5D9]">
                      <span className="text-[#B3AC9E]">
                        <span className="text-[#C85A44]">{mv.src_id}</span> → {mv.dst_id}
                      </span>
                      <span className="text-[#8C8678]">
                        {mv.dist_km.toFixed(1)} km
                        {mv.net_benefit !== null ? ` · +₹${mv.net_benefit.toFixed(0)}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[12px] text-[#8C8678] leading-snug">
              Click any cell on the grid to switch zone inspection.
            </p>
          </>
        ) : (
          <p className="text-[13px] text-[#8C8678]">No decision data for this window.</p>
        )}
      </aside>
    </div>
  );
}
