'use client';

// Redesign 2026-12-29 (Pearl): the Order Status card. Same shell as DocumentCard (pearl
// tile, initials avatar, amount band at the foot) with a stage panel in the middle —
// "Step 4 of 11 · PO Fulfilment", the sub-stage and the progress bar — so staff can read
// where an order is without opening it. Data and click behaviour unchanged.

import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, Calendar, Package } from 'lucide-react';
import WorkflowStatusBadge from '@/components/features/workflow/WorkflowStatusBadge';
import WorkflowSubStage from '@/components/features/workflow/WorkflowSubStage';
import { WORKFLOW_STAGES, getStageMeta, workflowSourceLabel } from '@/lib/workflow/workflowConstants';
import { formatAmountOrDash } from '@/lib/priceUtils';
import { formatDateSlashed } from '@/lib/dateUtils';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';
import { cn } from '@/lib/utils';

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.standard, ease: EASE_PREMIUM } },
};

const MAX_ITEMS = 2;

export function initialsOf(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Segmented bar, one segment per stage: done green, current cocoa, upcoming pearl. */
export function StageProgress({ stageKey, className }) {
  const step = getStageMeta(stageKey)?.stepNumber ?? 0;
  return (
    <div
      className={cn('flex items-center gap-[3px]', className)}
      role="img"
      aria-label={`Stage ${Math.min(step, WORKFLOW_STAGES.length)} of ${WORKFLOW_STAGES.length}`}
    >
      {WORKFLOW_STAGES.map((s) => (
        <span
          key={s.key}
          className={cn(
            'h-1.5 flex-1 rounded-full',
            s.stepNumber < step ? 'bg-[#2FA265]' : s.stepNumber === step ? 'bg-primary' : 'bg-[#EAE2DE]',
          )}
        />
      ))}
    </div>
  );
}

/** "Step 4 of 11" / "Completed" / "Cancelled" — the stage line used by the card and the sheet. */
export function StageLine({ stageKey }) {
  const meta = getStageMeta(stageKey);
  if (!meta) return null;
  const isCancelled = meta.key === 'cancelled';
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      {meta.stepNumber > 0 && !meta.isEnd && (
        <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground tabular-nums">
          Step {meta.stepNumber}/{WORKFLOW_STAGES.length}
        </span>
      )}
      <span className={cn('min-w-0 truncate text-sm font-semibold', isCancelled ? 'text-[#86352E]' : meta.done ? 'text-[#145C37]' : 'text-foreground')}>
        {meta.label}
      </span>
    </span>
  );
}

export default function WorkflowOrderListItem({ order, onSelect }) {
  const reduceMotion = useReducedMotion();
  const items = [...(order.items ?? [])].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  const shown = items.slice(0, MAX_ITEMS);
  const extra = items.length - shown.length;
  const customer = order.customer?.name || '—';
  const delayed = !!order.sub_stage?.delayed;

  return (
    <motion.div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className="app-tile group flex w-full cursor-pointer flex-col overflow-hidden rounded-3xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      variants={reduceMotion ? undefined : itemVariants}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
      transition={{ duration: DURATION.micro, ease: EASE_PREMIUM }}
    >
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold tracking-tight text-primary">
              {order.erp_document_no || workflowSourceLabel(order)}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {order.erp_document_no ? workflowSourceLabel(order) : 'Not in OrnaVerse yet'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <WorkflowStatusBadge status={order.status} />
            {delayed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FAE6E3] px-2 py-0.5 text-[10px] font-semibold text-[#86352E]">
                <AlertTriangle size={10} aria-hidden="true" /> Delayed
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide">
            {initialsOf(order.customer?.name)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[15px] font-semibold leading-tight text-foreground" title={customer}>{customer}</span>
            {order.created_at && (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar size={11} aria-hidden="true" />
                {formatDateSlashed(order.created_at)}
              </span>
            )}
          </div>
        </div>

        {shown.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {shown.map((item, i) => (
              <li key={`${item.sku}-${i}`} className="flex min-w-0 items-start gap-2 text-[13px]">
                <Package size={13} className="mt-0.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-foreground/85" title={item.title || item.sku}>{item.title || item.sku}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {[item.sku, `Qty ${item.quantity ?? 1}`].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </li>
            ))}
            {extra > 0 && (
              <li className="pl-[21px] text-[11px] font-medium text-primary/80">+{extra} more item{extra > 1 ? 's' : ''}</li>
            )}
          </ul>
        )}

        <div className={cn(
          'mt-auto flex flex-col gap-2 rounded-2xl p-3',
          delayed ? 'bg-[#FDF3F1] shadow-[inset_0_0_0_1px_#F0CFCB]' : 'bg-[#FBF8F6] shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
        )}>
          <StageLine stageKey={order.current_step} />
          <WorkflowSubStage subStage={order.sub_stage} />
          <StageProgress stageKey={order.current_step} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-(--pearl-edge) bg-[#FBF8F6] px-4 py-3 transition-colors group-hover:bg-[#FDF8EF]">
        <span className="text-xs text-muted-foreground">Order value</span>
        <span className="text-lg font-semibold tabular-nums text-primary">
          {formatAmountOrDash(order.financials?.total ?? order.total_amount)}
        </span>
      </div>
    </motion.div>
  );
}
