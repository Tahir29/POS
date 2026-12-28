'use client';

import { useMemo, useState } from 'react';
import { Search, Package, MapPin, Wrench } from 'lucide-react';
import { useRepairDocuments, useBilledRepairOrders } from '@/hooks/repair/useRepairs';
import ListRowsSkeleton from '@/components/shared/ListRowsSkeleton';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import { Input } from '@/components/ui/input';
import DocumentCard from '@/components/shared/DocumentCard';
import { documentStatus, toneClass, locationLabel } from './repairFormat';
import RepairDocumentSheet from './RepairDocumentSheet';

export default function RepairDocumentList({ kind, emptyTitle, emptyDescription, showAmount = false, icon = Wrench }) {
  const { data, isLoading, isError, refetch } = useRepairDocuments(kind, { take: 500 });
  const billed = useBilledRepairOrders(kind === 'orders');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [openId, setOpenId] = useState(null);

  const rows = useMemo(() => (data?.items ?? []).map((doc) => ({
    doc,
    status: documentStatus(kind, doc, billed.data?.get(doc.transaction_id)),
  })), [data, kind, billed.data]);
  const statuses = useMemo(() => [...new Set(rows.map((r) => r.status.label))], [rows]);
  const filtered = rows.filter(({ doc, status }) => {
    if (statusFilter !== 'all' && status.label !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [doc.document_no, doc.party_name, doc.mobile].some((v) => String(v ?? '').toLowerCase().includes(q));
  });

  if (isLoading) return <ListRowsSkeleton />;
  if (isError) return <ErrorState className="app-card rounded-3xl py-12" title="Couldn't load from OrnaVerse" onRetry={refetch} />;

  const countFor = (label) => rows.filter((r) => r.status.label === label).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="relative md:w-80 md:shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search document no. or customer"
            className="h-11 rounded-xl bg-white pl-9"
          />
        </div>
        {statuses.length > 1 && (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
            {['all', ...statuses].map((st) => {
              const on = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  aria-pressed={on}
                  className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors ${
                    on
                      ? 'bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgba(90,65,63,0.7)]'
                      : 'bg-white text-foreground shadow-[0_0_0_1px_var(--pearl-edge)] hover:bg-[#FBF8F6]'
                  }`}
                >
                  {st === 'all' ? 'All' : st}
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${on ? 'bg-white/20' : 'bg-[#F4EFEC] text-muted-foreground'}`}>
                    {st === 'all' ? rows.length : countFor(st)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!filtered.length ? (
        <EmptyState
          className="app-card rounded-3xl border-0 py-14"
          icon={icon}
          title={rows.length ? 'Nothing matches this filter' : emptyTitle}
          description={rows.length ? undefined : emptyDescription}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtered.map(({ doc, status }) => (
            <DocumentCard
              key={doc.transaction_id}
              onSelect={() => setOpenId(doc.transaction_id)}
              docNo={doc.document_no ?? `#${doc.transaction_id}`}
              status={<span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${toneClass(status.tone)}`}>{status.label}</span>}
              customerName={doc.party_name ?? '—'}
              date={doc.document_date}
              meta={[
                { icon: Package, text: `${doc.pieces ?? 0} pc` },
                kind === 'orders' && { icon: MapPin, text: locationLabel(doc.repair_location_type) },
              ]}
              amountLabel="Invoice value"
              amount={showAmount ? (Number(doc.net_amount) || (Number(doc.receipt_amount) || 0) + (Number(doc.balance_amount) || 0)) : null}
            />
          ))}
        </div>
      )}

      <RepairDocumentSheet
        kind={kind}
        id={openId}
        billedInvoiceNo={kind === 'orders' ? billed.data?.get(openId) : undefined}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
