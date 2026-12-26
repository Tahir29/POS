'use client';

// Redesign 2026-12-26: the order and invoice list card. Document number and status
// on top, the customer (initials avatar, name, date) as the main line, optional chips
// and a small meta line, and the amount in a soft band at the foot. Tap anywhere to
// open the document's side sheet, same as the old ListItemCard.

import { motion, useReducedMotion } from 'motion/react';
import { Calendar } from 'lucide-react';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';
import { formatDateSlashed } from '@/lib/dateUtils';

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.standard, ease: EASE_PREMIUM } },
};

function initials(name) {
  // Letters/digits only, so a name like "-- Laxman nagar road" reads "LR", not "-R".
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/**
 * @param {{
 *   onSelect: () => void, docNo: string, status?: React.ReactNode,
 *   customerName?: string|null, date?: string|null,
 *   chips?: React.ReactNode, meta?: { icon: any, text: React.ReactNode }[],
 *   amountLabel?: string, amount?: number|null,
 * }} props
 */
export default function DocumentCard({
  onSelect, docNo, status, customerName, date, chips, meta = [], amountLabel = 'Amount', amount,
}) {
  const reduceMotion = useReducedMotion();
  const metaItems = meta.filter((m) => m && m.text);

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
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-bold tracking-tight text-primary">{docNo}</span>
          {status}
        </div>

        <div className="flex items-center gap-3">
          <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide">
            {initials(customerName)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[15px] font-semibold leading-tight text-foreground">
              {customerName || '—'}
            </span>
            {date && (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar size={11} aria-hidden="true" />
                {formatDateSlashed(date)}
              </span>
            )}
          </div>
        </div>

        {chips && <div className="flex flex-wrap items-center gap-1.5">{chips}</div>}

        {metaItems.length > 0 && (
          <div className="flex flex-col gap-1 text-xs text-muted-foreground">
            {metaItems.map(({ icon: Icon, text }, i) => (
              <span key={i} className="flex min-w-0 items-center gap-1.5">
                <Icon size={12} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
                <span className="truncate">{text}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {amount != null && (
        <div className="flex items-center justify-between gap-3 border-t border-(--pearl-edge) bg-[#FBF8F6] px-4 py-3 transition-colors group-hover:bg-[#FDF8EF]">
          <span className="text-xs text-muted-foreground">{amountLabel}</span>
          <span className="text-lg font-semibold tabular-nums text-primary">
            ₹{Number(amount).toLocaleString('en-IN')}
          </span>
        </div>
      )}
    </motion.div>
  );
}
