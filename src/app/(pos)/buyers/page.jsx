'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { X, Loader2, RefreshCw, SlidersHorizontal, Users } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import BottomSheet from '@/components/shared/BottomSheet';
import { StaggerList } from '@/components/shared/StaggerList';
import ErrorState from '@/components/shared/ErrorState';
import BuyerListItem from '@/components/features/buyers/BuyerListItem';
import BuyersFilterPanel from '@/components/features/buyers/BuyersFilterPanel';
import BuyersMobileFilterBar from '@/components/features/buyers/BuyersMobileFilterBar';
import BuyerSegmentFilters from '@/components/features/buyers/BuyerSegmentFilters';
import { applyBuyerFilters } from '@/lib/buyers/buyerFilters';
import { useBuyerPurchases } from '@/hooks/buyers/useBuyerPurchases';
import { useBuyersCoins } from '@/hooks/buyers/useBuyersCoins';
import { useSyncStorePurchases } from '@/hooks/buyers/useSyncStorePurchases';
import { groupPurchasesByBuyer } from '@/lib/buyers/groupPurchasesByBuyer';
import { selectActiveStoreId, selectAvailableStores } from '@/store/slices/storeSlice';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import { todayDateString } from '@/lib/dateUtils';
import BuyerCallSheet from '@/components/features/buyers/BuyerCallSheet';
import { FiltersSheetFooter, FILTERS_SHEET_FOOTER_CLS } from '@/components/shared/DocumentListFilters';
import { SearchField, FilterSelect, ActiveDot, PEARL_BTN, TONE } from '@/components/features/buyers/buyersUi';
import { useBuyerCalls } from '@/hooks/buyers/useBuyerCalls';
import { isFollowUpDue, isRecentlyCalled } from '@/lib/buyers/buyerCallDisplay';
import { CALL_FILTER_OPTIONS } from '@/constants/buyerCalls';

import { indianMobileFromQuery } from '@/lib/phoneFormat';

const PAGE_SIZE = 25;
const NOTE = 'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium';
const ALL_DOCUMENT_TYPES = ['invoice', 'order'];
const ALL_SALES_PERSONS = 'all';

const salesPersonKey = (name) => String(name ?? '').trim().toLowerCase();

export default function BuyersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isSuperAdmin = useSelector(selectIsSuperAdmin);
  const activeStoreId = useSelector(selectActiveStoreId);
  const availableStores = useSelector(selectAvailableStores);
  const [storeFilter, setStoreFilter] = useState(() => (activeStoreId ? String(activeStoreId) : 'all'));
  const [search, setSearch] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [documentTypes, setDocumentTypes] = useState(ALL_DOCUMENT_TYPES);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [salesPerson, setSalesPerson] = useState(ALL_SALES_PERSONS);
  const [recency, setRecency] = useState('all');
  const [frequency, setFrequency] = useState('all');
  const [sort, setSort] = useState('coins_desc');
  const [callFilter, setCallFilter] = useState('all');
  const [callSheetBuyer, setCallSheetBuyer] = useState(null);
  const [coinsRefreshKey, setCoinsRefreshKey] = useState(0);
  const [pagination, setPagination] = useState({ key: '', visibleCount: PAGE_SIZE });
  const prevActiveStoreIdRef = useRef(activeStoreId);
  useEffect(() => {
    if (activeStoreId !== prevActiveStoreIdRef.current) {
      prevActiveStoreIdRef.current = activeStoreId;
      setStoreFilter(activeStoreId ? String(activeStoreId) : 'all');
      setSalesPerson(ALL_SALES_PERSONS);
    }
  }, [activeStoreId]);

  const companyId = isSuperAdmin
    ? (storeFilter === 'all' ? undefined : Number(storeFilter))
    : activeStoreId;
  const { purchases, isLoading, isError, refetch } = useBuyerPurchases({ companyId });
  const { sync, isSyncing } = useSyncStorePurchases({ onDone: refetch });
  const { byCustomer: callsByCustomer, frejunError } = useBuyerCalls(companyId);
  const syncedStoresRef = useRef(new Set());
  useEffect(() => {
    if (companyId == null || syncedStoresRef.current.has(companyId)) return;
    syncedStoresRef.current.add(companyId);
    sync({ companyId }).catch((err) => console.warn('[buyers/sync-store]', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const handleSync = () => {
    if (companyId == null || isSyncing) return;
    setCoinsRefreshKey((k) => k + 1);
    queryClient.invalidateQueries({ queryKey: ['buyers'] });
    queryClient.invalidateQueries({ queryKey: ['nector'] });
  };

  const allGroupedBuyers = useMemo(() => {
    return groupPurchasesByBuyer(purchases);
  }, [purchases]);

  const { coinsMap, isLoadingCoins, progress: coinsProgress } = useBuyersCoins({
    buyers: allGroupedBuyers,
    companyId,
    enabled: sort === 'coins_desc',
    refreshKey: coinsRefreshKey,
  });

  // Names of everyone who made a sale at this store, for the Sales person filter.
  const salesPersons = useMemo(() => {
    const byKey = new Map();
    for (const p of purchases) {
      const name = p.salesPersonName?.trim();
      if (name && (p.documentType === 'invoice' || p.documentType === 'order')) byKey.set(salesPersonKey(name), name);
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b));
  }, [purchases]);

  const hasActiveFilters = documentTypes.length !== ALL_DOCUMENT_TYPES.length || !!fromDate || !!toDate
    || salesPerson !== ALL_SALES_PERSONS || recency !== 'all' || frequency !== 'all' || sort !== 'coins_desc'
    || callFilter !== 'all';
  const trimmedSearch = indianMobileFromQuery(search) ?? search.trim().toLowerCase();
  const searchedBuyers = useMemo(() => {
    // With a sales person chosen: only the customers they sold to, and only their sales to them
    // (that customer's returns/exchanges/buybacks still count as outcomes).
    const selectedKey = salesPerson === ALL_SALES_PERSONS ? null : salesPersonKey(salesPerson);
    const attendedCustomers = selectedKey
      ? new Set(purchases.filter((p) => salesPersonKey(p.salesPersonName) === selectedKey).map((p) => p.customerId))
      : null;
    const matching = purchases.filter((p) => {
      // The Invoice/Order toggle only ever covers those two types — a
      // return/exchange/buyback row is an OUTCOME against a past purchase,
      // not a purchase a staff member is filtering for, so it always passes
      // this check (it still respects the date-range filter below) and
      // keeps contributing to a buyer's outcome counts regardless of which
      // document types are currently toggled on.
      const isOutcomeType = p.documentType === 'return' || p.documentType === 'exchange' || p.documentType === 'buyback';
      if (!isOutcomeType && !documentTypes.includes(p.documentType)) return false;
      if (attendedCustomers) {
        if (!attendedCustomers.has(p.customerId)) return false;
        if (!isOutcomeType && salesPersonKey(p.salesPersonName) !== selectedKey) return false;
      }
      const day = p.documentDate ? String(p.documentDate).slice(0, 10) : null;
      if (fromDate && (!day || day < fromDate)) return false;
      if (toDate && (!day || day > toDate)) return false;
      return true;
    });
    const grouped = groupPurchasesByBuyer(matching);
    return trimmedSearch
      ? grouped.filter((b) =>
        b.customerName?.toLowerCase().includes(trimmedSearch)
        || b.customerMobile?.includes(trimmedSearch))
      : grouped;
  }, [purchases, documentTypes, fromDate, toDate, trimmedSearch, salesPerson]);
  const filteredBuyers = useMemo(() => {
    const segmented = applyBuyerFilters(searchedBuyers, { recency, frequency, sort, coinsMap: sort === 'coins_desc' ? coinsMap : null });
    if (companyId == null) return segmented;
    const rank = (b) => {
      const st = callsByCustomer[b._id];
      if (isFollowUpDue(st)) return 0;
      return isRecentlyCalled(st) ? 2 : 1;
    };
    const matching = callFilter === 'all' ? segmented : segmented.filter((b) => {
      const r = rank(b);
      if (callFilter === 'follow_up') return r === 0;
      if (callFilter === 'called') return isRecentlyCalled(callsByCustomer[b._id]);
      return r === 1;
    });
    return matching
      .map((b, i) => ({ b, i, r: rank(b) }))
      .sort((x, y) => x.r - y.r || x.i - y.i)
      .map((x) => x.b);
  }, [searchedBuyers, recency, frequency, sort, coinsMap, companyId, callsByCustomer, callFilter]);
  const filterKey = `${documentTypes.join(',')}|${fromDate}|${toDate}|${salesPerson}|${recency}|${frequency}|${sort}|${callFilter}|${trimmedSearch}|${purchases.length}`;
  if (pagination.key !== filterKey) {
    setPagination({ key: filterKey, visibleCount: PAGE_SIZE });
  }
  const visibleCount = pagination.key === filterKey ? pagination.visibleCount : PAGE_SIZE;

  const visibleBuyers = filteredBuyers.slice(0, visibleCount);
  const hasMore = visibleCount < filteredBuyers.length;

  const sentinelRef = useRef(null);
  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        setPagination((prev) => ({ ...prev, visibleCount: prev.visibleCount + PAGE_SIZE }));
      }
    }, { rootMargin: '400px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore]);

  const toggleDocumentType = (value) => {
    setDocumentTypes((prev) => (
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    ));
  };

  const clearFilters = () => {
    setDocumentTypes(ALL_DOCUMENT_TYPES);
    setFromDate('');
    setToDate('');
    setSalesPerson(ALL_SALES_PERSONS);
    setRecency('all');
    setFrequency('all');
    setSort('coins_desc');
    setCallFilter('all');
  };

  const segmentFilters = {
    recency, onRecencyChange: setRecency,
    frequency, onFrequencyChange: setFrequency,
    sort, onSortChange: setSort,
  };

  const handleStoreFilterChange = (value) => {
    setStoreFilter(value);
    setSalesPerson(ALL_SALES_PERSONS);
  };

  return (
    <div className="flex w-full flex-col gap-4 p-4 pb-28 md:p-6 md:pb-6">
      {/* Redesign 2026-12-29 (Pearl): a plain-words title, the glass search bar (same as
          orders / walk-ins), soft status notes and pearl buyer cards. Logic unchanged. */}
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Buyers</h1>
        <p className="text-sm text-muted-foreground">
          Customers who bought from this store. Tap a card to see their purchases, or log a call to follow up.
        </p>
      </div>

      <div className="glass-strong sticky top-2 z-10 hidden flex-col gap-2 rounded-2xl p-2.5 md:flex">
        <div className="flex items-center gap-2">
          <SearchField
            className="flex-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search by name or mobile number"
            label="Search buyers"
          />

          <div className="flex flex-1 items-center gap-2">
            <Input
              type="date"
              value={fromDate}
              max={todayDateString()}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="h-11 flex-1 rounded-xl bg-white"
            />
            <span className="shrink-0 text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              value={toDate}
              max={todayDateString()}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="h-11 flex-1 rounded-xl bg-white"
            />
            {(fromDate || toDate) && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => { setFromDate(''); setToDate(''); }}
                aria-label="Clear date filter"
                className={`${PEARL_BTN} w-11 px-0`}
              >
                <X size={14} aria-hidden="true" />
              </Button>
            )}
          </div>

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

          {companyId != null && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleSync}
              disabled={isSyncing}
              aria-label="Refresh"
              title="Refresh purchases"
              className={`${PEARL_BTN} w-11 px-0`}
            >
              <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 empty:hidden">
        {!isLoading && !isError && (
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">{filteredBuyers.length}</span>{' '}
            buyer{filteredBuyers.length !== 1 ? 's' : ''}{hasActiveFilters ? ' matching filters' : ''}
          </p>
        )}
        {isSyncing && (
          <p className={`${NOTE} ${TONE.blue}`}>
            <Loader2 size={13} className="shrink-0 animate-spin" aria-hidden="true" />
            Syncing this store&rsquo;s purchases…
          </p>
        )}
        {isSuperAdmin && companyId == null && (
          <p className={`${NOTE} ${TONE.muted}`}>
            Select a store to sync its purchases.
          </p>
        )}
        {frejunError && companyId != null && (
          <p className={`${NOTE} ${TONE.rose}`}>{frejunError}. Calls logged in the POS still show.</p>
        )}
        {sort === 'coins_desc' && isLoadingCoins && (
          <div className={`${NOTE} ${TONE.amber}`}>
            <Loader2 size={13} className="shrink-0 animate-spin" aria-hidden="true" />
            <span>
              Loading live Lucira points for sorting ({coinsProgress.loaded} of {coinsProgress.total} buyers loaded)…
            </span>
          </div>
        )}
      </div>

      <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {isLoading ? (
          <div className="app-card col-span-full flex items-center justify-center gap-2 rounded-2xl py-10 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Loading buyers…
          </div>
        ) : isError ? (
          <ErrorState
            className="col-span-full"
            title="Couldn't load buyers."
            onRetry={refetch}
          />
        ) : visibleBuyers.length === 0 ? (
          <div className="app-card col-span-full flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center">
            <span className="brand-coin flex size-11 items-center justify-center rounded-full">
              <Users size={18} aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-foreground">
              {trimmedSearch || hasActiveFilters ? 'No matching buyers found.' : 'No past purchases recorded yet.'}
            </p>
            {(trimmedSearch || hasActiveFilters) && (
              <p className="text-xs text-muted-foreground">Try a different name or number, or clear the filters.</p>
            )}
          </div>
        ) : (
          visibleBuyers.map((buyer) => (
            <BuyerListItem
              key={buyer._id}
              buyer={buyer}
              onSelect={() => router.push(`/buyers/${buyer._id}`)}
              callStatus={callsByCustomer[buyer._id]}
              onLogCall={companyId != null ? () => setCallSheetBuyer(buyer) : undefined}
            />
          ))
        )}
      </StaggerList>

      {hasMore && (
        <div ref={sentinelRef} className="flex items-center justify-center py-4">
          <Loader2 size={16} className="animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <BuyersMobileFilterBar
        hasActiveFilters={hasActiveFilters}
        onOpenFilters={() => setIsFilterOpen(true)}
        showSync={companyId != null}
        isSyncing={isSyncing}
        onSync={handleSync}
      />

      <BottomSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filters"
        footerClassName={FILTERS_SHEET_FOOTER_CLS}
        footer={<FiltersSheetFooter onClearAll={clearFilters} onApply={() => setIsFilterOpen(false)} />}
      >
        <div className="flex flex-col gap-5">
          <div className="md:hidden flex flex-col gap-3">
            <SearchField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Search by name or mobile number"
              label="Search buyers"
            />

            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={fromDate}
                max={todayDateString()}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="From date"
                className="h-11 flex-1 rounded-xl bg-white"
              />
              <span className="text-muted-foreground text-sm shrink-0">to</span>
              <Input
                type="date"
                value={toDate}
                max={todayDateString()}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To date"
                className="h-11 flex-1 rounded-xl bg-white"
              />
              {(fromDate || toDate) && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => { setFromDate(''); setToDate(''); }}
                  aria-label="Clear date filter"
                  className={`${PEARL_BTN} w-11 px-0`}
                >
                  <X size={14} aria-hidden="true" />
                </Button>
              )}
            </div>

            <div className="border-t border-(--pearl-edge)" />
          </div>

          <BuyerSegmentFilters {...segmentFilters} />

          {companyId != null && (
            <FilterSelect label="Calls" value={callFilter} onChange={setCallFilter} options={CALL_FILTER_OPTIONS} />
          )}

          <BuyersFilterPanel
            documentTypes={documentTypes}
            onToggleDocumentType={toggleDocumentType}
            hasActiveFilters={documentTypes.length !== ALL_DOCUMENT_TYPES.length || salesPerson !== ALL_SALES_PERSONS}
            onClearFilters={() => { setDocumentTypes(ALL_DOCUMENT_TYPES); setSalesPerson(ALL_SALES_PERSONS); }}
            isSuperAdmin={isSuperAdmin}
            availableStores={availableStores}
            storeFilter={storeFilter}
            onStoreFilterChange={handleStoreFilterChange}
            salesPersons={salesPersons}
            salesPerson={salesPerson}
            onSalesPersonChange={setSalesPerson}
          />
        </div>
      </BottomSheet>

      <BuyerCallSheet
        isOpen={!!callSheetBuyer}
        onClose={() => setCallSheetBuyer(null)}
        companyId={companyId}
        customerId={callSheetBuyer?._id}
        customerName={callSheetBuyer?.customerName}
      />
    </div>
  );
}
