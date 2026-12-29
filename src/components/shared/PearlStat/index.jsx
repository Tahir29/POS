'use client';

import { cn } from '@/lib/utils';

// Redesign 2026-12-29 (Pearl): one number tile for the summary rows on Frejun, Loss of Sale
// and CRM Deals — label, big number, a hint line and an optional cocoa coin icon.
const VALUE_TONE = {
  default: 'text-foreground',
  green: 'text-[#145C37]',
  amber: 'text-[#6F4A1B]',
  rose: 'text-[#86352E]',
  blue: 'text-[#2F4A7A]',
};

export default function PearlStat({
  label, value, hint, icon: Icon, tone = 'default', compact = false, onClick, active = false, className,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
      className={cn(
        'app-card flex min-w-0 flex-col rounded-2xl text-left',
        compact ? 'gap-1 p-3' : 'gap-2 p-4',
        onClick && 'cursor-pointer transition-shadow hover:shadow-[var(--pearl-shadow-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active && 'ring-2 ring-primary/50',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="line-clamp-2 min-w-0 pt-0.5 text-[11px] leading-tight font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
        {Icon && (
          <span className={cn('brand-coin flex shrink-0 items-center justify-center rounded-full', compact ? 'size-7' : 'size-8')} aria-hidden="true">
            <Icon size={compact ? 13 : 15} />
          </span>
        )}
      </div>
      <span className={cn('font-semibold tabular-nums tracking-tight', compact ? 'text-2xl' : 'text-3xl', VALUE_TONE[tone])}>{value}</span>
      {hint && <span className="text-xs leading-snug text-muted-foreground">{hint}</span>}
    </Tag>
  );
}
