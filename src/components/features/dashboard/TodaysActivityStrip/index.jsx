'use client';

import Image from 'next/image';
import { RotateCcw, ArrowLeftRight, Gem, Coins } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

function ActivityStat({ icon: Icon, count, label }) {
  return (
    // Frosted glass tile over the photo (redesign 2026-12-26).
    <div className="flex min-w-[8.5rem] flex-1 items-center gap-3 rounded-2xl bg-white/12 px-4 py-3 ring-1 ring-white/25 backdrop-blur-md shadow-[0_1px_0_rgba(255,255,255,0.25)_inset] transition-all duration-standard ease-premium hover:-translate-y-0.5 hover:bg-white/18">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/90 text-primary shadow-sm">
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="flex flex-col">
        <span className="text-2xl font-semibold text-white tabular-nums leading-none drop-shadow-sm">{count}</span>
        <span className="mt-1 text-xs font-medium text-white/80">{label}</span>
      </div>
    </div>
  );
}

/**
 * @param {{ returns: number, exchanges: number, buybacks: number, urdPurchases: number, isLoading?: boolean }} props
 */
export default function TodaysActivityStrip({
  returns = 0, exchanges = 0, buybacks = 0, urdPurchases = 0, isLoading,
}) {
  if (isLoading) {
    return (
      <div className="app-card p-5">
        <Skeleton className="h-3 w-28 mb-3" />
        <div className="flex gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-16" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl shadow-lg">
      <Image
        src="/images/today-activity-banner.png"
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, 1024px"
        className="object-cover"
        priority
        fetchPriority="high"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/40 to-black/10" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-transparent to-transparent" aria-hidden="true" />

      <div className={cn('relative flex flex-col gap-4 px-5 py-6 sm:px-6 sm:py-7')}>
        <h2 className="text-[15px] font-semibold text-white drop-shadow-sm">Today&rsquo;s Activity</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <ActivityStat icon={RotateCcw}       count={returns}      label={returns === 1 ? 'Return' : 'Returns'} />
          <ActivityStat icon={ArrowLeftRight}  count={exchanges}    label={exchanges === 1 ? 'Exchange' : 'Exchanges'} />
          <ActivityStat icon={Gem}             count={buybacks}     label={buybacks === 1 ? 'Buyback' : 'Buybacks'} />
          <ActivityStat icon={Coins}           count={urdPurchases} label="URD Purchases" />
        </div>
      </div>
    </div>
  );
}
