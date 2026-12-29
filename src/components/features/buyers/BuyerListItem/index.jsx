'use client';

import { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { Store, FileText, ClipboardList, Calendar, RotateCcw, ArrowLeftRight, ShoppingBag, Ban, Coins, Mail } from 'lucide-react';
import { CustomerCard, CardHeader, Chip, Figure } from '@/components/features/buyers/buyersUi';
import { formatAmountOrNull } from '@/lib/priceUtils';
import { formatDatePadded } from '@/lib/dateUtils';
import PhoneLink from '@/components/shared/PhoneLink';
import BuyerCallStatus from '@/components/features/buyers/BuyerCallStatus';
import { useLuciraPoints } from '@/hooks/customers/useLuciraPoints';
import { selectActiveStoreId } from '@/store/slices/storeSlice';

/**
 * @param {{
 *   buyer: {
 *     _id: number, customerName: string, customerMobile: string,
 *     stores: string[], invoiceCount: number, orderCount: number,
 *     returnCount: number, exchangeCount: number, buybackCount: number,
 *     cancelledCount: number, hasOutcomes: boolean,
 *     totalSpend: number, lastPurchaseDate: string,
 *   },
 *   onSelect: () => void,
 * }} props
 */

function BuyerPoints({ companyId, partyId, mobile, customerName, points: preloadedPoints }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  const shouldQuery = preloadedPoints == null;
  const { points: queryPoints, isLoading, isAvailable } = useLuciraPoints(
    { companyId, partyId, mobile },
    { enabled: shouldQuery && visible }
  );

  const points = preloadedPoints ?? queryPoints;
  const ready = preloadedPoints != null ? true : isAvailable;
  const loading = preloadedPoints != null ? false : (!visible || isLoading);

  return (
    <div
      ref={ref}
      className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-[#FBF8F6] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]"
    >
      <span className="flex items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <Coins size={10} className="shrink-0" aria-hidden="true" /> Points
      </span>
      <span className="truncate text-sm font-semibold tabular-nums text-foreground">
        {loading ? '…' : ready ? points.toLocaleString('en-IN') : '—'}
      </span>
    </div>
  );
}

// Redesign 2026-12-29 (Pearl): who they are on top, three key figures (spend, purchases,
// Lucira points), what they bought / sent back as chips, and the call status in the foot.
export default function BuyerListItem({ buyer, onSelect, callStatus, onLogCall }) {
  const {
    customerName, customerMobile, customerEmail, stores, invoiceCount, orderCount,
    returnCount, exchangeCount, buybackCount, cancelledCount,
    totalSpend, lastPurchaseDate, purchaseCount, daysSinceLastPurchase,
  } = buyer;

  const activeStoreId = useSelector(selectActiveStoreId);
  const ago = daysSinceLastPurchase != null
    ? (daysSinceLastPurchase === 0 ? 'Today' : `${daysSinceLastPurchase}d ago`)
    : null;
  const hasOutcomes = returnCount > 0 || exchangeCount > 0 || buybackCount > 0 || cancelledCount > 0;

  return (
    <CustomerCard
      onSelect={onSelect}
      footer={onLogCall ? <BuyerCallStatus status={callStatus} buyerJc={buyer.jcName} onLogCall={onLogCall} /> : null}
    >
      <CardHeader
        name={customerName}
        sub={customerMobile ? <PhoneLink phone={customerMobile} className="truncate" onClick={onLogCall} /> : null}
        aside={ago ? <Chip tone="cocoa" icon={Calendar}>{ago}</Chip> : null}
      />

      {(customerEmail || stores?.length > 0) && (
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          {customerEmail && (
            <span className="flex min-w-0 items-center gap-1.5">
              <Mail size={12} className="shrink-0 text-primary/55" aria-hidden="true" />
              <span className="truncate">{customerEmail}</span>
            </span>
          )}
          {stores?.length > 0 && (
            <span className="flex min-w-0 items-center gap-1.5">
              <Store size={12} className="shrink-0 text-primary/55" aria-hidden="true" />
              <span className="truncate">{stores.filter(Boolean).join(', ')}</span>
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 @[22rem]:grid-cols-3">
        <Figure className="col-span-2 @[22rem]:col-span-1" label="Spend" value={formatAmountOrNull(totalSpend) ?? '—'} />
        <Figure label="Purchases" value={purchaseCount ?? 0} />
        {activeStoreId ? (
          <BuyerPoints
            companyId={activeStoreId}
            partyId={Number(buyer._id)}
            mobile={buyer.customerMobile}
            customerName={buyer.customerName}
            points={buyer.luciraPoints}
          />
        ) : <Figure label="Points" value="—" />}
      </div>

      {(invoiceCount > 0 || orderCount > 0 || hasOutcomes) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {invoiceCount > 0 && <Chip tone="cocoa" icon={FileText}>{invoiceCount} invoice{invoiceCount !== 1 ? 's' : ''}</Chip>}
          {orderCount > 0 && <Chip tone="cocoa" icon={ClipboardList}>{orderCount} order{orderCount !== 1 ? 's' : ''}</Chip>}
          {/* Lead-quality signal: an item coming back (or a document getting cancelled) makes this a
              weaker retargeting lead than a buyer whose purchases all stuck — shown in rose. */}
          {returnCount > 0 && <Chip tone="rose" icon={RotateCcw}>{returnCount} returned</Chip>}
          {exchangeCount > 0 && <Chip tone="rose" icon={ArrowLeftRight}>{exchangeCount} exchanged</Chip>}
          {buybackCount > 0 && <Chip tone="rose" icon={ShoppingBag}>{buybackCount} bought back</Chip>}
          {cancelledCount > 0 && <Chip tone="rose" icon={Ban}>{cancelledCount} cancelled</Chip>}
        </div>
      )}

      <p className="mt-auto flex items-center gap-1.5 text-xs text-muted-foreground">
        <Calendar size={12} className="shrink-0" aria-hidden="true" />
        Last purchase {formatDatePadded(lastPurchaseDate)}
      </p>
    </CustomerCard>
  );
}
