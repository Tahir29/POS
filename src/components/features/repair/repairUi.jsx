'use client';

// Redesign 2026-12-28 (Pearl): shared looks for the repair forms — the same pick
// tiles, total band and pinned action bar as Transactions and checkout. Markup only.

import { Check } from 'lucide-react';

export const PICK_TILE = 'flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors';
export const PICK_ON = 'border-primary bg-[#F6EEEC]';
export const PICK_OFF = 'border-[var(--pearl-edge)] bg-white hover:bg-[#FBF8F6]';
export const FIELD = 'h-11 w-full rounded-xl bg-white';
export const TEXTAREA = 'rounded-xl bg-white';
export const PICK_GRID = 'grid grid-cols-1 items-start gap-2.5 md:grid-cols-2 2xl:grid-cols-3';
export const SUBMIT = 'h-12 rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-12px_rgba(90,65,63,0.7)]';

export function PickCheck({ on }) {
  return (
    <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
      on ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_#E6DCD7]'
    }`}>
      {on && <Check size={12} strokeWidth={3} aria-hidden="true" />}
    </span>
  );
}

/** Two-way choice tiles ("Head Office | Workshop", "Bought from us | Customer's own"). */
export function ChoiceTile({ on, onClick, icon: Icon, label, hint }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex min-h-12 items-center gap-2.5 rounded-2xl border p-3 text-left transition-colors ${on ? PICK_ON : PICK_OFF}`}
    >
      {Icon && (
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${on ? 'bg-primary text-primary-foreground' : 'brand-coin'}`}>
          <Icon size={14} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${on ? 'text-primary' : 'text-foreground'}`}>{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </button>
  );
}

export function SoftNote({ children, tone = 'muted' }) {
  const cls = tone === 'amber'
    ? 'bg-[#FDF6EA] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]'
    : tone === 'rose'
      ? 'bg-[#FDF3F1] text-[#86352E] shadow-[inset_0_0_0_1px_#F0CFCB]'
      : 'bg-[#FAF7F5] text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]';
  return <p className={`rounded-2xl px-4 py-3 text-sm ${cls}`}>{children}</p>;
}

export function TotalBand({ label, amount }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
      <span className="text-sm font-semibold text-[#6E4A1C]">{label}</span>
      <span className="text-lg font-semibold tabular-nums text-foreground">{amount}</span>
    </div>
  );
}

/** Submit (and total) pinned to the bottom of the screen so long lists never push them away. */
export function ActionBar({ children }) {
  return (
    <div className="glass-strong sticky bottom-3 z-10 flex flex-col gap-2.5 rounded-2xl p-3 md:flex-row md:items-center md:justify-end">
      {children}
    </div>
  );
}
