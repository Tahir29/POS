'use client';

import { Loader2 } from 'lucide-react';
import { useMemo } from 'react';
import CartItemRow from '@/components/features/cart/CartItemRow';
import CartEmptyState from '@/components/features/cart/CartEmptyState';
import CartSummary from '@/components/features/cart/CartSummary';
import CartCustomerTag from '@/components/features/cart/CartCustomerTag';
import DiscountSection from '@/components/features/checkout/DiscountSection';
import ProceedToCheckoutButton from '@/components/features/cart/ProceedToCheckoutButton';
import DeferredFreeGiftNote from '@/components/features/cart/DeferredFreeGiftNote';
import { useCart } from '@/hooks/cart/useCart';
import { useCheckoutPricing } from '@/hooks/checkout/useCheckoutPricing';
import { buildCartDisplayRows, combineGroupTotals, getPromoBreakdown } from '@/services/checkoutPricingService';
import { useRedirectOnCustomerChange } from '@/hooks/checkout/useRedirectOnCustomerChange';
import { roundToNearestRupee } from '@/lib/priceUtils';
import { useCartTotals } from '@/hooks/cart/useCartTotals';

export default function CartPage() {
  useRedirectOnCustomerChange();

  const {
    items,
    appliedPromos,
    customerName,
    customerMobile,
    isEmpty,
    removeItem,
    updateQuantity,
    setMakeToOrder,
    fulfillmentOrderId,
    detachCustomer,
  } = useCart();
  
  const { invoice, order, isLoading: isPricing, error: pricingError } = useCheckoutPricing({ refetchOnWindowFocus: true });
  const displayRows = useMemo(
    () => buildCartDisplayRows(items, { invoice, order }),
    [items, invoice, order]
  );
  const pricedTotals = (invoice || order)
    ? combineGroupTotals(invoice?.totals ?? null, order?.totals ?? null)
    : null;
    
  const discountBreakdown = getPromoBreakdown(appliedPromos, [
    ...(invoice?.promotionDetails ?? []),
    ...(order?.promotionDetails ?? []),
  ]);

  // Shown in the phone/tablet checkout dock; the full bill is in CartSummary.
  const cartTotals = useCartTotals();
  const dockTotal = roundToNearestRupee(pricedTotals ? pricedTotals.netAmount : cartTotals.total);
  const itemCount = displayRows.reduce((sum, row) => sum + (row.displayQuantity ?? 1), 0);

  if (isEmpty) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col p-4 md:p-6">
        <div className="app-card rounded-3xl">
          <CartEmptyState />
        </div>
      </div>
    );
  }

  return (
    // Redesign 2026-12-26: items on the left; on lg+ the offers, bill and checkout
    // button sit in a sticky panel on the right. Below lg it is one column with a
    // frosted checkout dock at the bottom (same pattern as the product page).
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <div className="flex flex-col gap-4 p-4 md:p-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <CartCustomerTag
            customerName={customerName}
            customerMobile={customerMobile}
            onDetach={detachCustomer}
          />

          {pricingError && (
            <p className="rounded-2xl bg-[#FAE6E3] px-4 py-3 text-sm text-[#86352E]">
              {pricingError.serverMessage ?? pricingError.message}
            </p>
          )}

          {/* While an offer/quantity change re-prices, the last prices stay on screen, dimmed (useCheckoutPricing). */}
          <section
            aria-busy={isPricing}
            className={`app-card rounded-3xl px-4 transition-opacity duration-200 md:px-5 ${isPricing && (invoice || order) ? 'opacity-60' : ''}`}
          >
            <div className="flex items-center justify-between border-b border-(--pearl-edge) py-3.5">
              <h2 className="text-sm font-semibold text-foreground">Items in cart</h2>
              <span className="app-chip">{itemCount} {itemCount === 1 ? 'piece' : 'pieces'}</span>
            </div>
            {isPricing && (invoice || order) && (
              <p className="flex items-center gap-1.5 pt-3 text-xs font-medium text-muted-foreground" role="status">
                <Loader2 size={12} className="animate-spin" aria-hidden="true" /> Updating prices…
              </p>
            )}
            {displayRows.map((row) => (
              <CartItemRow
                key={row.key}
                item={row.item}
                displayQuantity={row.displayQuantity}
                // Billing an order: its pieces are fixed (remove the customer to start a different sale).
                readOnly={!!fulfillmentOrderId}
                onUpdateQuantity={updateQuantity}
                onRemove={fulfillmentOrderId ? undefined : removeItem}
                onToggleMakeToOrder={fulfillmentOrderId ? undefined : setMakeToOrder}
                priced={row.priced}
                // Full breakdown shown on this page only — mini cart drawer omits it.
                showPriceBreakdown
                // Component-level pcs/weight subtitles — cart and checkout only, not the mini cart drawer.
                showComponentDetails
                // Same "available at other stores" panel the PDP shows, per line — cart and checkout only.
                showStockAcrossStores
              />
            ))}
          </section>
          <DeferredFreeGiftNote items={items} invoice={invoice} order={order} />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
          <DiscountSection />

          <section className="app-card rounded-3xl p-4 md:p-5">
            <h2 className="mb-1 text-sm font-semibold text-foreground">Bill summary</h2>
            <CartSummary totals={pricedTotals} isPricing={isPricing} discountBreakdown={discountBreakdown} />
          </section>

          <div className="hidden lg:block">
            <ProceedToCheckoutButton />
          </div>
        </aside>
      </div>

      {/* Phone / tablet: frosted dock pinned to the bottom of the scroll area. */}
      <div className="sticky bottom-0 z-20 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-3 md:px-6 lg:hidden">
        <div className="glass-strong flex items-center gap-3 rounded-2xl p-3">
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-muted-foreground">Total</span>
            <span className="truncate text-lg font-semibold tabular-nums text-primary">
              ₹{dockTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="ml-auto shrink-0 sm:w-full sm:max-w-xs">
            <ProceedToCheckoutButton />
          </div>
        </div>
      </div>
    </div>
  );
}
