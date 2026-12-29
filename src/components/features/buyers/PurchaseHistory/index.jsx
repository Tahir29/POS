'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  ArrowLeftRight, ClipboardList, CreditCard, FileText, Loader2, RefreshCw,
  RotateCcw, ShoppingBag, Store, Tag, User, Coins, Calendar, Gem, Receipt,
} from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import PillTabs from '@/components/shared/PillTabs';
import ErrorState from '@/components/shared/ErrorState';
import { useBuyerHistory } from '@/hooks/buyers/useBuyerHistory';
import { useSyncBuyerHistory } from '@/hooks/buyers/useSyncBuyerHistory';
import { deriveDocumentStatus } from '@/hooks/customer/useCustomerOrders';
import APP_CONFIG from '@/constants/appConfig';
import { formatAmountOrNull } from '@/lib/priceUtils';
import { formatDatePadded } from '@/lib/dateUtils';
import { useLuciraPoints } from '@/hooks/customers/useLuciraPoints';
import { selectActiveStoreId } from '@/store/slices/storeSlice';

const TABS = [
  { key: 'invoice', label: 'Invoice', pluralLabel: 'invoices', icon: FileText },
  { key: 'order', label: 'Order', pluralLabel: 'orders', icon: ClipboardList },
  { key: 'return', label: 'Return', pluralLabel: 'returns', icon: RotateCcw },
  { key: 'exchange', label: 'Exchange', pluralLabel: 'exchanges', icon: ArrowLeftRight },
  { key: 'buyback', label: 'Buy Back', pluralLabel: 'buy backs', icon: ShoppingBag },
];
const ALL_STORES = 'all';
// Redesign 2026-12-29 (Pearl): soft tone + icon per document type for the purchase cards.
const DOCUMENT_TYPE_TONE = {
  invoice: 'bg-[#E2F3E8] text-[#145C37]',
  order: 'bg-[#E8EEF8] text-[#2F4A7A]',
  return: 'bg-[#FAE6E3] text-[#86352E]',
  exchange: 'bg-[#F8EBD5] text-[#6F4A1B]',
  buyback: 'bg-[#F6EEEC] text-primary',
};
const DOCUMENT_TYPE_ICON = Object.fromEntries(TABS.map((t) => [t.key, t.icon]));

/** Header-level pill that displays and logs Lucira points on load and on click */
function CustomerPoints({ companyId, partyId, mobile, customerName }) {
  const { points, isLoading, isAvailable } = useLuciraPoints(
    { companyId, partyId, mobile },
    { enabled: !!companyId && !!partyId && !!mobile }
  );

  // useEffect(() => {
  //   if (!isLoading && isAvailable) {
  //     console.log(
  //       `%c[Lucira Points] ${customerName || 'Customer'} (${mobile})`,
  //       'color: #d97706; font-weight: bold;',
  //       { customerName, partyId, mobile, points }
  //     );
  //   }
  // }, [isLoading, isAvailable, points, customerName, mobile, partyId]);

  // const handleClick = () => {
  //   console.log(
  //     `%c[Lucira Points Clicked] ${customerName || 'Customer'} (${mobile})`,
  //     'color: #d97706; font-weight: bold;',
  //     { customerName, partyId, mobile, points }
  //   );
  // };

  return (
    <button
      type="button"
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-3 text-xs font-semibold text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)] transition-shadow hover:shadow-[inset_0_0_0_1px_rgba(201,162,107,0.6)]"
    >
      <Coins size={14} className="shrink-0 text-[#B8894E]" aria-hidden="true" />
      {isLoading
        ? 'Lucira points …'
        : isAvailable
        ? `${points.toLocaleString('en-IN')} Lucira points`
        : 'Lucira points —'}
    </button>
  );
}

function PurchaseCard({ purchase }) {
  const {
    documentType, documentNo, transactionId, documentDate,
    documentStatus, balanceAmount, receiptAmount,
    storeName, salesPersonName, items, promotions, payments, totalAmount,
  } = purchase;
  const isCancelled = deriveDocumentStatus(documentStatus, balanceAmount, receiptAmount)
    === APP_CONFIG.ORDER_STATUS.CANCELLED;

  const TypeIcon = DOCUMENT_TYPE_ICON[documentType] ?? Receipt;
  const SECTION = 'flex flex-col gap-1.5 rounded-xl px-3 py-2.5';

  return (
    <div className={`app-card flex flex-col overflow-hidden rounded-2xl ${isCancelled ? 'opacity-80' : ''}`}>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
            <TypeIcon size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-all text-[15px] font-semibold leading-tight text-foreground">
              {documentNo || `#${transactionId}`}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${DOCUMENT_TYPE_TONE[documentType] ?? 'bg-[#F3EFED] text-[#6B5B58]'}`}>
                {documentType}
              </span>
              {isCancelled && (
                <span className="rounded-full bg-[#FAE6E3] px-2 py-0.5 text-[11px] font-semibold text-[#86352E]">Cancelled</span>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar size={11} aria-hidden="true" />
                {formatDatePadded(documentDate)}
              </span>
            </div>
          </div>
        </div>

        {(storeName || salesPersonName) && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            {storeName && (
              <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-[#F3EFED] px-2.5 py-1 text-[#6B5B58]">
                <Store size={12} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{storeName}</span>
              </span>
            )}
            {salesPersonName && (
              <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-[#F3EFED] px-2.5 py-1 text-[#6B5B58]">
                <User size={12} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{salesPersonName}</span>
              </span>
            )}
          </div>
        )}

        {items?.length > 0 && (
          <div className={`${SECTION} bg-[#FBF8F6] shadow-[inset_0_0_0_1px_var(--pearl-edge)]`}>
            {items.map((item, idx) => (
              <div key={`${item.item_id ?? 'item'}-${idx}`} className="flex items-start justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-start gap-2 text-foreground">
                  <Gem size={13} className="mt-1 shrink-0 text-primary/50" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {item.item_name || 'Item'}
                      {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                    </span>
                    {(item.item_weight || item.item_size) && (
                      <span className="block text-xs text-muted-foreground">
                        {[item.item_weight ? `${item.item_weight} g` : null, item.item_size ? `Size ${item.item_size}` : null].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </span>
                </span>
                {formatAmountOrNull(item.price) && (
                  <span className="shrink-0 tabular-nums text-foreground">{formatAmountOrNull(item.price)}</span>
                )}
              </div>
            ))}
          </div>
        )}

        {promotions?.length > 0 && (
          <div className={`${SECTION} bg-[#EEF8F1] shadow-[inset_0_0_0_1px_#CBE8D5]`}>
            {promotions.map((promo) => (
              <div key={promo.code} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-1.5 text-[#145C37]">
                  <Tag size={12} className="shrink-0" aria-hidden="true" />
                  <span className="wrap-break-word">{promo.name}</span>
                </span>
                {formatAmountOrNull(promo.amount) && (
                  <span className="shrink-0 font-medium tabular-nums text-[#145C37]">-{formatAmountOrNull(promo.amount)}</span>
                )}
              </div>
            ))}
          </div>
        )}

        {payments?.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {payments.map((payment, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#F3EFED]" aria-hidden="true">
                    <CreditCard size={12} />
                  </span>
                  <span className="break-all">
                    {payment.modeName || 'Payment'}
                    {payment.refNo ? ` · Ref: ${payment.refNo}` : ''}
                  </span>
                </span>
                {formatAmountOrNull(payment.amount) && (
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatAmountOrNull(payment.amount)}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_1px_0_rgba(201,162,107,0.3)]">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6F4A1B]">Total</span>
        <span className="text-lg font-semibold tabular-nums text-foreground">{formatAmountOrNull(totalAmount) ?? '—'}</span>
      </div>
    </div>
  );
}

/** Read-only purchase history for one customer across every store (POS DB), refreshed from OrnaVerse on open. */
export default function PurchaseHistory({ customerId }) {
  const activeStoreId = useSelector(selectActiveStoreId);
  const { purchases, isLoading, isError, refetch } = useBuyerHistory(customerId);
  const { sync, isSyncing } = useSyncBuyerHistory();
  const [activeTab, setActiveTab] = useState('invoice');
  const [store, setStore] = useState(ALL_STORES);

  const customerMobile = purchases.find((p) => p.customerMobile)?.customerMobile;
  const customerName = purchases.find((p) => p.customerName)?.customerName;

  const syncedForRef = useRef(null);
  useEffect(() => {
    if (!customerId || syncedForRef.current === customerId) return;
    syncedForRef.current = customerId;
    sync(customerId).then(() => refetch()).catch((err) => console.warn('[buyers/sync]', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  const stores = useMemo(() => [...new Set(purchases.map((p) => p.storeName).filter(Boolean))].sort(), [purchases]);
  const inStore = useMemo(
    () => (store === ALL_STORES ? purchases : purchases.filter((p) => p.storeName === store)),
    [purchases, store],
  );
  const purchasesByTab = useMemo(() => {
    const byType = new Map(TABS.map((t) => [t.key, []]));
    for (const p of inStore) byType.get(p.documentType)?.push(p);
    return byType;
  }, [inStore]);
  const tabsWithCounts = useMemo(() => TABS.map((t) => ({
    ...t,
    label: `${t.label} (${purchasesByTab.get(t.key)?.length ?? 0})`,
  })), [purchasesByTab]);
  const visiblePurchases = purchasesByTab.get(activeTab) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 min-w-48 text-xs text-muted-foreground">
          {isSyncing ? (
            <span className="flex items-center gap-1.5">
              <Loader2 size={12} className="animate-spin" aria-hidden="true" />
              Checking OrnaVerse for new purchases…
            </span>
          ) : 'Every store · read only'}
        </p>

        {/* Lucira points pill button */}
        {activeStoreId && customerMobile && (
          <CustomerPoints
            companyId={activeStoreId}
            partyId={Number(customerId)}
            mobile={customerMobile}
            customerName={customerName}
          />
        )}

        {stores.length > 1 && (
          <Select value={store} onValueChange={setStore}>
            <SelectTrigger className="h-9 w-full rounded-xl bg-white sm:w-64" aria-label="Store"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL_STORES}>All stores</SelectItem>
              {stores.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => sync(customerId).then(() => refetch())}
          disabled={isSyncing}
          className="h-9 gap-1.5 rounded-xl border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]"
        >
          <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {!isLoading && !isError && purchases.length > 0 && (
        <PillTabs
          scrollable
          tabs={tabsWithCounts}
          value={activeTab}
          onChange={setActiveTab}
          getKey={(t) => t.key}
          getLabel={(t) => t.label}
          getIcon={(t) => t.icon}
        />
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Loading purchase history…
        </div>
      ) : isError ? (
        <ErrorState title="Couldn't load purchase history." onRetry={refetch} />
      ) : purchases.length === 0 ? (
        <EmptyState icon={ShoppingBag} title={isSyncing ? 'Checking for purchases…' : 'No purchases recorded for this customer.'} />
      ) : visiblePurchases.length === 0 ? (
        <EmptyState
          icon={TABS.find((t) => t.key === activeTab)?.icon ?? Receipt}
          title={`No ${TABS.find((t) => t.key === activeTab)?.pluralLabel ?? 'records'} for this customer.`}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visiblePurchases.map((purchase) => (
            <PurchaseCard key={purchase._id} purchase={purchase} />
          ))}
        </div>
      )}
    </div>
  );
}