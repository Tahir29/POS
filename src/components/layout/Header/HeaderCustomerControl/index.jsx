'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import CustomerSessionSheet from '@/components/features/customers/CustomerSessionSheet';
import { useCustomerSession } from '@/hooks/customer/useCustomerSession';
import { useEndCustomerVisit } from '@/components/features/voc/VocEndVisitProvider';
import { selectCheckoutInProgress } from '@/store/slices/uiSlice';
import PhoneLink from '@/components/shared/PhoneLink';

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export default function HeaderCustomerControl() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const { isAttached, customerName, customerMobile, detach } = useCustomerSession();
  const checkoutInProgress = useSelector(selectCheckoutInProgress);
  const { endVisit, checking } = useEndCustomerVisit();

  const guardedSheetOpen = () => {
    if (checkoutInProgress) {
      toast.error('A sale is being processed — please wait for it to finish before switching customers.');
      return;
    }
    setSheetOpen(true);
  };

  const guardedDetach = () => {
    if (checkoutInProgress) {
      toast.error('A sale is being processed — please wait for it to finish before removing this customer.');
      return;
    }
    endVisit(detach);
  };

  if (!isAttached) {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          onClick={guardedSheetOpen}
          className="flex min-h-[44px] items-center gap-2 rounded-full border-(--pearl-edge) bg-white px-3 shadow-[var(--pearl-shadow)] hover:border-primary/25 hover:bg-[#FBF7F5] sm:px-4"
          aria-label="Add customer"
        >
          <UserPlus size={16} aria-hidden="true" />
          <span className="hidden md:inline text-sm font-medium">Add Customer</span>
        </Button>

        <CustomerSessionSheet
          isOpen={sheetOpen}
          onClose={() => setSheetOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      {/* Redesign 2026-12-26: an app-style "in session" pill — avatar with a live dot,
          name over number, soft round remove button. Same actions as before. */}
      <div className="flex min-h-[44px] items-center gap-1 rounded-full border border-(--pearl-edge) bg-white py-1 pl-1 pr-1 shadow-[var(--pearl-shadow)] sm:gap-2.5">
        <button
          type="button"
          onClick={guardedSheetOpen}
          className="flex min-w-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Customer: ${customerName}. Tap to view details.`}
        >
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#7A5A57,#5A413F)] text-xs font-semibold tracking-wide text-white shadow-[0_4px_10px_-4px_rgba(90,65,63,0.6)]">
            {getInitials(customerName)}
            <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-[#1F9D5B] ring-2 ring-white" aria-hidden="true" />
          </span>
          <span className="hidden min-w-0 flex-col items-start text-left leading-tight sm:flex">
            <span className="max-w-[140px] truncate text-sm font-semibold text-foreground">{customerName}</span>
            {customerMobile && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                <PhoneLink phone={customerMobile} className="tabular-nums" />
              </span>
            )}
          </span>
        </button>
        <button
          type="button"
          onClick={guardedDetach}
          disabled={checking}
          aria-label={`Remove customer ${customerName}`}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F4EFEC] text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <CustomerSessionSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}
