import React from 'react';
import { Info } from 'lucide-react';

// ── Section heading (editorial, no decorative eyebrow pill) ──────────────────
export function SectionHeading({
  children,
  sub,
  action,
}: {
  children: React.ReactNode;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 border-b border-[var(--rb-line)] mb-4">
      <div className="min-w-0">
        <h2 className="text-[15px] font-medium tracking-[-0.01em] text-[#EAE5D9]">
          {children}
        </h2>
        {sub && (
          <p className="text-[13px] text-[#8C8678] mt-1 leading-snug max-w-2xl">
            {sub}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// ── Editorial Page Title ──────────────────────────────────────────────────────
export function PageHeader({
  title,
  summary,
  meta,
  action,
}: {
  title: string;
  summary?: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--rb-line)] mb-8">
      <div className="min-w-0">
        <h1 className="font-display text-[38px] md:text-[46px] leading-[1.02] text-[#EAE5D9]">
          {title}
        </h1>
        {summary && (
          <p className="text-[14px] text-[#B3AC9E] mt-2.5 max-w-[60ch] leading-relaxed">
            {summary}
          </p>
        )}
      </div>
      {(meta || action) && (
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {meta && (
            <div className="font-mono text-[12px] text-[#8C8678] tabular-nums">
              {meta}
            </div>
          )}
          {action}
        </div>
      )}
    </header>
  );
}

// ── Loading spinner ───────────────────────────────────────────────────────────
export function Spinner({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="animate-spin text-current shrink-0"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" strokeOpacity="0.2" />
      <path
        d="M12 2a10 10 0 0 1 10 10"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────
export function EmptyState({
  message,
  sub,
  action,
}: {
  message: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-16 border-y border-[var(--rb-line)] flex flex-col items-start gap-3">
      <p className="font-display text-[28px] text-[#EAE5D9] leading-tight">{message}</p>
      {sub && <p className="text-[14px] text-[#8C8678] max-w-md leading-relaxed">{sub}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ── Error box ─────────────────────────────────────────────────────────────────
export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="border-l-2 border-[#C85A44] bg-[#C85A44]/10 px-4 py-3 text-[13px] text-[#EAE5D9]">
      <span className="font-mono text-[#E28A78] mr-2">Error</span>
      {message}
    </div>
  );
}

// ── Strategy mark (quiet inline swatch + code, no pill box) ───────────────────
export function StrategyMark({ code, label }: { code: string; label?: string }) {
  const colors: Record<string, string> = {
    B0: '#8C8678',
    B1: '#C85A44',
    B2: '#6E8CA8',
    P: '#D69A36',
  };
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className="strategy-dot" style={{ backgroundColor: colors[code] ?? '#8C8678' }} />
      <span className="font-mono text-[12px] font-medium text-[#EAE5D9]">{code}</span>
      {label && <span className="text-[13px] text-[#B3AC9E]">{label}</span>}
    </span>
  );
}

// ── Inline Ledger Row ─────────────────────────────────────────────────────────
export function LedgerRow({
  label,
  value,
  sub,
  highlight,
  tooltip,
}: {
  label: string;
  value: string | number | null;
  sub?: string;
  highlight?: boolean;
  tooltip?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[var(--rb-line)] last:border-b-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[13px] text-[#B3AC9E]">{label}</span>
        {tooltip && (
          <span className="group relative inline-flex">
            <Info size={13} className="text-[#8C8678] cursor-help" />
            <span className="pointer-events-none absolute z-50 bottom-full left-0 mb-2 w-60 p-2.5 bg-[#252420] border border-[var(--rb-line-strong)] text-[12px] leading-snug text-[#EAE5D9] hidden group-hover:block shadow-xl">
              {tooltip}
            </span>
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-1.5 shrink-0">
        <span
          className={`font-mono text-[14px] tabular-nums ${
            highlight ? 'text-[#D69A36] font-medium' : 'text-[#EAE5D9]'
          }`}
        >
          {value === null || value === undefined ? '—' : value}
        </span>
        {sub && <span className="font-mono text-[12px] text-[#8C8678]">{sub}</span>}
      </div>
    </div>
  );
}

// ── Note / quiet ruled margin note ────────────────────────────────────────────
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[13px] text-[#B3AC9E] leading-relaxed pl-3.5 border-l border-[#D69A36]/60">
      {children}
    </div>
  );
}

// ── Underline Tabs ────────────────────────────────────────────────────────────
interface TabsProps {
  tabs: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className="flex flex-wrap gap-6 border-b border-[var(--rb-line)]">
      {tabs.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`pb-3 text-[13px] border-b-2 transition-colors duration-150 -mb-px cursor-pointer ${
              isActive
                ? 'border-[#D69A36] text-[#EAE5D9] font-medium'
                : 'border-transparent text-[#8C8678] hover:text-[#EAE5D9]'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Select ────────────────────────────────────────────────────────────────────
interface SelectProps {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  label?: string;
  className?: string;
}

export function Select({ value, onChange, options, label, className = '' }: SelectProps) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      {label && <span className="label">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rb-select w-full cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#1E1D1A] text-[#EAE5D9]">
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ── Range slider (generous gap so label and value never collide) ──────────────
interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
  className?: string;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  className = '',
}: SliderProps) {
  return (
    <div className={`flex flex-col gap-2 min-w-0 ${className}`}>
      <div className="flex items-baseline justify-between gap-4">
        <span className="label truncate">{label}</span>
        <span className="font-mono text-[12px] text-[#D69A36] tabular-nums whitespace-nowrap shrink-0">
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rb-range"
      />
      {hint && <span className="text-[12px] text-[#8C8678] leading-snug">{hint}</span>}
    </div>
  );
}
