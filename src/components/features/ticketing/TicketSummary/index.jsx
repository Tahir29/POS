'use client';

import { useMemo } from 'react';
import { Hourglass, IndianRupee, Receipt, TrendingUp } from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getTicketOrderStates } from '@/services/ticketingService';
import { formatAmountOrDash } from '@/lib/priceUtils';
import { QUERY_KEYS } from '@/constants/queryKeys';
import { TICKET_STATUS } from '@/lib/ticketing/constants';

function Tile({ icon: Icon, label, value, hint, emphasis }) {
  return (
    <div className={`flex min-w-0 items-start gap-3 rounded-2xl px-3 py-3 sm:px-4 ${emphasis
      ? 'bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]'
      : 'app-card'}`}>
      <span className={`hidden size-8 shrink-0 items-center justify-center rounded-full sm:flex ${emphasis ? 'bg-white/70 text-[#7A5524]' : 'bg-[#F6EEEC] text-primary'}`}>
        <Icon size={15} aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className={`truncate text-lg font-semibold tabular-nums sm:text-xl ${emphasis ? 'text-[#6E4A1C]' : 'text-foreground'}`}>{value}</span>
        {hint && <span className="text-[11px] leading-snug text-muted-foreground">{hint}</span>}
      </span>
    </div>
  );
}

const budgetOf = (t) => Number(t.items ? t.budget_total : (t.specs?.budget ?? t.requested_specs?.budget)) || 0;

/** Tiles for exactly the tickets the list is showing; order value uses each order's live state in OrnaVerse. */
export default function TicketSummary({ rows, range, ready }) {
  const { data: orders } = useQuery({
    queryKey: QUERY_KEYS.TICKETING.SUMMARY(range),
    queryFn: () => getTicketOrderStates(range),
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  });

  const s = useMemo(() => {
    const out = { total: rows.length, inProgress: 0, cancelled: 0, active: 0, orderCancelled: 0, unverified: 0, value: 0, pipeline: 0 };
    for (const t of rows) {
      if (t.status === TICKET_STATUS.CANCELLED) { out.cancelled += 1; continue; }
      if (!t.pos_order?.transaction_id) { out.inProgress += 1; out.pipeline += budgetOf(t); continue; }
      const live = orders?.[t.ticket_number] ?? { state: 'unverified', net: Number(t.pos_order.net_amount) || 0 };
      if (live.state === 'cancelled') { out.orderCancelled += 1; continue; }
      out.active += 1;
      out.value += live.net;
      if (live.state === 'unverified') out.unverified += 1;
    }
    return out;
  }, [rows, orders]);

  if (!ready) return null;

  const rate = s.total ? Math.round((s.active / s.total) * 100) : 0;
  const orderHint = [
    `${s.active} of ${s.total} tickets`,
    s.orderCancelled ? `${s.orderCancelled} more cancelled in OrnaVerse` : null,
    s.unverified && orders ? `${s.unverified} not verified` : null,
  ].filter(Boolean).join(' · ');

  // The counts per group are on the filter tiles below; these are the figures only this row gives.
  return (
    <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
      <Tile icon={TrendingUp} label="Converted to orders" value={`${rate}%`} hint={orderHint} />
      <Tile icon={IndianRupee} label="Order value" value={orders ? formatAmountOrDash(s.value) : '…'} hint="Live custom orders from these tickets (incl. GST)" emphasis />
      <Tile icon={Receipt} label="Average order" value={orders && s.active ? formatAmountOrDash(s.value / s.active) : '—'} hint="Per order placed (incl. GST)" />
      <Tile icon={Hourglass} label="Open pipeline" value={formatAmountOrDash(s.pipeline)} hint={`Customer budget of ${s.inProgress} ticket${s.inProgress === 1 ? '' : 's'} in progress`} />
    </div>
  );
}
