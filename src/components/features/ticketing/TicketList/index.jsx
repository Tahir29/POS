'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Ban, CheckCircle2, LayoutGrid, Layers, Palette, Rows3, Store } from 'lucide-react';

import DataTable from '@/components/shared/DataTable';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';
import { StaggerList } from '@/components/shared/StaggerList';
import { DocumentSearchInput } from '@/components/shared/DocumentListFilters';
import TicketCard, { PendingPill } from '@/components/features/ticketing/TicketCard';
import TicketFiltersSheet, {
  EMPTY_TICKET_FILTERS, TicketFilterChips, TicketFiltersButton, rangeLabel,
} from '@/components/features/ticketing/TicketFilters';
import { cn } from '@/lib/utils';
import { ResponseBadge, useNow } from '@/components/features/ticketing/ResponseTimer';
import { activeHold, mostUrgentStep } from '@/lib/ticketing/responseTimer';
import { useTickets } from '@/hooks/ticketing/useTickets';
import { ticketStatusLabel } from '@/lib/ticketing/constants';
import { TICKET_SIDE, TICKET_SIDE_LABELS, ticketPendingSide } from '@/lib/ticketing/pendingSide';
import { formatDatePadded } from '@/lib/dateUtils';
import { formatAmountOrDash } from '@/lib/priceUtils';

export const ticketHref = (ticketNumber, partyId) =>
  `/ticketing/${encodeURIComponent(ticketNumber)}${partyId ? `?partyId=${partyId}` : ''}`;

/** One line per product of a multi-product ticket, so each product's category, budget and stage is visible. */
function ProductLines({ row, field }) {
  return (
    <ul className="flex flex-col gap-0.5 text-left">
      {row.products.map((p) => {
        const cancelled = p.status === 'cancelled';
        const value = field === 'category'
          ? `${p.item_id.split('-').at(-1)}. ${p.requested_specs?.category ?? '—'}`
          : field === 'budget' ? formatAmountOrDash(p.requested_specs?.budget)
            : field === 'design' ? (p.latest_design_label ?? '—') : ticketStatusLabel(p.status);
        return <li key={p.item_id} className={`whitespace-nowrap ${cancelled ? 'text-muted-foreground line-through' : ''}`}>{value}</li>;
      })}
      {field === 'budget' && row.budget != null && <li className="border-t border-(--pearl-edge) pt-0.5 font-semibold">{formatAmountOrDash(row.budget)}</li>}
      {field === 'status' && <li className="pt-0.5 text-xs text-muted-foreground">{ticketStatusLabel(row.status)}</li>}
    </ul>
  );
}

const ALL = 'all';
const DELAYED = 'delayed';
const TILE_META = {
  [ALL]: { icon: Layers, label: 'All tickets' },
  [TICKET_SIDE.STORE]: { icon: Store, label: 'Pending at store', tone: 'gold' },
  [TICKET_SIDE.CAD]: { icon: Palette, label: 'Pending at CAD' },
  [DELAYED]: { icon: AlertTriangle, label: 'Delayed · part of pending', tone: 'danger' },
  [TICKET_SIDE.ORDER_PLACED]: { icon: CheckCircle2, label: 'Order placed', tone: 'success' },
  [TICKET_SIDE.CANCELLED]: { icon: Ban, label: 'Cancelled' },
};
const VIEW_KEY = 'ticketing:view';
const VIEW_EVENT = 'ticketing-view-change';
// The Cards | Table choice, remembered on this device (read after hydration; Cards until then).
const subscribeView = (cb) => {
  window.addEventListener('storage', cb);
  window.addEventListener(VIEW_EVENT, cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener(VIEW_EVENT, cb); };
};
const readView = () => (window.localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'cards');

/** One tile per group with its count — the whole pipeline at a glance; tap to filter (same look as Order Status). */
function SideTiles({ tiles, value, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="Filter tickets"
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden"
    >
      {tiles.map((t) => {
        const on = value === t.key;
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={cn(
              'flex min-h-[76px] w-[8.5rem] shrink-0 snap-start flex-col justify-between gap-1.5 rounded-2xl p-3 text-left transition-all duration-standard ease-premium active:scale-[0.97] md:w-auto',
              on
                ? 'bg-primary text-primary-foreground shadow-[0_10px_22px_-12px_rgba(90,65,63,0.85)]'
                : 'bg-white text-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge),0_4px_12px_-10px_rgba(40,30,28,0.3)] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_var(--pearl-edge-warm),0_10px_18px_-12px_rgba(40,30,28,0.35)]',
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className={cn(
                'flex size-6 items-center justify-center rounded-full',
                on ? 'bg-white/20 text-white'
                  : t.tone === 'danger' ? 'bg-[#FAE6E3] text-[#86352E]'
                    : t.tone === 'success' ? 'bg-[#E2F3E8] text-[#145C37]'
                      : t.tone === 'gold' ? 'bg-[#FBF1DC] text-[#7A5524]' : 'bg-[#F6EEEC] text-primary',
              )}>
                <Icon size={12} aria-hidden="true" />
              </span>
              <span className={cn('text-lg font-semibold leading-none tabular-nums', !on && !t.count && 'text-muted-foreground/50')}>
                {t.count ?? 0}
              </span>
            </span>
            <span className={cn('line-clamp-2 text-[11px] font-semibold leading-tight', on ? 'text-white/90' : 'text-muted-foreground')}>
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Cards | Table switch; the choice is remembered on this device. */
function ViewSwitch({ value, onChange }) {
  const opts = [{ key: 'cards', label: 'Cards', icon: LayoutGrid }, { key: 'table', label: 'Table', icon: Rows3 }];
  return (
    <div role="radiogroup" aria-label="View" className="inline-flex shrink-0 rounded-xl bg-white p-1 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      {opts.map((o) => {
        const on = value === o.key;
        const Icon = o.icon;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.key)}
            className={cn('inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
              on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-(--pearl-hover) hover:text-foreground')}
          >
            <Icon size={14} aria-hidden="true" /> {o.label}
          </button>
        );
      })}
    </div>
  );
}

const matches = (row, q) => !q || [
  row.ticket_number, row.customer_name, row.sales_person_name, row.store_code, row.category, row.status_label,
  ...(row.products ?? []).map((p) => p.requested_specs?.category),
].some((v) => String(v ?? '').toLowerCase().includes(q));
const PENDING_WITH = { store: 'Store', cad: 'CAD team' };
const categoriesOf = (row) => (row.products ? row.products.map((p) => p.requested_specs?.category) : [row.category]).filter(Boolean);
/** { value, label, count } for each distinct value, most common first. */
function optionsFrom(rows, valuesOf, labelOf = (v) => v) {
  const counts = new Map();
  for (const row of rows) for (const v of new Set(valuesOf(row))) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || String(labelOf(a[0])).localeCompare(String(labelOf(b[0]))))
    .map(([value, count]) => ({ value, label: labelOf(value), count }));
}
const SIDE_EMPTY = {
  store: 'No tickets waiting on the store',
  cad: 'No tickets waiting on the CAD team',
  order_placed: 'No tickets with an order placed',
  cancelled: 'No cancelled tickets',
};

function PendingWith({ side }) {
  if (side === TICKET_SIDE.STORE || side === TICKET_SIDE.CAD) return <PendingPill side={side} />;
  return <span className="text-muted-foreground">—</span>;
}

/**
 * The active store's tickets, or — with partyId — that customer's tickets from every store. `sideTabs` splits
 * them like the workflow page: pending at store, pending at CAD, order placed, cancelled.
 */
export default function TicketList({ partyId, range, onRangeChange, onViewChange, sideTabs = false }) {
  const router = useRouter();
  const [side, setSide] = useState(ALL);
  const view = useSyncExternalStore(subscribeView, readView, () => 'cards');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(EMPTY_TICKET_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const chooseView = (v) => {
    window.localStorage.setItem(VIEW_KEY, v);
    window.dispatchEvent(new Event(VIEW_EVENT));
  };
  const { data: tickets = [], isFetching, isError, refetch } = useTickets({ partyId, range });
  const now = useNow(60 * 1000);

  const columns = useMemo(() => [
    {
      key: 'ticket_number',
      label: 'Ticket No.',
      mobile: true,
      format: (v) => (
        <Link href={ticketHref(v, partyId)} onClick={(e) => e.stopPropagation()} className="font-medium text-primary hover:underline">
          {v}
        </Link>
      ),
    },
    { key: 'created_at',        label: 'Created', format: (v) => (v ? formatDatePadded(v) : '—') },
    { key: 'customer_name',     label: 'Customer' },
    { key: 'category',          label: 'Category', format: (v, row) => (row?.products ? <ProductLines row={row} field="category" /> : v ?? '—') },
    { key: 'budget',            label: 'Budget', align: 'right', format: (v, row) => (row?.products ? <ProductLines row={row} field="budget" /> : formatAmountOrDash(v)) },
    { key: 'store_code',        label: 'Store' },
    { key: 'sales_person_name', label: 'Jewelry Consultant' },
    { key: 'latest_design_label', label: 'Design', format: (v, row) => (row?.products ? <ProductLines row={row} field="design" /> : v ?? '—') },
    { key: 'status_label',      label: 'Status', mobile: true, format: (v, row) => (row?.products ? <ProductLines row={row} field="status" /> : v) },
    { key: 'pending_with',      label: 'Pending with', mobile: true, format: (_, row) => <PendingWith side={row?.side} /> },
    {
      key: 'response_text',
      label: 'Store response',
      format: (v, row) => (row?.response ? <ResponseBadge timing={row.response} /> : row?.on_hold ? <span className="text-xs font-medium text-[#7A5524]">On hold</span> : '—'),
    },
  ], [partyId]);

  const rows = useMemo(() => tickets.map((t) => {
    const timing = mostUrgentStep(t, now)?.timing ?? null;
    const response = {
      response: timing,
      on_hold: !!activeHold(t.holds),
      response_text: timing ? (timing.state === 'delayed' || timing.delayed_minutes ? 'Delayed' : timing.state === 'on_hold' ? 'On hold' : 'Within time') : activeHold(t.holds) ? 'On hold' : 'Not with store',
    };
    const pendingSide = ticketPendingSide(t);
    // Only open tickets can be late: "Response delayed" is a part of Pending at store / CAD, never a group of its own.
    const open = pendingSide === TICKET_SIDE.STORE || pendingSide === TICKET_SIDE.CAD;
    const delayed = open && !!timing && (timing.state === 'delayed' || (timing.state === 'on_hold' && !!timing.delayed_minutes));
    return { ...response, ...rowFields(t), side: pendingSide, pending_with: PENDING_WITH[pendingSide] ?? '—', delayed, ticket: t };
  }), [tickets, now]);

  const counts = useMemo(() => rows.reduce((acc, r) => ({
    ...acc, [r.side]: (acc[r.side] ?? 0) + 1, [DELAYED]: (acc[DELAYED] ?? 0) + (r.delayed ? 1 : 0),
  }), {}), [rows]);
  // Store + CAD + placed + cancelled add up to All; Delayed sits last as a part of the pending tickets.
  const tiles = [ALL, TICKET_SIDE.STORE, TICKET_SIDE.CAD, TICKET_SIDE.ORDER_PLACED, TICKET_SIDE.CANCELLED, DELAYED]
    .map((key) => ({ key, ...TILE_META[key], label: TILE_META[key].label ?? TICKET_SIDE_LABELS[key], count: key === ALL ? rows.length : counts[key] ?? 0 }));
  const q = query.trim().toLowerCase();
  // One set of filters for both views: the tile / "Pending with" choice, the sheet's filters, then the search.
  const cardRows = useMemo(() => rows.filter((r) => (side === ALL ? true : side === DELAYED ? r.delayed : r.side === side)
    && (!filters.store || r.store_code === filters.store)
    && (!filters.category || categoriesOf(r).includes(filters.category))
    && (!filters.status || r.status === filters.status)
    && matches(r, q)), [rows, side, filters, q]);

  const storeNames = useMemo(() => Object.fromEntries(rows.map((r) => [r.store_code, r.store_name])), [rows]);
  const storeOptions = useMemo(() => optionsFrom(rows, (r) => [r.store_code], (c) => (storeNames[c] ? `${c} — ${storeNames[c]}` : c)), [rows, storeNames]);
  const categoryOptions = useMemo(() => optionsFrom(rows, categoriesOf), [rows]);
  const statusOptions = useMemo(() => optionsFrom(rows, (r) => [r.status], ticketStatusLabel), [rows]);
  const pendingOptions = [
    { value: ALL, label: 'Anyone', count: rows.length },
    { value: TICKET_SIDE.STORE, label: 'Store', count: counts[TICKET_SIDE.STORE] ?? 0 },
    { value: TICKET_SIDE.CAD, label: 'CAD team', count: counts[TICKET_SIDE.CAD] ?? 0 },
  ];
  const hasRange = !!(range?.from || range?.to);
  const clearRange = () => onRangeChange?.({ from: '', to: '' });
  const chips = [
    hasRange && onRangeChange && { key: 'range', label: rangeLabel(range), onRemove: clearRange },
    side !== ALL && { key: 'side', label: TILE_META[side]?.label ?? side, onRemove: () => setSide(ALL) },
    filters.store && { key: 'store', label: `Store: ${filters.store}`, onRemove: () => setFilters((f) => ({ ...f, store: '' })) },
    filters.category && { key: 'category', label: filters.category, onRemove: () => setFilters((f) => ({ ...f, category: '' })) },
    filters.status && { key: 'status', label: ticketStatusLabel(filters.status), onRemove: () => setFilters((f) => ({ ...f, status: '' })) },
  ].filter(Boolean);
  const clearFilters = () => { setFilters(EMPTY_TICKET_FILTERS); setSide(ALL); clearRange(); };

  // Cards view: the summary above follows the cards shown (the table reports its own filtered rows).
  useEffect(() => {
    if (view === 'cards') onViewChange?.({ rows: cardRows, columns: [] });
  }, [view, cardRows, onViewChange]);

  const filtered = chips.length > 0;
  const emptyMessage = q ? 'No tickets match your search.'
    : chips.length > 1 || filters.store || filters.category || filters.status ? 'No tickets match these filters.'
    : partyId ? 'No tickets for this customer yet.'
    : side === DELAYED ? 'No tickets with a delayed response.'
      : side !== ALL ? `${SIDE_EMPTY[side]}${range?.from || range?.to ? ' in this date range' : ''}.`
        : range?.from || range?.to ? 'No tickets raised in this date range.' : 'No tickets raised from this store yet.';
  const open = (row) => router.push(ticketHref(row.ticket_number, partyId));

  return (
    <div className="flex flex-col gap-3">
      {sideTabs && <SideTiles tiles={tiles} value={side} onChange={setSide} />}

      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <DocumentSearchInput
          className="md:max-w-md md:flex-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onClear={() => setQuery('')}
          placeholder="Search ticket, customer, consultant, category…"
          label="Search tickets"
        />
        <div className="flex items-center gap-2 md:ml-auto">
          <TicketFiltersButton count={chips.length} onClick={() => setSheetOpen(true)} />
          <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
            {cardRows.length.toLocaleString('en-IN')}{filtered || q ? ` of ${rows.length.toLocaleString('en-IN')}` : ''} ticket{rows.length === 1 ? '' : 's'}
          </span>
          <div className="ml-auto md:ml-0"><ViewSwitch value={view} onChange={chooseView} /></div>
        </div>
      </div>
      <TicketFilterChips chips={chips} onClearAll={clearFilters} />

      {view === 'cards' ? (
        <StaggerList className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {isFetching && !tickets.length ? (
            <InlineLoader className="col-span-full py-16" label="Loading tickets…" />
          ) : isError ? (
            <ErrorState className="app-card col-span-full rounded-3xl" title="Couldn't load tickets." onRetry={refetch} />
          ) : !cardRows.length ? (
            <EmptyState className="app-card col-span-full rounded-3xl border-0 py-14" title={emptyMessage} />
          ) : cardRows.map((r) => (
            <TicketCard key={r.ticket_number} ticket={r.ticket} side={r.side} timing={r.response} onHold={r.on_hold} onSelect={() => open(r)} />
          ))}
        </StaggerList>
      ) : (
        <DataTable
          columns={columns}
          rows={cardRows}
          isLoading={isFetching && !tickets.length}
          isError={isError}
          onRetry={refetch}
          onRowClick={open}
          searchable={false}
          onViewChange={onViewChange}
          emptyMessage={emptyMessage}
        />
      )}

      <TicketFiltersSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onClearAll={clearFilters}
        range={range}
        onRangeChange={onRangeChange}
        pendingWith={side}
        pendingOptions={pendingOptions}
        onPendingWithChange={setSide}
        filters={filters}
        onFiltersChange={setFilters}
        storeOptions={storeOptions}
        categoryOptions={categoryOptions}
        statusOptions={statusOptions}
      />
    </div>
  );
}

function rowFields(t) {
  return (t.items
    ? {
      ...t,
      products: t.items,
      category: [...new Set(t.items.map((i) => i.requested_specs?.category).filter(Boolean))].join(', ') || null,
      budget: t.budget_total ?? null,
      status_label: ticketStatusLabel(t.status),
    }
    : {
      ...t,
      category: t.specs?.category ?? null,
      budget: t.specs?.budget ?? null,
      status_label: ticketStatusLabel(t.status),
    });
}
