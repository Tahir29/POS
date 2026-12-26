'use client';

// Checkout redesign 2026-12-26: every checkout section opens with the same heading —
// a small pearl disc holding the step number (or the section icon when it has no
// number), which turns into a green tick once that step is done.

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StepBadge({ step, done = false, icon: Icon }) {
  if (done) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#E2F3E8] text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.25)]">
        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="brand-coin flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums">
      {step != null ? step : Icon ? <Icon size={13} aria-hidden="true" /> : null}
    </span>
  );
}

/**
 * @param {{ step?: number, done?: boolean, icon?: any, title: React.ReactNode, required?: boolean,
 *   meta?: React.ReactNode, action?: React.ReactNode, className?: string }} props
 */
export default function StepHeader({ step, done, icon, title, required = false, meta, action, className }) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <h2 className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-foreground">
        <StepBadge step={step} done={done} icon={icon} />
        <span className="truncate">{title}</span>
        {required && <span className="text-destructive" aria-hidden="true">*</span>}
        {meta}
      </h2>
      {action}
    </div>
  );
}
