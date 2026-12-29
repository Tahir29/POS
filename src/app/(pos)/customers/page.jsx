'use client';

import { useEffect, useRef, useState } from 'react';
import { UserPlus, ChevronLeft, ChevronRight, Loader2, SearchX, Users } from 'lucide-react';
import { SearchField } from '@/components/features/buyers/buyersUi';
import EmptyState from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import BottomSheet from '@/components/shared/BottomSheet';
import { StaggerList } from '@/components/shared/StaggerList';
import CustomerListItem from '@/components/features/customers/CustomerListItem';
import CustomerDetailSheet from '@/components/features/customers/CustomerDetailSheet';
import NewCustomerForm from '@/components/features/customers/NewCustomerForm';
import ErrorState from '@/components/shared/ErrorState';
import { useCustomerList } from '@/hooks/customer/useCustomerList';
import { useCustomerLookup } from '@/hooks/customer/useCustomerLookup';
import { useCustomerSearch } from '@/hooks/customer/useCustomerSearch';
import { useCart } from '@/hooks/cart/useCart';
import APP_CONFIG from '@/constants/appConfig';
import { indianMobileFromQuery } from '@/lib/phoneFormat';

export default function CustomersPage() {
  const [inputVal, setInputVal] = useState('');
  const [searchQuery, setSearchQuery] = useState(''); // debounced value
  const [skip, setSkip] = useState(0);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isNewCustomerOpen, setIsNewCustomerOpen] = useState(false);

  const debounceRef = useRef(null);

  const { customers, totalCount, take, isLoading, isFetching, isError: isListError, refetch: refetchList } = useCustomerList({ skip });
  const cart = useCart();

  const trimmed = searchQuery.trim();
  const mobileQuery = indianMobileFromQuery(trimmed);
  const isMobileSearch = !!mobileQuery;
  const isNameSearch = !isMobileSearch && trimmed.length >= APP_CONFIG.SEARCH.MIN_QUERY_LENGTH;

  const { customer: lookedUpCustomer, isLoading: isLookingUp, notFound, isError: isLookupError, refetch: refetchLookup } = useCustomerLookup(
    mobileQuery ?? '',
    { enabled: isMobileSearch }
  );

  const { results: nameResults, isLoading: isNameSearching, isError: isNameSearchError } = useCustomerSearch(trimmed, {
    enabled: isNameSearch,
  });

  // ── Debounced search input ──────────────────────────────
  const handleChange = (e) => {
    const val = e.target.value;
    setInputVal(val);
    clearTimeout(debounceRef.current);
    if (val.trim() === '') {
      setSearchQuery('');
      return;
    }
    debounceRef.current = setTimeout(() => setSearchQuery(val), APP_CONFIG.SEARCH.DEBOUNCE_MS);
  };

  const handleClear = () => {
    clearTimeout(debounceRef.current);
    setInputVal('');
    setSearchQuery('');
  };

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  const displayList = isMobileSearch
    ? (lookedUpCustomer ? [lookedUpCustomer] : [])
    : isNameSearch
      ? nameResults
      : customers;

  const totalPages = Math.max(1, Math.ceil(totalCount / take));
  const currentPage = Math.floor(skip / take) + 1;
  
  const wouldSwitchCustomer = (incomingId) => {
    if (cart.isEmpty) return false;
    if (!cart.customerId) return false;
    return cart.customerId !== incomingId;
  };
  const handleAttach = (customer) => {
    if (wouldSwitchCustomer(customer.customerId)) {
      cart.detachCustomer();
    }
    cart.attachCustomer({ ...customer, customerContactMobile: isMobileSearch ? mobileQuery : null });
    setSelectedCustomer(null);
  };

  const isSearchActive = isMobileSearch || isNameSearch;
  const isBusy = isLoading
    || (isMobileSearch && isLookingUp)
    || (isNameSearch && isNameSearching);
  const isErrored = isMobileSearch ? isLookupError : isNameSearch ? isNameSearchError : isListError;
  const errorRetry = isMobileSearch ? refetchLookup : isNameSearch ? undefined : refetchList;

  return (
    <div className="flex flex-col gap-4 w-full p-4 md:p-6">
      {/* Redesign 2026-12-29 (Pearl): title, then the pinned glass search bar used on Catalog, Orders and Invoices. */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Customers</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {isSearchActive ? 'Search results' : totalCount > 0 ? `${totalCount.toLocaleString('en-IN')} customers` : 'Find a customer by name or mobile'}
          </p>
        </div>
      </div>
      <div className="glass-strong sticky top-2 z-10 flex items-center gap-2 rounded-2xl p-2.5">
        <SearchField
          value={inputVal}
          onChange={handleChange}
          onClear={handleClear}
          placeholder="Search by name or mobile number"
          label="Search customers"
          className="flex-1"
        />
        <Button type="button" onClick={() => setIsNewCustomerOpen(true)} className="h-11 shrink-0 gap-2 rounded-xl px-3 font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:px-4" aria-label="New Customer">
          <UserPlus size={16} aria-hidden="true" />
          <span className="hidden sm:inline">New Customer</span>
        </Button>
      </div>

      <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {isBusy ? (
          <div className="col-span-full flex items-center justify-center gap-2 rounded-2xl bg-white/50 py-12 text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            {isNameSearch ? 'Searching customers…' : 'Loading customers…'}
          </div>
        ) : isErrored ? (
          <ErrorState
            className="col-span-full"
            title="Couldn't load customers."
            onRetry={errorRetry}
          />
        ) : isMobileSearch && notFound ? (
          <EmptyState
            className="col-span-full"
            icon={SearchX}
            title="No customer found with this mobile number."
            action={(
              <Button type="button" onClick={() => setIsNewCustomerOpen(true)} className="h-11 gap-2 rounded-xl font-semibold">
                <UserPlus size={16} aria-hidden="true" />
                Create New Customer
              </Button>
            )}
          />
        ) : displayList.length === 0 ? (
          <EmptyState
            className="col-span-full"
            icon={isSearchActive ? SearchX : Users}
            title={isSearchActive ? 'No matching customers found.' : 'No customers found.'}
          />
        ) : (
          displayList.map((customer) => (
            <CustomerListItem
              key={customer.customerId}
              customer={customer}
              onSelect={() => setSelectedCustomer(customer)}
            />
          ))
        )}
      </StaggerList>
      {!isSearchActive && totalCount > take && (
        <div className="glass-strong sticky bottom-3 z-10 flex items-center justify-between gap-2 rounded-2xl p-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSkip((s) => Math.max(0, s - take))}
            disabled={skip === 0 || isFetching}
            aria-label="Previous page"
            className="size-10 rounded-xl border-(--pearl-edge) bg-white p-0 shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]"
          >
            <ChevronLeft size={16} aria-hidden="true" />

          </Button>
          <span className="text-center text-sm text-muted-foreground">
            Page <span className="font-semibold text-foreground">{currentPage}</span> of {totalPages}
            <span className="hidden sm:inline"> · {totalCount} customers</span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSkip((s) => s + take)}
            disabled={skip + take >= totalCount || isFetching}
            aria-label="Next page"
            className="size-10 rounded-xl border-(--pearl-edge) bg-white p-0 shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]"
          >

            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
      )}

      <CustomerDetailSheet
        customer={selectedCustomer}
        isOpen={!!selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
        onAttach={() => handleAttach(selectedCustomer)}
        isAttached={cart.customerId === selectedCustomer?.customerId}
      />

      <BottomSheet
        isOpen={isNewCustomerOpen}
        onClose={() => setIsNewCustomerOpen(false)}
        title="New Customer"
      >
        <NewCustomerForm
          defaultMobile={isMobileSearch ? mobileQuery : ''}
          onCreated={(customer) => {
            handleAttach(customer);
            setIsNewCustomerOpen(false);
          }}
        />
      </BottomSheet>
    </div>
  );
}