'use client';

import { useState } from 'react';
import { AlertTriangle, Ban, PackageCheck } from 'lucide-react';

import BottomSheet from '@/components/shared/BottomSheet';
import { sumRealGst } from '@/lib/gst';
import InvoiceReportButton from '@/components/features/checkout/InvoiceReportButton';
import FulfillOrderAction from '@/components/features/orders/FulfillOrderAction';
import { Button } from '@/components/ui/button';
import { useCancelOrder } from '@/hooks/orders/useCancelOrder';
import { useOrderDetail } from '@/hooks/checkout/useOrderDetail';
import { useInvoiceDetail } from '@/hooks/checkout/useInvoiceDetail';
import APP_CONFIG from '@/constants/appConfig';
import { formatAmountOrNull as formatCurrency } from '@/lib/priceUtils';
import { formatDateNumeric } from '@/lib/dateUtils';
import { resolveImageSrc } from '@/lib/resolveImageSrc';
import PhoneLink from '@/components/shared/PhoneLink';
import WorkflowStatusSection from '@/components/features/workflow/WorkflowStatusSection';

// Redesign 2026-12-26 (Pearl): the order reads as an app screen — a summary card up top (number, status, total),
// then grouped white cards for the customer, the items, the money and the payments. Same data as before.

function Row({ label, value, bold, border }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className={`flex items-baseline justify-between gap-4 py-1 ${border ? 'mt-1 border-t border-(--pearl-edge) pt-2.5' : ''}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className={`text-right ${bold ? 'text-base font-semibold text-foreground' : 'font-medium text-foreground'}`}>
        {value}
      </span>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="app-card p-4">
      {title && <h3 className="mb-2 text-[13px] font-semibold text-foreground">{title}</h3>}
      {children}
    </section>
  );
}

const STATUS_LABELS = {
  paid: 'Paid',
  partial: 'Partially Paid',
  due: 'Payment Due',
  invoiced: 'Invoiced',
  part_invoiced: 'Part invoiced',
  cancelled: 'Cancelled',
  draft: 'Draft',
};

// Soft status chips: tinted, never loud.
const STATUS_CHIP = {
  paid:          'bg-status-in-stock/10 text-status-in-stock shadow-[inset_0_0_0_1px_rgba(24,147,81,0.2)]',
  partial:       'bg-[linear-gradient(135deg,#FBF1DC,#EFD9AE)] text-[#7A5524] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]',
  due:           'bg-destructive/8 text-destructive shadow-[inset_0_0_0_1px_rgba(248,62,80,0.2)]',
  invoiced:      'bg-primary/8 text-primary shadow-[inset_0_0_0_1px_rgba(90,65,63,0.15)]',
  part_invoiced: 'bg-primary/8 text-primary shadow-[inset_0_0_0_1px_rgba(90,65,63,0.15)]',
  cancelled:     'bg-muted text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
  draft:         'bg-muted text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
};

function OrderContent({ raw, status }) {
  if (!raw) return null;

  const lineItems = raw.line_items ?? [];
  const payments = raw.receipt_details ?? [];
  const gst = sumRealGst(lineItems);
  const pieces = lineItems.reduce((sum, item) => sum + (Number(item.pieces) || 1), 0);
  const consultant = raw.employee_name ?? lineItems.find((l) => l.employee_name)?.employee_name;
  const balance = status !== 'invoiced' && status !== 'part_invoiced' && (raw.balance_amount ?? 0) > 0 ? formatCurrency(raw.balance_amount) : null;

  return (
    <div className="flex flex-col gap-3 text-sm">
      {/* Summary — number, status, date and the total, like a rate tile. */}
      <section className="rates-card">
        <div className="relative z-[1] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">{raw.document_no}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{formatDateNumeric(raw.document_date)}</p>
            </div>
            {STATUS_LABELS[status] && (
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_CHIP[status] ?? STATUS_CHIP.draft}`}>
                {STATUS_LABELS[status]}
              </span>
            )}
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Total</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">{formatCurrency(raw.net_amount)}</p>
            </div>
            {balance && (
              <div className="text-right">
                <p className="text-[11px] font-medium text-muted-foreground">Balance due</p>
                <p className="text-base font-semibold tabular-nums text-destructive">{balance}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <Section title="Customer">
        <div className="flex flex-col">
          <Row label="Name" value={raw.party_name} />
          <Row label="Mobile" value={raw.mobile ? <PhoneLink phone={raw.mobile} /> : null} />
          <Row label="Email" value={raw.email} />
          <Row label="Store" value={raw.company_name} />
          <Row label="Jewelry Consultant" value={consultant} />
        </div>
      </Section>

      {lineItems.length > 0 && (
        <Section title={`Items (${pieces})`}>
          <div className="flex flex-col divide-y divide-(--pearl-edge)">
            {lineItems.map((item, i) => {
              const imageSrc = resolveImageSrc(item.image);
              const specs = [
                `Qty ${Number(item.pieces) || 1}`,
                item.item_group_name,
                item.karat_name,
                item.metal_color_name,
                item.weight ? `${item.weight}g` : null,
                item.diamond_weight ? `${item.diamond_weight}ct` : null,
              ].filter(Boolean).join(' · ') || null;

              return (
                <div key={item.transaction_item_id ?? i} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FBF8F6] shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                      {imageSrc && (
                        // eslint-disable-next-line @next/next/no-img-element -- small fixed thumbnail, not worth Next/Image's server-side optimization path here
                        <img src={imageSrc} alt="" className="size-full object-cover" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{item.item_name}</p>
                      {item.item_code && (
                        <p className="text-xs text-muted-foreground truncate">{item.item_code}</p>
                      )}
                      {specs && (
                        <p className="text-xs text-muted-foreground truncate">{specs}</p>
                      )}
                      {item.delivery_date && (
                        <p className="mt-1 inline-flex app-chip-gold">
                          Delivery by {formatDateNumeric(item.delivery_date)}
                        </p>
                      )}
                      {item.special_instructions && (
                        <p className="mt-1 text-xs text-foreground/70 whitespace-pre-line break-words">
                          <span className="font-medium">Instructions:</span> {item.special_instructions}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatCurrency(item.gross_amount ?? item.net_amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* sub_total is the pre-tax amount, net_amount the final total —
          gross_amount does not exist on OrderRow. */}
      <Section title="Payment summary">
        <div className="flex flex-col tabular-nums">
          <Row label="Subtotal" value={formatCurrency(raw.sub_total)} />
          <Row label="Discount" value={raw.discount ? `– ${formatCurrency(raw.discount)}` : null} />
          <Row label="CGST (1.5%)" value={gst && formatCurrency(gst.cgst)} />
          <Row label="SGST (1.5%)" value={gst && formatCurrency(gst.sgst)} />
          <Row label="Total" value={formatCurrency(raw.net_amount)} bold border />
          <Row label="Received" value={formatCurrency(raw.receipt_amount)} />
          <Row label="Balance Due" value={balance} />
        </div>
      </Section>

      {payments.length > 0 && (
        <Section title="Payments">
          <div className="flex flex-col gap-1.5">
            {payments.map((p, i) => (
              <div key={p.receipt_id ?? i} className="flex items-center justify-between gap-2">
                <span className="app-chip">{p.mode_name}</span>
                <span className="font-semibold tabular-nums text-foreground">{formatCurrency(p.amount)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function CancelConfirmBanner({ onConfirm, onDismiss, isPending }) {
  return (
    <div className="rounded-2xl bg-white p-4 flex flex-col gap-3 shadow-[inset_0_0_0_1px_rgba(248,62,80,0.25),0_10px_24px_-16px_rgba(248,62,80,0.45)]">
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={16} className="shrink-0 text-destructive mt-0.5" />
        <p className="text-sm text-destructive font-medium">
          Cancel this order? This cannot be undone.
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          variant="destructive"
          size="sm"
          className="flex-1"
          disabled={isPending}
          onClick={onConfirm}
        >
          {isPending ? 'Cancelling…' : 'Yes, Cancel Order'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          disabled={isPending}
          onClick={onDismiss}
        >
          Keep Order
        </Button>
      </div>
    </div>
  );
}

export default function OrderDetailSheet({ order, isOpen, onClose, readyLines = null }) {
  const isInvoice = order?.documentType === 'invoice';

  // Order/List and Invoice/List (what feeds every list this sheet is opened
  // from — /orders, the customer profile, the dashboard's Recent Orders)
  // never include line_items/full tax+item detail, only header summary
  // fields — confirmed live (2026-09-29): only Retrieve returns them.
  // Reported directly: "no product data visible... unsure what exactly the
  // payment is made for". Re-fetches the ONE full document by its
  // transaction_id as soon as the sheet opens for it; react-query caches by
  // id so re-opening the same order/invoice is instant on repeat views.
  const { order: orderDetail } = useOrderDetail(!isInvoice ? order?.orderId : null);
  const { invoice: invoiceDetail } = useInvoiceDetail(isInvoice ? order?.orderId : null);

  // Falls back to the summary row while the detail fetch is in flight (or if
  // it fails) so the sheet never shows nothing — it just upgrades in place
  // once the full record lands.
  const raw = orderDetail ?? invoiceDetail ?? order?.raw ?? null;
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const cancelOrderMutation = useCancelOrder();

  const handleClose = () => {
    setShowCancelConfirm(false);
    onClose();
  };

  // Only show cancel for orders with an outstanding balance, and only for
  // the 'order' document type — this sheet also renders Invoice-origin rows
  // (see useAllOrders), which must not be cancelled via the Order endpoint.
  //
  // Also requires order.status !== 'cancelled' — reported directly
  // (2026-10-05): OrnaVerse doesn't zero out balance_amount on cancel, so
  // without this check the button stayed visible after a successful cancel
  // and clicking it again just failed with "order is already cancelled".
  const isCancelled = order?.status === 'cancelled';
  const isInvoiced = order?.status === 'invoiced';
  const isPartInvoiced = order?.status === 'part_invoiced';
  const isCancellable = !!(
    raw && order?.documentType !== 'invoice' && !isCancelled && !isInvoiced && !isPartInvoiced &&
    (raw.balance_amount ?? 0) > 0 && raw.transaction_id
  );

  // Fulfillment doesn't require an outstanding balance (an order can be
  // fully paid and still await a made-to-order piece); same document-type
  // guard as Cancel. Also excludes cancelled orders — found live (2026-10-05)
  // alongside the Cancel-button bug: a cancelled order still showed "Fulfill
  // from Order", same root cause (no status check).
  const isFulfillable = !!(raw && order?.documentType !== 'invoice' && !isCancelled && !isInvoiced && raw.transaction_id);

  const handleConfirmCancel = async () => {
    if (!raw?.transaction_id) return;
    await cancelOrderMutation.mutateAsync(raw.transaction_id);
    setShowCancelConfirm(false);
    handleClose();
  };

  // 'invoice' rows print through document type 54, 'order' rows through 53.
  const printDocumentId = order?.documentType === 'invoice'
    ? APP_CONFIG.DOCUMENT_TYPES.POS_INVOICE
    : APP_CONFIG.DOCUMENT_TYPES.POS_ORDER;
  const printDocumentLabel = order?.documentType === 'invoice' ? 'Invoice' : 'Order';

  return (
    <BottomSheet isOpen={isOpen} onClose={handleClose} title="Order">
      {raw ? (
        <div className="flex flex-col gap-4">
          <OrderContent raw={raw} status={order?.status} />

          {order?.documentType !== 'invoice' && raw.document_no && <WorkflowStatusSection documentNo={raw.document_no} />}

          <InvoiceReportButton
            transactionId={raw.transaction_id}
            documentId={printDocumentId}
            documentLabel={printDocumentLabel}
          />

          {isFulfillable && <FulfillOrderAction key={`${raw?.transaction_id}-${readyLines?.length > 0}`} raw={raw} autoCheck={readyLines?.length > 0} />}

          {isCancelled && (
            <div className="app-card flex items-center gap-3 p-3 text-sm text-muted-foreground">
              <span className="app-icon-badge size-8 shrink-0" aria-hidden="true"><Ban size={15} /></span>
              This order has been cancelled.
            </div>
          )}

          {isInvoiced && (
            <div className="app-card flex items-center gap-3 p-3 text-sm text-muted-foreground">
              <span className="app-icon-badge size-8 shrink-0" aria-hidden="true"><PackageCheck size={15} /></span>
              This order has been invoiced. The balance was settled on the invoice.
            </div>
          )}

          {isPartInvoiced && (
            <div className="app-card flex items-center gap-3 p-3 text-sm text-muted-foreground">
              <span className="app-icon-badge size-8 shrink-0" aria-hidden="true"><PackageCheck size={15} /></span>
              Part of this order has been invoiced. The remaining items are still to be billed.
            </div>
          )}

          {isCancellable && !showCancelConfirm && (
            <Button
              variant="outline"
              className="w-full rounded-xl border-destructive/25 bg-white/80 text-destructive hover:bg-destructive/5 hover:text-destructive"
              onClick={() => setShowCancelConfirm(true)}
            >
              Cancel Order
            </Button>
          )}

          {isCancellable && showCancelConfirm && (
            <CancelConfirmBanner
              onConfirm={handleConfirmCancel}
              onDismiss={() => setShowCancelConfirm(false)}
              isPending={cancelOrderMutation.isPending}
            />
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-4">
          Order details unavailable.
        </p>
      )}
    </BottomSheet>
  );
}
