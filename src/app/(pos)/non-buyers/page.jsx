'use client';

import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { X, Loader2, RefreshCw, UserX, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { FiltersSheetFooter, FILTERS_SHEET_FOOTER_CLS } from '@/components/shared/DocumentListFilters';
import { SearchField, FilterSelect, ActiveDot, PEARL_BTN } from '@/components/features/buyers/buyersUi';
import BottomSheet from '@/components/shared/BottomSheet';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import { StaggerList } from '@/components/shared/StaggerList';
import BuyersMobileFilterBar from '@/components/features/buyers/BuyersMobileFilterBar';
import NonBuyerListItem from '@/components/features/nonBuyers/NonBuyerListItem';
import NonBuyerDetailSheet from '@/components/features/nonBuyers/NonBuyerDetailSheet';
import { useNonBuyers } from '@/hooks/customer/useNonBuyers';
import { selectActiveStoreId, selectActiveStoreName, selectAvailableStores } from '@/store/slices/storeSlice';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import { todayDateString } from '@/lib/dateUtils';
import { RECENCY_OPTIONS, VISIT_FREQUENCY_OPTIONS } from '@/lib/buyers/buyerFilters';
import APP_CONFIG from '@/constants/appConfig';

import { indianMobileFromQuery } from '@/lib/phoneFormat';

// Every non-buyer is shown by default; the filters narrow it down.
const MIN_VISITS = '1';
const DEFAULT_SORT = 'visits';

const SORT_OPTIONS = [
  { value: 'visits', label: 'Most visits' },
  { value: 'recent', label: 'Latest visit' },
];

export default function NonBuyersPage() {
  const activeStoreId   = useSelector(selectActiveStoreId);
  const activeStoreName = useSelector(selectActiveStoreName);
  const isSuperAdmin    = useSelector(selectIsSuperAdmin);
  const availableStores = useSelector(selectAvailableStores);

  // Store logins only ever see their own store; a super admin can pick any store or all of them (like Buyers).
  const [storeFilter, setStoreFilter] = useState(() => (activeStoreId ? String(activeStoreId) : 'all'));
  const [prevActiveStoreId, setPrevActiveStoreId] = useState(activeStoreId);
  if (activeStoreId !== prevActiveStoreId) {
    setPrevActiveStoreId(activeStoreId);
    setStoreFilter(activeStoreId ? String(activeStoreId) : 'all');
  }
  const companyId = isSuperAdmin ? storeFilter : activeStoreId;
  const companyName = !isSuperAdmin || storeFilter === String(activeStoreId)
    ? activeStoreName
    : storeFilter === 'all'
      ? null
      : availableStores.find((s) => String(s.company_id) === storeFilter)?.mailing_name;

  const [search, setSearch]       = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [fromDate, setFromDate]   = useState('');
  const [toDate, setToDate]       = useState('');
  const [recency, setRecency]     = useState('all');
  const [frequency, setFrequency] = useState('all');
  const [sortBy, setSortBy]       = useState(DEFAULT_SORT);
  const [selected, setSelected]   = useState(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const debounceRef = useRef(null);

  const handleSearchChange = (value) => {
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(indianMobileFromQuery(value) ?? value.trim()), APP_CONFIG.SEARCH.DEBOUNCE_MS);
  };
  const clearSearch = () => {
    clearTimeout(debounceRef.current);
    setSearch('');
    setDebouncedSearch('');
  };

  const filters = {
    companyId, from: fromDate, to: toDate, minVisits: MIN_VISITS, recency, frequency, sort: sortBy, search: debouncedSearch,
  };
  const {
    nonBuyers, total, hasMore, loadMore, isLoadingMore, isLoading, isFetching, isError, refresh,
  } = useNonBuyers(filters);

  // Load the next page as the list's end scrolls into view (same pattern as the Buyers page).
  const sentinelRef = useRef(null);
  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !isLoadingMore) loadMore();
    }, { rootMargin: '400px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, loadMore]);

  const hasActiveFilters = !!fromDate || !!toDate || recency !== 'all' || frequency !== 'all'
    || (isSuperAdmin && storeFilter !== (activeStoreId ? String(activeStoreId) : 'all'));

  const clearFilters = () => {
    setFromDate('');
    setToDate('');
    setRecency('all');
    setFrequency('all');
    setSortBy(DEFAULT_SORT);
    if (isSuperAdmin) setStoreFilter(activeStoreId ? String(activeStoreId) : 'all');
  };

  const renderSearchInput = (className = '') => (
    <SearchField
      className={`w-full ${className}`}
      value={search}
      onChange={(e) => handleSearchChange(e.target.value)}
      onClear={clearSearch}
      placeholder="Search by name or mobile number"
      label="Search non-buyers"
    />
  );

  return (
    <div className="flex w-full flex-col gap-4 p-4 pb-28 md:p-6 md:pb-6">
      {/* Redesign 2026-12-29 (Pearl): title + plain explanation, glass search bar, pearl
          cards. Logic unchanged. */}
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Non-Buyers</h1>
        <p className="text-sm text-muted-foreground">
          Walk-ins at {companyId === 'all' ? 'every store' : (companyName ?? 'this store')} who have never made a purchase.
          Tap a card to see their visits and call them back.
        </p>
      </div>

      <div className="glass-strong sticky top-2 z-10 hidden items-center gap-2 rounded-2xl p-2.5 md:flex">
        {renderSearchInput('flex-1')}
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsFilterOpen(true)}
          className={PEARL_BTN}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters
          <ActiveDot show={hasActiveFilters} />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => refresh()}
          disabled={isFetching}
          aria-label="Refresh"
          title="Refresh"
          className={`${PEARL_BTN} w-11 px-0`}
        >
          <RefreshCw size={16} className={isFetching ? 'animate-spin' : ''} aria-hidden="true" />
        </Button>
      </div>

      {!isLoading && !isError && (
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold tabular-nums text-foreground">{total}</span>{' '}
          non-buyer{total !== 1 ? 's' : ''}{hasActiveFilters || debouncedSearch ? ' matching filters' : ''}
        </p>
      )}

      <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {isLoading ? (
          <div className="app-card col-span-full flex items-center justify-center gap-2 rounded-2xl py-10 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Matching walk-ins against orders and invoices…
          </div>
        ) : isError ? (
          <ErrorState
            className="col-span-full"
            title="Couldn't load walk-ins or orders."
            onRetry={() => refresh()}
          />
        ) : nonBuyers.length === 0 ? (
          <EmptyState
            className="app-card col-span-full rounded-2xl"
            icon={UserX}
            title={debouncedSearch || hasActiveFilters ? 'No matching non-buyers.' : 'No non-buyers yet.'}
            description={hasActiveFilters ? 'Try changing or clearing the filters.' : undefined}
          />
        ) : (
          nonBuyers.map((nonBuyer) => (
            <NonBuyerListItem
              key={nonBuyer.key}
              nonBuyer={nonBuyer}
              onSelect={() => setSelected(nonBuyer)}
            />
          ))
        )}
      </StaggerList>

      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center py-4 text-sm text-muted-foreground">
          {isLoadingMore && (
            <span className="flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading more…
            </span>
          )}
        </div>
      )}

      <BuyersMobileFilterBar
        hasActiveFilters={hasActiveFilters || !!debouncedSearch}
        onOpenFilters={() => setIsFilterOpen(true)}
        showSync
        isSyncing={isFetching}
        onSync={() => refresh()}
      />

      <BottomSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filters"
        footerClassName={FILTERS_SHEET_FOOTER_CLS}
        footer={<FiltersSheetFooter onClearAll={() => { clearFilters(); clearSearch(); }} onApply={() => setIsFilterOpen(false)} />}
      >
        <div className="flex flex-col gap-5">
          {renderSearchInput('md:hidden')}

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-foreground">Visit period</span>
            <div className="flex items-center gap-2 w-full">
              <Input
                type="date"
                value={fromDate}
                max={toDate || todayDateString()}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="From date"
                className="h-11 min-w-0 flex-1 rounded-xl bg-white"
              />
              <span className="text-muted-foreground text-sm shrink-0">to</span>
              <Input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                max={todayDateString()}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To date"
                className="h-11 min-w-0 flex-1 rounded-xl bg-white"
              />
              {(fromDate || toDate) && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => { setFromDate(''); setToDate(''); }}
                  aria-label="Show all dates"
                  className={`${PEARL_BTN} w-11 px-0`}
                >
                  <X size={14} aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>

          <FilterSelect label="Days since last visit" value={recency} onChange={setRecency} options={RECENCY_OPTIONS} />
          <FilterSelect label="Frequency" value={frequency} onChange={setFrequency} options={VISIT_FREQUENCY_OPTIONS} />
          <FilterSelect label="Sort by" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />

          {isSuperAdmin && (
            <FilterSelect
              label="Store"
              value={storeFilter}
              onChange={setStoreFilter}
              options={[
                { value: 'all', label: 'All stores' },
                ...availableStores.map((s) => ({ value: String(s.company_id), label: s.mailing_name })),
              ]}
            />
          )}
        </div>
      </BottomSheet>

      <NonBuyerDetailSheet
        nonBuyer={selected}
        isOpen={!!selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
