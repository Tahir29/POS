'use client';

// Redesign 2026-12-31 (Pearl): a ticket as a card, so staff can read where it is without opening it — who it is
// waiting on, the journey stage (step x of 6 + bar), the products with their own stage, reference photos, the
// response timer and what happens next. Same shell as the Order Status card. Clicking opens the ticket, as before.

import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Ban, Calendar, CheckCircle2, FileText, Gem, Store, UserRound } from 'lucide-react';

import { ResponseBadge } from '@/components/features/ticketing/ResponseTimer';
import { initialsOf } from '@/components/features/workflow/WorkflowOrderListItem';
import { TICKET_JOURNEY, journeyStep, nextStep } from '@/lib/ticketing/journey';
import { TICKET_STATUS, ticketStatusLabel } from '@/lib/ticketing/constants';
import { TICKET_SIDE } from '@/lib/ticketing/pendingSide';
import { formatAmountOrDash } from '@/lib/priceUtils';
import { formatDateSlashed } from '@/lib/dateUtils';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';
import { cn } from '@/lib/utils';

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.standard, ease: EASE_PREMIUM } },
};

const MAX_PRODUCTS = 3;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const MAX_PHOTOS = 2;

/** Segmented bar, one segment per journey stage: done green, current cocoa, upcoming pearl. */
export function TicketJourneyBar({ step, cancelled = false, className }) {
  return (
    <div className={cn('flex items-center gap-[3px]', className)} role="img"
      aria-label={cancelled ? 'Cancelled' : `Stage ${step + 1} of ${TICKET_JOURNEY.length}`}>
      {TICKET_JOURNEY.map((s, i) => (
        <span
          key={s.key}
          className={cn(
            'h-1.5 flex-1 rounded-full',
            cancelled ? 'bg-[#EAE2DE]'
              : i < step || (i === step && step === TICKET_JOURNEY.length - 1) ? 'bg-[#2FA265]'
                : i === step ? 'bg-primary' : 'bg-[#EAE2DE]',
          )}
        />
      ))}
    </div>
  );
}

/** Who the ticket is waiting on, as a small pill. */
export function PendingPill({ side }) {
  const map = {
    [TICKET_SIDE.STORE]: { text: "Store's move", cls: 'app-chip-gold' },
    [TICKET_SIDE.CAD]: { text: 'With CAD team', cls: 'app-chip' },
    [TICKET_SIDE.ORDER_PLACED]: { text: 'Order placed', cls: 'inline-flex items-center gap-1 rounded-full bg-[#E2F3E8] px-2 py-0.5 text-[11px] font-semibold text-[#145C37]' },
    [TICKET_SIDE.CANCELLED]: { text: 'Cancelled', cls: 'inline-flex items-center gap-1 rounded-full bg-[#FAE6E3] px-2 py-0.5 text-[11px] font-semibold text-[#86352E]' },
  };
  const p = map[side];
  return p ? <span className={cn('shrink-0 whitespace-nowrap', p.cls)}>{p.text}</span> : null;
}

function Photos({ files }) {
  const photos = files.filter((f) => f && f.type !== 'application/pdf');
  const docs = files.length - photos.length;
  if (!files.length) return null;
  const shown = photos.slice(0, MAX_PHOTOS);
  const more = files.length - shown.length;
  return (
    <div className="flex items-center gap-1.5" aria-label={`${files.length} reference file${files.length > 1 ? 's' : ''}`}>
      {shown.map((f, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- served by our own file route, not a configured remote host
        <img key={`${f.id ?? f.url}-${i}`} src={f.id ? `/api/ticketing/files/${f.id}` : f.url} alt="" loading="lazy"
          className="size-11 rounded-xl object-cover shadow-[inset_0_0_0_1px_var(--pearl-edge)] ring-1 ring-(--pearl-edge)" />
      ))}
      {more > 0 && (
        <span className="flex size-11 items-center justify-center rounded-xl bg-[#FBF8F6] text-[11px] font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          {docs && !shown.length ? <FileText size={14} aria-hidden="true" /> : `+${more}`}
        </span>
      )}
    </div>
  );
}

function ProductRows({ ticket }) {
  const products = ticket.items
    ? ticket.items.map((i) => ({
      key: i.item_id,
      n: ticket.items.length > 1 ? String(i.item_id).split('-').at(-1) : null,
      category: i.requested_specs?.category,
      budget: i.requested_specs?.budget,
      design: i.latest_design_label,
      status: i.status,
    }))
    : [{
      key: ticket.ticket_number,
      category: ticket.specs?.category ?? ticket.requested_specs?.category,
      budget: ticket.specs?.budget ?? ticket.requested_specs?.budget,
      design: ticket.latest_design_label,
      status: null,
    }];
  const shown = products.slice(0, MAX_PRODUCTS);
  const extra = products.length - shown.length;
  return (
    <ul className="flex flex-col gap-1.5">
      {shown.map((p) => {
        const cancelled = p.status === TICKET_STATUS.CANCELLED;
        return (
          <li key={p.key} className="flex min-w-0 items-start gap-2 text-[13px]">
            <Gem size={13} className="mt-0.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className={cn('flex items-baseline justify-between gap-2', cancelled && 'text-muted-foreground line-through')}>
                <span className="truncate text-foreground/85">{p.n ? `${p.n}. ` : ''}{p.category ?? 'Custom piece'}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{p.budget ? `Budget ${formatAmountOrDash(p.budget)}` : ''}</span>
              </span>
              {(p.status || p.design) && (
                <span className="block truncate text-[11px] text-muted-foreground">
                  {[p.status && ticketStatusLabel(p.status), p.design && `Design ${p.design}`].filter(Boolean).join(' · ')}
                </span>
              )}
            </span>
          </li>
        );
      })}
      {extra > 0 && <li className="pl-[21px] text-[11px] font-medium text-primary/80">+{extra} more product{extra > 1 ? 's' : ''}</li>}
    </ul>
  );
}

/** @param {{ ticket: object, side: string, timing: object|null, onHold: boolean, onSelect: () => void }} props */
export default function TicketCard({ ticket, side, timing, onHold, onSelect }) {
  const reduceMotion = useReducedMotion();
  const step = journeyStep(ticket);
  const cancelled = ticket.status === TICKET_STATUS.CANCELLED;
  const placed = ticket.status === TICKET_STATUS.ORDER_PLACED;
  const next = nextStep(ticket);
  const delayed = timing && (timing.state === 'delayed' || (timing.state === 'on_hold' && timing.delayed_minutes));
  const files = ticket.items ? ticket.items.flatMap((i) => i.reference_images ?? []) : (ticket.reference_images ?? []);
  const budget = ticket.items ? ticket.budget_total : (ticket.specs?.budget ?? ticket.requested_specs?.budget);

  return (
    <motion.div
      role="link"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect?.();
        }
      }}
      aria-label={`Ticket ${ticket.ticket_number}, ${ticket.customer_name ?? ''}`}
      className={cn(
        'app-tile group flex w-full cursor-pointer flex-col overflow-hidden rounded-3xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        delayed && 'shadow-[inset_0_0_0_1px_rgba(194,97,90,0.35),var(--pearl-shadow)]',
      )}
      variants={reduceMotion ? undefined : itemVariants}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
      transition={{ duration: DURATION.micro, ease: EASE_PREMIUM }}
    >
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold tracking-tight text-primary">{ticket.ticket_number}</p>
            <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
              <Store size={11} aria-hidden="true" />
              {[ticket.store_code, ticket.items ? plural(ticket.active_item_count ?? ticket.items.length, 'product') : '1 product'].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <PendingPill side={side} />
            {timing ? <ResponseBadge timing={timing} /> : onHold && <span className="app-chip">On hold</span>}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide">
            {initialsOf(ticket.customer_name)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] font-semibold leading-tight text-foreground" title={ticket.customer_name}>{ticket.customer_name || '—'}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
              {ticket.created_at && <span className="flex items-center gap-1"><Calendar size={11} aria-hidden="true" />{formatDateSlashed(ticket.created_at)}</span>}
              {ticket.sales_person_name && <span className="flex min-w-0 items-center gap-1"><UserRound size={11} aria-hidden="true" /><span className="truncate">{ticket.sales_person_name}</span></span>}
            </span>
          </div>
          <Photos files={files} />
        </div>

        <ProductRows ticket={ticket} />

        <div className="mt-auto flex flex-col gap-2 rounded-2xl bg-[#FBF8F6] p-3 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          <div className="flex min-w-0 items-baseline justify-between gap-2">
            {cancelled ? (
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#86352E]"><Ban size={13} aria-hidden="true" /> Cancelled</span>
            ) : (
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground tabular-nums">
                  Step {step + 1}/{TICKET_JOURNEY.length}
                </span>
                <span className={cn('min-w-0 truncate text-sm font-semibold', placed ? 'text-[#145C37]' : 'text-foreground')}>
                  {TICKET_JOURNEY[step]?.label ?? ticketStatusLabel(ticket.status)}
                </span>
              </span>
            )}
          </div>
          <TicketJourneyBar step={step} cancelled={cancelled} />
          {cancelled && ticket.cancel_reason && <p className="line-clamp-2 text-xs text-muted-foreground">{ticket.cancel_reason}</p>}
          {next && (
            <p className={cn('flex items-start gap-1.5 text-xs leading-snug', next.store ? 'font-medium text-[#7A5524]' : 'text-muted-foreground')}>
              <ArrowRight size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{next.text}</span>
            </p>
          )}
          {placed && ticket.pos_order?.document_no && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-[#145C37]">
              <CheckCircle2 size={12} aria-hidden="true" /> {ticket.pos_order.document_no}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-(--pearl-edge) bg-[linear-gradient(135deg,#FDFBF8,#F8F1E6)] px-4 py-2.5">
        <span className="text-xs text-muted-foreground">{placed ? 'Order value' : 'Budget'}</span>
        <span className="text-sm font-semibold tabular-nums text-primary">
          {placed && ticket.pos_order?.net_amount != null ? formatAmountOrDash(ticket.pos_order.net_amount) : formatAmountOrDash(budget)}
        </span>
      </div>
    </motion.div>
  );
}
