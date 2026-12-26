'use client';

import { useMetalRates } from '@/hooks/settings/useMetalRates';

const KARAT_LABELS = { '09': '9K', '14': '14K', '18': '18K', '22': '22K' };
const RATE_CODES = Object.keys(KARAT_LABELS);

const money = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/g`;

export default function TodaysRateStrip() {
  const { rates, hasAny } = useMetalRates(RATE_CODES);

  // Same rule as MetalRatesTicker — never show a strip of nothing.
  if (!hasAny) return null;

  const resolved = rates.filter((r) => r.rate != null);

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-2xl bg-[linear-gradient(135deg,#FFFCF6,#F8EDDA)] px-3 py-2.5 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]">
      {resolved.map((r) => (
        <span
          key={r.code}
          className="whitespace-nowrap rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold tabular-nums text-[#6E4A1C] shadow-[0_1px_2px_rgba(138,100,48,0.12)]"
        >
          {KARAT_LABELS[r.code]}: {money(r.rate)}
        </span>
      ))}
    </div>
  );
}
