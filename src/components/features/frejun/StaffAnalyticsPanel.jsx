'use client';

import { useMemo } from 'react';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import EmptyState from '@/components/shared/EmptyState';
import InlineLoader from '@/components/shared/InlineLoader';
import { CustomerCard, CardHeader } from '@/components/features/buyers/buyersUi';
import { StaggerList } from '@/components/shared/StaggerList';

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

/** Per-staff call totals for the selected dates; search narrows by email. */
export default function StaffAnalyticsPanel({ analytics = [], isLoading = false, search = '', onSelectStaff }) {
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analytics
      .filter((r) => !q || r.user?.toLowerCase().includes(q))
      .map((r) => {
        const total = Number(r.total_calls) || 0;
        const answered = Number(r.answered_calls) || 0;
        return {
          user: r.user,
          total,
          answered,
          missed: Math.max(0, total - answered),
          rate: total > 0 ? (answered / total) * 100 : 0,
          minutes: parseFloat(r.total_minutes) || 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [analytics, search]);

  const totals = useMemo(() => rows.reduce(
    (t, r) => ({ total: t.total + r.total, answered: t.answered + r.answered, minutes: t.minutes + r.minutes }),
    { total: 0, answered: 0, minutes: 0 },
  ), [rows]);

  if (isLoading) return <InlineLoader label="Loading staff analytics…" />;
  if (rows.length === 0) {
    return <EmptyState icon={Users} title="No staff calls for the selected dates." />;
  }

  const overallRate = totals.total > 0 ? (totals.answered / totals.total) * 100 : 0;

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl bg-white px-3 py-2 text-xs text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
        {rows.length} staff · {totals.total.toLocaleString('en-IN')} calls · {overallRate.toFixed(1)}% answered · {Math.round(totals.minutes).toLocaleString('en-IN')} min talk time
      </p>

      <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {rows.map((r) => (
          <CustomerCard
            key={r.user}
            onSelect={() => onSelectStaff?.(r.user)}
            footer={(
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${rateTone(r.rate)}`}>{r.rate.toFixed(1)}% answered</span>
                <Button type="button" variant="outline" size="sm" className={VIEW_BTN} onClick={(e) => { e.stopPropagation(); onSelectStaff?.(r.user); }}>
                  View calls
                </Button>
              </div>
            )}
          >
            <CardHeader name={r.user} sub="FreJun login" />
            <dl className="grid grid-cols-2 gap-2">
              <Stat label="Total calls" value={r.total.toLocaleString('en-IN')} />
              <Stat label="Talk time" value={`${r.minutes.toFixed(1)} min`} />
              <Stat label="Answered" value={r.answered.toLocaleString('en-IN')} className="text-[#145C37]" />
              <Stat label="Unanswered" value={r.missed.toLocaleString('en-IN')} className="text-[#86352E]" />
            </dl>
          </CustomerCard>
        ))}
      </StaggerList>
    </div>
  );
}
