'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector, useDispatch } from 'react-redux';
import { ShieldCheck, Package, Receipt, CreditCard, UserCog, Bookmark, Hammer, Loader2, CheckCircle2 } from 'lucide-react';
import StepHeader, { StepBadge } from '@/components/features/checkout/CheckoutStep';
import ConfirmDialog    from '@/components/shared/ConfirmDialog';
import CheckoutCustomerSummary  from '@/components/features/checkout/CheckoutCustomerSummary';
import CheckoutPanCapture       from '@/components/features/checkout/CheckoutPanCapture';
import DiscountSection          from '@/components/features/checkout/DiscountSection';
import SpecialInstructionsSection, { isoDay } from '@/components/features/checkout/SpecialInstructionsSection';
import CheckoutPaymentSection   from '@/components/features/checkout/CheckoutPaymentSection';
import CheckoutTrustStrip       from '@/components/features/checkout/CheckoutTrustStrip';
import SalesPersonSelect        from '@/components/features/checkout/SalesPersonSelect';
import { useSalesPersonOptions } from '@/hooks/schemes/useSalesPersonOptions';
import CartItemRow              from '@/components/features/cart/CartItemRow';
import DeferredFreeGiftNote     from '@/components/features/cart/DeferredFreeGiftNote';
import CartSummary              from '@/components/features/cart/CartSummary';
import PlaceOrderButton         from '@/components/features/checkout/PlaceOrderButton';
import { useCart }                    from '@/hooks/cart/useCart';
import { useCarryOverOrderPromos }    from '@/hooks/checkout/useCarryOverOrderPromos';
import { useCartTotals }              from '@/hooks/cart/useCartTotals';
import { useCustomerSession }         from '@/hooks/customer/useCustomerSession';
import { useRedirectOnCustomerChange } from '@/hooks/checkout/useRedirectOnCustomerChange';
import { useCreateInvoice }           from '@/hooks/checkout/useCreateInvoice';
import { useCreateOrder }             from '@/hooks/checkout/useCreateOrder';
import { useCreateReserve, reserveBlocker } from '@/hooks/checkout/useCreateReserve';
import { useCheckoutPricing }         from '@/hooks/checkout/useCheckoutPricing';
import { buildCartDisplayRows, getPromoBreakdown } from '@/services/checkoutPricingService';
import { useBackGuard } from '@/contexts/NavigationGuardContext';
import { useSmartBack }  from '@/hooks/navigation/useSmartBack';
import { checkoutSchema }             from '@/validators/checkoutSchema';
import { selectActiveStoreId } from '@/store/slices/storeSlice';
import { selectFulfillmentSalesPersonId } from '@/store/slices/cartSlice';
import { setCheckoutInProgress } from '@/store/slices/uiSlice';
import tracker from '@/lib/analytics/tracker';
import EVENTS, { GA_ECOMMERCE_EVENTS, WEBENGAGE_EVENTS } from '@/lib/analytics/events';
import { buildBeginCheckoutData, buildShippingInfoData, buildPaymentFailureData, cartItemsToCheckoutItems } from '@/lib/analytics/webengageEvents';
import { formatAmount } from '@/lib/priceUtils';
import APP_CONFIG from '@/constants/appConfig';
import { useMetalRateGuard } from '@/hooks/checkout/useMetalRateGuard';
import { mightHaveBeenSaved } from '@/lib/checkout/placedDocumentCheck';

const { LOYALTY_MODE_TYPE } = APP_CONFIG.PAYMENT_MODES;

function CheckoutScreen() {
  const router  = useRouter();
  const dispatch = useDispatch();
  const { items, appliedPromos, isEmpty, clearCartKeepCustomer, removeItem, setMakeToOrder, fulfillmentOrderId, fulfillmentOrderNo } = useCart();
  // Billing an order ("Bill now"): the pieces and offers are the order's own and can't be changed here.
  const isBillingOrder = !!fulfillmentOrderId;
  const orderSalesPersonId = useSelector(selectFulfillmentSalesPersonId);
  const { total }          = useCartTotals();
  const { customerId, customerName, customerMobile } = useCustomerSession();
  const activeStoreId      = useSelector(selectActiveStoreId);
  const customerAddress    = useSelector((s) => s.cart.customerAddress);
  const { goBack, clearGuard } = useSmartBack();

  const {
    placeInvoice,
    isPlacingInvoice,
  } = useCreateInvoice();

  const {
    placeOrder,
    isPlacingOrder,
  } = useCreateOrder();

  const {
    invoice, order,
    isLoading: isPricing,
    error: pricingError,
  } = useCheckoutPricing({ refetchOnWindowFocus: true });
  useCarryOverOrderPromos({ invoice, order, isPricing });
  const doc = invoice ?? order;
  const hasDoc = !!doc;
  const [saleMode, setSaleMode] = useState(useSearchParams().get('mode') === 'reserve' ? 'reserve' : 'sale');
  const canReserve = !!invoice && !order && !isBillingOrder;
  const isReserve = canReserve && saleMode === 'reserve';
  const documentType = isReserve ? 'reserve' : invoice ? 'invoice' : 'order';
  const { placeReserve, isPlacingReserve } = useCreateReserve();
  const reserveIssue = isReserve
    ? reserveBlocker(invoice?.lineItems, { customerId, hasPromos: appliedPromos.length > 0 })
    : null;
  const discountBreakdown = getPromoBreakdown(appliedPromos, doc?.promotionDetails ?? []);

  const [payments, setPayments] = useState([]);
  const [chosenSalesPersonId, setSalesPersonId] = useState(null);
  const { salesPersons } = useSalesPersonOptions(activeStoreId);
  // Billing an order defaults to the consultant who booked it, when they are on this store's list; still changeable.
  const orderSalesPersonListed = orderSalesPersonId != null
    && salesPersons.some((p) => p.employee_id === orderSalesPersonId);
  const salesPersonId = chosenSalesPersonId ?? (orderSalesPersonListed ? orderSalesPersonId : null);
  const salesPersonName = salesPersons.find((p) => p.employee_id === salesPersonId)?.employee_name ?? null;
  const [panNumber, setPanNumber]     = useState(null);
  const [panDocument, setPanDocument] = useState(null);
  const [specialInstructions, setSpecialInstructions] = useState('');
  // Expected delivery (Order only). OrnaVerse fills each order line's
  // delivery_date itself when none is sent, so the date is only sent when the
  // consultant actually changes it. The default shown is the priced lines' own
  // delivery_date when SetSalesItems returns one, else OrnaVerse's observed
  // default (document date + ORDER_DEFAULT_DELIVERY_DAYS).
  const [deliveryDateOverride, setDeliveryDateOverride] = useState(null);
  const defaultDeliveryDate = useMemo(() => {
    const fromLines = order?.lineItems?.find((l) => l.delivery_date)?.delivery_date;
    if (fromLines) return String(fromLines).slice(0, 10);
    const d = new Date();
    d.setDate(d.getDate() + APP_CONFIG.ORDER_DEFAULT_DELIVERY_DAYS);
    return isoDay(d);
  }, [order]);
  const deliveryDate = deliveryDateOverride || defaultDeliveryDate;
  const changedDeliveryDate = deliveryDateOverride && deliveryDateOverride !== defaultDeliveryDate
    ? deliveryDateOverride
    : null;
  const [isBackConfirmOpen, setIsBackConfirmOpen] = useState(false);
  const [isPaymentConfirmOpen, setIsPaymentConfirmOpen] = useState(false);
  // OrnaVerse's "eligible for Gold Rate Lock" question, asked while an order is being saved (useCreateOrder).
  const [goldLockPrompt, setGoldLockPrompt] = useState(null);
  const askGoldLock = () => new Promise((resolve) => setGoldLockPrompt({ resolve }));
  const answerGoldLock = (lock) => {
    goldLockPrompt?.resolve(lock);
    setGoldLockPrompt(null);
  };

  const displayRows = useMemo(
    () => buildCartDisplayRows(items, { invoice, order }),
    [items, invoice, order]
  );

  const amountCollected = payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const isSubmitting = isPlacingInvoice || isPlacingOrder || isPlacingReserve;
  const payableTotal = doc?.amountDue ?? 0;
  const creditApplied = payments.find((p) => p.modeType === LOYALTY_MODE_TYPE)?.amount ?? 0;
  // Loyalty coins and applied balances (return/advance credits) are never taken on the terminal.
  const terminalAmount = payments
    .filter((p) => !p.nectorPromotion && !p.creditRef)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const noTerminalPayment = terminalAmount <= 0;
  const [isConfirmed, setIsConfirmed] = useState(false);

  const backGuard = useCallback(() => {
    if (items.length > 0 && !isConfirmed) {
      setIsBackConfirmOpen(true);
      return false;
    }
    return true;
  }, [items.length, isConfirmed]);
  useBackGuard(backGuard);

  const handleConfirmLeave = () => {
    clearGuard();
    setIsBackConfirmOpen(false);
    goBack();
  };
  useRedirectOnCustomerChange(!isConfirmed);

  useEffect(() => {
    if (isEmpty && !isConfirmed) {
      router.replace('/cart');
    }
  }, [isEmpty, isConfirmed, router]);

  useEffect(() => {
    if (isEmpty) return;
    tracker.trackEcommerce(GA_ECOMMERCE_EVENTS.BEGIN_CHECKOUT, EVENTS.CHECKOUT_STARTED, {
      value:    total,
      currency: 'INR',
      items:    items.map((item) => ({
        item_id:           String(item.itemId),
        item_name:         item.itemName,
        item_sku:          item.sku,
        item_category:     item.attributes?.category ?? null,
        item_sub_category: item.attributes?.sub_category ?? null,
        item_brand:        item.attributes?.brand ?? null,
        item_collection:   item.attributes?.collection ?? null,
        item_karat:        item.attributes?.karat ?? null,
        item_metal:        item.attributes?.metal ?? null,
        item_color:        item.attributes?.metal_color ?? null,
        item_size:         item.sizeName ?? item.attributes?.size_name ?? null,
        item_weight:       item.attributes?.net_weight ?? item.attributes?.gross_weight ?? null,
        gemstone_type:     item.attributes?.gemstone_type ?? null,
        gemstone_color:    item.attributes?.gemstone_color ?? null,
        price:     item.unitPrice,
        quantity:  item.quantity,
      })),
    });
    const checkoutKey = `${items.map((i) => `${i.itemId}:${i.sizeId ?? ''}:${i.quantity}`).join(',')}|${total}`;
    tracker.trackWebEngage(WEBENGAGE_EVENTS.BEGIN_CHECKOUT, buildBeginCheckoutData({
      value:       total,
      items:       cartItemsToCheckoutItems(items),
      couponCodes: appliedPromos.map((p) => p.promoCode),
    }), { onceKey: checkoutKey });
    if (customerAddress) {
      tracker.trackWebEngage(WEBENGAGE_EVENTS.ADD_SHIPPING_INFO, buildShippingInfoData({
        value:       total,
        items:       cartItemsToCheckoutItems(items),
        couponCodes: appliedPromos.map((p) => p.promoCode),
      }), { onceKey: checkoutKey });
    }
  }, []);

  useEffect(() => {
    if (isConfirmed) return;
    const handleBeforeUnload = (e) => {
      if (items.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [items.length, isConfirmed]);
  const validation = hasDoc ? checkoutSchema.safeParse({
    customerId, salesPersonId,
    paymentModes: payments,
    totalAmount:  doc.amountDue,
    cartTotal:    doc.amountDue,
    panNumber,
    panDocument,
    allowPartialPayment: documentType !== 'invoice',
  }) : { success: true };

  const isValid = validation.success && hasDoc && !isPricing && !pricingError && !reserveIssue;
  const metalRateGuard = useMetalRateGuard();

  const handlePlaceOrderClick = () => {
    if (!isValid || isSubmitting) return;
    setIsPaymentConfirmOpen(true);
  };
  const handlePaymentConfirmed = async () => {
    dispatch(setCheckoutInProgress(true));

    if (isReserve) {
      try {
        const outcome = await placeReserve({ paymentModes: payments, salesPersonId, pricedLineItems: invoice.lineItems, panNumber });
        setIsConfirmed(true);
        if (!isEmpty) clearCartKeepCustomer();
        router.replace(`/reservations?created=${outcome.transactionId}`);
      } catch {
        // toast already shown by useCreateReserve
      } finally {
        dispatch(setCheckoutInProgress(false));
      }
      return;
    }

    try {
      const outcome = documentType === 'invoice'
        ? await placeInvoice({
            paymentModes: payments, salesPersonId, salesPersonName,
            pricedLineItems: invoice.lineItems, promotionDetails: invoice.promotionDetails,
            panNumber,
          })
        : await placeOrder({
            paymentModes: payments, salesPersonId, salesPersonName,
            pricedLineItems: order.lineItems, promotionDetails: order.promotionDetails,
            panNumber, specialInstructions,
            deliveryDate: changedDeliveryDate,
            confirmGoldLock: askGoldLock,
          });

      dispatch(setCheckoutInProgress(false));
      setIsConfirmed(true);
      if (!isEmpty) clearCartKeepCustomer();
      router.replace(`/order-success?transactionId=${outcome.transactionId}&documentType=${documentType}`);
    } catch (error) {
      dispatch(setCheckoutInProgress(false));
      const message = error?.serverMessage ?? error?.message ?? null;
      const params = new URLSearchParams({ reason: 'error' });
      if (message) params.set('message', message);
      if (mightHaveBeenSaved(error)) {
        params.set('verify', documentType);
        params.set('party', String(error.attempt.partyId));
        params.set('amount', String(error.attempt.netAmount));
      }
      router.push(`/order-failed?${params}`);
    }
  };

  const handlePaymentDeclined = () => {
    tracker.track(EVENTS.PAYMENT_DECLINED, {
      documentType,
      value: amountCollected,
    });
    tracker.trackWebEngage(WEBENGAGE_EVENTS.PAYMENT_FAILURE, buildPaymentFailureData({
      value:  amountCollected,
      items:  cartItemsToCheckoutItems(items),
    }));
    router.push('/order-failed?reason=declined');
  };

  if (isConfirmed) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
      </div>
    );
  }

  // ── Checkout form ──────────────────────────────────────────────────────────
  // Redesign 2026-12-26. Left: the steps in the order staff fill them in. Right
  // (lg+): an order summary that never scrolls away, with the bill, what is paid
  // so far and the Complete Sale button. Below lg: one column, and the summary
  // lives in a frosted dock at the bottom (tap the total for the full bill).
  // Layout and look only: every value, rule and handler below is unchanged.
  const hasInstructions = !isPricing && documentType === 'order' && hasDoc;
  // Sections show their icon (no step numbers — staff don't fill them in a fixed order);
  // the icon turns into a green tick once that section is done.
  const steps = {};

  const paidSoFar = Math.max(0, amountCollected - creditApplied);
  const balance = payableTotal - amountCollected;
  const isPaidInFull = hasDoc && payments.length > 0 && Math.abs(balance) < 0.01;
  const pieceCount = displayRows.reduce((sum, row) => sum + (row.displayQuantity ?? 1), 0);
  const balanceLabel = balance < -0.005 ? 'Over total'
    : documentType === 'invoice' ? 'Balance to pay' : 'Balance on collection';
  const money = (n) => `₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  const paymentProgress = hasDoc && payments.length > 0 && (
    isPaidInFull ? (
      <p className="flex items-center justify-center gap-1.5 rounded-xl bg-[#E2F3E8] px-3 py-2 text-xs font-semibold text-[#145C37]">
        <CheckCircle2 size={14} aria-hidden="true" />
        Paid in full · {money(paidSoFar)}
      </p>
    ) : (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F5] px-3 py-2 text-xs">
        <span className="text-muted-foreground">
          Paid <span className="font-semibold text-foreground tabular-nums">{money(paidSoFar)}</span>
        </span>
        <span className="text-muted-foreground">
          {balanceLabel}{' '}
          <span className={`font-semibold tabular-nums ${balance < -0.005 ? 'text-[#A8742F]' : documentType === 'invoice' ? 'text-destructive' : 'text-foreground'}`}>
            {money(balance)}
          </span>
        </span>
      </div>
    )
  );

  const notices = (
    <>
      {isReserve && (
        <section className="flex items-start gap-3 rounded-2xl bg-[#FDF6EA] p-3.5 shadow-[inset_0_0_0_1px_rgba(192,138,62,0.28)]">
          <Bookmark size={18} className="mt-0.5 shrink-0 text-[#A8742F]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#6F4A1B]">
              Reserving{customerName ? ` for ${customerName}` : ''}
            </p>
            <p className={`text-xs ${reserveIssue ? 'text-status-error' : 'text-[#8A5A1F]'}`}>
              {reserveIssue ?? 'Holds these pieces for the customer.'}
            </p>
          </div>
          <button type="button" onClick={() => setSaleMode('sale')} className="shrink-0 rounded-full px-2 py-1 text-xs font-semibold text-primary hover:bg-white/70">
            Sell instead
          </button>
        </section>
      )}

      {!isPricing && documentType === 'order' && hasDoc && (
        <p className="flex items-start gap-2 rounded-2xl bg-[#FDF6EA] px-3.5 py-3 text-xs text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.28)]">
          <Hammer size={14} className="mt-0.5 shrink-0 text-[#A8742F]" aria-hidden="true" />
          {items.some((i) => i.makeToOrder)
            ? 'Made to order on request — this will be booked as an order and billed when the new piece is ready.'
            : 'Not in stock at this store — this will be booked as an order and billed when the piece arrives.'}
        </p>
      )}

      {isPricing && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          Pricing items against today&apos;s rates…
        </p>
      )}
      {pricingError && (
        <p className="rounded-2xl bg-[#FAE6E3] px-3.5 py-3 text-sm text-[#86352E]">
          {pricingError.serverMessage ?? pricingError.message}
        </p>
      )}
    </>
  );

  const placeOrderButton = (
    <>
      {metalRateGuard.message && (
        <p role="alert" className="text-center text-sm font-medium text-destructive">{metalRateGuard.message}</p>
      )}
      <PlaceOrderButton
        isValid={isValid && !metalRateGuard.rateMissing}
        isPlacingOrder={isSubmitting}
        onPlaceOrder={handlePlaceOrderClick}
        amountDue={payableTotal}
        amountCollected={amountCollected}
        creditApplied={creditApplied}
        isPricing={isPricing}
        documentType={documentType}
      />
    </>
  );

  return (
    <>
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <p className="text-sm text-muted-foreground">Review your order and complete the payment</p>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:gap-6">
        {/* ── Steps ── */}
        <div className="flex min-w-0 flex-col gap-4">
          <CheckoutCustomerSummary step={steps.customer} />
          <CheckoutPanCapture
            key={customerId}
            totalAmount={payableTotal}
            onPanResolved={setPanNumber}
            onPanDocumentResolved={setPanDocument}
          />

          <section className="app-card flex flex-col gap-3 rounded-3xl p-4 md:p-5">
            <StepHeader step={steps.consultant} done={salesPersonId != null} icon={UserCog} title="Jewelry Consultant" required />
            <SalesPersonSelect
              companyId={activeStoreId}
              value={salesPersonId}
              onChange={setSalesPersonId}
            />
            {isBillingOrder && orderSalesPersonListed && salesPersonId === orderSalesPersonId && (
              <p className="text-xs text-muted-foreground">
                From order {fulfillmentOrderNo}. Change it if someone else is billing.
              </p>
            )}
          </section>

          <section className="app-card flex flex-col rounded-3xl px-4 pt-4 md:px-5 md:pt-5">
            <StepHeader
              step={steps.items}
              icon={Package}
              title="Order Items"
              action={<span className="app-chip">{pieceCount} {pieceCount === 1 ? 'piece' : 'pieces'}</span>}
              className="border-b border-(--pearl-edge) pb-3.5"
            />
            {/* While a change re-prices, the last prices stay on screen, dimmed (useCheckoutPricing). */}
            <div aria-busy={isPricing} className={`transition-opacity duration-200 ${isPricing && hasDoc ? 'opacity-60' : ''}`}>
              {displayRows.map((row) => (
                <CartItemRow
                  key={row.key}
                  item={row.item}
                  displayQuantity={row.displayQuantity}
                  readOnly
                  onRemove={isBillingOrder ? undefined : removeItem}
                  onToggleMakeToOrder={fulfillmentOrderId || isSubmitting ? undefined : setMakeToOrder}
                  priced={row.priced}
                  showPriceBreakdown
                  showComponentDetails
                  showStockAcrossStores
                />
              ))}
            </div>
            <DeferredFreeGiftNote items={items} invoice={invoice} order={order} className="mb-4" />
          </section>

          <DiscountSection step={steps.discounts} />

          {/* Instructions are for the making of an order; an invoice bills a finished piece, so none are taken. */}
          {hasInstructions && (
            <SpecialInstructionsSection
              step={steps.instructions}
              value={specialInstructions}
              onChange={setSpecialInstructions}
              showDeliveryDate={documentType === 'order'}
              deliveryDate={deliveryDate}
              onDeliveryDateChange={setDeliveryDateOverride}
              isDeliveryDateDefault={!changedDeliveryDate}
              disabled={isSubmitting}
            />
          )}

          {hasDoc && (
            <section className="app-card flex flex-col gap-4 rounded-3xl p-4 md:p-5">
              <StepHeader step={steps.payment} done={isPaidInFull} icon={CreditCard} title="Payment" />
              <CheckoutPaymentSection
                key={`payment-${customerId}-${documentType}`}
                bare
                amountDue={payableTotal}
                allowPartial={documentType !== 'invoice'}
                lineItems={doc.lineItems ?? []}
                onChange={setPayments}
              />
            </section>
          )}

          {/* Below lg the notices sit in the flow; on lg+ they are in the summary panel. */}
          <div className="flex flex-col gap-3 lg:hidden">{notices}</div>

          <CheckoutTrustStrip />
        </div>

        {/* ── Order summary (lg+): stays in view while the steps scroll ── */}
        <aside className="hidden lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-8rem)] lg:flex-col">
          <section className="app-card flex min-h-0 flex-col gap-4 overflow-y-auto rounded-3xl p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <StepBadge icon={Receipt} />
                Order Summary
              </h2>
              <span className="app-chip">{pieceCount} {pieceCount === 1 ? 'piece' : 'pieces'}</span>
            </div>

            {hasDoc ? (
              <CartSummary
                totals={doc.totals}
                isPricing={isPricing}
                creditApplied={creditApplied}
                discountBreakdown={discountBreakdown}
              />
            ) : (
              <div className="flex flex-col gap-2" aria-hidden="true">
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#F1ECEA]" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-[#F1ECEA]" />
                <div className="h-12 animate-pulse rounded-xl bg-[#F8EDDA]" />
              </div>
            )}

            {paymentProgress}
            {notices}
            {placeOrderButton}

            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck size={13} className="text-primary/70" aria-hidden="true" />
              Secure checkout · Your data is safe with us
            </p>
          </section>
        </aside>
      </div>
    </div>

    {/* Phone / tablet dock. sticky (not fixed) so it stays inside <main>'s own width. */}
    <div className="sticky bottom-0 z-20 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-3 md:px-6 lg:hidden">
      <div className="glass-strong mx-auto flex w-full max-w-3xl flex-col gap-2.5 rounded-2xl p-3">
        {hasDoc && (
          <CartSummary
            totals={doc.totals}
            isPricing={isPricing}
            creditApplied={creditApplied}
            discountBreakdown={discountBreakdown}
            collapsible
          />
        )}
        {paymentProgress}
        {placeOrderButton}
      </div>
    </div>

    <ConfirmDialog
      isOpen={isBackConfirmOpen}
      onOpenChange={setIsBackConfirmOpen}
      title="Leave checkout?"
      description="Your cart items will be kept, but any payment selections you've made here will be lost."
      confirmLabel="Leave"
      cancelLabel="Stay"
      confirmVariant="destructive"
      onConfirm={handleConfirmLeave}
    />

    <ConfirmDialog
      isOpen={isPaymentConfirmOpen}
      onOpenChange={setIsPaymentConfirmOpen}
      title={noTerminalPayment
        ? documentType === 'reserve' ? 'Reserve without advance?'
          : documentType === 'order' ? 'Place order without advance?'
          : 'Generate invoice?'
        : 'Confirm payment on terminal'}
      description={
        noTerminalPayment
          ? documentType === 'invoice'
            ? 'Nothing is being collected on the payment terminal — the bill is covered by the customer\'s balances. Confirming will generate the invoice.'
            : `No payment is being collected on the terminal. Confirming will ${documentType === 'reserve' ? 'reserve the stock' : 'place the order'} — cancelling will not save anything.`
          : documentType === 'reserve'
          ? `Has the advance of ${formatAmount(terminalAmount)} been completed on the payment terminal? Confirming will reserve the stock — declining will not save anything.`
          : documentType === 'order'
          ? `Has the advance of ${formatAmount(terminalAmount)} been completed on the payment terminal? Confirming will place the order — declining will not save anything.`
          : `Has the payment of ${formatAmount(terminalAmount)} been completed on the payment terminal? Confirming will generate the invoice — declining will not save anything.`
      }
      confirmLabel={noTerminalPayment
        ? documentType === 'reserve' ? 'Reserve' : documentType === 'order' ? 'Place Order' : 'Generate Invoice'
        : 'Yes, Payment Received'}
      cancelLabel={noTerminalPayment ? 'Cancel' : 'No, Declined'}
      confirmVariant="default"
      onConfirm={handlePaymentConfirmed}
      onCancel={noTerminalPayment ? undefined : handlePaymentDeclined}
    />

    {/* Same question, same answers as OrnaVerse's counter. Closing it any other way is ignored: the order is
        mid-save, so staff must pick one. */}
    <ConfirmDialog
      isOpen={!!goldLockPrompt}
      onOpenChange={() => {}}
      title="Gold Rate Lock"
      description="This Order is eligible for Gold Rate Lock. Do you want to proceed? Yes locks today's gold rate for this order, so it is billed at this rate when the piece is ready. No books it unlocked, billed at the gold rate on the billing day."
      confirmLabel="Yes, lock gold rate"
      cancelLabel="No"
      confirmVariant="default"
      showCloseButton={false}
      onConfirm={() => answerGoldLock(true)}
      onCancel={() => answerGoldLock(false)}
    />
    </>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutScreen />
    </Suspense>
  );
}