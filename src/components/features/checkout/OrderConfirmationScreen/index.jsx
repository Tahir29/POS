'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Confetti from '@/components/shared/Confetti';
import InvoiceReportButton from '@/components/features/checkout/InvoiceReportButton';
import InsuranceSection from '@/components/features/invoices/InsuranceSection';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { useInvoiceInsurance } from '@/hooks/invoices/useInvoiceInsurance';
import { getInsuranceWindow } from '@/lib/olocker/insuranceWindow';
import { INSURANCE_WINDOW_DAYS } from '@/lib/olocker/constants';
import tracker from '@/lib/analytics/tracker';
import EVENTS from '@/lib/analytics/events';
import { useInvoiceDetail } from '@/hooks/checkout/useInvoiceDetail';
import { useOrderDetail } from '@/hooks/checkout/useOrderDetail';
import { sumRealGst } from '@/lib/gst';
import APP_CONFIG from '@/constants/appConfig';
import { formatAmountOrDash as fmt } from '@/lib/priceUtils';
import { formatDateNumeric as fmtDate } from '@/lib/dateUtils';

/**
 * @param {{
 *   transactionId: number,   — EntityId returned from createInvoice/createOrder
 *   invoiceNo?:    string,   — document_no if already known (optional)
 *   documentType?: 'invoice'|'order',
 * }} props
 */
export default function OrderConfirmationScreen({
  transactionId, invoiceNo, documentType = 'invoice',
}) {
  const router = useRouter();
  const isOrder = documentType === 'order';
  const [showConfetti, setShowConfetti] = useState(true);
  const invoiceQuery = useInvoiceDetail(isOrder ? null : transactionId);
  const orderQuery   = useOrderDetail(isOrder ? transactionId : null);

  const invoice   = isOrder ? orderQuery.order     : invoiceQuery.invoice;
  const isLoading = isOrder ? orderQuery.isLoading : invoiceQuery.isLoading;

  const docLabel = isOrder ? 'Order' : 'Invoice';

  const displayNo   = invoice?.document_no  ?? invoiceNo ?? transactionId;
  const customerName= invoice?.party_name   ?? null;     // party_name, NOT customer_name
  const totalAmount = invoice?.net_amount   ?? null;     // net_amount, NOT total_amount
  const invoiceDate = invoice?.document_date ?? null;
  const receiptAmt  = invoice?.receipt_amount ?? null;
  const balanceAmt  = invoice?.balance_amount ?? null;
  const discountAmt = invoice?.discount || null;
  const gst         = sumRealGst(invoice?.line_items);
  const roundOffAmt = invoice?.round_off ?? null;
  const payments    = invoice?.receipt_details ?? [];

  // ── Insurance nudge ────────────────────────────────────────────────────
  // Right after a sale is the one moment the customer is still at the
  // counter, so the salesperson is asked once whether to insure it. Only
  // for invoices (an order has nothing to insure yet), and only when there
  // is actually something left to insure inside the window.
  const insurance = useInvoiceInsurance(isOrder ? null : transactionId);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [nudgeShown, setNudgeShown] = useState(false);
  const [insuranceAccepted, setInsuranceAccepted] = useState(false);

  const canNudge = !isOrder
    && !!invoice
    && !insurance.isLoading
    && !insurance.isError
    && !insurance.unattributed
    && (invoice.line_items?.length ?? 0) > insurance.policies.length
    && getInsuranceWindow(invoice.document_date).isOpen;

  useEffect(() => {
    if (!canNudge || nudgeShown) return;
    // Let the confetti land before a dialog covers it.
    const timer = setTimeout(() => {
      setNudgeShown(true);
      setNudgeOpen(true);
      tracker.track(EVENTS.INSURANCE_NUDGE_SHOWN, { transactionId });
    }, 1200);
    return () => clearTimeout(timer);
  }, [canNudge, nudgeShown, transactionId]);

  const handleNewSale = () => {
    router.push('/catalog');
  };

  // Redesign 2026-12-26: a success hero (tick, title, number, amount), then one
  // receipt card — details, bill, gold total, what was paid and how — then the
  // actions. Same data and actions as before; only the layout and look changed.
  const row = (label, value, valueClass = 'text-foreground') => (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`text-right tabular-nums ${valueClass}`}>{value}</span>
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-6 py-6 md:py-10">
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      {/* ── Hero ── */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="relative flex size-20 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-[#1F9D5B]/15 [animation-iteration-count:2]" aria-hidden="true" />
          <span className="relative flex size-20 items-center justify-center rounded-full bg-[linear-gradient(145deg,#E9F7EE,#CFEBDA)] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.25),0_14px_30px_-14px_rgba(31,157,91,0.55)]">
            <CheckCircle2 size={40} className="text-[#1F8A50]" aria-hidden="true" />
          </span>
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {isOrder ? 'Order placed' : 'Sale completed'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {docLabel} #{displayNo}{invoiceDate ? ` · ${fmtDate(invoiceDate)}` : ''}
          </p>
        </div>
        {totalAmount != null && (
          <p className="text-3xl font-semibold tabular-nums text-primary">{fmt(totalAmount)}</p>
        )}
        {customerName && (
          <span className="app-chip">{customerName}</span>
        )}
      </div>

      {/* ── Receipt ── */}
      <div className="app-card w-full max-w-lg overflow-hidden rounded-3xl text-left">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Loading {docLabel.toLowerCase()}…
          </div>
        ) : invoice ? (
          <div className="flex flex-col gap-4 p-4 text-sm md:p-5">
            {/* Number, date and customer are in the hero above, so the card starts at the bill. */}
            <div className="flex flex-col gap-2">
              {discountAmt != null && discountAmt > 0 && row('Discount', `-${fmt(discountAmt)}`, 'font-medium text-status-in-stock')}
              {gst && (
                <>
                  {row('CGST (1.5%)', fmt(gst.cgst))}
                  {row('SGST (1.5%)', fmt(gst.sgst))}
                </>
              )}
              {roundOffAmt != null && roundOffAmt !== 0 && row(
                'Round Off',
                `${roundOffAmt > 0 ? '+' : '−'}${fmt(Math.abs(roundOffAmt))}`,
              )}
              {totalAmount != null && (
                <div className="mt-1 flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
                  <span className="text-sm font-semibold text-[#6E4A1C]">Total</span>
                  <span className="text-xl font-semibold tabular-nums text-primary">{fmt(totalAmount)}</span>
                </div>
              )}
            </div>

            {(receiptAmt != null || payments.length > 0 || (balanceAmt != null && balanceAmt > 0)) && (
              <div className="flex flex-col gap-2 border-t border-(--pearl-edge) pt-4">
                {receiptAmt != null && row(isOrder ? 'Advance paid' : 'Paid', fmt(receiptAmt), 'font-semibold text-status-in-stock')}
                {/* How that payment was actually made — reported directly
                    (2026-10-12): a credit-card sale with a real bank + reference
                    number entered at checkout showed only the total "Paid"
                    figure here, nothing about mode/bank/reference. Same fields
                    InvoiceDetailSheet shows (documentFields.js's buildReceiptDetails). */}
                {payments.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    {payments.map((p) => (
                      <div key={p.receipt_id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F5] px-3 py-2">
                        <span className="min-w-0">
                          <span className="block font-medium text-foreground">{p.mode_name}</span>
                          {(p.ledger_name || p.ref_no) && (
                            <span className="block truncate text-xs text-muted-foreground">
                              {[p.ledger_name, p.ref_no ? `Ref: ${p.ref_no}` : null].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-foreground">{fmt(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {balanceAmt != null && balanceAmt > 0 && row(
                  isOrder ? 'Balance on collection' : 'Balance Due',
                  fmt(balanceAmt),
                  `font-semibold ${isOrder ? 'text-foreground' : 'text-status-error'}`,
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">{docLabel} details unavailable.</p>
        )}
      </div>

      {/* ── Actions ── */}
      <div className="flex w-full max-w-lg flex-col gap-3 text-left">
        {/* Same section the invoice sheet uses. "Not now" on the nudge
            leaves the plain Generate Insurance button here, so the
            salesperson can still change their mind before leaving. */}
        {!isOrder && invoice && (
          <InsuranceSection raw={invoice} autoOpen={insuranceAccepted} />
        )}
        <InvoiceReportButton
          transactionId={transactionId}
          documentId={isOrder
            ? APP_CONFIG.DOCUMENT_TYPES.POS_ORDER
            : APP_CONFIG.DOCUMENT_TYPES.POS_INVOICE}
          documentLabel={docLabel}
        />
        <Button
          type="button"
          onClick={handleNewSale}
          className="h-12 w-full rounded-xl text-base font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]"
        >
          <ShoppingBag size={18} aria-hidden="true" />
          New Sale
        </Button>
      </div>

      <ConfirmDialog
        isOpen={nudgeOpen}
        onOpenChange={setNudgeOpen}
        title="Generate insurance for this sale?"
        description={`Ask the customer if they want Olocker insurance for their jewellery. It can only be generated within ${INSURANCE_WINDOW_DAYS} days of purchase, and they'll receive the policy by email and WhatsApp.`}
        confirmLabel="Generate Insurance"
        cancelLabel="Not now"
        confirmVariant="default"
        onConfirm={() => {
          setInsuranceAccepted(true);
          tracker.track(EVENTS.INSURANCE_NUDGE_ACCEPTED, { transactionId });
        }}
        onCancel={() => tracker.track(EVENTS.INSURANCE_NUDGE_DISMISSED, { transactionId })}
      />
    </div>
  );
}