'use client';

import { Coins } from 'lucide-react';
import { useMetalRates } from '@/hooks/settings/useMetalRates';
import { cn } from '@/lib/utils';

// Redesign 2026-12-26: was a full-width beige text band; now a floating pearl card with a champagne-gold edge,
// a slow gold light sweeping across it, and one tile per karat. Styles: .rates-card / .rates-tile in globals.css.

const TICKER_CODES = ['09', '14', '18', '22', '999'];

// OrnaVerse rate codes → what staff call them. 999 is fine (24 karat) gold.
const KARAT = {
  '09':  { label: '9KT',  purity: '37.5%' },
  '14':  { label: '14KT', purity: '58.5%' },
  '18':  { label: '18KT', purity: '75%' },
  '22':  { label: '22KT', purity: '91.6%' },
  '999': { label: '24KT', purity: '99.9%' },
};

const rupees = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function RateTile({ code, rate, index }) {
  const karat = KARAT[code] ?? { label: code, purity: null };
  return (
    <div
      className="rates-tile group/tile snap-start"
      style={{ animationDelay: `${120 + index * 70}ms` }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rates-karat">{karat.label}</span>
        {karat.purity && <span className="text-[10px] font-medium tracking-wide text-muted-foreground">{karat.purity}</span>}
      </div>
      <div className="mt-1.5 flex items-baseline gap-0.5 whitespace-nowrap tabular-nums">
        <span className="text-sm font-medium text-[#8A6430]">₹</span>
        <span className="text-lg font-semibold tracking-tight text-foreground lg:text-xl">{rupees(rate)}</span>
        <span className="ml-0.5 text-xs font-medium text-muted-foreground">/g</span>
      </div>
    </div>
  );
}

function TileSkeleton() {
  return (
    <div className="rates-tile !animate-none">
      <div className="h-4 w-12 animate-pulse rounded-full bg-[#EADBC2]/60" />
      <div className="mt-2.5 h-5 w-24 animate-pulse rounded-md bg-muted" />
    </div>
  );
}

export default function MetalRatesTicker() {
  const { rates, isLoading, hasAny } = useMetalRates(TICKER_CODES);

  if (!isLoading && !hasAny) return null;

  const resolved = rates.filter((r) => r.rate != null);
  const loading = resolved.length === 0;

  return (
    <div className="px-4 pt-4 md:px-6">
      <section aria-label="Today's gold rates" className="rates-card mx-auto max-w-[1600px]">
        <div className="relative z-[1] flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center lg:gap-5">
          {/* Title */}
          <div className="flex shrink-0 items-center gap-3 lg:w-52">
            <span className="rates-coin" aria-hidden="true">
              <Coins size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold leading-tight text-foreground">Today&rsquo;s Gold Rates</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className="relative flex size-2" aria-hidden="true">
                  <span className={cn('absolute inline-flex size-full rounded-full bg-status-in-stock opacity-60', !loading && 'animate-ping')} />
                  <span className="relative inline-flex size-2 rounded-full bg-status-in-stock" />
                </span>
                {loading ? 'Fetching today’s rates…' : 'Today · per gram'}
              </p>
            </div>
          </div>

          {/* Tiles: a row on a laptop, swipeable on a phone / small tablet. */}
          <div
            className={cn(
              'flex min-w-0 flex-1 snap-x snap-mandatory gap-2.5 overflow-x-auto scrollbar-none',
              'lg:grid lg:snap-none lg:overflow-visible',
            )}
            style={{ gridTemplateColumns: `repeat(${loading ? TICKER_CODES.length : resolved.length}, minmax(0, 1fr))` }}
          >
            {loading
              ? TICKER_CODES.map((c) => <TileSkeleton key={c} />)
              : resolved.map((r, i) => <RateTile key={r.code} code={r.code} rate={r.rate} index={i} />)}
          </div>
        </div>
      </section>
    </div>
  );
}
