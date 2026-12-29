'use client';

import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { CheckCircle2, ChevronLeft, ChevronRight, Layers, RefreshCw, Workflow, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import BottomSheet from '@/components/shared/BottomSheet';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';
import { StaggerList } from '@/components/shared/StaggerList';
import {
  DocumentSearchInput, ListFiltersHeader, ListMobileFilterBar, FiltersSheetFooter, FILTERS_SHEET_FOOTER_CLS,
} from '@/components/shared/DocumentListFilters';
import WorkflowOrderListItem from '@/components/features/workflow/WorkflowOrderListItem';
import WorkflowOrderDetailSheet from '@/components/features/workflow/WorkflowOrderDetailSheet';
import { useWorkflowOrders } from '@/hooks/workflow/useWorkflowOrders';
import { WORKFLOW_STAGES, WORKFLOW_STATUS_OPTIONS } from '@/lib/workflow/workflowConstants';
import APP_CONFIG from '@/constants/appConfig';
import { todayDateString } from '@/lib/dateUtils';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import { selectAvailableStores, selectActiveStoreName } from '@/store/slices/storeSlice';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 24;
const ALL = 'all';

const SELECT_CLS = 'h-11 w-full rounded-xl bg-white';

// Redesign 2026-12-29 (Pearl): the stage pipeline — one tile per stage with its count,
// so the whole workflow reads at a glance. Wraps into a grid on tablets/desktop and is a
// swipeable strip on phones (it used to be hidden there, only reachable via Filters).
function StagePipeline({ tiles, value, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="Filter by stage"
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] xl:grid-cols-7 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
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
            title={t.description ?? t.label}
            className={cn(
              'flex min-h-[76px] w-[8.25rem] shrink-0 snap-start flex-col justify-between gap-1.5 rounded-2xl p-3 text-left transition-all duration-standard ease-premium active:scale-[0.97] md:w-auto',
              on
                ? 'bg-primary text-primary-foreground shadow-[0_10px_22px_-12px_rgba(90,65,63,0.85)]'
                : 'bg-white text-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge),0_4px_12px_-10px_rgba(40,30,28,0.3)] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_var(--pearl-edge-warm),0_10px_18px_-12px_rgba(40,30,28,0.35)]',
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className={cn(
                'flex size-6 items-center justify-center rounded-full text-[10px] font-bold tabular-nums',
                on ? 'bg-white/20 text-white' : t.tone === 'danger' ? 'bg-[#FAE6E3] text-[#86352E]' : t.tone === 'success' ? 'bg-[#E2F3E8] text-[#145C37]' : 'bg-[#F6EEEC] text-primary',
              )}>
                {Icon ? <Icon size={12} aria-hidden="true" /> : t.step}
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

function LiveLine({ updatedAt, isFetching }) {
  if (!(updatedAt > 0)) return null;
  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="relative flex size-2 shrink-0" aria-hidden="true">
        <span className={cn('absolute inline-flex size-full rounded-full bg-[#2FA265] opacity-60', !isFetching && 'motion-safe:animate-ping')} />
        <span className="relative inline-flex size-2 rounded-full bg-[#2FA265]" />
      </span>
      <span>
        <span className="font-medium text-foreground/80">Live</span>
        {' · '}updated {new Date(updatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        <span className="hidden sm:inline"> · moves automatically when the workflow team updates an order</span>
      </span>
    </p>
  );
}

export default function WorkflowOrdersPage() {
  const [inputVal, setInputVal] = useState('');
  const [search, setSearch] = useState('');
  const [step, setStep] = useState(ALL);
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [storeCode, setStoreCode] = useState('');
  const isSuperAdmin = useSelector(selectIsSuperAdmin);
  const availableStores = useSelector(selectAvailableStores);
  const activeStoreName = useSelector(selectActiveStoreName);
  const storeOptions = (availableStores ?? [])
    .filter((s) => s.company_code)
    .map((s) => ({ value: s.company_code, label: `${s.mailing_name ?? s.company_code} (${s.company_code})` }));
  const [page, setPage] = useState(1);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const debounceRef = useRef(null);

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  const { orders, meta, total, totalPages, isLoading, isFetching, error, refetch, updatedAt } = useWorkflowOrders({
    search, step, status, from_date: fromDate, to_date: toDate, store: isSuperAdmin ? storeCode : '', page, pageSize: PAGE_SIZE,
  });

  const withReset = (setter) => (value) => { setter(value); setPage(1); };
  const changeStep = withReset(setStep);
  const changeStatus = withReset(setStatus);
  const changeFrom = withReset(setFromDate);
  const changeTo = withReset(setToDate);
  const changeStore = withReset(setStoreCode);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setInputVal(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { setSearch(val.trim()); setPage(1); }, val.trim() ? APP_CONFIG.SEARCH.DEBOUNCE_MS : 0);
  };

  const handleClearAll = () => {
    clearTimeout(debounceRef.current);
    setInputVal('');
    setSearch('');
    setStep(ALL);
    setStatus('');
    setFromDate('');
    setToDate('');
    setStoreCode('');
    setPage(1);
  };

  const filterCount = [step !== ALL, status, fromDate || toDate, isSuperAdmin && storeCode].filter(Boolean).length;
  const hasFilters = filterCount > 0 || !!inputVal;
  const searchProps = {
    value: inputVal,
    onChange: handleSearchChange,
    onClear: () => { clearTimeout(debounceRef.current); setInputVal(''); setSearch(''); setPage(1); },
    placeholder: 'Search order, PO, ERP doc, customer or SKU',
    label: 'Search workflow orders',
  };
  const refreshAction = { label: 'Refresh', icon: RefreshCw, onClick: () => refetch(), busy: isFetching, spinIcon: true };

  const stageCounts = meta?.stage_counts ?? {};
  // `cancelled` counts orders already counted under the step they were cancelled at — not added to All.
  const allCount = Object.entries(stageCounts).filter(([k]) => k !== 'cancelled').reduce((a, [, b]) => a + b, 0);
  const withCount = (key, label) => ({ key, label: `${label}${stageCounts[key] ? ` · ${stageCounts[key]}` : ''}` });
  const stageTabs = [
    { key: ALL, label: `All${allCount ? ` · ${allCount}` : ''}` },
    ...WORKFLOW_STAGES.map((s) => withCount(s.key, s.label)),
    withCount('completed', 'Completed'),
    withCount('cancelled', 'Cancelled'),
  ];
  const pipelineTiles = [
    { key: ALL, label: 'All orders', icon: Layers, count: allCount },
    ...WORKFLOW_STAGES.map((s) => ({ key: s.key, label: s.label, description: s.description, step: s.stepNumber, count: stageCounts[s.key] })),
    { key: 'completed', label: 'Completed', icon: CheckCircle2, tone: 'success', count: stageCounts.completed },
    { key: 'cancelled', label: 'Cancelled', icon: XCircle, tone: 'danger', count: stageCounts.cancelled },
  ];

  return (
    <div className="flex w-full flex-col gap-4 p-4 pb-28 md:p-6 md:pb-8">
      {/* Search, filters and refresh pinned while scrolling (tablet and up; phones use the floating bar). */}
      <div className="glass-strong sticky top-2 z-10 hidden rounded-2xl p-2.5 md:block">
        <ListFiltersHeader
          search={searchProps}
          filterCount={filterCount}
          onOpenFilters={() => setIsFilterOpen(true)}
          action={refreshAction}
          onClearAll={handleClearAll}
          hasFilters={hasFilters}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <LiveLine updatedAt={updatedAt} isFetching={isFetching} />
        {!isLoading && !error && (
          <p className="text-xs text-muted-foreground">
            {hasFilters ? `${total} order${total !== 1 ? 's' : ''} found` : `${total} order${total !== 1 ? 's' : ''}`}
            {filterCount > 0 && ` · ${filterCount} filter${filterCount !== 1 ? 's' : ''}`}
          </p>
        )}
      </div>

      <StagePipeline tiles={pipelineTiles} value={step} onChange={changeStep} />

      {hasFilters && (
        <div className="flex items-center justify-between gap-2 md:hidden">
          <p className="text-xs text-muted-foreground">{isLoading ? 'Filtering…' : 'Filters applied'}</p>
          <Button type="button" variant="outline" size="sm" onClick={handleClearAll} className="h-9 gap-1 rounded-full bg-white">
            <X size={14} aria-hidden="true" />
            Clear
          </Button>
        </div>
      )}

      <StaggerList className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {isLoading ? (
          <InlineLoader className="col-span-full py-16" label="Loading workflow orders…" />
        ) : error ? (
          <ErrorState className="app-card col-span-full rounded-3xl" title="Couldn't load workflow orders." description={error.message} onRetry={() => refetch()} />
        ) : orders.length === 0 ? (
          <EmptyState
            className="app-card col-span-full rounded-3xl border-0 py-14"
            icon={Workflow}
            title={hasFilters ? 'No workflow orders match your filters.' : 'No workflow orders yet.'}
          />
        ) : (
          orders.map((order) => (
            <WorkflowOrderListItem key={order.id} order={order} onSelect={() => setSelectedOrder(order)} />
          ))
        )}
      </StaggerList>

      {!isLoading && !error && totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || isFetching}
            aria-label="Previous page"
            className="size-11 rounded-full bg-white p-0 shadow-[var(--pearl-shadow)]"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <span className="rounded-full bg-white px-4 py-2 text-xs font-medium text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)] tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || isFetching}
            aria-label="Next page"
            className="size-11 rounded-full bg-white p-0 shadow-[var(--pearl-shadow)]"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
        </div>
      )}

      <ListMobileFilterBar hasActiveFilters={hasFilters} onOpenFilters={() => setIsFilterOpen(true)} action={refreshAction} />

      <BottomSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filters"
        footerClassName={FILTERS_SHEET_FOOTER_CLS}
        footer={<FiltersSheetFooter onClearAll={handleClearAll} onApply={() => setIsFilterOpen(false)} />}
      >
        <div className="flex flex-col gap-5">
          <div className="md:hidden">
            <DocumentSearchInput {...searchProps} />
          </div>

          {isSuperAdmin ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-foreground">Store</h3>
              <Select value={storeCode || ALL} onValueChange={(v) => changeStore(v === ALL ? '' : v)}>
                <SelectTrigger className={SELECT_CLS} aria-label="Filter by store">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="start" className="max-h-72">
                  <SelectItem value={ALL}>All stores</SelectItem>
                  {storeOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </section>
          ) : (
            <section className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-foreground">Store</h3>
              <p className="rounded-xl bg-[#FBF8F6] px-3 py-2.5 text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">{activeStoreName ?? 'Your store'}</p>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Stage</h3>
            <Select value={step} onValueChange={changeStep}>
              <SelectTrigger className={SELECT_CLS} aria-label="Filter by stage">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                {stageTabs.map((t) => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Status</h3>
            <Select value={status || ALL} onValueChange={(v) => changeStatus(v === ALL ? '' : v)}>
              <SelectTrigger className={SELECT_CLS} aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectItem value={ALL}>All statuses</SelectItem>
                {WORKFLOW_STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Created date</h3>
            <div className="flex items-center gap-2">
              <Input type="date" value={fromDate} max={todayDateString()} onChange={(e) => changeFrom(e.target.value)} aria-label="From date" className="h-11 min-w-0 flex-1 rounded-xl bg-white" />
              <span className="text-muted-foreground text-sm shrink-0">to</span>
              <Input type="date" value={toDate} max={todayDateString()} onChange={(e) => changeTo(e.target.value)} aria-label="To date" className="h-11 min-w-0 flex-1 rounded-xl bg-white" />
            </div>
          </section>
        </div>
      </BottomSheet>

      <WorkflowOrderDetailSheet order={selectedOrder} isOpen={!!selectedOrder} onClose={() => setSelectedOrder(null)} />
    </div>
  );
}
