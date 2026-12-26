'use client';

import { useState } from 'react';
import { AlertCircle, User, UserPlus } from 'lucide-react';
import StepHeader from '@/components/features/checkout/CheckoutStep';
import { Button } from '@/components/ui/button';
import CustomerDisplayCard from '@/components/features/customers/CustomerDisplayCard';
import CustomerSessionSheet from '@/components/features/customers/CustomerSessionSheet';
import { useCustomerSession } from '@/hooks/customer/useCustomerSession';

export default function CheckoutCustomerSummary({ step }) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const { customerId, customerName, customerMobile, isAttached } = useCustomerSession();

  const customer = isAttached
    ? { customerId, customerName, customerMobile }
    : null;

  return (
    <section className="app-card flex flex-col gap-4 rounded-3xl p-4 md:p-5">
      <StepHeader
        step={step}
        done={isAttached}
        icon={User}
        title="Customer"
        // No customer: the card below has its own Attach button, so none up here.
        action={isAttached && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsSheetOpen(true)}
            className="rounded-full text-primary hover:bg-[#F6EEEC]"
          >
            Change
          </Button>
        )}
      />

      {isAttached ? (
        <CustomerDisplayCard customer={customer} />
      ) : (
        // Redesign 2026-12-26: a soft amber card with a clear button (was a dashed text box).
        <div className="flex flex-col gap-3 rounded-2xl bg-[#FDF6EA] p-3.5 shadow-[inset_0_0_0_1px_rgba(192,138,62,0.28)] sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#A8742F]" aria-hidden="true" />
            <p className="text-sm text-[#6F4A1B]">
              <span className="font-semibold">No customer yet.</span> Attach one before placing the order.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setIsSheetOpen(true)}
            className="h-10 shrink-0 rounded-full px-5"
          >
            <UserPlus size={16} aria-hidden="true" />
            Attach customer
          </Button>
        </div>
      )}

      <CustomerSessionSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
      />
    </section>
  );
}
