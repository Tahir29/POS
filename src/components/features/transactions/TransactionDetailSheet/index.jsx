'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Calendar, User, UserCheck, Ban } from 'lucide-react';

import {
  useCancelReturn, useDeleteRefund, useCancelCreditNote, useCancelAdvanceReceipt,
  useCancelExchange, useCancelBuyback, useCancelURDPurchase,
} from '@/hooks/transactions/useTransactionMutations';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import BottomSheet from '@/components/shared/BottomSheet';
import PaymentStatusBadge from '@/components/shared/PaymentStatusBadge';
import InvoiceReportButton from '@/components/features/checkout/InvoiceReportButton';
import { Button } from '@/components/ui/button';
import APP_CONFIG from '@/constants/appConfig';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import { formatDatePadded } from '@/lib/dateUtils';
import { formatAmountOrDash } from '@/lib/priceUtils';

const formatINR = formatAmountOrDash;
const formatDate = formatDatePadded;

const CANCEL_LABEL_BY_TYPE = {
  returns:          'Cancel Return',
  refunds:          'Cancel Refund',
  'credit-notes':   'Cancel Credit Note',
  'advance-receipt':'Cancel Advance Receipt',
  exchange:         'Cancel Exchange',
  buyback:          'Cancel Buyback',
  urd:              'Cancel URD Purchase',
};

// Print — reuses the exact same report-picker/printer checkout already uses
// for Invoice (InvoiceReportButton is generic over documentId); just the
// right document_id + label per transaction type. Self-hides if OrnaVerse
// has no report configured for that document type (see component's own
// `reports.length === 0` check), so adding it here is zero-risk even for a
// type that turns out to have none.
const PRINT_CONFIG_BY_TYPE = {
  returns:          { documentId: APP_CONFIG.DOCUMENT_TYPES.RETURN,       label: 'Return' },
  refunds:          { documentId: APP_CONFIG.DOCUMENT_TYPES.REFUND,       label: 'Refund' },
  'credit-notes':   { documentId: APP_CONFIG.DOCUMENT_TYPES.CREDIT_NOTE,  label: 'Credit Note' },
  'advance-receipt':{ documentId: APP_CONFIG.DOCUMENT_TYPES.POS_RECEIPT,  label: 'Advance Receipt' },
  exchange:         { documentId: APP_CONFIG.DOCUMENT_TYPES.EXCHANGE,     label: 'Exchange' },
  buyback:          { documentId: APP_CONFIG.DOCUMENT_TYPES.BUYBACK,      label: 'Buy Back' },
  urd:              { documentId: APP_CONFIG.DOCUMENT_TYPES.URD_PURCHASE, label: 'URD Purchase' },
};

export default function TransactionDetailSheet({ transaction, type, onClose, allowCancel = true }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Cancelling (and deleting a refund) is for the super admin login only (the proxy refuses it for store logins too).
  const isSuperAdmin = useSelector(selectIsSuperAdmin);
  const cancelReturn     = useCancelReturn({ onSuccess: onClose });
  const deleteRefund     = useDeleteRefund({ onSuccess: onClose });
  const cancelCreditNote = useCancelCreditNote({ onSuccess: onClose });
  const cancelAdvanceReceipt = useCancelAdvanceReceipt({ onSuccess: onClose });
  const cancelExchange   = useCancelExchange({ onSuccess: onClose });
  const cancelBuyback    = useCancelBuyback({ onSuccess: onClose });
  const cancelURDPurchase = useCancelURDPurchase({ onSuccess: onClose });

  const mutationByType = {
    returns: cancelReturn, refunds: deleteRefund, 'credit-notes': cancelCreditNote,
    'advance-receipt': cancelAdvanceReceipt,
    exchange: cancelExchange, buyback: cancelBuyback, urd: cancelURDPurchase,
  };

  if (!transaction) return null;
  const raw = transaction.raw ?? {};

  const cancelLabel = allowCancel && isSuperAdmin && transaction.status !== 'cancelled' ? CANCEL_LABEL_BY_TYPE[type] : null;
  const cancelMutation = mutationByType[type];

  const docNo = transaction.documentNo ?? `#${transaction.transactionId}`;

  const skipKeys = new Set(['transaction_id', 'document_no', 'document_date', 'party_id', 'party_name', 'net_amount', 'company_id', 'current_company_id', 'document_status', 'posted_by_name']);

  const extraRows = Object.entries(raw)
    .filter(([k, v]) => !skipKeys.has(k) && v !== null && v !== undefined && v !== 'NA' && v !== '' && typeof v !== 'object')
    .map(([k, v]) => ({ label: k.replace(/_/g, ' '), value: String(v) }));

  const printConfig = PRINT_CONFIG_BY_TYPE[type];

  // Redesign 2026-12-28: the app's own sheet (side sheet on tablet/desktop, bottom
  // sheet on phones) with a summary card like the order and invoice sheets.
  return (
    <>
      <BottomSheet
        isOpen
        onClose={onClose}
        title={printConfig ? printConfig.label : 'Transaction'}
        footer={(printConfig || cancelLabel) ? (
          <div className="flex flex-col gap-2">
            {printConfig && (
              <InvoiceReportButton
                transactionId={transaction.transactionId}
                documentId={printConfig.documentId}
                documentLabel={printConfig.label}
              />
            )}
            {cancelLabel && (
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full gap-1.5 rounded-xl border-[#F0CFCB] bg-[#FDF3F1] font-semibold text-[#86352E] hover:bg-[#FAE6E3] hover:text-[#86352E]"
                disabled={cancelMutation.isPending}
                onClick={() => setConfirmOpen(true)}
              >
                <Ban className="h-4 w-4" />
                {cancelMutation.isPending ? 'Working…' : cancelLabel}
              </Button>
            )}
          </div>
        ) : null}
      >
        <div className="flex flex-col gap-3 text-sm">
          <section className="rates-card">
            <div className="relative z-[1] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">{docNo}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar size={12} aria-hidden="true" /> {formatDate(transaction.documentDate)}
                  </p>
                </div>
                {transaction.status && <PaymentStatusBadge status={transaction.status} size="sm" />}
              </div>
              <div className="mt-4">
                <p className="text-[11px] font-medium text-muted-foreground">Amount</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">{formatINR(transaction.amount)}</p>
              </div>
            </div>
          </section>

          <section className="app-card flex flex-col gap-2.5 p-4">
            <div className="flex items-center gap-2.5">
              <span className="app-icon-badge size-8 shrink-0">
                <User size={14} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">Customer</p>
                <p className="truncate font-semibold text-foreground">{transaction.customerName ?? '—'}</p>
              </div>
            </div>
            {raw.posted_by_name && (
              <div className="flex items-center gap-2.5">
                <span className="app-icon-badge size-8 shrink-0">
                  <UserCheck size={14} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">Posted by</p>
                  <p className="truncate font-medium text-foreground">{raw.posted_by_name}</p>
                </div>
              </div>
            )}
          </section>

          {extraRows.length > 0 && (
            <section className="app-card overflow-hidden">
              <h3 className="px-4 pb-2 pt-4 text-[13px] font-semibold text-foreground">Additional details</h3>
              <div className="divide-y divide-(--pearl-edge)">
                {extraRows.map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <p className="text-xs capitalize text-muted-foreground">{label}</p>
                    <p className="max-w-[55%] break-words text-right text-xs font-medium text-foreground">{value}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </BottomSheet>

      {cancelLabel && (
        <ConfirmDialog
          isOpen={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={cancelLabel}
          description={`This will permanently void ${transaction.documentNo ?? `#${transaction.transactionId}`} in OrnaVerse. This cannot be undone.`}
          confirmLabel={cancelLabel}
          onConfirm={() => cancelMutation.mutate(transaction.transactionId)}
        />
      )}
    </>
  );
}

