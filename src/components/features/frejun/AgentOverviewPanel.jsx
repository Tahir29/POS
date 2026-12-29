'use client';

import { useMemo } from 'react';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';
import { CustomerCard, CardHeader } from '@/components/features/buyers/buyersUi';
import { StaggerList } from '@/components/shared/StaggerList';
import { formatDateTime } from '@/lib/dateUtils';

export const formatTalkTime = (minutes) => {
  const total = Math.round(Number(minutes) || 0);
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
};

const rateTone = (rate) => (rate >= 40 ? 'bg-[#E2F3E8] text-[#145C37]' : rate >= 20 ? 'bg-[#F8EBD5] text-[#6F4A1B]' : 'bg-[#FAE6E3] text-[#86352E]');
const VIEW_BTN = 'h-9 rounded-full border-(--pearl-edge) bg-white px-4 font-semibold text-primary shadow-[var(--pearl-shadow)] hover:bg-white';

// Redesign 2026-12-29 (Pearl): agent cards on the same pearl card as calls — figures as small
// tiles, the connect rate as a coloured chip, and a pearl "View calls" button.
function Stat({ label, value, className = '' }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-[#FBF8F6] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <dt className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`truncate text-sm font-semibold tabular-nums text-foreground ${className}`}>{value}</dd>
    </div>
  );
}

/** One card per calling agent of a store: calls, talk time, answered / unanswered, direction and last call. */
export default function AgentOverviewPanel({ overview, isLoading, error, search = '', onRetry, onSelectAgent }) {
  const agents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (overview?.agents ?? []).filter((a) => !q || a.name.toLowerCase().includes(q));
  }, [overview, search]);

  if (isLoading) return <InlineLoader label="Adding up every call for each agent…" />;
  if (error) return <ErrorState title="Couldn't build the agent overview." description={error.message} onRetry={onRetry} />;
  if (!agents.length) return <EmptyState icon={Users} title="No agent calls for the selected dates." />;

  const totals = (!search.trim() && overview?.totals) || agents.reduce(
    (t, a) => ({ total: t.total + a.total, answered: t.answered + a.answered, unanswered: t.unanswered + a.unanswered, minutes: t.minutes + a.minutes }),
    { total: 0, answered: 0, unanswered: 0, minutes: 0 },
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl bg-white px-3 py-2 text-xs text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
        {agents.filter((a) => !a.untagged).length} agents · {totals.total.toLocaleString('en-IN')} calls · {totals.answered.toLocaleString('en-IN')} connected · {totals.unanswered.toLocaleString('en-IN')} not connected
        {totals.uniqueCustomers != null && ` · ${totals.uniqueCustomers.toLocaleString('en-IN')} unique customers`} · {formatTalkTime(totals.minutes)} talk time
        {overview?.truncated && ` · counted the latest ${overview.callsCounted.toLocaleString('en-IN')} of ${overview.totalCalls.toLocaleString('en-IN')} calls — pick a shorter date range for exact totals`}
      </p>

      <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {agents.map((a) => {
          const rate = a.total ? (a.answered / a.total) * 100 : 0;
          return (
            <CustomerCard
              key={a.key}
              onSelect={a.untagged ? undefined : () => onSelectAgent?.(a.key)}
              footer={(
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${rateTone(rate)}`}>{rate.toFixed(1)}% connected</span>
                  {!a.untagged && (
                    <Button type="button" variant="outline" size="sm" className={VIEW_BTN} onClick={(e) => { e.stopPropagation(); onSelectAgent?.(a.key); }}>
                      View calls
                    </Button>
                  )}
                </div>
              )}
            >
              <CardHeader name={a.name} sub={a.lastCallAt ? `Last call ${formatDateTime(a.lastCallAt)}` : null} />
              <dl className="grid grid-cols-2 gap-2">
                <Stat label="Calls" value={a.total.toLocaleString('en-IN')} />
                <Stat label="Connected" value={a.answered.toLocaleString('en-IN')} className="text-[#145C37]" />
                <Stat label="Not connected" value={a.unanswered.toLocaleString('en-IN')} className="text-[#86352E]" />
                <Stat label="Unique customers" value={(a.uniqueCustomers ?? 0).toLocaleString('en-IN')} />
                <Stat label="Incoming" value={a.incoming.toLocaleString('en-IN')} />
                <Stat label="Outgoing" value={a.outgoing.toLocaleString('en-IN')} />
                <Stat label="Talk time" value={formatTalkTime(a.minutes)} />
              </dl>
            </CustomerCard>
          );
        })}
      </StaggerList>
    </div>
  );
}
